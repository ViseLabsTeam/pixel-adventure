import { useState } from "react";
import { classes, guide } from "@umbral/content";
import type { GameView, Session } from "@umbral/protocol";
import type { CampaignConnection } from "../connection/use-campaign";
import type { Preferences } from "../ui/shared";
import { travelerName } from "../ui/party";
import { AbyssSigil, curses } from "./abyss";
import { SideQuest } from "./side-quest";
import { RoundSummary } from "./round-summary";
import { SmithFeedback } from "./smith-feedback";
import { TalentMenu } from "./talent-menu";
import { Sharing } from "./sharing";
import "./abyss-stop.css";

type Run = NonNullable<GameView["abyss"]>;
type Curse = keyof Run["curses"];
const marks = ["fury", "hide", "famine"] as const;
const services = {
  heal: { name: "Bálsamo", price: 1, detail: "Curá hasta un 35% de tus PV." },
  mana: { name: "Elixir", price: 2, detail: "Recuperá hasta 150 de recurso." },
  weapon: {
    name: "Runa del filo",
    price: 3,
    detail: "+2 de daño físico y mágico.",
  },
  chest: {
    name: "Runa del bastión",
    price: 3,
    detail: "+2 de armadura y resistencia.",
  },
};
function ForgeFire() {
  return (
    <svg
      className="watch-fire"
      viewBox="0 0 64 44"
      aria-hidden="true"
      shapeRendering="crispEdges"
    >
      <path fill="#090812" d="M6 37h10v-5h32v5h10v4H6z" />
      <path fill="#573039" d="M15 31h6v2h7v2h10v-2h6v-2h5v6h-7v2H21v-2h-6z" />
      <path fill="#db673b" d="M17 31h7v2h18v-2h5v3H36v2H24v-2h-7z" />
      <path
        fill="#b79793"
        d="M8 36h3v-2h4v2h3v4H8zM47 36h4v-3h5v3h2v3H47zM21 39h5v-2h6v5H21zM34 39h3v-2h6v5h-9z"
      />
      <path
        fill="#51445e"
        d="M8 38h10v2H8zM47 38h11v2H47zM21 41h11v2H21zM34 40h9v3h-9z"
      />
      <g className="watch-flame">
        <path
          fill="#ee5030"
          d="M20 29v-8h2v-6h3v6h3V10h3V4h3v5h2v4h2v8h3v-5h3v8h2v5h-4v4H23v-4z"
        />
        <path
          fill="#ffaf39"
          d="M24 30v-8h2v4h3v-7h3v-7h2v6h2v6h3v-3h2v8h-3v4H26v-3z"
        />
        <path
          fill="#fff2a0"
          d="M29 32v-4h2v-5h3v4h2v5zM40 8h2v3h-2zM19 9h2v3h-2zM48 17h2v2h-2zM27 2h2v2h-2z"
        />
      </g>
    </svg>
  );
}

function heckle(wave: number) {
  if (wave % 25 === 0)
    return "¿Hasta mis soberanos les parecen poca cosa? Tomo nota.";
  if (wave % 10 === 0)
    return "Elijan su condena. Tengo toda la eternidad para cobrarla.";
  if (wave % 5 === 0)
    return "Ese trono sigue caliente. ¿Alguien quiere sentarse?";
  if (wave % 3 === 0)
    return "Calienten las manos. Lo que viene del fondo no es precisamente una brisa.";
  return [
    "Todavía cuentan las victorias. Qué ternura.",
    "Una menos. Solo quedan… todas las demás.",
    "No miren abajo. Ya los vieron.",
    "El Abismo también aprende sus trucos.",
  ][wave % 4];
}

function tally(game: GameView) {
  const { votes } = game.abyss!;
  const count = (key: Curse) => votes.filter((v) => v.curse === key).length;
  const most = Math.max(...marks.map(count));
  const winner = game.players
    .map((p) => votes.find((v) => v.playerId === p.id)?.curse)
    .find((c) => c && count(c) === most);
  const eligible = game.players.filter(
    (p) =>
      !game.dungeon?.absent?.includes(p.id) ||
      votes.some((v) => v.playerId === p.id),
  ).length;
  return {
    count,
    eligible,
    winner: votes.length === eligible ? winner : undefined,
  };
}

