import { beforeAll, afterAll, describe, it, expect, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { attackPreview } from "@umbral/core";
import { moonSanctuary, talentTrees } from "@umbral/content";
import {
  classAvailabilitySchema,
  commandSchema,
  gameViewSchema,
  type Session,
} from "@umbral/protocol";
// Default to successful attacks. A dodge fixture overrides only the D100.
// Keep IDs and loot draws real.
const combatRoll = vi.hoisted(() => ({
  d100: 1,
  drawsD3: 0,
  drawsD2: 0,
  encounters: 0,
}));
vi.mock("node:crypto", async (importOriginal) => {
  const crypto = await importOriginal<typeof import("node:crypto")>();
  return {
    ...crypto,
    randomInt: (min: number, max?: number) => {
      if (min === 1 && max === 4) combatRoll.drawsD3++;
      if (min === 1 && max === 3) combatRoll.drawsD2++;
      if (min === 1 && max === 2 ** 32 + 1) combatRoll.encounters++;
      return min === 1 && max === 101
        ? combatRoll.d100
        : max === undefined
          ? crypto.randomInt(min)
          : crypto.randomInt(min, max);
    },
  };
});
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  "postgres://umbral:umbral_local@127.0.0.1:5434/umbral_test";
if (!new URL(process.env.DATABASE_URL).pathname.endsWith("_test"))
  throw new Error("Integration tests require a database name ending in _test");
const { pool, validateSave } = await import("../src/persistence/database");
const { migrate } = await import("../src/persistence/migrate");
const api = await import("../src/application/campaigns");
const campaigns: string[] = [];
it("persiste la apertura arriesgada y recupera el resultado sin duplicar botín o serpiente", async () => {
  const f = await setup();
  const game = await api.readGame(f.host.session.campaignId);
  game.chests = [
    {
      id: "risk-chest",
      x: game.players[0].x + 1,
      y: game.players[0].y,
      opened: false,
      itemDefinition: "potion",
    },
  ];
  await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
    JSON.stringify(game),
    game.id,
  ]);
  const request = {
    commandId: randomUUID(),
    expectedRevision: game.revision,
    action: { type: "INTERACT", targetId: "risk-chest" },
  };
  const receipt = await api.execute(f.one.token, request, f.online);
  const after = await api.readGame(game.id);
  expect(after.chests[0].opened).toBe(true);
  expect(after.actionUsed).toBe(true);
  const loot = after.chests[0].lootId;
  if (loot) {
    const { prototype } = await import("@umbral/content/prototype");
    expect(
      prototype.items[after.items[loot].definitionId].allowedClasses,
    ).toContain("paladin");
  } else {
    expect(
      after.enemies.filter(
        (enemy) => enemy.id === `${game.id}:risk-chest:snake`,
      ),
    ).toHaveLength(1);
  }
  expect(await api.execute(f.one.token, request, f.online)).toEqual(receipt);
  expect(await api.readGame(game.id)).toEqual(after);
});
it("conserva seis pasos de exploración y su consumo al recuperar el snapshot", async () => {
  const f = await setup();
  const game = await api.readGame(f.host.session.campaignId);
  game.enemies = [];
  await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
    JSON.stringify(game),
    game.id,
  ]);
  await api.execute(
    f.one.token,
    {
      commandId: randomUUID(),
      expectedRevision: game.revision,
      action: { type: "END_TURN" },
    },
    f.online,
  );
  const next = await api.readGame(game.id);
  expect(next).toMatchObject({
    encounterMode: "EXPLORATION",
    movementMode: "EXPLORATION",
    movementLeft: 6,
    movementSpent: 0,
    movementRoll: null,
  });
  const request = {
    commandId: randomUUID(),
    expectedRevision: next.revision,
    action: { type: "MOVE_STEP", direction: "LEFT" },
  };
  const receipt = await api.execute(f.two.token, request, f.online);
  const moved = await api.readGame(game.id);
  expect(moved).toMatchObject({
    movementLeft: 5,
    movementSpent: 1,
    movementRoll: null,
  });
  expect(await api.execute(f.two.token, request, f.online)).toEqual(receipt);
  expect(await api.readGame(game.id)).toEqual(moved);
});
it("guarda el descarte y recupera su recibo sin ejecutarlo dos veces", async () => {
  const f = await setup();
  const game = await api.readGame(f.host.session.campaignId);
  const itemId = game.players[0].inventory[1]!;
  const request = {
    commandId: randomUUID(),
    expectedRevision: game.revision,
    action: { type: "DISCARD_ITEM", itemId },
  };
  const receipt = await api.execute(f.one.token, request, f.online);
  const after = await api.readGame(game.id);
  expect(after.items[itemId]).toBeUndefined();
  expect(after.players[0].inventory[1]).toBeNull();
  expect(after.actionUsed).toBe(true);
  expect(
    after.events.filter((e) => e.kind === "DISCARD" && e.targetId === itemId),
  ).toHaveLength(1);
  expect(await api.execute(f.one.token, request, f.online)).toEqual(receipt);
  expect(await api.readGame(game.id)).toEqual(after);
}, 15_000);
it("revierte un descarte si falla el guardado y permite reintentar el mismo comando", async () => {
  const f = await setup();
  const game = await api.readGame(f.host.session.campaignId);
  const itemId = game.players[0].inventory[0]!;
  const request = {
    commandId: randomUUID(),
    expectedRevision: game.revision,
    action: { type: "DISCARD_ITEM", itemId },
  };
  await pool.query(
    `CREATE FUNCTION fail_discard_save() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF OLD.id = '${game.id}'::uuid THEN RAISE EXCEPTION 'discard_save_failure'; END IF; RETURN NEW; END $$`,
  );
  await pool.query(
    "CREATE TRIGGER fail_discard_save BEFORE UPDATE ON campaigns FOR EACH ROW EXECUTE FUNCTION fail_discard_save()",
  );
  try {
    await expect(api.execute(f.one.token, request, f.online)).rejects.toThrow(
      "discard_save_failure",
    );
    expect(await api.readGame(game.id)).toEqual(game);
    expect(
      (
        await pool.query(
          "SELECT 1 FROM command_receipts WHERE campaign_id=$1 AND command_id=$2",
          [game.id, request.commandId],
        )
      ).rowCount,
    ).toBe(0);
  } finally {
    await pool.query("DROP TRIGGER IF EXISTS fail_discard_save ON campaigns");
    await pool.query("DROP FUNCTION IF EXISTS fail_discard_save()");
  }
  const receipt = await api.execute(f.one.token, request, f.online);
  expect((await api.readGame(game.id)).items[itemId]).toBeUndefined();
  expect(await api.execute(f.one.token, request, f.online)).toEqual(receipt);
});
it("persiste el intercambio de cascos en su espacio original con bolsa llena", async () => {
  const f = await setup();
  const game = await api.readGame(f.host.session.campaignId);
  const { prototype } = await import("@umbral/content/prototype");
  const player = game.players[0];
  delete game.items[player.inventory[2]!];
  for (const id of ["helmet-old", "helmet-new"])
    game.items[id] = {
      ...prototype.items["iron-helmet"],
      id,
      definitionId: "iron-helmet",
      ownerId: player.id,
    };
  player.inventory[2] = "helmet-new";
  player.equipment.helmet = "helmet-old";
  await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
    JSON.stringify(game),
    game.id,
  ]);
  const request = {
    commandId: randomUUID(),
    expectedRevision: game.revision,
    action: { type: "EQUIP", itemId: "helmet-new" },
  };
  const receipt = await api.execute(f.one.token, request, f.online);
  const after = await api.readGame(game.id);
  expect(after.players[0].inventory).toEqual([
    player.inventory[0],
    player.inventory[1],
    "helmet-old",
    player.inventory[3],
  ]);
  expect(after.players[0].equipment.helmet).toBe("helmet-new");
  expect(receipt.events.at(-1)).toMatchObject({
    kind: "EQUIP",
    actorId: player.id,
  });
  expect(after.events.at(-1)).toMatchObject({
    kind: "EQUIP",
    actorId: player.id,
  });
  expect(after.items["helmet-old"].ownerId).toBe(player.id);
  expect(await api.execute(f.one.token, request, f.online)).toEqual(receipt);
  expect(await api.readGame(game.id)).toEqual(after);
});
it("persiste el origen de una poción y no duplica su evento al reintentar", async () => {
  const f = await setup();
  const game = await api.readGame(f.host.session.campaignId);
  const itemId = game.players[0].potions[0]!;
  const request = {
    commandId: randomUUID(),
    expectedRevision: game.revision,
    action: { type: "USE_ITEM", itemId },
  };
  const receipt = await api.execute(f.one.token, request, f.online);
  const after = await api.readGame(game.id);
  expect(receipt.events.at(-1)).toMatchObject({
    kind: "HEAL",
    actorId: f.one.playerId,
    source: "POTION",
  });
  expect(after.events.at(-1)).toMatchObject(receipt.events.at(-1)!);
  expect(after.items[itemId]).toBeUndefined();
  expect(await api.execute(f.one.token, request, f.online)).toEqual(receipt);
  expect(await api.readGame(game.id)).toEqual(after);
}, 15_000);
it("rechaza desequipar con bolsa llena sin gastar la acción y confirma al liberar espacio", async () => {
  const f = await setup();
  const game = await api.readGame(f.host.session.campaignId);
  const { prototype } = await import("@umbral/content/prototype");
  const player = game.players[0];
  game.items.helmet = {
    ...prototype.items["iron-helmet"],
    id: "helmet",
    definitionId: "iron-helmet",
    ownerId: player.id,
  };
  player.equipment.helmet = "helmet";
  game.items.filler = { ...game.items[player.inventory[0]!], id: "filler" };
  player.inventory[3] = "filler";
  await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
    JSON.stringify(game),
    game.id,
  ]);
  const before = await api.readGame(game.id);
  const request = {
    commandId: randomUUID(),
    expectedRevision: game.revision,
    action: { type: "UNEQUIP", slot: "helmet" },
  };
  await expect(
    api.execute(f.one.token, request, f.online),
  ).rejects.toMatchObject({ code: "INVENTORY_FULL" });
  expect(await api.readGame(game.id)).toEqual(before);
  expect(
    (
      await pool.query(
        "SELECT 1 FROM command_receipts WHERE campaign_id=$1 AND command_id=$2",
        [game.id, request.commandId],
      )
    ).rowCount,
  ).toBe(0);
  delete game.items[player.inventory[1]!];
  player.inventory[1] = null;
  await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
    JSON.stringify(game),
    game.id,
  ]);
  await api.execute(f.one.token, request, f.online);
  const after = await api.readGame(game.id);
  expect(after.players[0].equipment.helmet).toBeNull();
  expect(after.players[0].inventory[1]).toBe("helmet");
  expect(after.actionUsed).toBe(true);
});
it("rechaza botín de otra clase sin guardarlo ni confirmar un recibo", async () => {
  const fixture = await setup();
  const game = await api.readGame(fixture.host.session.campaignId);
  const player = game.players[0];
  delete game.items[player.inventory[0]!];
  player.inventory[0] = null;
  const { prototype } = await import("@umbral/content/prototype");
  game.chests = [
    {
      id: "class-chest",
      x: player.x,
      y: player.y,
      opened: true,
      itemDefinition: "mage-staff",
      lootId: "class-loot",
    },
  ];
  game.items["class-loot"] = {
    ...prototype.items["mage-staff"],
    id: "class-loot",
    definitionId: "mage-staff",
    ownerId: "",
  };
  await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
    JSON.stringify(game),
    game.id,
  ]);
  const before = await api.readGame(game.id);
  const request = {
    commandId: randomUUID(),
    expectedRevision: game.revision,
    action: { type: "INTERACT", targetId: "class-chest" },
  };
  await expect(
    api.execute(fixture.one.token, request, fixture.online),
  ).rejects.toMatchObject({ code: "ITEM_WRONG_CLASS" });
  expect(await api.readGame(game.id)).toEqual(before);
  expect(
    (
      await pool.query(
        "SELECT 1 FROM command_receipts WHERE campaign_id=$1 AND command_id=$2",
        [game.id, request.commandId],
      )
    ).rowCount,
  ).toBe(0);
});
it("migra equipo genérico a su clase con respaldo y conserva IDs y revisión", async () => {
  const fixture = await setup();
  const game = await api.readGame(fixture.host.session.campaignId);
  const old = JSON.parse(JSON.stringify(game));
  const receiptsBefore = (
    await pool.query(
      "SELECT command_id,result FROM command_receipts WHERE campaign_id=$1 ORDER BY command_id",
      [game.id],
    )
  ).rows;
  delete old.itemClassRulesVersion;
  const mage = old.players.find(
    (p: { classId: string }) => p.classId === "mage",
  );
  const id = mage.inventory.find(
    (itemId: string | null) => itemId && old.items[itemId].slot === "weapon",
  );
  old.items[id].definitionId = "rusty-sword";
  old.items[id].name = "Espada gastada";
  old.items[id].physicalDamage = 2;
  delete old.items[id].magicDamage;
  await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
    JSON.stringify(old),
    game.id,
  ]);
  await migrate();
  const upgraded = await api.readGame(game.id);
  expect(upgraded.items[id]).toMatchObject({
    id,
    definitionId: "mage-staff",
    ownerId: mage.id,
    name: "Bastón de mago",
    magicDamage: 2,
  });
  expect(upgraded.items[id].physicalDamage).toBeUndefined();
  expect(upgraded.players[1].inventory).toEqual(mage.inventory);
  expect(upgraded.revision).toBe(game.revision);
  expect(upgraded.itemClassRulesVersion).toBe(1);
  expect(
    (
      await pool.query(
        "SELECT command_id,result FROM command_receipts WHERE campaign_id=$1 ORDER BY command_id",
        [game.id],
      )
    ).rows,
  ).toEqual(receiptsBefore);
  expect(
    (
      await pool.query(
        "SELECT snapshot FROM campaign_save_backups WHERE campaign_id=$1 AND migration='class-items-v1'",
        [game.id],
      )
    ).rows[0].snapshot,
  ).toEqual(old);
  await migrate();
  expect(await api.readGame(game.id)).toEqual(upgraded);
  expect(
    (
      await pool.query(
        "SELECT 1 FROM campaign_save_backups WHERE campaign_id=$1 AND migration='class-items-v1'",
        [game.id],
      )
    ).rowCount,
  ).toBe(1);
});
it("migra pociones de partidas anteriores sin duplicar objetos ni recibos", async () => {
  const fixture = await setup();
  const game = await api.readGame(fixture.host.session.campaignId);
  const old = JSON.parse(JSON.stringify(game));
  delete old.potionSlotsVersion;
  for (const player of old.players) {
    player.inventory[3] = player.potions[0];
    delete player.potions;
  }
  const receipts = (
    await pool.query(
      "SELECT command_id,result FROM command_receipts WHERE campaign_id=$1 ORDER BY command_id",
      [game.id],
    )
  ).rows;
  await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
    JSON.stringify(old),
    game.id,
  ]);
  await migrate();
  const upgraded = await api.readGame(game.id);
  expect(upgraded.revision).toBe(game.revision);
  expect(upgraded.potionSlotsVersion).toBe(1);
  for (const [index, player] of upgraded.players.entries()) {
    expect(player.inventory[3]).toBeNull();
    expect(player.potions[0]).toBe(game.players[index].potions[0]);
    expect(upgraded.items[player.potions[0]!].ownerId).toBe(player.id);
  }
  expect(
    (
      await pool.query(
        "SELECT command_id,result FROM command_receipts WHERE campaign_id=$1 ORDER BY command_id",
        [game.id],
      )
    ).rows,
  ).toEqual(receipts);
  expect(
    (
      await pool.query(
        "SELECT snapshot FROM campaign_save_backups WHERE campaign_id=$1 AND migration='potion-slots-v1'",
        [game.id],
      )
    ).rows[0].snapshot,
  ).toEqual(old);
  await migrate();
  expect(await api.readGame(game.id)).toEqual(upgraded);
});
it("convierte la espada anterior del paladín en escudo sin cambiar su ID", async () => {
  const fixture = await setup();
  const game = await api.readGame(fixture.host.session.campaignId);
  const old = JSON.parse(JSON.stringify(game));
  const player = old.players[0];
  const id = player.inventory.find(
    (itemId: string | null) =>
      itemId && old.items[itemId].definitionId === "paladin-shield",
  );
  old.items[id].definitionId = "rusty-sword";
  old.items[id].name = "Espada gastada";
  delete old.paladinShieldVersion;
  const receipts = (
    await pool.query(
      "SELECT command_id,result FROM command_receipts WHERE campaign_id=$1 ORDER BY command_id",
      [game.id],
    )
  ).rows;
  await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
    JSON.stringify(old),
    game.id,
  ]);
  await migrate();
  const upgraded = await api.readGame(game.id);
  expect(upgraded.items[id]).toMatchObject({
    id,
    ownerId: player.id,
    definitionId: "paladin-shield",
    name: "Escudo de paladín",
  });
  expect(upgraded.players[0].inventory).toEqual(player.inventory);
  expect(upgraded.revision).toBe(game.revision);
  expect(
    (
      await pool.query(
        "SELECT command_id,result FROM command_receipts WHERE campaign_id=$1 ORDER BY command_id",
        [game.id],
      )
    ).rows,
  ).toEqual(receipts);
  expect(
    (
      await pool.query(
        "SELECT snapshot FROM campaign_save_backups WHERE campaign_id=$1 AND migration='paladin-shield-v1'",
        [game.id],
      )
    ).rows[0].snapshot,
  ).toEqual(old);
  await migrate();
  expect(await api.readGame(game.id)).toEqual(upgraded);
});
it("revierte la migración de pociones y su respaldo si falla el guardado", async () => {
  const fixture = await setup();
  const game = await api.readGame(fixture.host.session.campaignId);
  const old = JSON.parse(JSON.stringify(game));
  delete old.potionSlotsVersion;
  for (const player of old.players) {
    player.inventory[3] = player.potions[0];
    delete player.potions;
  }
  await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
    JSON.stringify(old),
    game.id,
  ]);
  await pool.query(
    `CREATE FUNCTION fail_potion_upgrade() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF OLD.id = '${game.id}'::uuid THEN RAISE EXCEPTION 'potion_upgrade_test_failure'; END IF; RETURN NEW; END $$`,
  );
  await pool.query(
    "CREATE TRIGGER fail_potion_upgrade BEFORE UPDATE ON campaigns FOR EACH ROW EXECUTE FUNCTION fail_potion_upgrade()",
  );
  try {
    await expect(migrate()).rejects.toThrow("potion_upgrade_test_failure");
    expect(
      (
        await pool.query("SELECT snapshot FROM campaigns WHERE id=$1", [
          game.id,
        ])
      ).rows[0].snapshot,
    ).toEqual(old);
    expect(
      (
        await pool.query(
          "SELECT 1 FROM campaign_save_backups WHERE campaign_id=$1 AND migration='potion-slots-v1'",
          [game.id],
        )
      ).rowCount,
    ).toBe(0);
  } finally {
    await pool.query("DROP TRIGGER IF EXISTS fail_potion_upgrade ON campaigns");
    await pool.query("DROP FUNCTION IF EXISTS fail_potion_upgrade()");
    await migrate();
  }
});
it("revierte la actualización y su respaldo si falla guardar la migración de objetos", async () => {
  const fixture = await setup();
  const game = await api.readGame(fixture.host.session.campaignId);
  const old = JSON.parse(JSON.stringify(game));
  delete old.itemClassRulesVersion;
  delete old.paladinShieldVersion;
  const paladinWeapon = old.players[0].inventory.find(
    (itemId: string | null) =>
      itemId && old.items[itemId].definitionId === "paladin-shield",
  );
  old.items[paladinWeapon].definitionId = "rusty-sword";
  old.items[paladinWeapon].name = "Espada gastada";
  await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
    JSON.stringify(old),
    game.id,
  ]);
  await pool.query(
    `CREATE FUNCTION fail_class_item_upgrade() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF OLD.id = '${game.id}'::uuid THEN RAISE EXCEPTION 'class_upgrade_test_failure'; END IF; RETURN NEW; END $$`,
  );
  await pool.query(
    "CREATE TRIGGER fail_class_item_upgrade BEFORE UPDATE ON campaigns FOR EACH ROW EXECUTE FUNCTION fail_class_item_upgrade()",
  );
  try {
    await expect(migrate()).rejects.toThrow("class_upgrade_test_failure");
    expect(
      (
        await pool.query("SELECT snapshot FROM campaigns WHERE id=$1", [
          game.id,
        ])
      ).rows[0].snapshot,
    ).toEqual(old);
    expect(
      (
        await pool.query(
          "SELECT 1 FROM campaign_save_backups WHERE campaign_id=$1 AND migration='class-items-v1'",
          [game.id],
        )
      ).rowCount,
    ).toBe(0);
    expect(
      (
        await pool.query(
          "SELECT 1 FROM campaign_save_backups WHERE campaign_id=$1 AND migration='paladin-shield-v1'",
          [game.id],
        )
      ).rowCount,
    ).toBe(0);
  } finally {
    await pool.query(
      "DROP TRIGGER IF EXISTS fail_class_item_upgrade ON campaigns",
    );
    await pool.query("DROP FUNCTION IF EXISTS fail_class_item_upgrade()");
    await migrate();
  }
});
it("recupera una campaña anterior sin puntos interactuables", async () => {
  const host = await api.createCampaign();
  campaigns.push(host.session.campaignId);
  const game = await api.readGame(host.session.campaignId);
  const old = JSON.parse(JSON.stringify(game));
  delete old.interactables;
  expect(validateSave(old).interactables).toEqual([]);
});
it("conserva equipo anterior al cargar ranuras nuevas", async () => {
  const fixture = await setup();
  const game = await api.readGame(fixture.host.session.campaignId);
  const old = JSON.parse(JSON.stringify(game));
  delete old.players[0].equipment.weapon;
  delete old.itemClassRulesVersion;
  delete old.players[0].equipment.boots;
  old.items["legacy:gloves"] = {
    id: "legacy:gloves",
    definitionId: "cloth-gloves",
    ownerId: old.players[0].id,
    name: "Guantes del eco",
    slot: "gloves",
    defense: 0,
    resistance: 2,
    heal: 0,
    restoreResource: 0,
  };
  old.players[0].equipment.gloves = "legacy:gloves";
  const loaded = validateSave(old);
  expect(loaded.players[0]?.equipment).toMatchObject({
    weapon: null,
    boots: null,
    gloves: "legacy:gloves",
  });
});
beforeAll(migrate);
it("conserva el modo online al guardar y recuperar, y lee guardados previos como locales", async () => {
  const online = await api.createCampaign({ mode: "ONLINE" });
  campaigns.push(online.session.campaignId);
  const game = await api.readGame(online.session.campaignId);
  expect(game.mode).toBe("ONLINE");
  expect(
    api.projectView(
      game,
      await api.authenticate(online.session.token),
      [],
      null,
    ).mode,
  ).toBe("ONLINE");
  await api.recoverCampaign(online.recoveryCode);
  expect((await api.readGame(game.id)).mode).toBe("ONLINE");

  const local = await api.createCampaign();
  campaigns.push(local.session.campaignId);
  const old = JSON.parse(
    JSON.stringify(await api.readGame(local.session.campaignId)),
  );
  delete old.mode;
  expect(validateSave(old).mode).toBe("LOCAL");
  expect((await api.readGame(local.session.campaignId)).mode).toBe("LOCAL");
  await expect(api.createCampaign({ mode: "REMOTE" })).rejects.toThrow();
  await expect(
    api.createCampaign({ mode: "ONLINE", extra: true }),
  ).rejects.toThrow();
});
afterAll(async () => {
  for (const table of [
    "campaign_save_backups",
    "player_claims",
    "class_reservations",
    "command_receipts",
    "campaign_events",
    "sessions",
    "campaign_players",
    "campaigns",
  ])
    await pool.query(
      "DELETE FROM " +
        table +
        " WHERE " +
        (table === "campaigns" ? "id" : "campaign_id") +
        "=ANY($1::uuid[])",
      [campaigns],
    );
  await pool.end();
});
async function setup(firstClass: "paladin" | "archer" = "paladin") {
  const host = await api.createCampaign();
  campaigns.push(host.session.campaignId);
  const one = (
    await api.joinCampaign({
      code: host.session.code,
      name: "Ada",
      classId: firstClass,
    })
  ).session;
  const two = (
    await api.joinCampaign({
      code: host.session.code,
      name: "Bea",
      classId: "mage",
    })
  ).session;
  const online = [one.playerId!, two.playerId!];
  // These persistence fixtures exercise combat rolls; the real map may start
  // in exploration. Face the party to start these encounters in plain sight.
  const lobby = await api.readGame(host.session.campaignId);
  expect(lobby.perceptionVersion).toBe(1);
  expect(lobby.enemies.every((enemy) => enemy.awareness)).toBe(true);
  lobby.enemies.push({
    ...lobby.enemies[0],
    id: "combat-fixture",
    awareness: { facing: "W" },
    x: lobby.players[1].x + 1,
    y: lobby.players[0].y,
  });
  await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
    JSON.stringify(lobby),
    lobby.id,
  ]);
  await api.execute(
    host.session.token,
    { commandId: randomUUID(), expectedRevision: 2, action: { type: "START" } },
    online,
  );
  return { host, one, two, online };
}
const command = (revision: number, type: string) => ({
  commandId: randomUUID(),
  expectedRevision: revision,
  action: { type },
});
describe("PostgreSQL real: integridad y recuperación", () => {
  it("reabre la victoria con el Anfitrión y preserva las sesiones en una revancha idempotente", async () => {
    const { prototype } = await import("@umbral/content/prototype");
    const { resolve } = await import("@umbral/core");
    const host = (
      await api.createCampaign({ dungeon: true, challenge: "normal" })
    ).session;
    const { campaignId, code } = host;
    campaigns.push(campaignId);
    const one = (await api.joinCampaign({ code, name: "Ana", classId: "mage" }))
      .session;
    const two = (
      await api.joinCampaign({ code, name: "Leo", classId: "warrior" })
    ).session;
    const ids = [one.playerId!, two.playerId!];
    const read = () => api.readGame(campaignId);
    await api.execute(host.token, command(2, "START"), ids);
    await expect(
      api.execute(host.token, command(3, "REMATCH"), ids),
    ).rejects.toMatchObject({ code: "WRONG_PHASE" });
    const expireFirst = async () => {
      await pool.query(
        "UPDATE campaigns SET snapshot=jsonb_set(snapshot,'{turnDeadlineAt}','1') WHERE id=$1",
        [campaignId],
      );
      await api.tickTurn(campaignId);
      expect((await read()).activePlayerId).toBe(ids[1]);
    };
    await expireFirst();
    let game = await read();
    const dice = (n: number) => (n === 20 ? 20 : 1);
    for (let i = 0; i < 9; i++) {
      game.enemies.forEach((e) => {
        e.hp = 0;
        delete e.elite;
      });
      game = resolve(
        game,
        game.activePlayerId,
        { type: "END_TURN" },
        prototype,
        dice,
      );
      for (const p of game.players) {
        if (!p.inventory.includes(null))
          game = resolve(
            game,
            p.id,
            { type: "DISCARD_ITEM", itemId: p.inventory[0]! },
            prototype,
            dice,
          );
        game = resolve(
          game,
          p.id,
          { type: "OPEN_TREASURE", potion: null },
          prototype,
          dice,
        );
        game = resolve(game, p.id, { type: "READY_ROOM" }, prototype, dice);
      }
    }
    expect(game.status).toBe("WON");
    await pool.query(
      "UPDATE campaigns SET snapshot=$1,revision=$2 WHERE id=$3",
      [JSON.stringify(game), game.revision, campaignId],
    );
    const challenge = command(game.revision, "HOST_DUEL");
    await expect(api.execute(one.token, challenge, ids)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(
      api.execute(host.token, challenge, ids.slice(1)),
    ).rejects.toMatchObject({ code: "PLAYER_OFFLINE" });
    const result = await api.execute(host.token, challenge, ids);
    const duel = await read();
    expect(duel).toMatchObject({
      status: "ACTIVE",
      dungeon: { finale: true },
      turnDeadlineAt: null,
      turnRemainingMs: 45000,
    });
    expect(duel.bossIntroUntil).toBeGreaterThan(0);
    expect(await api.execute(host.token, challenge, ids)).toEqual(result);
    duel.status = "LOST";
    duel.activePlayerId = null;
    duel.players.forEach((p) => {
      p.hp = 0;
    });
    delete duel.bossIntroUntil;
    duel.animationUntil = 0;
    duel.animationPending = true; // guardado anterior al desbloqueo del final
    await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
      JSON.stringify(duel),
      campaignId,
    ]);
    const again = command(duel.revision, "REMATCH");
    await expect(api.execute(two.token, again, ids)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    const receipt = await api.execute(host.token, again, ids);
    expect((await read()).status).toBe("LOBBY");
    await api.execute(host.token, command(receipt.revision, "START"), ids);
    expect(await api.execute(host.token, again, ids)).toEqual(receipt);
    const restarted = await read();
    expect(restarted.players.map((p) => p.id)).toEqual(ids);
    expect(restarted.status).toBe("ACTIVE");
    await expireFirst();
    await api.execute(
      two.token,
      command((await read()).revision, "ROLL_MOVEMENT"),
      ids,
    );
  });
  it("conserva la dificultad, la sorpresa y las pausas de turno y ruleta al recuperar la mesa", async () => {
    const host = (
      await api.createCampaign({ dungeon: true, challenge: "tontin" })
    ).session;
    const { campaignId, code } = host;
    campaigns.push(campaignId);
    const one = (
      await api.joinCampaign({ code, name: "Ana", classId: "archer" })
    ).session;
    const two = (await api.joinCampaign({ code, name: "Luz", classId: "mage" }))
      .session;
    const ids = [one.playerId!, two.playerId!];
    const read = () => api.readGame(campaignId);
    const play = (token: string, revision: number, type: string) =>
      api.execute(token, command(revision, type), ids);
    const clock = vi.spyOn(Date, "now").mockReturnValue(100000);
    try {
      expect((await read()).enemies).toHaveLength(2);
      await play(host.token, 2, "START");
      const started = await read();
      expect(started.enemies).toHaveLength(8);
      expect(started).toMatchObject({
        trickUntil: 106500,
        turnDeadlineAt: null,
        turnRemainingMs: 45000,
        dungeon: { challenge: "tontin" },
      });
      await expect(play(one.token, 3, "END_TURN")).rejects.toMatchObject({
        code: "ANIMATION_PLAYING",
      });
      clock.mockReturnValue(106500);
      await api.tickTurn(campaignId);
      expect((await read()).turnDeadlineAt).toBe(151500);
      clock.mockReturnValue(116500);
      await expect(play(one.token, 3, "PAUSE")).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
      const pause = command(3, "PAUSE");
      const result = await api.execute(host.token, pause, ids);
      const paused = await read();
      expect(paused).toMatchObject({
        turnRemainingMs: 35000,
        turnDeadlineAt: null,
        pausedAt: 116500,
      });
      clock.mockReturnValue(310000);
      await api.tickTurn(campaignId);
      await expect(play(one.token, 4, "END_TURN")).rejects.toMatchObject({
        code: "PAUSED",
      });
      await expect(play(two.token, 4, "RESUME")).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
      expect(await read()).toEqual(paused);
      await play(host.token, 4, "RESUME");
      expect(await api.execute(host.token, pause, ids)).toEqual(result);
      expect((await read()).turnDeadlineAt).toBe(345000);
      const target = started.enemies.find(
        (enemy) => attackPreview(started, started.players[0], enemy).valid,
      )!;
      await api.execute(
        one.token,
        {
          ...command(5, "ATTACK"),
          action: { type: "ATTACK", targetId: target.id },
        },
        ids,
      );
      const w = (await read()).wheel!;
      clock.mockReturnValue(w.startsAt + 900);
      await play(host.token, 6, "PAUSE");
      clock.mockReturnValue(w.startsAt + 60900);
      await api.tickTurn(campaignId);
      expect((await read()).wheel).toEqual(w);
      await expect(play(one.token, 7, "STOP_WHEEL")).rejects.toMatchObject({
        code: "PAUSED",
      });
      await play(host.token, 7, "RESUME");
      const live = await read();
      expect(live.wheel).toEqual({
        ...w,
        startsAt: w.startsAt + 60000,
        endsAt: w.endsAt + 60000,
      });
      expect(live.turnDeadlineAt).toBe(live.wheel!.endsAt);
      await play(one.token, 8, "STOP_WHEEL");
      expect((await read()).wheel).toBeUndefined();
    } finally {
      clock.mockRestore();
    }
  });
  it.each(["impacto", "vencimiento"])(
    "confirma la ruleta una sola vez y pasa el turno tras la animación de %s",
    async (mode) => {
      const host = await api.createCampaign({ dungeon: true });
      const { campaignId, code } = host.session;
      campaigns.push(campaignId);
      const actor = (
        await api.joinCampaign({ code, name: "Ada", classId: "archer" })
      ).session;
      const other = (
        await api.joinCampaign({ code, name: "Bea", classId: "mage" })
      ).session;
      const online = [actor.playerId!, other.playerId!];
      await api.execute(host.session.token, command(2, "START"), online);
      const game = await api.readGame(campaignId);
      const target = game.enemies.find(
        (enemy) => attackPreview(game, game.players[0], enemy).valid,
      )!;
      const attack = {
        ...command(game.revision, "ATTACK"),
        action: { type: "ATTACK", targetId: target.id },
      };
      const opened = await api.execute(actor.token, attack, online);
      const pending = await api.readGame(campaignId);
      expect(pending.wheel?.playerId).toBe(actor.playerId);
      expect(await api.execute(actor.token, attack, online)).toEqual(opened);
      expect(await api.readGame(campaignId)).toEqual(pending);
      const wheel = pending.wheel!;
      const stop = command(pending.revision, "STOP_WHEEL");
      const clock = vi.spyOn(Date, "now").mockReturnValue(wheel.startsAt - 1);
      try {
        await expect(
          api.execute(actor.token, stop, online),
        ).rejects.toMatchObject({ code: "WHEEL_EARLY" });
        expect(await api.readGame(campaignId)).toEqual(pending);
        if (mode === "impacto") {
          const toGreen = (1000 - wheel.offset + 50) % 1000;
          clock.mockReturnValue(
            wheel.startsAt + Math.round((wheel.periodMs * toGreen) / 1000),
          );
          await expect(
            api.execute(other.token, stop, online),
          ).rejects.toThrow();
          const receipt = await api.execute(actor.token, stop, online);
          expect(await api.execute(actor.token, stop, online)).toEqual(receipt);
        } else {
          clock.mockReturnValue(wheel.endsAt + 1);
          await api.tickTurn(campaignId);
        }
        const result = await api.readGame(campaignId);
        expect(result.wheel).toBeUndefined();
        expect(result.revision).toBe(pending.revision + 1);
        expect(result.actionUsed).toBe(true);
        expect(result.activePlayerId).toBe(actor.playerId);
        expect(result.animationPending).toBe(true);
        expect(
          result.events.filter(
            (e) => e.kind === "ATTACK" || e.kind === "ATTACK_MISS_ROLL",
          ),
        ).toMatchObject([
          {
            kind: mode === "impacto" ? "ATTACK" : "ATTACK_MISS_ROLL",
            actorId: actor.playerId,
          },
        ]);
        clock.mockReturnValue(result.animationUntil! - 1);
        await api.tickTurn(campaignId);
        expect(await api.readGame(campaignId)).toEqual(result);
        clock.mockReturnValue(result.animationUntil! + 1);
        await api.tickTurn(campaignId);
        const advanced = await api.readGame(campaignId);
        expect(advanced.activePlayerId).toBe(other.playerId);
        expect(advanced.actionUsed).toBe(false);
        expect(advanced.revision).toBe(result.revision + 1);
      } finally {
        clock.mockRestore();
      }
    },
  );

  it("confirma un solo auxilio autorizado y recupera su recibo sin repetir la curación", async () => {
    const host = await api.createCampaign({ dungeon: true });
    const { campaignId, code } = host.session;
    campaigns.push(campaignId);
    const actor = (
      await api.joinCampaign({ code, name: "Ada", classId: "warrior" })
    ).session;
    const target = (
      await api.joinCampaign({ code, name: "Bea", classId: "mage" })
    ).session;
    const online = [actor.playerId!, target.playerId!];
    await api.execute(host.session.token, command(2, "START"), online);
    const game = await api.readGame(campaignId);
    const fallen = game.players[1];
    Object.assign(fallen, {
      x: game.players[0].x + 1,
      y: game.players[0].y,
      hp: 0,
    });
    await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
      JSON.stringify(game),
      campaignId,
    ]);
    const request = {
      ...command(game.revision, "REVIVE"),
      action: { type: "REVIVE", targetId: fallen.id },
    };
    for (const override of [
      { actorId: actor.playerId },
      { amount: 999 },
      { x: 0, y: 0 },
    ])
      expect(
        commandSchema.safeParse({
          ...request,
          action: { ...request.action, ...override },
        }).success,
      ).toBe(false);
    await expect(
      api.execute(host.session.token, request, online),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      api.execute(target.token, request, online),
    ).rejects.toMatchObject({ code: "NOT_YOUR_TURN" });
    expect(await api.readGame(campaignId)).toEqual(game);
    const receipt = await api.execute(actor.token, request, online);
    const hp = Math.ceil(fallen.stats.maxHp * 0.3);
    expect(receipt.events).toMatchObject([
      {
        kind: "REVIVE",
        actorId: actor.playerId,
        targetId: fallen.id,
        amount: hp,
      },
    ]);
    const saved = await api.readGame(campaignId);
    expect(saved.players[1].hp).toBe(hp);
    expect(saved.players[0].battleStats?.healing).toBe(hp);
    expect(saved.actionUsed).toBe(true);
    expect(saved.activePlayerId).toBe(actor.playerId);
    expect(await api.execute(actor.token, request, [actor.playerId!])).toEqual(
      receipt,
    );
    expect(await api.readGame(campaignId)).toEqual(saved);
    const events = await pool.query(
      "SELECT 1 FROM campaign_events WHERE campaign_id=$1 AND event->>'kind'='REVIVE'",
      [campaignId],
    );
    expect(events.rowCount).toBe(1);
  });

  async function enterTreasure() {
    const host = await api.createCampaign({ dungeon: true, stage: 2 });
    campaigns.push(host.session.campaignId);
    const join = async (name: string, classId: "warrior" | "mage") =>
      (await api.joinCampaign({ code: host.session.code, name, classId }))
        .session;
    const first = await join("Ada", "warrior");
    const second = await join("Bea", "mage");
    const online = [first.playerId!, second.playerId!];
    await api.execute(host.session.token, command(2, "START"), online);
    const game = await api.readGame(host.session.campaignId);
    expect(game.dungeon).toMatchObject({ room: 1, treasure: false });
    Object.assign(game.enemies[0], {
      x: game.players[0].x + 1,
      y: game.players[0].y,
      hp: 1,
    });
    for (const enemy of game.enemies.slice(1)) enemy.hp = 0;
    game.phase = "ACTION";
    game.actionUsed = true;
    game.pendingAttack = {
      actorId: first.playerId!,
      targetId: game.enemies[0].id,
      ability: "basic",
      d20: 20,
    };
    await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
      JSON.stringify(game),
      game.id,
    ]);
    const lastHit = command(game.revision, "ROLL_ATTACK_D6");
    const result = await api.execute(first.token, lastHit, online);
    const treasure = await api.readGame(game.id);
    expect(treasure).toMatchObject({
      stage: 2,
      activePlayerId: null,
      turnDeadlineAt: null,
      turnRemainingMs: 0,
      dungeon: { room: 1, treasure: true, claimed: [], ready: [] },
    });
    expect(await api.execute(first.token, lastHit, online)).toEqual(result);
    expect(await api.readGame(game.id)).toEqual(treasure);
    return { host, game, treasure, first, second, online };
  }
  it("recupera la tirada del mimético y reserva 5500 ms de presentación antes del primer turno de Selene", async () => {
    const { host, treasure, first, second, online } = await enterTreasure();
    // Fijar el tipo de encuentro. Tanto la tirada del mimético como
    // el guardado, los recibos y el reloj se resuelven por la API real.
    treasure.roadStop = { kind: "mimic", deals: [] };
    await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
      JSON.stringify(treasure),
      treasure.id,
    ]);
    const clock = vi
      .spyOn(Date, "now")
      .mockReturnValue(treasure.animationUntil! + 1);
    try {
      const read = () => api.readGame(treasure.id);
      const open = async (token: string) =>
        api.execute(
          token,
          {
            ...command((await read()).revision, "OPEN_TREASURE"),
            action: { type: "OPEN_TREASURE", potion: null },
          },
          online,
        );
      const confirm = async () => {
        await api.execute(
          first.token,
          command((await read()).revision, "READY_ROOM"),
          online,
        );
        const ready = command((await read()).revision, "READY_ROOM");
        const receipt = await api.execute(second.token, ready, online);
        return { ready, receipt };
      };
      await open(first.token);
      const request = {
        ...command((await read()).revision, "ROAD_DEAL"),
        action: { type: "ROAD_DEAL", choice: "risk" },
      };
      const before = combatRoll.drawsD2;
      await expect(
        api.execute(host.session.token, request, online),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(
        api.execute(second.token, request, online),
      ).rejects.toMatchObject({ code: "STOP_UNAVAILABLE" });
      expect(combatRoll.drawsD2).toBe(before);
      const receipt = await api.execute(first.token, request, online);
      const applied = await read();
      expect(applied.roadStop?.deals).toMatchObject([
        { playerId: first.playerId, choice: "risk" },
      ]);
      expect(await api.execute(first.token, request, online)).toEqual(receipt);
      await expect(
        api.execute(
          first.token,
          {
            ...request,
            commandId: randomUUID(),
            expectedRevision: applied.revision,
          },
          online,
        ),
      ).rejects.toMatchObject({ code: "STOP_USED" });
      expect(await read()).toEqual(applied);
      expect(combatRoll.drawsD2).toBe(before + 1);

      await open(second.token);
      await confirm();
      const chamber = await read();
      expect(chamber.dungeon?.room).toBe(2);
      expect(chamber.roadStop).toBeUndefined();
      expect(await api.execute(first.token, request, online)).toEqual(receipt);
      expect(combatRoll.drawsD2).toBe(before + 1);
      expect(await read()).toEqual(chamber);
      chamber.enemies.forEach((e) => (e.hp = 0));
      Object.assign(chamber.enemies[0], {
        x: chamber.players[0].x + 1,
        y: chamber.players[0].y,
        hp: 1,
      });
      chamber.phase = "ACTION";
      chamber.actionUsed = true;
      chamber.pendingAttack = {
        actorId: first.playerId!,
        targetId: chamber.enemies[0].id,
        ability: "basic",
        d20: 20,
      };
      await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
        JSON.stringify(chamber),
        chamber.id,
      ]);
      await api.execute(
        first.token,
        command(chamber.revision, "ROLL_ATTACK_D6"),
        online,
      );
      const start = (await read()).animationUntil! + 1;
      clock.mockReturnValue(start);
      await open(first.token);
      await open(second.token);
      const advance = await confirm();
      const boss = await read();
      expect(boss).toMatchObject({
        bossIntroUntil: start + 5500,
        animationUntil: start + 5500,
        turnDeadlineAt: null,
        turnRemainingMs: 45_000,
        dungeon: { room: 3, treasure: false },
      });
      const roll = command(boss.revision, "ROLL_MOVEMENT");
      clock.mockReturnValue(start + 5499);
      await api.finishAnimation(host.session.token, boss.revision);
      await expect(
        api.execute(first.token, roll, online),
      ).rejects.toMatchObject({ code: "ANIMATION_PLAYING" });
      expect(await api.execute(second.token, advance.ready, online)).toEqual(
        advance.receipt,
      );
      expect(await api.tickTurn(boss.id)).toBe(false);
      expect((await read()).turnDeadlineAt).toBeNull();
      clock.mockReturnValue(start + 5500);
      expect(await api.tickTurn(boss.id)).toBe(true);
      expect((await read()).turnDeadlineAt).toBe(start + 5500 + 45_000);
      const accepted = await api.execute(first.token, roll, online);
      expect(accepted.revision).toBe(boss.revision + 1);
      expect((await read()).bossIntroUntil).toBeUndefined();
    } finally {
      clock.mockRestore();
    }
  });
  it("recupera la sala de tesoro sin reloj, equipo duplicado ni doble avance", async () => {
    const { host, game, treasure, first, second, online } =
      await enterTreasure();
    const clock = vi
      .spyOn(Date, "now")
      .mockReturnValue(treasure.animationUntil! + 60_000);
    try {
      const open = (expectedRevision: number) => ({
        commandId: randomUUID(),
        expectedRevision,
        action: { type: "OPEN_TREASURE", potion: "tonic" },
      });
      const request = open(treasure.revision);
      const initialDraws = combatRoll.drawsD3;
      await expect(
        api.execute(host.session.token, request, online),
      ).rejects.toThrow();
      expect(combatRoll.drawsD3).toBe(initialDraws);
      const gift = await api.execute(second.token, request, online);
      expect(combatRoll.drawsD3).toBe(initialDraws + 1);
      const after = await api.readGame(game.id);
      expect(after.dungeon?.claimed).toEqual([second.playerId]);
      expect(after.turnDeadlineAt).toBeNull();
      const added = Object.values(after.items).filter(
        (item) => !treasure.items[item.id],
      );
      expect(added).toHaveLength(2);
      expect(added.every((item) => item.ownerId === second.playerId)).toBe(
        true,
      );
      expect(added.find((item) => item.definitionId === "tonic")).toBeDefined();
      expect(after.items[after.players[1].equipment.chest!].gear?.set.id).toBe(
        "mage",
      );
      expect(await api.execute(second.token, request, online)).toEqual(gift);
      await expect(
        api.execute(second.token, open(after.revision), online),
      ).rejects.toMatchObject({ code: "ALREADY_CLAIMED" });
      expect(await api.readGame(game.id)).toEqual(after);
      expect(combatRoll.drawsD3).toBe(initialDraws + 1);
      await api.execute(
        second.token,
        command(after.revision, "READY_ROOM"),
        online,
      );
      await expect(
        api.execute(first.token, open(after.revision), online),
      ).rejects.toMatchObject({ code: "STALE_REVISION" });
      expect(combatRoll.drawsD3).toBe(initialDraws + 1);
      await api.execute(first.token, open(after.revision + 1), online);
      const ready = command(after.revision + 2, "READY_ROOM");
      const encounters = combatRoll.encounters;
      const advanced = await api.execute(first.token, ready, online);
      const next = await api.readGame(game.id);
      expect(next).toMatchObject({
        stage: 2,
        activePlayerId: first.playerId,
        turnRemainingMs: 45_000,
        dungeon: { room: 2, treasure: false, claimed: [], ready: [] },
      });
      expect(next.players[1].equipment).toEqual(after.players[1].equipment);
      expect(await api.execute(first.token, ready, online)).toEqual(advanced);
      expect(await api.execute(second.token, request, online)).toEqual(gift);
      expect(await api.readGame(game.id)).toEqual(next);
      expect(combatRoll.drawsD3).toBe(initialDraws + 2);
      expect(combatRoll.encounters).toBe(encounters + 1);
    } finally {
      clock.mockRestore();
    }
  });
  it.each(["smith", "mimic"] as const)(
    "acepta dos tratos personales simultáneos de %s sin repetir el cobro o la tirada",
    async (kind) => {
      const { treasure, first, second, online } = await enterTreasure();
      treasure.roadStop = { kind, deals: [] };
      await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
        JSON.stringify(treasure),
        treasure.id,
      ]);
      const clock = vi
        .spyOn(Date, "now")
        .mockReturnValue(treasure.animationUntil! + 1);
      try {
        const actors = [first, second];
        for (const [i, actor] of actors.entries())
          await api.execute(
            actor.token,
            {
              ...command(treasure.revision + i, "OPEN_TREASURE"),
              action: { type: "OPEN_TREASURE", potion: null },
            },
            online,
          );
        const deal = (revision: number) => ({
          ...command(revision, "ROAD_DEAL"),
          action: {
            type: "ROAD_DEAL",
            choice: kind === "smith" ? "chest" : "risk",
          },
        });
        const before = combatRoll.drawsD2;
        // Aunque haya sido otra persona, no se puede omitir la apertura de su cofre.
        await expect(
          api.execute(first.token, deal(treasure.revision + 1), online),
        ).rejects.toMatchObject({ code: "STALE_REVISION" });
        const requests = actors.map(() => deal(treasure.revision + 2));
        const send = () =>
          Promise.all(
            actors.map((p, i) => api.execute(p.token, requests[i], online)),
          );
        const receipts = await send();
        const saved = await api.readGame(treasure.id);
        expect(saved.roadStop?.deals).toHaveLength(2);
        expect(saved.players.map((p) => p.coins)).toEqual(
          kind === "smith" ? [1, 1] : [2, 2],
        );
        if (kind === "smith")
          for (const p of saved.players) expect(p.rune).toBe(p.equipment.chest);
        expect(await send()).toEqual(receipts);
        await expect(
          api.execute(first.token, deal(saved.revision), online),
        ).rejects.toMatchObject({ code: "STOP_USED" });
        await expect(
          api.execute(first.token, deal(treasure.revision + 1), online),
        ).rejects.toMatchObject({ code: "STALE_REVISION" });
        expect(await api.readGame(treasure.id)).toEqual(saved);
        expect(combatRoll.drawsD2 - before).toBe(kind === "mimic" ? 2 : 0);
      } finally {
        clock.mockRestore();
      }
    },
  );
  it("cierra una sola votación con votos simultáneos y devuelve los recibos al reintentar", async () => {
    const { host, treasure, first, second, online } = await enterTreasure();
    const clock = vi
      .spyOn(Date, "now")
      .mockReturnValue(treasure.animationUntil! + 60_000);
    try {
      const actors = [first, second];
      for (const [i, actor] of actors.entries())
        await api.execute(
          actor.token,
          {
            ...command(treasure.revision + i, "OPEN_TREASURE"),
            action: { type: "OPEN_TREASURE", potion: null },
          },
          online,
        );
      const revealed = await api.readGame(treasure.id);
      const vote = (revision: number) => ({
        ...command(revision, "ROAD_VOTE"),
        action: { type: "ROAD_VOTE", accept: true },
      });
      await expect(
        api.execute(host.session.token, vote(revealed.revision), online),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(
        api.execute(first.token, vote(revealed.revision - 1), online),
      ).rejects.toMatchObject({ code: "STALE_REVISION" });
      const requests = actors.map(() => vote(revealed.revision));
      const send = () =>
        Promise.all(
          actors.map((p, i) => api.execute(p.token, requests[i], online)),
        );
      const before = combatRoll.drawsD2;
      const receipts = await send();
      const events = receipts.flatMap((r) => r.events);
      expect(events.filter((e) => e.kind === "ROAD_VOTE")).toHaveLength(2);
      expect(events.filter((e) => e.kind === "ROAD_RESULT")).toHaveLength(1);
      const saved = await api.readGame(treasure.id);
      const council = saved.roadStop!.council!;
      expect(council.votes.map((v) => v.playerId).sort()).toEqual(
        [...online].sort(),
      );
      expect(council.result).toMatch(/^(passed|won|lost)$/);
      expect(await send()).toEqual(receipts);
      await expect(
        api.execute(first.token, vote(saved.revision), online),
      ).rejects.toMatchObject({ code: "ALREADY_VOTED" });
      expect(await api.readGame(treasure.id)).toEqual(saved);
      expect(combatRoll.drawsD2 - before).toBe(
        council.kind === "wager" ? 1 : 0,
      );
    } finally {
      clock.mockRestore();
    }
  });
  it("admite aperturas y confirmaciones simultáneas entre viajeros sin conceder tiradas extra ni aceptar otra sala", async () => {
    const { game, treasure, first, second, online } = await enterTreasure();
    const clock = vi
      .spyOn(Date, "now")
      .mockReturnValue(treasure.animationUntil! + 60_000);
    try {
      const initialDraws = combatRoll.drawsD3;
      const open = () => ({
        commandId: randomUUID(),
        expectedRevision: treasure.revision,
        action: { type: "OPEN_TREASURE", potion: null },
      });
      const actors = [first, second];
      const requests = actors.map(open);
      const receipts = await Promise.all(
        actors.map((p, i) => api.execute(p.token, requests[i], online)),
      );
      expect(receipts.map((r) => r.revision).sort((a, b) => a - b)).toEqual([
        treasure.revision + 1,
        treasure.revision + 2,
      ]);
      const claimed = await api.readGame(game.id);
      expect(claimed.dungeon?.claimed.slice().sort()).toEqual(
        [...online].sort(),
      );
      for (const [i, p] of actors.entries()) {
        const id = p.playerId + ":treasure:2:1";
        expect(claimed.players[i].equipment.chest).toBe(id);
        expect(claimed.items[id].ownerId).toBe(p.playerId);
        expect(
          receipts[i].events.filter((e) => e.kind === "CHEST_OPEN"),
        ).toMatchObject([{ actorId: p.playerId, targetId: id }]);
        expect(await api.execute(p.token, requests[i], online)).toEqual(
          receipts[i],
        );
      }
      const confirm = actors.map(() => command(claimed.revision, "READY_ROOM"));
      const done = await Promise.all(
        actors.map((p, i) => api.execute(p.token, confirm[i], online)),
      );
      expect(
        done.flatMap((r) => r.events).filter((e) => e.kind === "ROOM_START"),
      ).toHaveLength(1);
      const room = await api.readGame(game.id);
      expect(room.dungeon).toEqual({
        formation: 2,
        encounterSeed: expect.any(Number),
        room: 2,
        treasure: false,
        claimed: [],
        ready: [],
      });
      await expect(
        api.execute(first.token, open(), online),
      ).rejects.toMatchObject({ code: "STALE_REVISION" });
      expect(await api.readGame(game.id)).toEqual(room);
      expect(combatRoll.drawsD3).toBe(initialDraws + 2);
    } finally {
      clock.mockRestore();
    }
  });
  it("crea el santuario directamente y conserva su mapa, apariciones y percepción al comenzar", async () => {
    const host = await api.createCampaign({ stage: 2 });
    campaigns.push(host.session.campaignId);
    const lobby = await api.readGame(host.session.campaignId);
    expect(lobby).toMatchObject({
      stage: 2,
      sanctuaryVersion: 1,
      perceptionVersion: 1,
      status: "LOBBY",
      map: { width: 43, height: 51 },
    });
    expect(
      lobby.enemies.filter((e) => e.archetypeId === "selene"),
    ).toHaveLength(1);
    const online: string[] = [];
    for (const [name, classId] of [
      ["Ada", "warrior"],
      ["Bea", "mage"],
    ] as const) {
      const { session } = await api.joinCampaign({
        code: host.session.code,
        name,
        classId,
      });
      online.push(session.playerId!);
    }
    const start = command(2, "START");
    const receipt = await api.execute(host.session.token, start, online);
    const active = await api.readGame(lobby.id);
    expect(active.stage).toBe(2);
    expect(active.chests).toHaveLength(5);
    expect(active.interactables).toHaveLength(7);
    expect(active.zones).toHaveLength(1);
    expect(active.players.map(({ x, y }) => ({ x, y }))).toEqual(
      moonSanctuary.spawns.slice(0, 2),
    );
    expect(active.enemies.every((e) => !!e.awareness)).toBe(true);
    expect(await api.execute(host.session.token, start, online)).toEqual(
      receipt,
    );
    expect(await api.readGame(lobby.id)).toEqual(active);
  });

  it("rechaza el uso fuera de turno o alcance y confirma una sola poción por loto aun tras recargar", async () => {
    const host = await api.createCampaign({ stage: 2 });
    campaigns.push(host.session.campaignId);
    const join = async (name: string, classId: "mage" | "warrior") =>
      (await api.joinCampaign({ code: host.session.code, name, classId }))
        .session;
    const mage = await join("Ada", "mage");
    const ally = await join("Bea", "warrior");
    const online = [mage.playerId!, ally.playerId!];
    await api.execute(host.session.token, command(2, "START"), online);
    const before = await api.readGame(host.session.campaignId);
    const lotus = before.interactables.find(
      (i) =>
        i.kind === "lotus" &&
        Math.abs(i.x - before.players[0].x) +
          Math.abs(i.y - before.players[0].y) ===
          1,
    )!;
    const use = (targetId: string) => ({
      commandId: randomUUID(),
      expectedRevision: before.revision,
      action: { type: "INTERACT", targetId },
    });
    await expect(
      api.execute(ally.token, use(lotus.id), online),
    ).rejects.toMatchObject({ code: "NOT_YOUR_TURN" });
    await expect(
      api.execute(mage.token, use(before.zones[0].id), online),
    ).rejects.toMatchObject({ code: "OUT_OF_RANGE" });
    expect(await api.readGame(before.id)).toEqual(before);
    const request = use(lotus.id);
    const receipt = await api.execute(mage.token, request, online);
    const after = await api.readGame(before.id);
    expect(after.revision).toBe(before.revision + 1);
    expect(after.actionUsed).toBe(true);
    expect(after.interactables.find((i) => i.id === lotus.id)?.used).toBe(true);
    const added = after.players[0].potions.filter(
      (id) => id && !before.players[0].potions.includes(id),
    );
    expect(added).toHaveLength(1);
    expect(after.items[added[0]!]).toMatchObject({
      definitionId: "potion",
      ownerId: mage.playerId,
    });
    expect(after.players[1].potions).toEqual(before.players[1].potions);
    expect(await api.execute(mage.token, request, online)).toEqual(receipt);
    expect(await api.readGame(before.id)).toEqual(after);
  });

  it("reintentar el D6 recupera el mismo reflejo del guardián sin descontar más vida", async () => {
    const host = await api.createCampaign({ stage: 2 });
    campaigns.push(host.session.campaignId);
    const join = async (name: string, classId: "mage" | "warrior") =>
      (await api.joinCampaign({ code: host.session.code, name, classId }))
        .session;
    const mage = await join("Ada", "mage");
    const ally = await join("Bea", "warrior");
    const online = [mage.playerId!, ally.playerId!];
    await api.execute(host.session.token, command(2, "START"), online);
    const before = await api.readGame(host.session.campaignId);
    const hero = before.players[0];
    const guardian = before.enemies.find(
      (e) => e.archetypeId === "crystal-guardian",
    )!;
    Object.assign(guardian, {
      hp: 5,
      x: hero.x + 1,
      y: hero.y,
      awareness: {
        facing: "W",
        memory: { x: hero.x, y: hero.y, remaining: 2 },
      },
    });
    before.phase = "ACTION";
    before.actionUsed = true;
    before.movementLeft = 0;
    before.encounterMode = before.movementMode = "COMBAT";
    before.pendingAttack = {
      actorId: hero.id,
      targetId: guardian.id,
      ability: "basic",
      d20: 20,
    };
    await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
      JSON.stringify(before),
      before.id,
    ]);
    const request = command(before.revision, "ROLL_ATTACK_D6");
    const receipt = await api.execute(mage.token, request, online);
    const after = await api.readGame(before.id);
    expect(after.pendingAttack).toBeNull();
    expect(after.enemies.find((e) => e.id === guardian.id)?.hp).toBe(0);
    expect(after.players[0].hp).toBe(hero.hp - 2);
    expect(after.players[0].battleStats).toMatchObject({
      kills: 1,
      damageDealt: 5,
      damageTaken: 2,
    });
    expect(
      receipt.events.filter((e) => e.kind === "STATUS_DAMAGE"),
    ).toMatchObject([{ targetId: hero.id, amount: 2 }]);
    expect(await api.execute(mage.token, request, online)).toEqual(receipt);
    expect(await api.readGame(before.id)).toEqual(after);
  });

  it("recupera el cruce individual y confirma una sola transición y curación aunque se reintenten ambos comandos", async () => {
    const f = await setup();
    const game = await api.readGame(f.host.session.campaignId);
    expect(game.stage).toBe(1);
    const portal = game.zones.find((zone) => zone.kind === "exit")!;
    const [one, two] = game.players;
    Object.assign(one, { x: portal.x, y: portal.y, hp: one.stats.maxHp - 9 });
    Object.assign(two, {
      x: portal.x,
      y: portal.y + 1,
      hp: two.stats.maxHp - 6,
    });
    for (const item of game.interactables)
      if (item.kind === "pillar") item.used = true;
    const { prototype } = await import("@umbral/content/prototype");
    game.enemies.push({
      ...prototype.finalBoss,
      hp: 0,
      x: 0,
      y: 0,
      awareness: { facing: "W" },
    });
    await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
      JSON.stringify(game),
      game.id,
    ]);
    const cross = (expectedRevision: number) => ({
      commandId: randomUUID(),
      expectedRevision,
      action: { type: "INTERACT", targetId: portal.id },
    });
    const first = cross(game.revision);
    const a = await api.execute(f.one.token, first, f.online);
    const waiting = await api.readGame(game.id);
    expect(waiting).toMatchObject({
      stage: 1,
      status: "ACTIVE",
      activePlayerId: two.id,
    });
    expect(waiting.players[0]).toMatchObject({ crossed: true, hp: one.hp });
    expect(waiting.players[1].crossed).toBeUndefined();
    const projected = api.projectView(
      waiting,
      await api.authenticate(f.one.token),
      f.online,
      null,
    );
    expect(projected.stage).toBe(1);
    expect(projected.players[0].crossed).toBe(true);
    expect(await api.execute(f.one.token, first, f.online)).toEqual(a);
    const second = cross(waiting.revision);
    await expect(api.execute(f.one.token, second, f.online)).rejects.toThrow();
    expect(await api.readGame(game.id)).toEqual(waiting);
    const b = await api.execute(f.two.token, second, f.online);
    const arrived = await api.readGame(game.id);
    expect(arrived.chests).toHaveLength(5);
    expect(arrived.interactables).toHaveLength(7);
    expect(arrived.zones).toHaveLength(1);
    expect(arrived).toMatchObject({
      stage: 2,
      sanctuaryVersion: 1,
      status: "ACTIVE",
      revision: game.revision + 2,
    });
    expect(arrived.players.map((p) => p.hp)).toEqual([one.hp + 5, two.hp + 3]);
    expect(arrived.players.every((p) => !p.crossed)).toBe(true);
    expect(arrived.players.map(({ x, y }) => ({ x, y }))).toEqual(
      moonSanctuary.spawns.slice(0, 2),
    );
    expect(
      arrived.enemies.filter((e) => e.archetypeId === "selene"),
    ).toHaveLength(1);
    expect(arrived.items).toEqual(game.items);
    expect(await api.execute(f.one.token, first, f.online)).toEqual(a);
    expect(await api.execute(f.two.token, second, f.online)).toEqual(b);
    expect(await api.readGame(game.id)).toEqual(arrived);
  });
  it("al reintentar el cierre de ronda devuelve la esquiva y el contraataque sin volver a dañar", async () => {
    const { f, g } = await archerEncounter();
    const archer = g.players[0];
    const foe = g.enemies.find((e) => e.id === "combat-fixture")!;
    Object.assign(foe, { accuracy: 4, range: 1, archetypeId: "goblin" });
    g.enemies = [foe];
    g.activePlayerId = f.two.playerId!;
    await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
      JSON.stringify(g),
      g.id,
    ]);
    const request = command(g.revision, "END_TURN");
    const execute = () => api.execute(f.two.token, request, f.online);
    const receipt = await (async () => {
      combatRoll.d100 = 90;
      try {
        return await execute();
      } finally {
        combatRoll.d100 = 1;
      }
    })();
    const next = await api.readGame(g.id);
    for (const { events } of [receipt, next]) {
      expect(
        events.filter((e) => e.kind === "MISS" || e.kind === "COUNTER"),
      ).toMatchObject([
        {
          kind: "MISS",
          outcome: "dodge",
          actorId: foe.id,
          targetId: archer.id,
          amount: 0,
        },
        {
          kind: "COUNTER",
          actorId: archer.id,
          targetId: foe.id,
          ability: "basic",
          amount: 9,
        },
      ]);
    }
    expect(next.players[0].hp).toBe(archer.hp);
    expect(next.players[0].resource).toBe(archer.resource);
    expect(next.players[0].battleStats?.damageDealt).toBe(9);
    expect(next.enemies[0].hp).toBe(foe.hp - 9);
    expect(next.animationPending).toBe(true);
    expect(await execute()).toEqual(receipt);
    expect(await api.readGame(g.id)).toEqual(next);
  });
  it("persiste y proyecta un único pulso de veneno al reintentar END_TURN", async () => {
    const f = await setup();
    const game = await api.readGame(f.host.session.campaignId);
    const player = game.players[0];
    const snake = game.enemies.find((enemy) => enemy.id === "combat-fixture")!;
    snake.archetypeId = "snake";
    player.effects = [{ kind: "poison", remaining: 2, sourceId: snake.id }];
    await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
      JSON.stringify(game),
      game.id,
    ]);
    const restored = await api.readGame(game.id);
    expect(restored.players[0].effects).toEqual(player.effects);
    const request = command(restored.revision, "END_TURN");
    const receipt = await api.execute(f.one.token, request, f.online);
    const after = await api.readGame(game.id);
    expect(after.activePlayerId).toBe(f.two.playerId);
    expect(after.players[0]).toMatchObject({
      hp: player.hp - 2,
      effects: [{ kind: "poison", remaining: 1, sourceId: snake.id }],
      battleStats: { damageTaken: 2 },
    });
    expect(
      after.events
        .filter(
          (event) =>
            event.kind === "STATUS_DAMAGE" && event.targetId === player.id,
        )
        .map((event) => event.amount),
    ).toEqual([2]);
    expect(await api.execute(f.one.token, request, f.online)).toEqual(receipt);
    const retried = await api.readGame(game.id);
    expect(retried).toEqual(after);
    const view = api.projectView(
      retried,
      await api.authenticate(f.one.token),
      f.online,
      null,
    );
    expect(view.players[0]).toMatchObject({
      id: player.id,
      hp: after.players[0].hp,
      effects: after.players[0].effects,
    });
  });

  it("guarda una planta recolectada y recupera el recibo sin duplicar su objeto", async () => {
    const fixture = await setup();
    const game = await api.readGame(fixture.host.session.campaignId);
    game.players[0].x = -7;
    game.players[0].y = -3;
    game.players[0].potions[0] = null;
    delete game.items[`${game.players[0].id}:potion`];
    await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
      JSON.stringify(game),
      game.id,
    ]);
    const request = {
      commandId: randomUUID(),
      expectedRevision: game.revision,
      action: { type: "INTERACT", targetId: "object-1" },
    };
    const receipt = await api.execute(
      fixture.one.token,
      request,
      fixture.online,
    );
    const saved = await api.readGame(game.id);
    expect(saved.interactables[0].used).toBe(true);
    expect(saved.players[0].potions).toContain(`${game.id}:object-1:gather`);
    expect(
      await api.execute(fixture.one.token, request, fixture.online),
    ).toEqual(receipt);
    expect((await api.readGame(game.id)).revision).toBe(saved.revision);
  });
  async function fourPlayers(mode: "LOCAL" | "ONLINE") {
    const host = await api.createCampaign({
      mode,
      ...(mode === "ONLINE" ? { dungeon: true } : {}),
    });
    const { campaignId, code } = host.session;
    campaigns.push(campaignId);
    const players: Session[] = [];
    for (const classId of ["paladin", "warrior", "mage", "archer"] as const) {
      const { session } = await api.joinCampaign({
        code,
        name: classId,
        classId,
      });
      players.push(session);
    }
    expect(
      classAvailabilitySchema.parse(await api.classAvailability({ code })),
    ).toMatchObject({
      playerCount: 4,
      occupied: ["paladin", "warrior", "mage", "archer"],
      reserved: [],
    });
    return { host, campaignId, code, players };
  }
  it("permite reservar al nigromante y cierra la séptima opción al ocupar seis plazas", async () => {
    const { code, campaignId } = await fourPlayers("LOCAL");
    const request = {
      code,
      classId: "necromancer",
      reservationToken: "e".repeat(64),
    };
    await api.reserveClass(request);
    await expect(
      api.joinCampaign({ code, classId: "necromancer", name: "Otro" }),
    ).rejects.toMatchObject({ code: "CLASS_TAKEN" });
    const { session } = await api.joinCampaign({ ...request, name: "Mortis" });
    await api.joinCampaign({ code, classId: "druid", name: "Elyra" });
    const saved = await api.readGame(campaignId);
    expect(saved.players[4]).toMatchObject({
      classId: "necromancer",
      id: session.playerId,
    });
    expect((await api.classAvailability({ code })).occupied).toContain("bard");
    await expect(
      api.joinCampaign({ code, classId: "bard", name: "Acorde" }),
    ).rejects.toMatchObject({ code: "LOBBY_FULL" });
  });
  it("reserva un solo último asiento y conserva el turno al recuperar la sexta sesión", async () => {
    const { host, campaignId, code, players } = await fourPlayers("LOCAL");
    const druid = { code, classId: "druid", reservationToken: "f".repeat(64) };
    await api.reserveClass(druid);
    players.push(
      (
        await api.joinCampaign({
          ...druid,
          name: "Elyra",
        })
      ).session,
    );
    expect(await api.classAvailability({ code })).toMatchObject({
      playerCount: 5,
      occupied: ["paladin", "warrior", "mage", "archer", "druid"],
    });
    const options = [
      { code, classId: "bard", reservationToken: "c".repeat(64) },
      { code, classId: "bard", reservationToken: "d".repeat(64) },
    ];
    const attempts = await Promise.allSettled(
      options.map((o) => api.reserveClass(o)),
    );
    expect(attempts.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(attempts.find((r) => r.status === "rejected")).toMatchObject({
      reason: { code: "CLASS_TAKEN" },
    });
    const winner = options[attempts.findIndex((r) => r.status === "fulfilled")];
    await expect(
      api.joinCampaign({ code, name: "Intruso", classId: "warrior" }),
    ).rejects.toMatchObject({ code: "CLASS_TAKEN" });
    await expect(
      api.joinCampaign({ code, name: "Intruso", classId: winner.classId }),
    ).rejects.toMatchObject({ code: "CLASS_TAKEN" });
    players.push(
      (await api.joinCampaign({ ...winner, name: "Sexto" })).session,
    );
    const full = await api.readGame(campaignId);
    expect(full.players.map((p) => p.slot)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(full.players.map((p) => p.id)).toEqual(
      players.map((p) => p.playerId),
    );
    await expect(
      api.joinCampaign({ code, name: "Extra", classId: "warrior" }),
    ).rejects.toMatchObject({ code: "LOBBY_FULL" });
    expect(await api.readGame(campaignId)).toEqual(full);
    const online = players.map((p) => p.playerId!);
    const start = command(full.revision, "START");
    await expect(
      api.execute(host.session.token, start, online.slice(0, 5)),
    ).rejects.toMatchObject({ code: "PLAYER_OFFLINE" });
    const now = Date.now();
    const clock = vi.spyOn(Date, "now").mockReturnValue(now);
    try {
      await api.execute(host.session.token, start, online);
      for (const [i, p] of players.slice(0, 5).entries()) {
        const turn = await api.readGame(campaignId);
        expect(turn).toMatchObject({
          activePlayerId: p.playerId,
          turnDeadlineAt: now + 45_000,
          turnRemainingMs: 45_000,
        });
        await api.execute(p.token, command(turn.revision, "END_TURN"), online);
        expect((await api.readGame(campaignId)).activePlayerId).toBe(
          online[i + 1],
        );
      }
      const sixth = await api.readGame(campaignId);
      clock.mockReturnValue(now + 44_999);
      const restored = await api.recoverCampaign(host.recoveryCode);
      const claim = await api.reclaimPlayer(restored.session.token, online[5]);
      const replacement = await api.claimPlayer(claim.claimCode);
      expect(replacement.session.playerId).toBe(online[5]);
      await expect(api.authenticate(players[5].token)).rejects.toMatchObject({
        code: "UNAUTHORIZED",
      });
      for (const other of players.slice(0, 5)) {
        expect((await api.authenticate(other.token)).playerId).toBe(
          other.playerId,
        );
      }
      expect((await api.authenticate(replacement.session.token)).playerId).toBe(
        online[5],
      );
      expect(await api.tickTurn(campaignId)).toBe(false);
      expect(await api.readGame(campaignId)).toEqual(sixth);
      clock.mockReturnValue(now + 45_000);
      expect(await api.tickTurn(campaignId)).toBe(true);
      expect(await api.readGame(campaignId)).toMatchObject({
        round: 2,
        activePlayerId: online[0],
        turnRemainingMs: 45_000,
      });
    } finally {
      clock.mockRestore();
    }
  }, 25000);
  it("proyecta cuatro aliados adyacentes y confirma seis cofres online a la vez, sin duplicar la tirada", async () => {
    const { host, campaignId, code, players } = await fourPlayers("ONLINE");
    for (const classId of ["druid", "bard"])
      players.push(
        (await api.joinCampaign({ code, name: classId, classId })).session,
      );
    const online = players.map((p) => p.playerId!);
    const start = command(6, "START");
    const encounters = combatRoll.encounters;
    const started = await api.execute(host.session.token, start, online);
    const game = await api.readGame(campaignId);
    const auth = await api.authenticate(players[0].token);
    const difficulty = game.dungeon?.difficulty;
    expect(difficulty).toMatchObject({ players: 6, enemyHpPercent: 220 });
    const solo = gameViewSchema.parse(
      api.projectView(game, auth, [online[0]], null),
    );
    expect(solo.dungeon?.difficulty).toEqual(difficulty);
    expect(solo.dungeon?.formation).toBe(2);
    expect(solo.dungeon).not.toHaveProperty("encounterSeed");
    expect(game.dungeon?.encounterSeed).toEqual(expect.any(Number));
    expect(solo.enemies).toHaveLength(18);
    expect(new Set(solo.enemies.map((e) => e.role))).toEqual(
      new Set(["tank", "rogue", "ranged", "support"]),
    );
    expect(solo.enemies.some((e) => e.supportBonus === 1)).toBe(true);
    expect(solo.enemies[0].maxHp).toBe(game.enemies[0].maxHp);
    expect(await api.execute(host.session.token, start, [online[0]])).toEqual(
      started,
    );
    expect(await api.readGame(campaignId)).toEqual(game);
    expect(combatRoll.encounters).toBe(encounters + 1);
    const view = () =>
      gameViewSchema.parse(api.projectView(game, auth, online, null));
    [
      [1, 3],
      [1, 2],
      [0, 3],
      [1, 4],
      [2, 3],
      [2, 5],
    ].forEach(([x, y], slot) => Object.assign(game.players[slot], { x, y }));
    expect(view().players[0].passive).toMatchObject({
      kind: "paladin",
      allyIds: online.slice(1, 5),
    });
    expect(view().turnRemainingMs).toBe(45_000);
    game.players[4].x = 1;
    game.players[4].y = 5;
    Object.assign(game.enemies[0], { x: 2, y: 3, hp: 1 });
    for (const enemy of game.enemies.slice(1)) enemy.hp = 0;
    game.phase = "ACTION";
    game.actionUsed = true;
    game.pendingAttack = {
      actorId: online[0],
      targetId: game.enemies[0].id,
      ability: "basic",
      d20: 20,
    };
    await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
      JSON.stringify(game),
      game.id,
    ]);
    await api.execute(
      players[0].token,
      command(game.revision, "ROLL_ATTACK_D6"),
      online,
    );
    const treasure = await api.readGame(campaignId);
    const clock = vi
      .spyOn(Date, "now")
      .mockReturnValue(treasure.animationUntil! + 1);
    try {
      const initialDraws = combatRoll.drawsD3;
      const opens = players.map(() => ({
        ...command(treasure.revision, "OPEN_TREASURE"),
        action: { type: "OPEN_TREASURE", potion: null },
      }));
      const receipts = await Promise.all(
        players.map((p, i) => api.execute(p.token, opens[i], online)),
      );
      const claimed = await api.readGame(campaignId);
      const projected = gameViewSchema.parse(
        api.projectView(claimed, auth, online, null),
      );
      expect(projected.dungeon?.claimed.slice().sort()).toEqual(
        [...online].sort(),
      );
      for (const [slot, p] of claimed.players.entries()) {
        const id = online[slot] + ":treasure:1:1";
        expect(p.equipment.helmet).toBe(id);
        expect(claimed.items[id].ownerId).toBe(p.id);
      }
      await Promise.all(
        players.map((p) =>
          api.execute(p.token, command(claimed.revision, "READY_ROOM"), online),
        ),
      );
      const next = await api.readGame(campaignId);
      expect(next).toMatchObject({
        dungeon: { room: 2, treasure: false, difficulty },
        activePlayerId: online[0],
        turnRemainingMs: 45_000,
      });
      expect(await api.execute(players[5].token, opens[5], online)).toEqual(
        receipts[5],
      );
      expect(await api.readGame(campaignId)).toEqual(next);
      expect(combatRoll.drawsD3).toBe(initialDraws + 6);
    } finally {
      clock.mockRestore();
    }
  }, 25000);
  it("reserva y recupera a la arquera como cuarta clase", async () => {
    const host = await api.createCampaign();
    campaigns.push(host.session.campaignId);
    const code = host.session.code;
    const token = "c".repeat(64);
    await api.reserveClass({
      code,
      classId: "archer",
      reservationToken: token,
    });
    for (const [name, classId] of [
      ["Ada", "paladin"],
      ["Bruno", "warrior"],
      ["Cira", "mage"],
      ["Dara", "archer"],
    ] as const)
      await api.joinCampaign({
        code,
        name,
        classId,
        ...(classId === "archer" ? { reservationToken: token } : {}),
      });
    const saved = await api.readGame(host.session.campaignId);
    expect(saved.players).toHaveLength(4);
    expect(saved.players[3]).toMatchObject({
      classId: "archer",
      slot: 3,
      hp: 34,
      stats: { range: 3 },
    });
    expect(saved.enemies.find((enemy) => enemy.id === "goblin")).toMatchObject({
      archetypeId: "goblin",
    });
    await expect(
      api.joinCampaign({ code, name: "Otra", classId: "archer" }),
    ).rejects.toMatchObject({ code: "CLASS_TAKEN" });
  });
  it("reserva la clase al seleccionarla y rechaza una elección simultánea", async () => {
    const host = await api.createCampaign();
    campaigns.push(host.session.campaignId);
    const code = host.session.code;
    const first = "a".repeat(64),
      second = "b".repeat(64);
    const attempts = await Promise.allSettled([
      api.reserveClass({ code, classId: "paladin", reservationToken: first }),
      api.reserveClass({ code, classId: "paladin", reservationToken: second }),
    ]);
    expect(
      attempts.filter((result) => result.status === "fulfilled"),
    ).toHaveLength(1);
    expect(
      attempts.filter((result) => result.status === "rejected"),
    ).toHaveLength(1);
    const winner = attempts[0].status === "fulfilled" ? first : second;
    const loser = winner === first ? second : first;
    expect(
      (await api.classAvailability({ code, reservationToken: loser })).reserved,
    ).toEqual(["paladin"]);
    await expect(
      api.joinCampaign({
        code,
        name: "Bea",
        classId: "paladin",
        reservationToken: loser,
      }),
    ).rejects.toMatchObject({ code: "CLASS_TAKEN" });
    await api.joinCampaign({
      code,
      name: "Ada",
      classId: "paladin",
      reservationToken: winner,
    });
    expect((await api.classAvailability({ code })).occupied).toEqual([
      "paladin",
    ]);
    await expect(
      api.joinCampaign({ code, name: "Cira", classId: "paladin" }),
    ).rejects.toMatchObject({ code: "CLASS_TAKEN" });
    expect((await api.readGame(host.session.campaignId)).players).toHaveLength(
      1,
    );
  });
  it("libera una reserva y deja volver a elegir esa clase", async () => {
    const host = await api.createCampaign();
    campaigns.push(host.session.campaignId);
    const code = host.session.code;
    await api.reserveClass({
      code,
      classId: "mage",
      reservationToken: "a".repeat(64),
    });
    await api.releaseClass({ code, reservationToken: "a".repeat(64) });
    await api.reserveClass({
      code,
      classId: "mage",
      reservationToken: "b".repeat(64),
    });
    expect(
      (await api.classAvailability({ code, reservationToken: "b".repeat(64) }))
        .reserved,
    ).toEqual([]);
  });
  it("vence una selección abandonada y permite tomarla de nuevo", async () => {
    const host = await api.createCampaign();
    campaigns.push(host.session.campaignId);
    const code = host.session.code;
    await api.reserveClass({
      code,
      classId: "warrior",
      reservationToken: "a".repeat(64),
    });
    await pool.query(
      "UPDATE class_reservations SET expires_at=now()-interval '1 second' WHERE campaign_id=$1",
      [host.session.campaignId],
    );
    expect((await api.classAvailability({ code })).reserved).toEqual([]);
    await api.reserveClass({
      code,
      classId: "warrior",
      reservationToken: "b".repeat(64),
    });
    expect((await api.classAvailability({ code })).reserved).toEqual([
      "warrior",
    ]);
  });
  it("recupera una tirada confirmada antes de verificar revisión antigua", async () => {
    const f = await setup(),
      cmd = command(3, "ROLL_MOVEMENT");
    const receipt = await api.execute(f.one.token, cmd, f.online);
    const rolled = await api.readGame(f.host.session.campaignId);
    expect(rolled.animationPending).toBe(true);
    expect(rolled.animationUntil! - Date.now()).toBeGreaterThan(1500);
    await expect(
      api.execute(f.one.token, command(4, "END_TURN"), f.online),
    ).rejects.toMatchObject({ code: "ANIMATION_PLAYING" });
    const clock = vi
      .spyOn(Date, "now")
      .mockReturnValue(rolled.animationUntil! + 1);
    try {
      await api.finishAnimation(f.host.session.token, rolled.revision);
      await api.execute(f.one.token, command(4, "END_TURN"), f.online);
    } finally {
      clock.mockRestore();
    }
    const before = await api.readGame(f.host.session.campaignId);
    expect(await api.execute(f.one.token, cmd, f.online)).toEqual(receipt);
    expect(await api.readGame(f.host.session.campaignId)).toEqual(before);
    expect(
      (
        await pool.query(
          "SELECT count(*) FROM command_receipts WHERE command_id=$1",
          [cmd.commandId],
        )
      ).rows[0].count,
    ).toBe("1");
  });
  it("rechaza reutilizar un ID con otra intención", async () => {
    const f = await setup(),
      cmd = command(3, "ROLL_MOVEMENT");
    await api.execute(f.one.token, cmd, f.online);
    await expect(
      api.execute(
        f.one.token,
        { ...cmd, action: { type: "END_TURN" } },
        f.online,
      ),
    ).rejects.toMatchObject({ code: "COMMAND_REUSED" });
  });
  it("serializa dos operaciones concurrentes con la misma revisión", async () => {
    const f = await setup();
    const results = await Promise.allSettled([
      api.execute(f.one.token, command(3, "ROLL_MOVEMENT"), f.online),
      api.execute(f.one.token, command(3, "END_TURN"), f.online),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
    expect((await api.readGame(f.host.session.campaignId)).revision).toBe(4);
  });
  it("rechaza suplantación y pantalla compartida, pero permite actuar al jugador activo con el resto desconectado", async () => {
    const f = await setup();
    await expect(
      api.execute(f.two.token, command(3, "ROLL_MOVEMENT"), f.online),
    ).rejects.toMatchObject({ code: "NOT_YOUR_TURN" });
    await expect(
      api.execute(f.host.session.token, command(3, "ROLL_MOVEMENT"), f.online),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await api.execute(f.one.token, command(3, "ROLL_MOVEMENT"), []);
    expect((await api.readGame(f.host.session.campaignId)).revision).toBe(4);
  });
  it("recupera la campaña y el personaje sin alterar ítems ni repetir tiradas", async () => {
    const f = await setup();
    await api.execute(f.one.token, command(3, "ROLL_MOVEMENT"), f.online);
    const before = await api.readGame(f.host.session.campaignId);
    const recovered = await api.recoverCampaign(f.host.recoveryCode);
    expect(recovered.session.campaignId).toBe(before.id);
    const claim = await api.reclaimPlayer(
      recovered.session.token,
      f.one.playerId!,
    );
    const control = await api.claimPlayer(claim.claimCode);
    expect(control.session.playerId).toBe(f.one.playerId);
    await expect(api.authenticate(f.one.token)).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    await expect(api.claimPlayer(claim.claimCode)).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    expect(await api.readGame(before.id)).toEqual(before);
  });
  it("mantiene inventario y equipo en una lectura desde PostgreSQL", async () => {
    const f = await setup();
    await api.execute(
      f.one.token,
      {
        commandId: randomUUID(),
        expectedRevision: 3,
        action: { type: "EQUIP", itemId: f.one.playerId + ":travel-boots" },
      },
      f.online,
    );
    const game = await api.readGame(f.host.session.campaignId);
    expect(game.players[0].inventory).toHaveLength(4);
    expect(game.players[0].equipment.boots).toBe(
      f.one.playerId + ":travel-boots",
    );
    expect(game.players[0].inventory.filter(Boolean)).toHaveLength(2);
  });
  it("revierte estado, eventos y recibo si falla el guardado; permite conciliar el mismo comando", async () => {
    const f = await setup(),
      cmd = command(3, "ROLL_MOVEMENT"),
      before = await api.readGame(f.host.session.campaignId);
    await pool.query(
      "CREATE FUNCTION fail_demo_test() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.id='" +
        before.id +
        "'::uuid THEN RAISE EXCEPTION 'simulated disk failure'; END IF; RETURN NEW; END $$",
    );
    await pool.query(
      "CREATE TRIGGER fail_demo_test BEFORE UPDATE ON campaigns FOR EACH ROW EXECUTE FUNCTION fail_demo_test()",
    );
    try {
      await expect(api.execute(f.one.token, cmd, f.online)).rejects.toThrow(
        "simulated disk failure",
      );
      expect(await api.readGame(before.id)).toEqual(before);
      expect(
        (
          await pool.query(
            "SELECT count(*) FROM command_receipts WHERE command_id=$1",
            [cmd.commandId],
          )
        ).rows[0].count,
      ).toBe("0");
    } finally {
      await pool.query("DROP TRIGGER fail_demo_test ON campaigns");
      await pool.query("DROP FUNCTION fail_demo_test()");
    }
    const receipt = await api.execute(f.one.token, cmd, f.online);
    expect(receipt.revision).toBe(4);
    expect(await api.execute(f.one.token, cmd, f.online)).toEqual(receipt);
  });
  it("no expone credenciales o código privado en la proyección pública", async () => {
    const f = await setup(),
      view = api.projectView(
        await api.readGame(f.host.session.campaignId),
        await api.authenticate(f.one.token),
        f.online,
        null,
      );
    const json = JSON.stringify(view);
    for (const secret of [
      f.host.recoveryCode,
      f.host.session.token,
      f.one.token,
    ])
      expect(json).not.toContain(secret);
  });
});

it("reintentar la protección del paladín conserva costo, área y duración", async () => {
  const f = await setup();
  const g = await api.readGame(f.host.session.campaignId);
  g.players[1].x = g.players[0].x + 1;
  g.players[1].y = g.players[0].y;
  await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
    JSON.stringify(g),
    g.id,
  ]);
  const request = {
    commandId: randomUUID(),
    expectedRevision: g.revision,
    action: { type: "CAST_PALADIN", ability: "special" },
  };
  const receipt = await api.execute(f.one.token, request, f.online);
  const after = await api.readGame(g.id);
  expect(after.players[0].resource).toBe(0);
  expect(after.players.map((p) => p.consecratedBuff?.percent)).toEqual([
    75, 25,
  ]);
  expect(after.animationPending).toBe(true);
  expect(after.pendingAttack).toBeFalsy();
  expect(await api.execute(f.one.token, request, f.online)).toEqual(receipt);
  expect(await api.readGame(g.id)).toEqual(after);
});

