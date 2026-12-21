import { expect, type Page } from "@playwright/test";

export const heroes = [
  "Paladín",
  "Guerrero",
  "Mago",
  "Arquera",
  "Druida",
  "Bardo",
  "Nigromante",
] as const;

// La web inicia expediciones simultáneas. Para probar las campañas anteriores
// sólo cambia la creación. Sesiones, turnos y guardado pasan por el servidor.
const scenarios = {
  courtyard: {},
  sanctuary: { stage: 2 },
  turns: { dungeon: true },
};

export async function createTable(
  host: Page,
  scenario: keyof typeof scenarios | "expedition",
) {
  if (scenario !== "expedition")
    await host.route(
      "**/api/campaigns",
      (route) =>
        route.continue({ postData: JSON.stringify(scenarios[scenario]) }),
      { times: 1 },
    );
  await host.getByRole("button", { name: "Crear una partida" }).click();
  return host.getByTestId("room-code").innerText();
}

export async function joinTable(
  phone: Page,
  url: string,
  name: string,
  hero: (typeof heroes)[number],
) {
  await phone.goto(url);
  await phone.getByRole("radio", { name: new RegExp("^" + hero) }).click();
  await phone.getByLabel("Nombre del viajero").fill(name);
  await phone.getByRole("button", { name: "Sentarme a la mesa" }).click();
  await expect(
    phone.getByText(name + ", tu lugar está reservado."),
  ).toBeVisible();
}

// Sin alterar el reloj ni el comando, pulsamos sobre un fotograma visible
// de la zona verde. El servidor sigue resolviendo la ruleta y los dados.
export async function stopInGreen(phone: Page) {
  const dialog = phone.getByRole("dialog");
  await expect(dialog.locator(".wheel-stop")).toBeEnabled();
  await dialog.evaluate(
    (wheel) =>
      new Promise<void>((resolve, reject) => {
        const pointer = wheel.querySelector<HTMLElement>(".wheel-pointer")!;
        const button = wheel.querySelector<HTMLButtonElement>(".wheel-stop")!;
        const chance =
          parseFloat(
            wheel
              .querySelector<HTMLElement>(".wheel-dial")!
              .style.getPropertyValue("--green-arc"),
          ) / 100;
        function sample() {
          if (!wheel.isConnected || button.disabled)
            return reject(new Error("La ruleta terminó antes del toque"));
          const turn = parseFloat(
            pointer.style.transform.slice("rotate(".length),
          );
          if (turn >= chance * 0.2 && turn <= chance * 0.8) {
            button.click();
            resolve();
          } else requestAnimationFrame(sample);
        }
        requestAnimationFrame(sample);
      }),
  );
}
