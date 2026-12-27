import { afterEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readPreferences, Settings } from "./shared";

function storedPreferences(value: string | null) {
  vi.stubGlobal("localStorage", { getItem: () => value });
}

afterEach(() => vi.unstubAllGlobals());

describe("lectura y señales", () => {
  it("las opciones son independientes del movimiento y de la cámara", () => {
    storedPreferences(
      '{"systemFont":true,"reducedMotion":true,"cameraMode":"strategic"}',
    );
    const old = readPreferences();
    expect(old).toMatchObject({
      systemFont: true,
      highContrast: false,
      reducedMotion: true,
      cameraMode: "strategic",
    });
    const updated = { ...old, highContrast: true };
    storedPreferences(JSON.stringify(updated));
    expect(readPreferences()).toEqual(updated);
  });

  it.each([
    null,
    "{",
    '{"grid":true}',
    '{"highContrast":"true","systemFont":1}',
  ])(
    "mantiene el estilo original con datos ausentes o inválidos en %j",
    (raw) => {
      storedPreferences(raw);
      expect(readPreferences()).toMatchObject({
        highContrast: false,
        systemFont: false,
      });
    },
  );

  it("ofrece el diálogo con descripciones y una muestra de las tres señales", () => {
    storedPreferences('{"systemFont":true,"highContrast":false}');
    const html = renderToStaticMarkup(
      createElement(Settings, {
        value: readPreferences(),
        onClose: vi.fn(),
        onChange: vi.fn(),
      }),
    );
    expect(html).toContain("<dialog");
    expect(html).toContain('aria-labelledby="settings-title"');
    expect(html).toContain("Fuente del sistema");
    expect(html).toContain("Alto contraste");
    expect(html).toMatch(/aria-describedby="font-help"[^>]+checked/);
    expect(html).not.toMatch(/aria-describedby="contrast-help"[^>]+checked/);
    for (const id of ["font-help", "contrast-help"]) {
      expect(html).toContain('aria-describedby="' + id + '"');
      expect(html).toContain('id="' + id + '"');
    }
    expect(html).toContain("Vista previa de las señales");
    for (const kind of ["target", "rally", "danger"]) {
      expect(html).toContain('data-signal="' + kind + '"');
    }
  });
});

describe("preferencias de sonido", () => {
  it("activa los efectos de mesa para una instalación nueva sin activar los clics", () => {
    storedPreferences(null);
    expect(readPreferences()).toMatchObject({
      sound: false,
      tableSound: true,
      homeMusic: true,
      volume: 0.3,
    });
  });

  it("mantiene activa la mesa aunque los clics anteriores estuvieran apagados", () => {
    storedPreferences('{"sound":false,"volume":0.6}');
    expect(readPreferences()).toMatchObject({
      sound: false,
      tableSound: true,
      volume: 0.6,
    });
  });

  it("respeta el silencio explícito de la mesa y acota el volumen", () => {
    storedPreferences('{"sound":true,"tableSound":false,"volume":3}');
    expect(readPreferences()).toMatchObject({
      sound: true,
      tableSound: false,
      homeMusic: false,
      volume: 1,
    });
  });

  it("conserva el silencio del inicio por separado de la mesa", () => {
    storedPreferences('{"homeMusic":false,"tableSound":true}');
    expect(readPreferences()).toMatchObject({
      homeMusic: false,
      tableSound: true,
    });
    storedPreferences('{"homeMusic":true,"tableSound":false}');
    expect(readPreferences()).toMatchObject({
      homeMusic: true,
      tableSound: false,
    });
    storedPreferences('{"homeMusic":"true","tableSound":false}');
    expect(readPreferences().homeMusic).toBe(false);
  });

  it("usa valores seguros si los ajustes están dañados", () => {
    storedPreferences("{not-json}");
    expect(readPreferences()).toMatchObject({ tableSound: true, volume: 0.3 });
    storedPreferences('{"tableSound":"false","volume":null}');
    expect(readPreferences()).toMatchObject({ tableSound: true, volume: 0.3 });
  });
});