async function archerEncounter() {
  const f = await setup("archer");
  const g = await api.readGame(f.host.session.campaignId);
  const enemy = g.enemies.find((e) => e.id === "combat-fixture")!;
  Object.assign(enemy, {
    awareness: { facing: "W" },
    x: g.players[0].x + 1,
    y: g.players[0].y,
    defense: 0,
    hp: 100,
    maxHp: 100,
  });
  await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
    JSON.stringify(g),
    g.id,
  ]);
  return { f, g };
}
it("recupera una apertura por sorpresa sin repetir tiradas, daño ni alarma", async () => {
  const { f, g } = await archerEncounter();
  const enemy = g.enemies.find((e) => e.id === "combat-fixture")!;
  const hero = g.players[0];
  enemy.awareness = { facing: "E" };
  g.enemies = [enemy];
  g.players[1].x = hero.x - 2;
  g.encounterMode = g.movementMode = "EXPLORATION";
  g.movementLeft = 6;
  await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
    JSON.stringify(g),
    g.id,
  ]);
  const auth = await api.authenticate(f.one.token);
  const view = (game: typeof g) => api.projectView(game, auth, f.online, null);
  expect(view(await api.readGame(g.id)).stealth).toBe(true);
  const request = {
    commandId: randomUUID(),
    expectedRevision: g.revision,
    action: { type: "ATTACK", ability: "basic", targetId: enemy.id },
  };
  const receipt = await api.execute(f.one.token, request, f.online);
  const next = await api.readGame(g.id);
  expect(next.revision).toBe(g.revision + 1);
  expect(next.pendingAttack).toBeNull();
  expect(next.actionUsed).toBe(true);
  const hits = receipt.events.filter((e) => e.kind.startsWith("ATTACK"));
  expect(hits.map((e) => e.kind)).toEqual(["ATTACK_D20", "ATTACK"]);
  for (const event of hits) {
    expect(event).toMatchObject({
      actorId: hero.id,
      targetId: enemy.id,
      outcome: "critical",
      surprise: true,
    });
    expect(event.dice).toHaveLength(1);
  }
  expect(hits[0].dice).toEqual(hits[1].dice);
  expect(next.enemies[0].hp).toBe(enemy.hp - hits[1].amount!);
  expect(next.enemies[0].awareness?.memory).toMatchObject({
    x: hero.x,
    y: hero.y,
    remaining: 2,
  });
  expect(view(next).stealth).toBe(false);
  expect(view(next).enemies[0]).not.toHaveProperty("awareness");
  expect(view(next).enemies[0].vision).not.toHaveProperty("memory");
  expect(await api.execute(f.one.token, request, f.online)).toEqual(receipt);
  expect(await api.readGame(g.id)).toEqual(next);
  const clock = vi.spyOn(Date, "now").mockReturnValue(next.animationUntil! + 1);
  try {
    await api.finishAnimation(f.host.session.token, next.revision);
    const restored = await api.readGame(g.id);
    await expect(
      api.execute(
        f.one.token,
        command(restored.revision, "ROLL_ATTACK_D6"),
        f.online,
      ),
    ).rejects.toMatchObject({ code: "NO_ATTACK_PENDING" });
    expect(await api.execute(f.one.token, request, f.online)).toEqual(receipt);
    expect(await api.readGame(g.id)).toEqual(restored);
  } finally {
    clock.mockRestore();
  }
});

