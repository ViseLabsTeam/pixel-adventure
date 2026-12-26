export function isRetryableFailure(code: string) {
  return code === "STORAGE_UNAVAILABLE" || code === "RATE_LIMITED";
}

// Una respuesta tardía a un reintento anterior no cancela la intención que
// se está guardando ahora.
export function commandFailure(
  failure: { commandId?: string | null; code: string },
  pendingId?: string,
) {
  if (!pendingId || failure.commandId !== pendingId) return "ignore";
  return isRetryableFailure(failure.code) ? "retry" : "reject";
}
