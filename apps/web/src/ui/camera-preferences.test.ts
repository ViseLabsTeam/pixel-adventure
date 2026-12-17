import { afterEach, describe, expect, it, vi } from "vitest";
import { readPreferences } from "./shared";

function load(raw: string | null) {
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => (key === "umbral.preferences" ? raw : null),
  });
  return readPreferences();
}

afterEach(() => vi.unstubAllGlobals());

describe("modo de cámara guardado", () => {
  it.each(["strategic", "dynamic", "cinematic"])(
    "recupera %s junto con el resto de los ajustes",
    (cameraMode) => {
      expect(
        load(JSON.stringify({ cameraMode, grid: false, reducedMotion: true })),
      ).toMatchObject({ cameraMode, grid: false, reducedMotion: true });
    },
  );
  it.each([
    null,
    "{",
    '{"grid":false}',
    '{"cameraMode":"manual"}',
    '{"cameraMode":true}',
    '{"cameraMode":["strategic"]}',
  ])("usa el modo dinámico si no hay una selección válida en %j", (raw) => {
    expect(load(raw).cameraMode).toBe("dynamic");
  });
  it("tolera almacenamiento bloqueado", () => {
    vi.stubGlobal("localStorage", {
      getItem() {
        throw new Error("Acceso denegado");
      },
    });
    expect(readPreferences().cameraMode).toBe("dynamic");
  });
});