export function AbyssStop({
  connection,
  session,
  preferences,
}: {
  connection: CampaignConnection;
  session: Session;
  preferences: Preferences;
}) {
  const { command, pending, connected, animating } = connection;
  const game = connection.game!;
  const a = game.abyss!,
    d = game.dungeon!,
    wave = a.wave;
  const camp = wave % 3 === 0,
    ballot = wave % 10 === 0;
  const p =
    session.role === "PLAYER"
      ? game.players.find((h) => h.id === session.playerId)
      : undefined;
  const me = p && d.ready.includes(p.id);
  const [smithBusy, setBusy] = useState(false);
  const locked = !connected || !!pending || animating || !!me || smithBusy;
  const { count, winner, eligible } = tally(game);
  const vote = a.votes.find((v) => v.playerId === p?.id);
  const bought = a.purchases.filter((b) => b.playerId === p?.id);
  const offers = (keys: (keyof typeof services)[]) =>
    p && (
      <div className="watch-offers">
        {keys.map((key) => {
          const s = services[key];
          const used = bought.find((b) => keys.includes(b.service));
          const slot =
            key === "weapon" || key === "chest" ? p.equipment[key] : undefined;
          const reason = used
            ? used.service === key
              ? "Hecho"
              : "Puesto visitado"
            : slot === null
              ? "Sin pieza"
              : slot && slot === p.rune
                ? "Ya grabada"
                : key === "heal" && (!p.hp || p.hp >= p.stats.maxHp)
                  ? p.hp
                    ? "Vida completa"
                    : "Caído"
                  : key === "mana" && p.resource >= 300
                    ? "Recurso completo"
                    : (p.coins ?? 0) < s.price
                      ? "Falta oro"
                      : "";
          return (
            <button
              type="button"
              key={key}
              data-service={key}
              disabled={locked || !!reason}
              onClick={() =>
                command({ type: "ABYSS_BUY", service: key }, game.revision)
              }
            >
              <b>{s.name}</b>
              <span>{s.detail}</span>
              <strong>{reason || s.price + " de oro"}</strong>
            </button>
          );
        })}
      </div>
    );
  const boss = 5 * Math.ceil((wave + 1) / 5);
  return (
    <main className="abyss-stop" data-wave={wave} data-control={!!p}>
      {camp && (
        <SmithFeedback
          game={game}
          preferences={preferences}
          connected={connected}
          isControl={!!p}
          onBusyChange={p ? setBusy : undefined}
        />
      )}
      <header>
        {camp ? <ForgeFire /> : <AbyssSigil />}
        <div>
          <small>El Abismo Eterno · {camp ? "Campamento" : "Victoria"}</small>
          <h1>Oleada {wave} superada</h1>
        </div>
      </header>
      <SideQuest game={game} />
      {!p && <RoundSummary game={game} />}
      <ol className="watch-path" aria-label="Camino al próximo jefe">
        {Array.from({ length: 5 }, (_, i) => boss - 4 + i).map((n) => (
          <li
            key={n}
            aria-current={n === wave + 1 ? "step" : undefined}
            data-done={n <= wave}
            data-boss={n === boss}
          >
            <span>{n}</span>
            {n === boss
              ? n % 25 === 0
                ? "Soberano"
                : "Jefe"
              : n === wave + 1
                ? "Sigue"
                : n % 3 === 0
                  ? "Fogata"
                  : ""}
          </li>
        ))}
      </ol>
      <p className="watch-pay">
        +{wave % 5 === 0 ? 3 : 1} de oro por viajero · Máximo 50
        {camp && (
          <span>
            Descanso · Se recuperó hasta un{" "}
            {Math.max(10, 50 - 10 * a.curses.famine)}% de vida.
          </span>
        )}
      </p>
      {!p && (
        <div className="watch-host">
          <img alt="" src={guide.backdrop} />
          <div>
            <b>{guide.name}</b>«{heckle(wave)}»
          </div>
        </div>
      )}
      {p ? (
        <section className="watch-self">
          <img src={classes[p.classId].portrait} alt="" />
          <div>
            <b>
              {p.name} · {p.coins ?? 0} de oro
            </b>
            <span>
              {p.hp
                ? p.hp + "/" + p.stats.maxHp + " PV"
                : "Caído · Volvés con 25%"}{" "}
              · {p.resource} de recurso
            </span>
          </div>
        </section>
      ) : (
        <section className="watch-party">
          {game.players.map((h) => (
            <div key={h.id} data-ready={d.ready.includes(h.id)}>
              <img src={classes[h.classId].portrait} alt="" />
              <div>
                <b>{travelerName(h, game.players.length)}</b>
                <span>
                  {h.hp ? h.hp + "/" + h.stats.maxHp + " PV" : "Caído"} ·{" "}
                  {h.coins ?? 0} de oro
                </span>
              </div>
              <strong>
                {d.ready.includes(h.id)
                  ? "✓ Listo"
                  : ballot && !a.votes.some((v) => v.playerId === h.id)
                    ? "Votando"
                    : camp
                      ? "En la fogata"
                      : "Preparándose"}
              </strong>
            </div>
          ))}
        </section>
      )}
      {p && !me && (
        <Sharing game={game} player={p} command={command} disabled={locked} />
      )}
      {ballot && (
        <section className="watch-council">
          <h2>El precio del descenso</h2>
          <p>
            La más votada se acumula desde la siguiente oleada hasta el final.
            En empate decide el primer asiento que votó por una opción empatada.
          </p>
          <div className="watch-choices">
            {marks.map((c) => (
              <button
                type="button"
                key={c}
                data-curse={c}
                aria-pressed={vote?.curse === c}
                disabled={!p || !!vote || locked}
                onClick={() =>
                  command({ type: "ABYSS_VOTE", curse: c }, game.revision)
                }
              >
                <b>
                  {curses[c].name} {a.curses[c] > 0 ? "×" + a.curses[c] : ""}
                </b>
                <span>{curses[c].text}</span>
                <strong>
                  {count(c)} {count(c) === 1 ? "voto" : "votos"}
                </strong>
              </button>
            ))}
          </div>
          <strong aria-live="polite">
            {winner
              ? "Maldición elegida · " + curses[winner].name
              : vote
                ? "Votaste " + curses[vote.curse].name
                : "Elegí con tu control"}{" "}
            · {a.votes.length}/{eligible}
          </strong>
        </section>
      )}
      {p && !me && (
        <>
          {!!p.progress?.points && (
            <section className="treasure-hero">
              <div>Talentos · {p.progress.points} disponibles</div>
              <TalentMenu
                treasure
                player={p}
                revision={game.revision}
                active
                enabled={!locked}
                attackPending={false}
                saving={!!pending}
                error={connection.error}
                learn={(talentId, revision) =>
                  command({ type: "LEARN_TALENT", talentId }, revision)
                }
              />
            </section>
          )}
          {camp && (
            <section className="watch-market">
              <h2>Mercader</h2>
              <p>Una compra por descanso.</p>
              {offers(["heal", "mana"])}
              <h2>Herrero</h2>
              <p>Una runa activa. Grabar otra reemplaza la anterior.</p>
              {offers(["weapon", "chest"])}
            </section>
          )}
        </>
      )}
      <footer>
        <p aria-live="polite">
          {d.ready.length}/{game.players.length} listos ·{" "}
          {wave + 1 === boss
            ? boss % 25 === 0
              ? "Soberano"
              : "Jefe"
            : "Oleada"}{" "}
          {wave + 1}
        </p>
        {p && !me ? (
          <button
            type="button"
            className="button gold abyss-next"
            disabled={locked || (ballot && !winner)}
            onClick={() => command({ type: "READY_ROOM" }, game.revision)}
          >
            {smithBusy
              ? "Grabando runa…"
              : ballot && !winner
                ? "Esperando votos"
                : "Listo para descender"}
          </button>
        ) : (
          <span>
            {me
              ? "Esperando al grupo"
              : "Cuando todos confirmen, la compañía desciende."}
          </span>
        )}
      </footer>
    </main>
  );
}
