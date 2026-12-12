import type { RequestHandler, ErrorRequestHandler } from "express";

export const securityHeaders: RequestHandler = (_req, res, next) => {
  res.set({
    "Cache-Control": "no-store",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Cross-Origin-Resource-Policy": "same-origin",
  });
  next();
};

export function rateLimit(limit: number, windowSeconds: number): RequestHandler {
  const clients = new Map<string, number>();
  let reset = 0;
  return (req, res, next) => {
    const now = Date.now();
    if (now >= reset) {
      clients.clear();
      reset = now + windowSeconds * 1000;
    }
    const key = req.ip ?? "unknown";
    const count = clients.get(key) ?? 0;
    if (count >= limit || (count === 0 && clients.size >= 50000)) {
      res.set("Retry-After", String(Math.ceil((reset - now) / 1000)));
      return res.status(429).json({ error: "Слишком много запросов. Повторите позже." });
    }
    clients.set(key, count + 1);
    next();
  };
}

export const handleError: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.status === 413) return res.status(413).json({ error: "Слишком большой запрос" });
  if (error.status === 400) return res.status(400).json({ error: "Некорректный запрос" });
  res.status(500).json({ error: "Внутренняя ошибка сервера" });
};
