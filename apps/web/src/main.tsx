import { BossIntro } from "./features/boss-intro";
import { TrickIntro } from "./features/challenge";
import { ExpeditionPresence } from "./features/expedition-presence";
import { ExpeditionPause } from "./features/expedition-pause";
import { TreasureRoom } from "./features/treasure-room";
import { RoomVictory, useRoomVictory } from "./features/room-victory";
import { Recovery } from "./features/recovery";
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import type { Session } from "@umbral/protocol";
import {
  Header,
  Settings,
  readPreferences,
  clickSound,
  type Preferences,
} from "./ui/shared";
import { Home } from "./features/home";
import { Lobby } from "./features/lobby";
import { Controller } from "./features/controller";
import { Table } from "./features/table";
import { GameOver } from "./features/game-over";
import { AbyssStop } from "./features/abyss-stop";
import { useTableSoundEvents } from "./ui/table-sound-events";
import {
  loadSession,
  saveSession,
  useCampaign,
} from "./connection/use-campaign";
import "./styles.css";
import "./features/umbral-theme.css";
import "./features/title-screen.css";
import "./features/antechamber.css";
function App() {
  const [session, setSession] = useState<Session | null>(() =>
    location.hash.startsWith("#/session") ? loadSession() : null,
  );
  const [settings, setSettings] = useState(false),
    [preferences, setPreferences] = useState(readPreferences),
    [recoveryCode, setRecoveryCode] = useState<string | null>(() =>
      sessionStorage.getItem(`umbral.recovery.${session?.campaignId}`),
    );
  const connection = useCampaign(session);
  const [liveTable, setLiveTable] = useState<string | null>(null);
  const current = connection.game;
  const victory = useRoomVictory(current);
  const inVault =
    !!current?.dungeon?.treasure &&
    !current.animationPending &&
    !victory &&
    current.status === "ACTIVE";
  const showFinalStrike =
    !!current &&
    (current.stage === 2 || !!current.dungeon) &&
    !(current.dungeon?.treasure && current.status === "WON") &&
    liveTable === current.id &&
    (current.status === "WON" || current.status === "LOST") &&
    !preferences.reducedMotion;
  useTableSoundEvents(
    session && session.role !== "PLAYER" ? current : undefined,
    preferences,
    showFinalStrike ||
      !!(current?.dungeon?.treasure && current.animationPending),
  );
  useEffect(() => {
    if (showFinalStrike) {
      // Si el renderizador se interrumpe, el resumen sigue siendo accesible.
      const timer = window.setTimeout(() => setLiveTable(null), 24000);
      return () => window.clearTimeout(timer);
    }
    setLiveTable(
      session && session.role !== "PLAYER" && current?.status === "ACTIVE"
        ? current.id
        : null,
    );
  }, [session, current?.status, current?.id, showFinalStrike]);
  function enter(next: Session, recovery?: string) {
    saveSession(next);
    setSession(next);
    location.hash = "/session";
    setRecoveryCode(
      recovery ?? sessionStorage.getItem(`umbral.recovery.${next.campaignId}`),
    );
    if (recovery) {
      sessionStorage.setItem(`umbral.recovery.${next.campaignId}`, recovery);
    }
    window.scrollTo(0, 0);
  }
  function home() {
    setSession(null);
    location.hash = "/";
    window.scrollTo(0, 0);
  }
  function configure(next: Preferences) {
    setPreferences(next);
    try {
      localStorage.setItem("umbral.preferences", JSON.stringify(next));
    } catch {
      // Sin almacenamiento, la preferencia sigue vigente en esta pestaña.
    }
    if (next.homeMusic === preferences.homeMusic) clickSound(next);
  }
  const activeConnection = {
    ...connection,
    command: (...args: Parameters<typeof connection.command>) => {
      if (!(inVault && session?.role === "PLAYER")) clickSound(preferences);
      connection.command(...args);
    },
  };
  const tableMode =
    !!session &&
    session.role !== "PLAYER" &&
    ((connection.game?.status === "ACTIVE" && !inVault) || showFinalStrike);
  return (
    <div
      className={`app ${tableMode ? "table-mode" : inVault ? "vault-mode" : ""} ${preferences.reducedMotion ? "reduced-motion" : ""}`}
      data-system-font={preferences.systemFont || undefined}
      data-high-contrast={preferences.highContrast || undefined}
    >
      {!tableMode && (
        <Header
          onHome={home}
          onSettings={() => setSettings(true)}
          connected={session ? connection.connected : undefined}
        />
      )}
      {!tableMode && session && connection.error && (
        <div className="error-banner" role="alert">
          {connection.error}
          <button onClick={connection.retry}>Reintentar</button>
        </div>
      )}
      {!session ? (
        <Home
          onSession={enter}
          preferences={preferences}
          onMusicChange={(homeMusic) =>
            configure({ ...preferences, homeMusic })
          }
        />
      ) : !connection.game ? (
        <main className="loading">
          <span className="loading-rune">✦</span>Conectando con tu mesa…
          <button className="text-link" onClick={home}>
            Volver al inicio
          </button>
        </main>
      ) : connection.game.status === "LOBBY" ? (
        <Lobby
          connection={activeConnection}
          session={session}
          recoveryCode={recoveryCode}
        />
      ) : !showFinalStrike &&
        (connection.game.status === "LOST" ||
          connection.game.status === "WON") ? (
        <GameOver
          game={connection.game}
          playerId={session.role === "PLAYER" ? session.playerId : null}
          onHome={home}
          host={session.role === "COORDINATOR" ? activeConnection : undefined}
        />
      ) : victory && session.role === "PLAYER" ? (
        <main className="vault-waiting" role="status">
          ¡Victoria! Mirá la pantalla principal.
        </main>
      ) : inVault && connection.game.abyss ? (
        <AbyssStop
          key={connection.game.abyss.wave}
          connection={activeConnection}
          session={session}
          preferences={preferences}
        />
      ) : inVault ? (
        <TreasureRoom
          key={
            connection.game.id +
            "-" +
            connection.game.stage +
            "-" +
            connection.game.dungeon!.room
          }
          connection={activeConnection}
          session={session}
          preferences={preferences}
        />
      ) : session.role === "PLAYER" ? (
        <Controller
          connection={activeConnection}
          session={session}
          preferences={preferences}
        />
      ) : (
        <Table
          onFinalStrike={() => setLiveTable(null)}
          connection={activeConnection}
          session={session}
          preferences={preferences}
          onHome={home}
          onSettings={() => setSettings(true)}
        />
      )}
      {victory && current && session?.role !== "PLAYER" && (
        <RoomVictory game={current} />
      )}
      {current?.status === "ACTIVE" && current.trickUntil && (
        <TrickIntro game={current} />
      )}
      {session && current && (
        <ExpeditionPresence
          key={current.id}
          connection={connection}
          host={session.role === "COORDINATOR"}
        />
      )}
      {current?.paused && (
        <ExpeditionPause
          connection={activeConnection}
          host={session?.role === "COORDINATOR"}
        />
      )}
      {current?.status === "ACTIVE" &&
        current.dungeon?.room === 3 &&
        !current.dungeon.treasure && (
          <BossIntro game={current} preferences={preferences} />
        )}
      {session?.role === "COORDINATOR" &&
        (connection.game?.status === "LOBBY" ||
          (connection.game && inVault)) && (
          <Recovery game={connection.game} session={session} />
        )}
      {settings && (
        <Settings
          value={preferences}
          onChange={configure}
          onClose={() => setSettings(false)}
        />
      )}
    </div>
  );
}
const root = createRoot(document.getElementById("root")!);
if (/^\/laboratorio\/?$/.test(location.pathname)) {
  void import("./features/combat-lab").then(({ CombatLab }) =>
    root.render(<CombatLab />),
  );
} else if (/^\/mapas\/santuario\/?$/.test(location.pathname)) {
  void import("./preview/moon-sanctuary").then(({ MoonSanctuary }) =>
    root.render(<MoonSanctuary />),
  );
} else if (
  location.pathname === "/animaciones" ||
  location.pathname === "/animaciones/"
) {
  void import("./preview/studio").then(({ Studio }) => root.render(<Studio />));
} else {
  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}