it("confirma una única pieza por nivel y conserva el recibo después de recargar y vencer el turno", async () => {
  const { f, g } = await archerEncounter();
  const enemy = g.enemies.find((e) => e.id === "combat-fixture")!;
  Object.assign(enemy, { archetypeId: "goblin", hp: 1 });
  const hero = g.players[0];
  hero.progress = { xp: 25, talents: [] };
  delete hero.claimedGearLevel;
  g.phase = "ACTION";
  g.actionUsed = true;
  g.pendingAttack = {
    actorId: hero.id,
    ability: "basic",
    targetId: enemy.id,
    d20: 20,
  };
  await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
    JSON.stringify(g),
    g.id,
  ]);
  await api.execute(
    f.one.token,
    command(g.revision, "ROLL_ATTACK_D6"),
    f.online,
  );
  const leveled = await api.readGame(g.id);
  const clock = vi
    .spyOn(Date, "now")
    .mockReturnValue(leveled.animationUntil! + 1);
  try {
    await api.finishAnimation(f.host.session.token, leveled.revision);
    const before = await api.readGame(g.id);
    const auth = await api.authenticate(f.one.token);
    const reward = api.projectView(before, auth, f.online, null).players[0]
      .gearReward;
    expect(reward).toMatchObject({
      level: 2,
      gear: { rarity: "rare", set: { id: "archer" } },
    });
    const request = {
      commandId: randomUUID(),
      expectedRevision: before.revision,
      action: { type: "CLAIM_GEAR", level: 2 },
    };
    await expect(
      api.execute(f.two.token, request, f.online),
    ).rejects.toMatchObject({ code: "NOT_YOUR_TURN" });
    await expect(
      api.execute(f.host.session.token, request, f.online),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(await api.readGame(g.id)).toEqual(before);
    clock.mockReturnValue(before.turnDeadlineAt! - 1);
    const receipt = await api.execute(f.one.token, request, f.online);
    const after = await api.readGame(g.id);
    expect(after).toMatchObject({
      revision: before.revision + 1,
      actionUsed: true,
      turnDeadlineAt: before.turnDeadlineAt,
      turnRemainingMs: 1,
    });
    expect(after.players[0].claimedGearLevel).toBe(2);
    const ids = Object.keys(after.items).filter(
      (id) => !Object.hasOwn(before.items, id),
    );
    expect(ids).toHaveLength(1);
    expect(after.players[0].inventory).toContain(ids[0]);
    expect(after.items[ids[0]]).toMatchObject({
      ownerId: hero.id,
      slot: "helmet",
      name: reward!.name,
      gear: reward!.gear,
    });
    expect(
      api.projectView(after, auth, f.online, null).players[0].gearReward,
    ).toBeUndefined();
    await expect(
      api.execute(
        f.one.token,
        {
          ...request,
          commandId: randomUUID(),
          expectedRevision: after.revision,
        },
        f.online,
      ),
    ).rejects.toThrow();
    clock.mockReturnValue(before.turnDeadlineAt! + 1);
    expect(await api.execute(f.one.token, request, f.online)).toEqual(receipt);
    expect(await api.readGame(g.id)).toEqual(after);
  } finally {
    clock.mockRestore();
  }
});

