import type { CampaignMode } from "@umbral/protocol";
import type { useInvitation } from "../connection/use-invitation";

export const missingLocalAddress =
  "En Windows, abrí «Jugar Umbral.cmd» o ingresá la IP de la PC. localhost solo funciona en esta pantalla.";

export function InvitationAddress({
  invitation,
  mode,
  lobby = false,
}: {
  invitation: ReturnType<typeof useInvitation>;
  mode: CampaignMode;
  lobby?: boolean;
}) {
  const { shareOrigin, setShareOrigin, manual, automaticOrigin, resetOrigin } =
    invitation;
  const online = mode === "ONLINE";
  return (
    <div className="invitation-address">
      <label>
        {online
          ? "Dirección pública para controles"
          : "Dirección para celulares"}
        <input
          value={shareOrigin}
          onChange={(e) => setShareOrigin(e.target.value)}
          placeholder={
            online
              ? "https://nombre-temporal.trycloudflare.com"
              : "http://192.168.1.10:8088"
          }
        />
      </label>
      {!online && manual && (
        <>
          <button type="button" className="text-link" onClick={resetOrigin}>
            Usar dirección automática
          </button>
          {automaticOrigin && automaticOrigin !== shareOrigin && (
            <p>{automaticOrigin}</p>
          )}
        </>
      )}
      {lobby && (
        <p>
          {online
            ? "Abrí la web por el enlace temporal o pegá aquí su dirección. El QR se actualiza al editarla."
            : "El QR se actualiza al cambiar la dirección. Usá la IP de la PC y mantené el puerto."}
        </p>
      )}
    </div>
  );
}
