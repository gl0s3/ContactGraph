import axios from "axios";
import { clearSessionToken, readSessionToken } from "./sessionToken";

export const api = axios.create({
  baseURL: "/api",
  timeout: 10000,
});

api.interceptors.request.use((config) => {
  if (config.url === "/auth/login" || config.url === "/auth/register") return config;

  const session = readSessionToken();
  if (session && session.expiresAt <= Date.now()) {
    clearSessionToken(session.token);
    throw new Error("Сеанс истёк. Войдите снова.");
  }
  if (session) config.headers.set("Authorization", `Bearer ${session.token}`);
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError<{ error?: unknown }>(error)) {
      const authorization = error.config?.headers.get("Authorization");
      if (error.response?.status === 401 && typeof authorization === "string") {
        clearSessionToken(authorization.slice("Bearer ".length));
      }
      const message = error.response?.data?.error;
      if (typeof message === "string") {
        return Promise.reject(new Error(message, { cause: error }));
      }
    }
    return Promise.reject(error);
  },
);
