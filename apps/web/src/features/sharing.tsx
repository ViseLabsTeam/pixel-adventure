import { useRef, useState } from "react";
import { Gift } from "lucide-react";
import { classes } from "@umbral/content";
import type { GameView, PlayerView } from "@umbral/protocol";
import type { CampaignConnection } from "../connection/use-campaign";
import "./sharing.css";

function recipientName(p: PlayerView) {
  return `J${p.slot + 1} · ${p.name} · ${classes[p.classId].name}`;
}

function receipt(game: GameView, player: PlayerView) {
  for (let i = game.events.length - 1; i >= 0; i--) {
    const event = game.events[i];
    if (event.kind === "TREASURE" || event.kind === "WAVE_CLEARED") break;
    if (
      (event.kind === "COIN_TRANSFER" || event.kind === "ITEM_TRANSFER") &&
      (event.actorId === player.id || event.targetId === player.id)
    )
      return event.text;
  }
}

function offers(game: GameView, player: PlayerView, target: PlayerView) {
  const council = game.roadStop?.council;
  const held =
    council?.kind === "curse" && !council.result
      ? `${player.id}:treasure:${game.stage}:${game.dungeon!.room}`
      : undefined;
  return [...player.potions, ...player.inventory].flatMap((id, i) => {
    if (!id) return [];
    const item = game.items[id];
    const slots = item.slot ? target.inventory : target.potions;
    const reason =
      player.rune === id
        ? "Con runa"
        : held === id
          ? "Votación pendiente"
          : !item.allowedClasses.includes(target.classId)
            ? "Otra clase"
            : !slots.includes(null)
              ? item.slot
                ? "Bolsa llena"
                : "Cinturón lleno"
              : "";
    const location = item.slot
      ? "Bolsa " + (i + 1 - player.potions.length)
      : "Poción " + (i + 1);
    const label =
      location + " · " + item.name + (item.gear?.cursed ? " · Maldita" : "");
    return [{ id, label, reason }];
  });
}

export function Sharing({
  game,
  player,
  command,
  disabled,
}: {
  game: GameView;
  player: PlayerView;
  command: CampaignConnection["command"];
  disabled: boolean;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const [targetId, setTarget] = useState("");
  const [choice, setChoice] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [review, setReview] = useState<number>();
  if (game.players.length < 2) return null;

  const travelers = game.players.filter(
    (p) => p.id !== player.id && !game.dungeon!.ready.includes(p.id),
  );
  const target = travelers.find((p) => p.id === targetId);
  const items = target ? offers(game, player, target) : [];
  const selected = items.find((item) => item.id === choice && !item.reason);
  const coins = player.coins ?? 0;
  const limit = Math.min(coins, 50 - (target?.coins ?? 0));
  const amount = Number(quantity);
  const money = choice === "coins";
  const valid =
    target &&
    (money
      ? Number.isInteger(amount) && amount > 0 && amount <= limit
      : !!selected);
  const reviewing = review === game.revision && valid;
  const message = receipt(game, player);

  return (
    <div className="sharing">
      <button
        type="button"
        className="button"
        aria-haspopup="dialog"
        disabled={disabled || !travelers.length}
        onClick={() => {
          setTarget("");
          setChoice("");
          setReview(undefined);
          modal.current?.showModal();
        }}
      >
        <Gift aria-hidden="true" size={20} />
        Compartir
      </button>
      <span role="status">
        {message ||
          (travelers.length
            ? "Objetos y monedas"
            : "Los demás ya están listos")}
      </span>
      <dialog className="sharing-modal" ref={modal} aria-label="Compartir">
        <h2>{reviewing ? "Confirmá tu entrega" : "Compartir"}</h2>
        {reviewing && target ? (
          <div className="sharing-review">
            <strong>
              {money
                ? amount + (amount === 1 ? " moneda" : " monedas")
                : selected?.label}
            </strong>
            <span>Para {recipientName(target)}</span>
            <small>
              {money
                ? "Te quedan " + (coins - amount) + " de oro."
                : "El objeto pasa a su inventario."}
            </small>
            <button
              type="button"
              className="button gold"
              disabled={disabled}
              onClick={() => {
                if (!modal.current?.open) return;
                command(
                  money
                    ? { type: "TRANSFER_COINS", targetId, amount }
                    : { type: "TRANSFER_ITEM", targetId, itemId: choice },
                  review,
                );
                modal.current.close();
              }}
            >
              Confirmar entrega
            </button>
            <button
              type="button"
              className="button"
              onClick={() => setReview(undefined)}
            >
              Volver
            </button>
          </div>
        ) : (
          <>
            {review !== undefined && (
              <p role="alert">Cambió la partida. Revisá la entrega otra vez.</p>
            )}
            {targetId && !target && (
              <p role="alert">Ese viajero ya está listo.</p>
            )}
            <label>
              Destinatario
              <select
                value={target?.id ?? ""}
                onChange={(e) => {
                  setTarget(e.target.value);
                  setChoice("");
                  setReview(undefined);
                  setQuantity("1");
                }}
              >
                <option value="">Elegí un personaje</option>
                {travelers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {recipientName(p)}
                  </option>
                ))}
              </select>
            </label>
            {target && (
              <>
                <label>
                  Entrega
                  <select
                    value={choice}
                    onChange={(e) => {
                      setChoice(e.target.value);
                      setReview(undefined);
                    }}
                  >
                    <option value="">Elegí qué compartir</option>
                    <option value="coins" disabled={!limit}>
                      Monedas ·{" "}
                      {limit
                        ? "Hasta " + limit
                        : coins
                          ? "Monedero lleno"
                          : "Sin saldo"}
                    </option>
                    {items.map(({ id, label, reason }) => (
                      <option key={id} value={id} disabled={!!reason}>
                        {label}
                        {reason && " · " + reason}
                      </option>
                    ))}
                  </select>
                </label>
                {money ? (
                  <>
                    <label>
                      Cantidad
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={limit}
                        step={1}
                        value={quantity}
                        onChange={(e) => setQuantity(e.target.value)}
                      />
                    </label>
                    <small>
                      Tenés {coins} de oro. Puede recibir hasta{" "}
                      {50 - (target.coins ?? 0)}.
                    </small>
                  </>
                ) : (
                  <small>
                    Podés compartir pociones y objetos de la bolsa compatibles
                    con su clase.
                  </small>
                )}
              </>
            )}
            <button
              type="button"
              className="button gold"
              disabled={disabled || !valid}
              onClick={() => setReview(game.revision)}
            >
              Revisar entrega
            </button>
          </>
        )}
        <button
          type="button"
          className="button"
          onClick={() => modal.current?.close()}
        >
          Cancelar
        </button>
      </dialog>
    </div>
  );
}
