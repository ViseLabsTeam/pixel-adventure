import { expect, it } from "vitest";
import { commandFailure, isRetryableFailure } from "./command-retry";
import { failureSchema } from "@umbral/protocol";

it("conserva el comando original cuando hay saturación o guardado incierto", () => {
  expect(isRetryableFailure("RATE_LIMITED")).toBe(true);
  expect(isRetryableFailure("STORAGE_UNAVAILABLE")).toBe(true);
  expect(isRetryableFailure("INVALID_COMMAND")).toBe(false);
});

it("solo responde al fallo del comando pendiente, aunque haya dos respuestas tras reintentar", () => {
  const failure = failureSchema.parse({
    commandId: "633c002f-f8c0-491c-8e11-6d593f906e97",
    code: "STALE_REVISION",
    message: "La partida cambió",
  });
  expect(commandFailure(failure, "siguiente")).toBe("ignore");
  expect(commandFailure(failure)).toBe("ignore");
  expect(commandFailure({ code: failure.code }, "siguiente")).toBe("ignore");
  expect(commandFailure(failure, failure.commandId ?? undefined)).toBe(
    "reject",
  );
  expect(
    commandFailure(
      { ...failure, code: "STORAGE_UNAVAILABLE" },
      failure.commandId ?? undefined,
    ),
  ).toBe("retry");
});
