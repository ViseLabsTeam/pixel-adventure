import { useEffect, useState } from "react";
import type { GameView } from "@umbral/protocol";
import {
  chooseInvitationOrigin,
  detectedInvitation,
  invitationUrl,
  isLocalHost,
  loadInvitationOrigin,
  normalizeInvitationOrigin,
  saveInvitationOrigin,
} from "./invitation";

// Solo la dirección escrita a mano acompaña a esta pestaña del lobby a la mesa.
const manualKey = (id: string) => `umbral.local-invitation.${id}`;

export function useInvitation(game: GameView | null) {
  const [automaticOrigin, setAutomaticOrigin] = useState("");
  const [manualOrigin, setManualOrigin] = useState<string | null>(null);
  const id = game?.id,
    mode = game?.mode;

  useEffect(() => {
    if (!id || !mode) return;
    const currentOrigin = location.origin;
    const configuredOrigin =
      mode === "ONLINE"
        ? import.meta.env.VITE_ONLINE_ORIGIN
        : import.meta.env.VITE_SHARE_ORIGIN;
    const savedOrigin = mode === "ONLINE" ? loadInvitationOrigin(id) : null;
    setManualOrigin(
      mode === "LOCAL" ? sessionStorage.getItem(manualKey(id)) : null,
    );
    const update = (detectedOrigin?: string | null) =>
      setAutomaticOrigin(
        chooseInvitationOrigin({
          mode,
          currentOrigin,
          configuredOrigin,
          savedOrigin,
          detectedOrigin,
        }),
      );
    if (mode !== "LOCAL" || !isLocalHost(currentOrigin)) {
      update();
      return;
    }

    // No mostrar un QR de una red anterior mientras responde el lanzador.
    setAutomaticOrigin("");
    let request: AbortController | undefined;
    let lastReading: unknown;
    let expiry: number | undefined;
    function publish() {
      window.clearTimeout(expiry);
      const now = Date.now();
      const reading = detectedInvitation(lastReading, currentOrigin, now);
      update(reading?.origin);
      if (reading) expiry = window.setTimeout(publish, reading.expiresAt - now);
    }
    async function refresh() {
      request?.abort();
      const controller = new AbortController();
      request = controller;
      const timeout = window.setTimeout(() => controller.abort(), 4500);
      try {
        const response = await fetch("/umbral-lan.json", {
          cache: "no-store",
          redirect: "error",
          credentials: "omit",
          signal: controller.signal,
        });
        if (response.status < 500) {
          const data: unknown =
            response.status === 200 ? await response.json() : null;
          if (request === controller) lastReading = data;
        }
      } catch {
        // Un error transitorio conserva la lectura anterior solo hasta su vencimiento.
      } finally {
        window.clearTimeout(timeout);
        if (request === controller) publish();
      }
    }
    void refresh();
    const interval = window.setInterval(refresh, 5000);
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(expiry);
      request?.abort();
      request = undefined;
    };
  }, [id, mode]);

  const shareOrigin = manualOrigin ?? automaticOrigin;
  function setShareOrigin(origin: string) {
    if (!id || !mode) return;
    setManualOrigin(origin);
    if (mode === "ONLINE") saveInvitationOrigin(id, mode, origin);
    else
      sessionStorage.setItem(
        manualKey(id),
        normalizeInvitationOrigin(origin, mode) ?? "",
      );
  }
  function resetOrigin() {
    if (!id || mode !== "LOCAL") return;
    sessionStorage.removeItem(manualKey(id));
    setManualOrigin(null);
  }
  return {
    shareOrigin,
    setShareOrigin,
    automaticOrigin,
    manual: manualOrigin !== null,
    resetOrigin,
    joinUrl: game ? invitationUrl(shareOrigin, game.code, game.mode) : null,
  };
}
