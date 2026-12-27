import { pool } from "../persistence/database.js";
import type { Auth } from "./campaigns.js";

// Las sesiones se vuelven a comprobar en cada envío, incluso si el dispositivo
// anterior sigue conectado después de recuperar el control en otro teléfono.
export async function validRoomSessions(campaignId: string, sessions: Auth[]) {
  const valid = new Set<string>();
  if (!sessions.length) return valid;
  const { rows } = await pool.query<{
    token_hash: string;
    role: Auth["role"];
    player_id: string | null;
  }>(
    "SELECT token_hash,role,player_id FROM sessions WHERE campaign_id=$1 AND token_hash=ANY($2::text[])",
    [campaignId, Array.from(sessions, (auth) => auth.tokenHash)],
  );
  for (const auth of sessions) {
    if (
      auth.campaignId === campaignId &&
      rows.some(
        (row) =>
          row.token_hash === auth.tokenHash &&
          row.role === auth.role &&
          row.player_id === auth.playerId,
      )
    )
      valid.add(auth.tokenHash);
  }
  return valid;
}
