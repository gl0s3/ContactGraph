import { api } from "@/shared/api";
import { useEffect, useState } from "react";
import { getCurrentUser, type AuthResult, type User } from "@/entities/session";
import {
  clearSessionToken,
  onSessionCleared,
  readSessionToken,
  storeSessionToken,
} from "@/shared/api/sessionToken";

type Session =
  | { status: "loading" | "guest" | "error" }
  | { status: "authenticated"; user: User; expiresAt: number };

export function useSession() {
  const [session, setSession] = useState<Session>(() => ({
    status: readSessionToken() ? "loading" : "guest",
  }));
  const [attempt, setAttempt] = useState(0);

  useEffect(() => onSessionCleared(() => setSession({ status: "guest" })), []);

  useEffect(() => {
    const stored = readSessionToken();
    if (!stored) return;
    if (stored.expiresAt <= Date.now()) {
      clearSessionToken(stored.sessionId);
      return;
    }

    const controller = new AbortController();
    void getCurrentUser(controller.signal)
      .then((user) => {
        if (!controller.signal.aborted && readSessionToken()?.sessionId === stored.sessionId) {
          setSession({ status: "authenticated", user, expiresAt: stored.expiresAt });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted && readSessionToken()?.sessionId === stored.sessionId) {
          setSession({ status: "error" });
        }
      });
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => {
    if (session.status !== "authenticated") return;
    const timer = window.setTimeout(
      () => clearSessionToken(),
      Math.max(0, session.expiresAt - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [session]);

  return {
    session,
    signIn({ user, sessionId, expiresIn }: AuthResult) {
      const expiresAt = Date.now() + expiresIn * 1000;
      storeSessionToken({ sessionId, expiresAt });
      setSession({ status: "authenticated", user, expiresAt });
    },
    signOut() {
      const current = readSessionToken();
      if (current)
        void api
          .post("/auth/logout", null, {
            headers: { "X-Session-Id": current.sessionId },
          })
          .catch(() => undefined);
      clearSessionToken();
    },
    retry() {
      if (!readSessionToken()) {
        setSession({ status: "guest" });
        return;
      }
      setSession({ status: "loading" });
      setAttempt((previous) => previous + 1);
    },
  };
}