it("recupera experiencia y talento en PostgreSQL sin duplicar el premio ni el gasto al reintentar", async () => {
  const { f, g } = await archerEncounter();
  const enemy = g.enemies.find((e) => e.id === "combat-fixture")!;
  Object.assign(enemy, { archetypeId: "goblin", hp: 1 });
  for (const p of g.players) p.progress = { xp: 25, talents: [] };
  const actorId = g.players[0].id;
  g.phase = "ACTION";
  g.actionUsed = true;
  g.pendingAttack = { actorId, ability: "basic", targetId: enemy.id, d20: 20 };
  await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
    JSON.stringify(g),
    g.id,
  ]);
  const d6 = command(g.revision, "ROLL_ATTACK_D6");
  const damage = await api.execute(f.one.token, d6, f.online);
  const leveled = await api.readGame(g.id);
  expect(leveled.players.map((p) => p.progress?.xp)).toEqual([50, 50]);
  expect(damage.events.filter((e) => e.kind === "XP_GAINED")).toHaveLength(1);
  expect(damage.events.filter((e) => e.kind === "LEVEL_UP")).toHaveLength(2);
  const clock = vi
    .spyOn(Date, "now")
    .mockReturnValue(leveled.animationUntil! + 1);
  try {
    await api.finishAnimation(f.host.session.token, leveled.revision);
    const before = await api.readGame(g.id);
    expect(before.turnDeadlineAt).toBeGreaterThan(Date.now());
    const deadline = before.turnDeadlineAt!;
    clock.mockReturnValue(deadline - 1);
    const talentId = talentTrees.archer[0].nodes[0].id;
    const learn = {
      commandId: randomUUID(),
      expectedRevision: before.revision,
      action: { type: "LEARN_TALENT", talentId },
    };
    await expect(
      api.execute(f.two.token, learn, f.online),
    ).rejects.toMatchObject({ code: "NOT_YOUR_TURN" });
    await expect(
      api.execute(f.host.session.token, learn, f.online),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(await api.readGame(g.id)).toEqual(before);
    const learned = await api.execute(f.one.token, learn, f.online);
    expect(
      learned.events.filter((e) => e.kind === "TALENT_LEARNED"),
    ).toHaveLength(1);
    const after = await api.readGame(g.id);
    expect(after.revision).toBe(before.revision + 1);
    expect(after).toMatchObject({
      activePlayerId: actorId,
      actionUsed: true,
      animationPending: false,
      turnDeadlineAt: deadline,
      turnRemainingMs: 1,
    });
    expect(after.players.map((p) => p.progress)).toEqual([
      { xp: 50, talents: [talentId] },
      { xp: 50, talents: [] },
    ]);
    const view = api.projectView(
      after,
      await api.authenticate(f.one.token),
      f.online,
      null,
    );
    expect(view.players[0].progress).toEqual({
      level: 2,
      points: 0,
      xp: 50,
      talents: [talentId],
    });
    expect(view.players[1].progress).toEqual({
      level: 2,
      points: 1,
      xp: 50,
      talents: [],
    });
    clock.mockReturnValue(deadline);
    expect(await api.execute(f.one.token, d6, f.online)).toEqual(damage);
    expect(await api.execute(f.one.token, learn, f.online)).toEqual(learned);
    expect(await api.readGame(g.id)).toEqual(after);
    await expect(
      api.execute(
        f.one.token,
        {
          ...learn,
          commandId: randomUUID(),
          expectedRevision: after.revision,
        },
        f.online,
      ),
    ).rejects.toMatchObject({ code: "TURN_EXPIRED" });
    const expired = await api.readGame(g.id);
    expect(expired.activePlayerId).toBe(f.two.playerId);
    expect(expired.players[0].progress).toEqual(after.players[0].progress);
  } finally {
    clock.mockRestore();
  }
});
it("recupera la trayectoria de la ulti entre D20 y D6 y no repite impactos al reintentar", async () => {
  const { f, g } = await archerEncounter();
  const archer = g.players[0];
  archer.resource = 300;
  const near = g.enemies.find((e) => e.id === "combat-fixture")!;
  near.hp = near.maxHp = 500;
  const far = { ...near, id: "second-fixture", x: near.x + 1 };
  g.enemies.push(far);
  await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
    JSON.stringify(g),
    g.id,
  ]);
  const d20 = {
    commandId: randomUUID(),
    expectedRevision: g.revision,
    action: { type: "ATTACK", targetId: far.id, ability: "ultimate" },
  };
  const aimReceipt = await api.execute(f.one.token, d20, f.online);
  const rolled = await api.readGame(g.id);
  const ids = [far.id, near.id];
  expect(rolled.pendingAttack).toMatchObject({
    actorId: archer.id,
    ability: "ultimate",
    targetId: far.id,
    targetIds: ids,
  });
  expect(rolled.pendingAttack?.path?.slice(0, 2)).toEqual(
    [near, far].map(({ x, y }) => ({ x, y })),
  );
  expect(rolled.players[0].resource).toBe(0);
  const memory = { x: archer.x, y: archer.y, remaining: 2 };
  expect(rolled.enemies).toEqual(
    g.enemies.map((enemy) =>
      ids.includes(enemy.id)
        ? { ...enemy, awareness: { facing: "W", memory } }
        : enemy,
    ),
  );
  const clock = vi
    .spyOn(Date, "now")
    .mockReturnValue(rolled.animationUntil! + 1);
  try {
    await api.finishAnimation(f.host.session.token, rolled.revision);
    const restored = await api.readGame(g.id);
    expect(restored.pendingAttack).toEqual(rolled.pendingAttack);
    expect(restored.enemies).toEqual(rolled.enemies);
    const d6 = command(restored.revision, "ROLL_ATTACK_D6");
    const damageReceipt = await api.execute(f.one.token, d6, f.online);
    const after = await api.readGame(g.id);
    expect(after.pendingAttack).toBeNull();
    expect(after.events.filter((e) => e.kind === "ATTACK_D6")).toHaveLength(1);
    const hits = after.events.filter((e) => e.kind === "ATTACK");
    expect(hits.map((e) => e.targetId)).toEqual(ids);
    expect(hits[0].path).toEqual(rolled.pendingAttack?.path);
    for (const hit of hits) {
      expect(hit.amount).toBeGreaterThan(0);
      expect(after.enemies.find((e) => e.id === hit.targetId)).toMatchObject({
        hp: near.hp - hit.amount!,
        effects: [{ kind: "bleed", sourceId: archer.id, remaining: 2 }],
      });
    }
    expect(await api.execute(f.one.token, d20, f.online)).toEqual(aimReceipt);
    expect(await api.execute(f.one.token, d6, f.online)).toEqual(damageReceipt);
    expect(await api.readGame(g.id)).toEqual(after);
  } finally {
    clock.mockRestore();
  }
});
it("reintento de especial no vuelve a consumir recurso", async () => {
  const { f, g } = await archerEncounter();
  const cmd = {
    commandId: randomUUID(),
    expectedRevision: g.revision,
    action: { type: "ATTACK", targetId: "combat-fixture", ability: "special" },
  };
  const receipt = await api.execute(f.one.token, cmd, f.online);
  const after = await api.readGame(g.id);
  expect(after.players[0].resource).toBe(0);
  expect(await api.execute(f.one.token, cmd, f.online)).toEqual(receipt);
  expect(await api.readGame(g.id)).toEqual(after);
  const clock = vi
    .spyOn(Date, "now")
    .mockReturnValue(after.animationUntil! + 1);
  try {
    await api.finishAnimation(f.host.session.token, after.revision);
    const d6 = command(after.revision, "ROLL_ATTACK_D6");
    const damageReceipt = await api.execute(f.one.token, d6, f.online);
    const damaged = await api.readGame(g.id);
    expect(damaged.pendingAttack).toBeNull();
    expect(
      damaged.enemies.find((e) => e.id === "combat-fixture")?.effects,
    ).toEqual([{ kind: "mark", remaining: 2, sourceId: g.players[0].id }]);
    expect(await api.execute(f.one.token, d6, f.online)).toEqual(damageReceipt);
    expect(await api.readGame(g.id)).toEqual(damaged);
  } finally {
    clock.mockRestore();
  }
});
it("migra guardado anterior conservando identidad, turno y respaldo", async () => {
  const f = await setup();
  const g = await api.readGame(f.host.session.campaignId);
  const old = JSON.parse(JSON.stringify(g));
  old.saveSchemaVersion = 1;
  delete old.perceptionVersion;
  for (const enemy of old.enemies) delete enemy.awareness;
  old.rulesVersion = "0.4-demo";
  old.contentVersion = "prototype-content-0.1.0";
  old.map = { width: 10, height: 10, walls: old.map.walls };
  old.enemies = old.enemies.filter(
    (enemy: { id: string }) => enemy.id !== "goblin",
  );
  for (const p of old.players) {
    delete p.resource;
    delete p.stats.damageMultiplier;
  }
  for (const item of Object.values(old.items) as Record<string, unknown>[])
    delete item.restoreResource;
  await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
    JSON.stringify(old),
    g.id,
  ]);
  const { readFile } = await import("node:fs/promises");
  const sql = await readFile(
    "apps/server/migrations/0003-class-resources.sql",
    "utf8",
  );
  await pool.query(sql);
  const mapSql = await readFile(
    "apps/server/migrations/0004-explorable-courtyard.sql",
    "utf8",
  );
  await pool.query(mapSql);
  const next = await api.readGame(g.id);
  expect(next.revision).toBe(g.revision);
  expect(next.activePlayerId).toBe(g.activePlayerId);
  expect(next.players[0].inventory).toEqual(g.players[0].inventory);
  expect(next.players[0].resource).toBe(100);
  expect(next.map).toMatchObject({
    minX: -21,
    minY: -21,
    width: 58,
    height: 70,
  });
  expect(next.enemies.some((enemy) => enemy.id === "goblin")).toBe(true);
  expect(
    (
      await pool.query(
        "SELECT snapshot FROM campaign_save_backups WHERE campaign_id=$1",
        [g.id],
      )
    ).rows[0].snapshot,
  ).toEqual(old);
  await pool.query(sql);
  await pool.query(mapSql);
  expect(await api.readGame(g.id)).toEqual(next);
});

