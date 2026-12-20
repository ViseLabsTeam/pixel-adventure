import { useState } from "react";
import { Download, ScrollText } from "lucide-react";
import { classes } from "@umbral/content";
import type { LabDamage, LabView, LabRolls } from "@umbral/protocol";

export type LabEntry = {
  round: number;
  damage: LabDamage[];
  events: string[];
  rolls?: LabRolls;
};
type Hit = LabDamage & { round: number };
const loss = (hit: LabDamage) => hit.before - hit.after;
const total = (hits: LabDamage[]) => hits.reduce((sum, h) => sum + loss(h), 0);
const skills = { basic: "Básico", special: "Especial", ultimate: "Ulti" };
export function label(view: LabView, id?: string) {
  const hero = view.heroes.find((p) => p.id === id);
  return hero
    ? classes[hero.classId].name
    : (view.enemies.find((e) => e.id === id)?.name ?? "Entorno");
}
const decimal = (v?: number) =>
  v === undefined
    ? "—"
    : Number(v.toFixed(4)).toLocaleString("es-AR", {
        maximumFractionDigits: 4,
      });
const excess = (h: Hit) => Math.max(0, h.amount - (h.absorbed ?? 0) - loss(h));

export function damageCSV(view: LabView, hits: Hit[]) {
  const columns = [
    "Ronda",
    "Origen",
    "Destino",
    "Tipo",
    "Habilidad",
    "Ventana verde %",
    "D20",
    "D6",
    "Potencia",
    "Defensa",
    "Bono",
    "Crítico",
    "Calculado",
    "Absorbido",
    "Exceso",
    "PV antes",
    "PV después",
    "Pérdida real",
    "Notas",
  ];
  const rows = hits.map((h) => [
    h.round,
    label(view, h.actorId),
    label(view, h.targetId),
    h.kind,
    h.ability && skills[h.ability],
    h.chance,
    h.d20,
    h.d6,
    h.power,
    h.defense,
    h.flat,
    h.critical ? "Sí" : "No",
    h.amount,
    h.absorbed ?? 0,
    excess(h),
    h.before,
    h.after,
    loss(h),
    h.note,
  ]);
  return (
    "\ufeff" +
    [columns, ...rows]
      .map((row) =>
        row
          .map((value) => {
            if (typeof value === "number")
              return String(value).replace(".", ",");
            const safe = String(value ?? "").replace(/^[\s]*[=+@-]/, "'$&");
            return '"' + safe.replaceAll('"', '""') + '"';
          })
          .join(";"),
      )
      .join("\r\n")
  );
}
function exportHits(view: LabView, hits: Hit[]) {
  const href = URL.createObjectURL(
    new Blob([damageCSV(view, hits)], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = href;
  link.download = "umbral-dano.csv";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(href), 1000);
}

export function LabResults({
  view,
  history,
  baseline,
}: {
  view: LabView;
  history: LabEntry[];
  baseline?: LabEntry;
}) {
  const [filter, setFilter] = useState("");
  const [round, setRound] = useState(0);
  const rounds = [...new Set(history.map((entry) => entry.round))].reverse();
  const current = rounds.includes(round) ? round : 0;
  const entries = history.filter(
    (entry) => !current || current === entry.round,
  );
  const all = entries.flatMap((entry) =>
    entry.damage.map((h) => ({ ...h, round: entry.round })),
  );
  const hits = all.filter(
    (h) => !filter || h.actorId === filter || h.targetId === filter,
  );
  const foes = new Set(view.enemies.map((e) => e.id));
  const dealt = total(all.filter((h) => foes.has(h.targetId)));
  const taken = total(all.filter((h) => !foes.has(h.targetId)));
  const units = [...view.heroes, ...view.enemies];
  const replay =
    baseline &&
    entries.find(
      (e) => e.round === baseline.round && !!e.rolls === !!baseline.rolls,
    );
  return (
    <section
      id="informe"
      className="lab-results lab-panel"
      aria-label="Informe de daño"
    >
      <div className="lab-line">
        <h2>
          <ScrollText size={22} /> Informe de daño
        </h2>
        <button className="lab-btn" onClick={() => window.scrollTo(0, 0)}>
          ↑ Tablero
        </button>
        <select
          aria-label="Ronda del informe"
          value={current}
          onChange={(e) => setRound(Number(e.target.value))}
        >
          <option value="0">Todas las rondas</option>
          {rounds.map((r) => (
            <option value={r} key={r}>
              Ronda {r}
            </option>
          ))}
        </select>
      </div>
      <div className="lab-totals">
        <div>
          <span>PV perdidos por rivales</span>
          <strong>{dealt}</strong>
        </div>
        <div>
          <span>PV perdidos por héroes</span>
          <strong>{taken}</strong>
        </div>
        <div>
          <span>Impactos críticos</span>
          <strong>{all.filter((h) => h.critical).length}</strong>
        </div>
        <div>
          <span>Daño en exceso</span>
          <strong>{all.reduce((n, h) => n + excess(h), 0)}</strong>
        </div>
      </div>
      {baseline && replay && (
        <div className="lab-compare" role="status">
          <b>
            Ronda {baseline.round} · {baseline.rolls ? "Ataque" : "Posición"} ·
            Anterior → Repetición
          </b>
          {view.heroes.map((hero) => {
            const score = (h: LabDamage) =>
              h.actorId === hero.id && foes.has(h.targetId);
            const from = total(baseline.damage.filter(score)),
              to = total(replay.damage.filter(score));
            const taken = (entry: LabEntry) =>
              total(entry.damage.filter((h) => h.targetId === hero.id));
            return (
              <div key={hero.id}>
                {label(view, hero.id)} · Infligido {from} → {to} PV (
                {to > from ? "+" : ""}
                {to - from}) · Recibido {taken(baseline)} → {taken(replay)} PV
              </div>
            );
          })}
        </div>
      )}
      <div className="lab-heroes-data">
        {view.heroes.map((p) => (
          <div key={p.id}>
            <img alt="" src={classes[p.classId].portrait} />
            <div>
              <b>{classes[p.classId].name}</b>
              <div>
                <em>
                  {total(
                    all.filter(
                      (h) => h.actorId === p.id && foes.has(h.targetId),
                    ),
                  )}
                </em>{" "}
                infligido ·{" "}
                <em>{total(all.filter((h) => h.targetId === p.id))}</em>{" "}
                recibido
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="lab-line">
        <h3>Golpe por golpe</h3>
        <select
          aria-label="Filtrar impactos"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="">Todos los participantes</option>
          {units.map((u) => (
            <option key={u.id} value={u.id}>
              {label(view, u.id)}
            </option>
          ))}
        </select>
        <button
          className="lab-btn"
          disabled={!hits.length}
          onClick={() => exportHits(view, hits)}
        >
          <Download size={16} /> Descargar CSV
        </button>
      </div>
      {hits.length ? (
        <>
          <p>
            Los PV reales descuentan el escudo y el exceso. La ventana verde
            mide impacto al atacar o esquiva al defender. Último golpe primero.
          </p>
          <div className="lab-scroll" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  {[
                    "R.",
                    "Acción",
                    "Objetivo",
                    "Verde",
                    "D20",
                    "D6",
                    "Potencia",
                    "Defensa",
                    "Bono",
                    "Daño",
                    "Escudo",
                    "Exceso",
                    "Vida",
                    "PV reales",
                  ].map((t) => (
                    <th scope="col" key={t}>
                      {t}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...hits].reverse().map((h, i) => (
                  <tr key={i} data-enemy={foes.has(h.targetId)}>
                    <td>{h.round}</td>
                    <td>
                      <b>{label(view, h.actorId)}</b>{" "}
                      {h.ability ? skills[h.ability] : ""}
                      <small>
                        {h.kind}
                        {h.critical ? " · Crítico" : ""}
                        {h.note ? " · " + h.note : ""}
                      </small>
                    </td>
                    <td>{label(view, h.targetId)}</td>
                    <td>{h.chance === undefined ? "—" : h.chance + "%"}</td>
                    <td>{h.d20 ?? "—"}</td>
                    <td>{h.d6 ?? "—"}</td>
                    <td>
                      {h.power === undefined ? "—" : "×" + decimal(h.power)}
                    </td>
                    <td>{h.defense ?? "—"}</td>
                    <td>{h.flat ?? "—"}</td>
                    <td>{h.amount}</td>
                    <td>{h.absorbed ?? 0}</td>
                    <td>{excess(h)}</td>
                    <td>
                      {h.before} → {h.after}
                    </td>
                    <td>{loss(h)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <p role="status">
          {filter || current
            ? "Sin impactos para este filtro."
            : "Al resolver la ronda vas a ver las tiradas, las defensas y la vida perdida por cada blanco."}
        </p>
      )}
      {entries.length > 0 && (
        <details className="lab-chronicle">
          <summary>
            Registro de combate · curaciones, efectos y acciones
          </summary>
          {[...entries].reverse().map((e, i) => (
            <div key={i}>
              <b>
                Ronda {e.round} · {e.rolls ? "Ataque" : "Posición"}
              </b>
              {e.events.map((line, j) => (
                <div key={j}>{line}</div>
              ))}
            </div>
          ))}
        </details>
      )}
    </section>
  );
}
