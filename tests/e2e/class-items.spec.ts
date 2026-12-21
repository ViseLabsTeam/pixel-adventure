import { expect, test, type Page } from "@playwright/test";
import { createTable, heroes, joinTable } from "./campaign";

const weapons = {
  Paladín: "Escudo de paladín",
  Guerrero: "Espada de guerrero",
  Mago: "Bastón de mago",
  Arquera: "Arco de arquera",
  Druida: "Cayado de avellano",
  Bardo: "Laúd de viaje",
  Nigromante: "Báculo de calavera",
};

for (const group of [heroes.slice(0, 4), heroes.slice(4)]) {
  test(
    "cada clase recibe sólo su arma en la bolsa del patio · " +
      group.join(", "),
    async ({ browser, page: host, baseURL }) => {
      test.setTimeout(120_000);
      await host.goto("/");
      const code = await createTable(host, "courtyard");
      const phones: Page[] = [];
      try {
        for (const hero of group) {
          const phone = await browser.newPage({
            viewport: { width: 390, height: 844 },
            isMobile: true,
            hasTouch: true,
          });
          phones.push(phone);
          await joinTable(phone, baseURL + "/#/join/" + code, hero, hero);
        }
        await expect(host.getByText("Listo", { exact: true })).toHaveCount(
          group.length,
        );
        await host
          .getByRole("button", { name: "Comenzar la aventura" })
          .click();
        for (const [index, phone] of phones.entries()) {
          const hero = group[index];
          await phone.getByRole("tab", { name: /Inventario/ }).click();
          await expect(phone.locator(".bag-slot.filled:visible")).toHaveCount(
            3,
          );
          await expect(phone.locator(".equipment-slot-weapon")).toContainText(
            hero === "Paladín" ? "Escudo" : "Arma",
          );
          await expect(phone.locator(".equipment-slot-weapon")).toContainText(
            "Sin equipar",
          );
          const names = await phone
            .locator(".bag-slot.filled strong")
            .allTextContents();
          expect(
            names.filter((name) => Object.values(weapons).includes(name)),
          ).toEqual([weapons[hero]]);
          await phone.screenshot({
            path: "artifacts/class-items-" + hero + ".png",
          });
        }
      } finally {
        await Promise.all(phones.map((phone) => phone.close()));
      }
    },
  );
}