it("recupera posiciones con coordenadas negativas del mapa ampliado", async () => {
  const f = await setup();
  const game = await api.readGame(f.host.session.campaignId);
  game.players[0].x = -1;
  game.players[0].y = 8;
  await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
    JSON.stringify(game),
    game.id,
  ]);
  const recovered = await api.readGame(game.id);
  expect(recovered.players[0]).toMatchObject({ x: -1, y: 8 });
  expect(recovered.revision).toBe(game.revision);
});

it("espera el GIF y acepta la confirmación autorizada de la mesa", async () => {
  const { f, g } = await archerEncounter();
  const cmd = {
    commandId: randomUUID(),
    expectedRevision: g.revision,
    action: { type: "ATTACK", targetId: "combat-fixture", ability: "special" },
  };
  const receipt = await api.execute(f.one.token, cmd, f.online);
  const after = await api.readGame(g.id);
  expect(after.animationPending).toBe(true);
  expect(after.pendingAttack?.ability).toBe("special");
  expect(after.animationUntil! - Date.now()).toBeGreaterThan(2500);
  const end = command(after.revision, "END_TURN");
  await expect(api.execute(f.one.token, end, f.online)).rejects.toMatchObject({
    code: "ANIMATION_PLAYING",
  });
  expect(await api.execute(f.one.token, cmd, f.online)).toEqual(receipt);
  await expect(
    api.finishAnimation(f.one.token, after.revision),
  ).rejects.toMatchObject({ code: "FORBIDDEN" });
  await api.finishAnimation(f.host.session.token, after.revision - 1);
  expect((await api.readGame(g.id)).animationPending).toBe(true);
  const clock = vi
    .spyOn(Date, "now")
    .mockReturnValue(after.animationUntil! + 1);
  try {
    await expect(api.execute(f.one.token, end, f.online)).rejects.toMatchObject(
      { code: "ATTACK_PENDING" },
    );
    await api.finishAnimation(f.host.session.token, after.revision);
    await api.finishAnimation(f.host.session.token, after.revision);
    const d6 = await api.execute(
      f.one.token,
      command(after.revision, "ROLL_ATTACK_D6"),
      f.online,
    );
    const damage = await api.readGame(g.id);
    expect(damage.pendingAttack).toBeNull();
    expect(damage.events.slice(-2).map((event) => event.kind)).toEqual([
      "ATTACK_D6",
      "ATTACK",
    ]);
    expect(damage.animationPending).toBe(true);
    expect(d6.revision).toBe(damage.revision);
    clock.mockReturnValue(damage.animationUntil! + 1);
    await api.finishAnimation(f.host.session.token, damage.revision);
    await api.execute(
      f.one.token,
      command(damage.revision, "END_TURN"),
      f.online,
    );
    expect((await api.readGame(g.id)).activePlayerId).toBe(f.two.playerId);
  } finally {
    clock.mockRestore();
  }
});
it("una confirmación anticipada no salta el tiempo mínimo del GIF", async () => {
  const f = await setup();
  await api.execute(f.one.token, command(3, "ROLL_MOVEMENT"), f.online);
  const rolled = await api.readGame(f.host.session.campaignId);
  const clock = vi
    .spyOn(Date, "now")
    .mockReturnValue(rolled.animationUntil! + 1);
  try {
    await api.finishAnimation(f.host.session.token, rolled.revision);
    await api.execute(
      f.one.token,
      {
        commandId: randomUUID(),
        expectedRevision: 4,
        action: { type: "MOVE_STEP", direction: "UP" },
      },
      f.online,
    );
  } finally {
    clock.mockRestore();
  }
  const g = await api.readGame(f.host.session.campaignId);
  await api.finishAnimation(f.host.session.token, g.revision);
  await expect(
    api.execute(f.one.token, command(g.revision, "FINISH_MOVEMENT"), f.online),
  ).rejects.toMatchObject({ code: "ANIMATION_PLAYING" });
  expect((await api.readGame(g.id)).phase).toBe("MOVEMENT");
});

