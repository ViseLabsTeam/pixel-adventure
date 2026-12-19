import { expect, test } from "@playwright/test";

test("la invitación sigue los cambios de red y respeta la edición manual", async ({
  page,
  baseURL,
}) => {
  const origin = new URL(baseURL!);
  test.skip(
    !["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname),
    "La detección local solo se ejecuta en la computadora anfitriona.",
  );
  let ip = "192.168.1.10";
  const addressFor = (host: string) => {
    const url = new URL(origin);
    url.hostname = host;
    return url.origin;
  };
  const lan = /\/umbral-lan\.json(?:\?.*)?$/;
  await page.route(lan, (route) =>
    route.fulfill({ json: { ip, updatedAt: Date.now() } }),
  );
  await page.goto(origin.href);
  await page.getByRole("button", { name: "Crear una partida" }).click();
  const code = await page.getByTestId("room-code").innerText();
  const input = page.getByLabel("Dirección para celulares");
  const link = page.locator(".invitation-url");
  const qr = page.locator(".qr svg");
  const check = async (host: string) => {
    const address = addressFor(host);
    await expect(input).toHaveValue(address);
    await expect(link).toHaveAttribute("href", address + "/#/join/" + code);
    await expect(qr).toBeVisible();
    return qr.innerHTML();
  };
  const first = await check(ip);
  ip = "10.20.0.5";
  const moved = await check(ip);
  expect(moved).not.toBe(first);
  const manual = "10.20.0.17";
  await input.fill(addressFor(manual));
  const edited = await check(manual);
  expect(edited).not.toBe(moved);
  ip = "172.22.10.7";
  // Esperar el nuevo origen sugerido comprueba que se procesó el cambio de
  // red mientras el jugador seguía usando su dirección manual.
  await expect(page.locator(".invitation-address")).toContainText(
    addressFor(ip),
  );
  expect(await check(manual)).toBe(edited);
  await page.getByRole("button", { name: "Usar dirección automática" }).click();
  expect(await check(ip)).not.toBe(edited);
});

test("la invitación usa la dirección de red y permite unirse", async ({
  browser,
  baseURL,
}) => {
  test.skip(
    !process.env.TEST_LAN_ORIGIN,
    "Requiere TEST_LAN_ORIGIN accesible.",
  );
  const host = await browser.newPage();
  await host.goto(baseURL!);
  await host.getByRole("button", { name: "Crear una partida" }).click();
  const code = await host.getByTestId("room-code").innerText();
  const address = host.getByLabel("Dirección para celulares");
  const lanOrigin = process.env.TEST_LAN_ORIGIN!;
  await expect(address).toHaveValue(lanOrigin);
  await address.fill("http://localhost:8088");
  await expect(host.getByRole("alert")).toContainText("localhost");
  await expect(host.locator(".qr svg")).toHaveCount(0);
  await address.fill(lanOrigin);
  await expect(host.locator(".qr svg")).toBeVisible();
  const invitation = host.locator(".invitation-url");
  await expect(invitation).toHaveAttribute(
    "href",
    `${lanOrigin}/#/join/${code}`,
  );
  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 },
  });
  await phone.goto((await invitation.getAttribute("href"))!);
  await phone.getByRole("radio").first().click();
  await phone.getByLabel("Nombre del viajero").fill("Viajero QR");
  await phone.getByRole("button", { name: "Sentarme a la mesa" }).click();
  await expect(host.getByRole("heading", { name: "Viajero QR" })).toBeVisible();
  await expect(
    host
      .locator(".traveler")
      .filter({ hasText: "Viajero QR" })
      .getByText("Listo", { exact: true }),
  ).toBeVisible();
  await host.screenshot({ path: "artifacts/invitation-lan.png" });
  await phone.close();
  await host.close();
});
