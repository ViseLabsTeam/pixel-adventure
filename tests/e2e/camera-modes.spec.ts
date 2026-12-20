import { expect, test } from "@playwright/test";
import { createTable } from "./campaign";

test("la cámara conserva el modo, permite explorar a mano y vuelve a seguir al grupo", async ({
  page: host,
  browser,
  baseURL,
}) => {
  test.setTimeout(180_000);
  await host.setViewportSize({ width: 1440, height: 900 });
  const mobile = {
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  };
  const phones = [await browser.newPage(mobile), await browser.newPage(mobile)];
  const board = host.locator(".game-canvas");
  const ready = () =>
    expect(board).toHaveAttribute("data-board-status", "ready", {
      timeout: 45_000,
    });
  const camera = (key: string) =>
    board.evaluate((element, key) => {
      const value = element.getAttribute("data-camera-" + key);
      if (!value || !Number.isFinite(Number(value)))
        throw new Error("Falta la medida de cámara " + key);
      return Number(value);
    }, key);
  const zoom = () => camera("zoom");
  const controls = async () => {
    await host
      .getByRole("button", { name: "Opciones de la mesa", exact: true })
      .click();
    await host
      .getByRole("button", { name: "Configuración", exact: true })
      .click();
    return host.getByLabel("Modo de cámara", { exact: true });
  };
  const save = () =>
    host.getByRole("button", { name: "Guardar y volver" }).click();
  try {
    await host.goto("/");
    const code = await createTable(host, "courtyard");
    for (const [i, phone] of phones.entries()) {
      await phone.goto(`${baseURL}/#/join/${code}`);
      await phone.getByRole("radio").nth(i).click();
      await phone.getByLabel("Nombre del viajero").fill(i ? "Bruno" : "Ada");
      await phone.getByRole("button", { name: "Sentarme a la mesa" }).click();
    }
    await host.getByRole("button", { name: "Comenzar la aventura" }).click();
    await ready();
    await expect(board).toHaveAttribute(
      "aria-label",
      /Ada: casilla 9,-18.*Bruno: casilla 12,-18/,
    );
    await expect(board).toHaveAttribute("data-camera-view", "auto");
    await expect(board).toHaveAttribute("data-camera-mode", "dynamic");
    const mode = await controls();
    await expect(mode).toHaveValue("dynamic");
    await mode.selectOption("strategic");
    await save();
    await expect(board).toHaveAttribute("data-camera-mode", "strategic");
    await (await controls()).selectOption("cinematic");
    await save();
    await expect(board).toHaveAttribute("data-camera-mode", "cinematic");
    await host.reload();
    await ready();
    await expect(board).toHaveAttribute("data-camera-mode", "cinematic");
    await expect(await controls()).toHaveValue("cinematic");
    await mode.selectOption("dynamic");
    await save();
    await expect(board).toHaveAttribute("data-camera-mode", "dynamic");
    const markers = host.getByTestId("camera-marker");
    await expect(markers).toHaveCount(0);
    const initial = await zoom();
    await host.getByTestId("camera-in").click();
    await expect(board).toHaveAttribute("data-camera-view", "manual");
    await expect.poll(zoom).toBeGreaterThan(initial);
    const closer = await zoom();
    await host.getByTestId("camera-out").click();
    await expect.poll(zoom).toBeLessThan(closer);
    const beforeWheel = await zoom();
    await host.mouse.move(720, 450);
    await host.mouse.wheel(0, -380);
    await expect.poll(zoom).toBeGreaterThan(beforeWheel);
    const beforeDrag = await camera("top");
    for (let i = 0; i < 2; i++) {
      await host.mouse.move(720, 680);
      await host.mouse.down();
      await host.mouse.move(720, 220, { steps: 15 });
      await host.mouse.up();
    }
    await expect.poll(() => camera("top")).toBeGreaterThan(beforeDrag + 80);
    await expect(markers.first()).toBeVisible();
    await host.getByTestId("camera-overview").click();
    await expect(board).toHaveAttribute("data-camera-view", "overview");
    await expect.poll(zoom).toBeLessThan(initial);
    await expect(markers).toHaveCount(0);
    await host.getByTestId("camera-center").click();
    await expect(board).toHaveAttribute("data-camera-view", "auto");
    await expect.poll(zoom).toBeCloseTo(initial, 2);
    await expect(markers).toHaveCount(0);
    // El botón debe recuperar el centro del grupo, además del nivel de zoom.
    await expect
      .poll(
        async () => (await camera("left")) + (await camera("world-width")) / 2,
      )
      .toBeCloseTo(800, 0);
    await expect
      .poll(
        async () => (await camera("top")) + (await camera("world-height")) / 2,
      )
      .toBeCloseTo(-1195, 0);
    const ada = await host
      .locator(".table-hud .party-bar article")
      .first()
      .evaluate((card) => card.classList.contains("active"));
    const controller = ada ? phones[0] : phones[1];
    const beforeFollow = await camera("top");
    for (const y of [-17, -16]) {
      await controller.getByRole("button", { name: "Mover abajo" }).click();
      await expect(board).toHaveAttribute(
        "aria-label",
        new RegExp((ada ? "Ada: casilla 9," : "Bruno: casilla 12,") + y),
      );
    }
    await expect.poll(() => camera("top")).toBeGreaterThan(beforeFollow + 5);
    await expect(board).toHaveAttribute("data-camera-view", "auto");
  } finally {
    await Promise.all(phones.map((phone) => phone.close()));
  }
});
