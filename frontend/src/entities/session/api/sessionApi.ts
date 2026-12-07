import { api } from "@/shared/api";
import type { AuthResult, Credentials, User } from "../model/session";

export async function register(credentials: Credentials & { name: string }) {
  const { data } = await api.post<AuthResult>("/auth/register", credentials);
  return data;
}

export async function login(credentials: Credentials) {
  const { data } = await api.post<AuthResult>("/auth/login", credentials);
  return data;
}

export async function getCurrentUser(signal: AbortSignal) {
  const { data } = await api.get<{ user: User }>("/auth/me", { signal });
  return data.user;
}

export async function deleteAccount() {
  await api.delete("/auth/me");
}