it("conserva la espera si falla guardar el fin visual y permite reintentar", async () => {
  const f = await setup();
  await api.execute(f.one.token, command(3, "ROLL_MOVEMENT"), f.online);
  const rolled = await api.readGame(f.host.session.campaignId);
  const cmd = {
    commandId: randomUUID(),
    expectedRevision: 4,
    action: { type: "MOVE_STEP", direction: "UP" },
  };
  const clock = vi
    .spyOn(Date, "now")
    .mockReturnValue(rolled.animationUntil! + 1);
  let receipt: Awaited<ReturnType<typeof api.execute>>;
  try {
    await api.finishAnimation(f.host.session.token, rolled.revision);
    receipt = await api.execute(f.one.token, cmd, f.online);
  } finally {
    clock.mockRestore();
  }
  const g = await api.readGame(f.host.session.campaignId);
  await pool.query(
    "CREATE FUNCTION fail_animation_test() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.id='" +
      g.id +
      "'::uuid THEN RAISE EXCEPTION 'animation save failure'; END IF; RETURN NEW; END $$",
  );
  await pool.query(
    "CREATE TRIGGER fail_animation_test BEFORE UPDATE ON campaigns FOR EACH ROW EXECUTE FUNCTION fail_animation_test()",
  );
  try {
    await expect(
      api.finishAnimation(f.host.session.token, g.revision),
    ).rejects.toThrow("animation save failure");
    expect(await api.readGame(g.id)).toEqual(g);
    expect(await api.execute(f.one.token, cmd, f.online)).toEqual(receipt);
  } finally {
    await pool.query("DROP TRIGGER fail_animation_test ON campaigns");
    await pool.query("DROP FUNCTION fail_animation_test()");
  }
  await api.finishAnimation(f.host.session.token, g.revision);
  const after = await api.readGame(g.id);
  expect(after.animationPending).toBe(false);
  expect(after.revision).toBe(g.revision);
  expect(after.events).toEqual(g.events);
  expect(after.players).toEqual(g.players);
});

