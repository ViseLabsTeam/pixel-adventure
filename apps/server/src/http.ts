import express from "express";
import { ZodError } from "zod";
import { RuleError } from "@umbral/core";
import { originAllowed } from "./origin-policy.js";

const windowMs = 60_000;
const requestsPerMinute = 120;

export function configureHttp(
  app: express.Express,
  allowed: readonly string[],
) {
  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use("/api", (_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  app.use((req, res, next) => {
    const host = req.headers["x-forwarded-host"] ?? req.headers.host;
    if (!originAllowed(req.headers.origin, host, allowed)) {
      res.status(403).json({ message: "Origen no permitido." });
      return;
    }
    next();
  });

  const requests = new Map<string, { at: number; count: number }>();
  app.use("/api", (req, res, next) => {
    const key = req.ip ?? "local";
    const now = Date.now();
    let record = requests.get(key);
    if (!record || now - record.at >= windowMs) {
      record = { at: now, count: 0 };
      requests.set(key, record);
    }
    if (++record.count > requestsPerMinute) {
      res
        .status(429)
        .json({ message: "Demasiados intentos. Esperá un minuto." });
      return;
    }
    next();
  });
  app.use(express.json({ limit: "16kb" }));

  const sweep = setInterval(() => {
    const now = Date.now();
    for (const [key, record] of requests)
      if (now - record.at >= windowMs) requests.delete(key);
  }, windowMs);
  sweep.unref();
  return () => clearInterval(sweep);
}

export function httpErrorHandler(
  error: unknown,
  _req: express.Request,
  res: express.Response,
  _next: express.NextFunction,
) {
  if (error instanceof RuleError) {
    res
      .status(error.code === "UNAUTHORIZED" ? 401 : 400)
      .json({ code: error.code, message: error.message });
    return;
  }
  if (error instanceof ZodError) {
    res.status(400).json({
      code: "INVALID_INPUT",
      message: "Revisá el nombre, código y personaje elegidos.",
    });
    return;
  }
  // Los errores del parser pueden contener fragmentos del cuerpo de la solicitud.
  if (error instanceof Error && "type" in error) {
    switch (error.type) {
      case "entity.parse.failed":
      case "request.size.invalid":
        res
          .status(400)
          .json({ code: "INVALID_INPUT", message: "JSON inválido." });
        return;
      case "entity.too.large":
        res.status(413).json({
          code: "INVALID_INPUT",
          message: "Solicitud demasiado grande.",
        });
        return;
      case "encoding.unsupported":
      case "charset.unsupported":
        res.status(415).json({
          code: "INVALID_INPUT",
          message: "Codificación no admitida.",
        });
        return;
    }
  }
  console.error("http_error");
  res.status(503).json({
    code: "UNAVAILABLE",
    message: "No pudimos guardar la operación. Intentá nuevamente.",
  });
}
