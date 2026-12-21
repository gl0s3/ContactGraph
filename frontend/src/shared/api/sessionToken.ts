interface SessionToken {
  sessionId: string;
  expiresAt: number;
}

const storageKey = "contactgraph.session";
const events = new EventTarget();

export function readSessionToken(): SessionToken | null {
  try {
    const raw = sessionStorage.getItem(storageKey);
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (
      value &&
      typeof value === "object" &&
      "sessionId" in value &&
      typeof value.sessionId === "string" &&
      value.sessionId &&
      "expiresAt" in value &&
      typeof value.expiresAt === "number" &&
      Number.isFinite(value.expiresAt)
    ) {
      return { sessionId: value.sessionId, expiresAt: value.expiresAt };
    }
  } catch {
    // An unavailable or malformed browser store cannot restore a session.
  }
  return null;
}

export function storeSessionToken(session: SessionToken) {
  sessionStorage.setItem(storageKey, JSON.stringify(session));
}

export function clearSessionToken(expectedId?: string) {
  if (expectedId && readSessionToken()?.sessionId !== expectedId) return;
  sessionStorage.removeItem(storageKey);
  events.dispatchEvent(new Event("cleared"));
}

export function onSessionCleared(callback: () => void) {
  events.addEventListener("cleared", callback);
  return () => events.removeEventListener("cleared", callback);
}