it("vence el turno desconectado y conserva el recibo previo", async () => {
  const f = await setup();
  const start = await api.readGame(f.host.session.campaignId);
  const prior = command(start.revision, "FINISH_MOVEMENT");
  const receipt = await api.execute(f.one.token, prior, []);
  const before = await api.readGame(start.id);
  const clock = vi
    .spyOn(Date, "now")
    .mockReturnValue(before.turnDeadlineAt! + 1);
  try {
    const late = command(before.revision, "END_TURN");
    await expect(api.execute(f.one.token, late, [])).rejects.toMatchObject({
      code: "TURN_EXPIRED",
    });
    const after = await api.readGame(start.id);
    expect(after.activePlayerId).toBe(f.two.playerId);
    expect(after.revision).toBe(before.revision + 1);
    expect(after.turnDeadlineAt).toBe(before.turnDeadlineAt! + 45_001);
    expect(await api.execute(f.one.token, prior, [])).toEqual(receipt);
    await api.tickTurn(start.id);
    expect(await api.readGame(start.id)).toEqual(after);
    const system = await pool.query(
      "SELECT result FROM command_receipts WHERE campaign_id=$1 AND actor_id='SYSTEM'",
      [start.id],
    );
    expect(system.rowCount).toBe(1);
    const { receiptSchema } = await import("@umbral/protocol");
    expect(receiptSchema.safeParse(system.rows[0].result).success).toBe(true);
  } finally {
    clock.mockRestore();
  }
});

