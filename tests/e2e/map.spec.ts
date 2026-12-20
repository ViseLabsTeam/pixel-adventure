import { test, expect } from "@playwright/test";
import { createTable, joinTable } from "./campaign";

for (const scenario of ["expedition", "courtyard"] as const) {
  test(
    scenario === "courtyard"
      ? "el patio reintenta el fondo sin perder la campaña aunque falten metadatos"
      : "la sala carga sin fondo del patio aunque falten metadatos del paladín",
    async ({ browser, page: host, baseURL }) => {
      const errors: string[] = [];
      host.on("pageerror", (e) => errors.push(e.message));
      const background = "**/assets/mapas/generated/courtyard.webp";
      let failMap = true;
      let aborted = 0;
      host.on("requestfailed", (request) => {
        if (request.url().endsWith("/courtyard.webp")) aborted++;
      });
      let recovered = false;
      let missing = false;
      host.on("response", (response) => {
        const path = new URL(response.url()).pathname;
        if (path.endsWith("/courtyard.webp") && response.status() === 200)
          recovered = true;
        if (
          path.endsWith("/paladin/generated/animations.json") &&
          response.status() === 503
        )
          missing = true;
      });
      await host.route(background, (route) => {
        if (!failMap) return route.continue();
        return route.abort();
      });
      await host.route(
        "**/assets/paladin/generated/animations.json*",
        (route) => route.fulfill({ status: 503, body: "unavailable" }),
      );
      const phones = [await browser.newPage(), await browser.newPage()];
      try {
        await host.goto("/");
        const code = await createTable(host, scenario);
        const url = baseURL + "/#/join/" + code;
        await joinTable(phones[0], url, "Mapa Uno", "Paladín");
        await joinTable(phones[1], url, "Mapa Dos", "Guerrero");
        await host
          .getByRole("button", { name: "Comenzar la aventura" })
          .click();
        const board = host.locator(".game-canvas");
        if (scenario === "expedition") {
          const position = phones[0].locator('[data-plan-step="position"]');
          await expect(position.locator(".plan-commit")).toBeEnabled();
        }
        await expect.poll(() => missing).toBe(true);
        if (scenario === "courtyard") {
          await expect.poll(() => aborted).toBeGreaterThan(0);
          await expect(board).toHaveAttribute(
            "aria-label",
            /Mapa Uno: casilla 9,-18/,
          );
          // El 503 de metadatos también muestra el botón. Antes del clic
          // exigimos el fallo de red del fondo y el aviso de la interfaz.
          await expect(
            host.getByRole("button", { name: "Reintentar gráficos" }),
          ).toBeVisible();
          expect(recovered).toBe(false);
          failMap = false;
          await host
            .getByRole("button", { name: "Reintentar gráficos" })
            .click();
          await expect.poll(() => recovered).toBe(true);
        }
        await expect(board).toHaveAttribute("data-board-status", "ready");
        await expect(board.locator("canvas")).toHaveCount(1);
        if (scenario === "expedition") {
          expect(aborted).toBe(0);
          await expect(board).toHaveAttribute(
            "aria-label",
            /Mapa Uno: casilla 1,3/,
          );
        } else {
          await expect(board).toHaveAttribute(
            "aria-label",
            /Mapa Uno: casilla 9,-18.*Mapa Dos: casilla 12,-18/,
          );
          await phones[0].getByRole("button", { name: "Mover abajo" }).click();
          await expect(board).toHaveAttribute(
            "aria-label",
            /Mapa Uno: casilla 9,-17/,
          );
          await host.screenshot({ path: "artifacts/map-recovered.png" });
        }
        expect(errors).toEqual([]);
      } finally {
        await Promise.all(phones.map((phone) => phone.close()));
      }
    },
  );
}
