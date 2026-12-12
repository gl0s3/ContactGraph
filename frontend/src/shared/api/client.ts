import axios from "axios";
import { clearSessionToken, readSessionToken } from "./sessionToken";

export const api = axios.create({
  baseURL: "/api",
  timeout: 10000,
  headers: { "X-Session-Mode": "cookie" },
});

api.interceptors.request.use((config) => {
  if (
    config.url === "/auth/logout" ||
    config.url === "/auth/login" ||
    config.url === "/auth/register"
  )
    return config;

  const session = readSessionToken();
  if (session && session.expiresAt <= Date.now()) {
    clearSessionToken(session.sessionId);
    throw new Error("Сеанс истёк. Войдите снова.");
  }
  if (session) config.headers.set("X-Session-Id", session.sessionId);
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError<{ error?: unknown }>(error)) {
      const sessionId = error.config?.headers.get("X-Session-Id");
      if (error.response?.status === 401 && typeof sessionId === "string") {
        clearSessionToken(sessionId);
      }
      const message = error.response?.data?.error;
      if (typeof message === "string") {
        return Promise.reject(new Error(message, { cause: error }));
      }
    }
    return Promise.reject(error);
  },
);