it("pausa los segundos útiles durante la animación y reanuda sin confirmación de mesa", async () => {
  const f = await setup();
  const start = await api.readGame(f.host.session.campaignId);
  await api.execute(
    f.one.token,
    command(start.revision, "ROLL_MOVEMENT"),
    f.online,
  );
  const rolled = await api.readGame(start.id);
  expect(rolled.turnDeadlineAt).toBeNull();
  expect(rolled.turnRemainingMs).toBeGreaterThan(0);
  const clock = vi
    .spyOn(Date, "now")
    .mockReturnValue(rolled.animationUntil! - 1);
  try {
    await api.tickTurn(start.id);
    expect((await api.readGame(start.id)).turnDeadlineAt).toBeNull();
    clock.mockReturnValue(rolled.animationUntil! + 1);
    await api.tickTurn(start.id);
    const resumed = await api.readGame(start.id);
    expect(resumed.animationPending).toBe(false);
    expect(resumed.turnDeadlineAt).toBe(
      rolled.animationUntil! + 1 + rolled.turnRemainingMs!,
    );
    expect(resumed.revision).toBe(rolled.revision);
    await api.finishAnimation(f.host.session.token, resumed.revision);
    expect(await api.readGame(start.id)).toEqual(resumed);
  } finally {
    clock.mockRestore();
  }
});

it("resuelve una única tirada D6 pendiente al vencer y después pasa el turno", async () => {
  const f = await setup();
  const game = await api.readGame(f.host.session.campaignId);
  game.pendingAttack = {
    actorId: f.one.playerId!,
    targetId: "sentinel",
    ability: "basic",
    d20: 12,
  };
  game.phase = "ACTION";
  game.actionUsed = true;
  game.turnDeadlineAt = Date.now() + 100;
  await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
    JSON.stringify(game),
    game.id,
  ]);
  const clock = vi.spyOn(Date, "now").mockReturnValue(game.turnDeadlineAt + 1);
  try {
    await api.tickTurn(game.id);
    const damaged = await api.readGame(game.id);
    expect(damaged.pendingAttack).toBeNull();
    expect(damaged.activePlayerId).toBe(f.one.playerId);
    expect(damaged.turnRemainingMs).toBe(0);
    expect(damaged.turnDeadlineAt).toBeNull();
    expect(
      damaged.events.filter((event) => event.kind === "ATTACK_D6"),
    ).toHaveLength(1);
    await api.tickTurn(game.id);
    expect(await api.readGame(game.id)).toEqual(damaged);
    clock.mockReturnValue(damaged.animationUntil! + 1);
    await api.tickTurn(game.id);
    const next = await api.readGame(game.id);
    expect(next.activePlayerId).toBe(f.two.playerId);
    expect(
      next.events.filter((event) => event.kind === "ATTACK_D6"),
    ).toHaveLength(1);
    const system = await pool.query(
      "SELECT 1 FROM command_receipts WHERE campaign_id=$1 AND actor_id='SYSTEM'",
      [game.id],
    );
    expect(system.rowCount).toBe(2);
  } finally {
    clock.mockRestore();
  }
});

it("un fallo al guardar el vencimiento conserva el turno y permite reintentar", async () => {
  const f = await setup();
  const before = await api.readGame(f.host.session.campaignId);
  const clock = vi
    .spyOn(Date, "now")
    .mockReturnValue(before.turnDeadlineAt! + 1);
  await pool.query(
    "CREATE FUNCTION fail_turn_timeout() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.id='" +
      before.id +
      "'::uuid THEN RAISE EXCEPTION 'turn timeout save failure'; END IF; RETURN NEW; END $$",
  );
  await pool.query(
    "CREATE TRIGGER fail_turn_timeout BEFORE UPDATE ON campaigns FOR EACH ROW EXECUTE FUNCTION fail_turn_timeout()",
  );
  try {
    await expect(api.tickTurn(before.id)).rejects.toThrow(
      "turn timeout save failure",
    );
    expect(await api.readGame(before.id)).toEqual(before);
    const receipts = await pool.query(
      "SELECT 1 FROM command_receipts WHERE campaign_id=$1 AND actor_id='SYSTEM'",
      [before.id],
    );
    expect(receipts.rowCount).toBe(0);
  } finally {
    await pool.query("DROP TRIGGER fail_turn_timeout ON campaigns");
    await pool.query("DROP FUNCTION fail_turn_timeout()");
  }
  try {
    await api.tickTurn(before.id);
    expect((await api.readGame(before.id)).activePlayerId).toBe(f.two.playerId);
  } finally {
    clock.mockRestore();
  }
});

it("serializa un comando tardío y dos despertares del reloj", async () => {
  const f = await setup();
  const before = await api.readGame(f.host.session.campaignId);
  const clock = vi
    .spyOn(Date, "now")
    .mockReturnValue(before.turnDeadlineAt! + 1);
  try {
    const results = await Promise.allSettled([
      api.tickTurn(before.id),
      api.tickTurn(before.id),
      api.execute(f.one.token, command(before.revision, "END_TURN"), []),
    ]);
    expect(
      results.filter((result) => result.status === "rejected"),
    ).toHaveLength(1);
    const after = await api.readGame(before.id);
    expect(after.activePlayerId).toBe(f.two.playerId);
    expect(after.revision).toBe(before.revision + 1);
    const receipts = await pool.query(
      "SELECT 1 FROM command_receipts WHERE campaign_id=$1 AND actor_id='SYSTEM'",
      [before.id],
    );
    expect(receipts.rowCount).toBe(1);
  } finally {
    clock.mockRestore();
  }
});

it("inicializa una sola vez el reloj de una campaña guardada sin temporizador", async () => {
  const f = await setup();
  const old = await api.readGame(f.host.session.campaignId);
  delete old.turnDeadlineAt;
  delete old.turnRemainingMs;
  await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
    JSON.stringify(old),
    old.id,
  ]);
  const now = Date.now();
  const clock = vi.spyOn(Date, "now").mockReturnValue(now);
  try {
    await api.tickTurn(old.id);
    const initialized = await api.readGame(old.id);
    expect(initialized.revision).toBe(old.revision);
    expect(initialized.turnRemainingMs).toBe(45_000);
    expect(initialized.turnDeadlineAt).toBe(now + 45_000);
    await api.tickTurn(old.id);
    expect(await api.readGame(old.id)).toEqual(initialized);
  } finally {
    clock.mockRestore();
  }
});

it("el único sobreviviente recupera los 45 segundos al vencer su turno aunque repita como actor", async () => {
  const f = await setup();
  const game = await api.readGame(f.host.session.campaignId);
  game.players[0].hp = 0;
  game.activePlayerId = f.two.playerId!;
  game.enemies = [];
  game.turnDeadlineAt = Date.now() + 100;
  await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
    JSON.stringify(game),
    game.id,
  ]);
  const now = game.turnDeadlineAt + 1;
  const clock = vi.spyOn(Date, "now").mockReturnValue(now);
  try {
    await api.tickTurn(game.id);
    await api.tickTurn(game.id);
    const next = await api.readGame(game.id);
    expect(next.round).toBe(game.round + 1);
    expect(next.activePlayerId).toBe(game.activePlayerId);
    expect(next.turnRemainingMs).toBe(45_000);
    expect(next.turnDeadlineAt).toBe(now + 45_000);
  } finally {
    clock.mockRestore();
  }
});

it("guarda la fase enemiga completa si supera los 40 eventos y no la duplica al reintentar", async () => {
  const f = await setup();
  const game = await api.readGame(f.host.session.campaignId);
  game.activePlayerId = f.two.playerId!;
  game.chests = [];
  game.enemies = Array.from({ length: 41 }, (_, index) => ({
    ...game.enemies[0],
    id: `burning-${index}`,
    hp: 1,
    effects: [{ kind: "burn", remaining: 1, sourceId: f.one.playerId! }],
  }));
  await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
    JSON.stringify(game),
    game.id,
  ]);
  const request = command(game.revision, "END_TURN");
  const receipt = await api.execute(f.two.token, request, f.online);
  expect(receipt.events.filter((e) => e.kind === "STATUS_DAMAGE")).toHaveLength(
    41,
  );
  expect(await api.execute(f.two.token, request, f.online)).toEqual(receipt);
  expect((await api.readGame(game.id)).events).toEqual(receipt.events);
  const stored = await pool.query(
    "SELECT event_id FROM campaign_events WHERE campaign_id=$1 AND revision=$2",
    [game.id, receipt.revision],
  );
  expect(stored.rows.map((row) => row.event_id).sort()).toEqual(
    receipt.events.map((event) => event.id).sort(),
  );
});

it("el vencimiento del último jugador cierra la ronda y reinicia los 45 segundos", async () => {
  const f = await setup();
  const game = await api.readGame(f.host.session.campaignId);
  game.activePlayerId = f.two.playerId!;
  game.enemies = [];
  game.turnDeadlineAt = Date.now() + 100;
  await pool.query("UPDATE campaigns SET snapshot=$1 WHERE id=$2", [
    JSON.stringify(game),
    game.id,
  ]);
  const now = game.turnDeadlineAt + 1;
  const clock = vi.spyOn(Date, "now").mockReturnValue(now);
  try {
    await api.tickTurn(game.id);
    const next = await api.readGame(game.id);
    expect(next.round).toBe(game.round + 1);
    expect(next.activePlayerId).toBe(f.one.playerId);
    expect(next.turnRemainingMs).toBe(45_000);
    expect(next.turnDeadlineAt).toBe(now + 45_000);
  } finally {
    clock.mockRestore();
  }
});
