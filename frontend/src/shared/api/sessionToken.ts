interface SessionToken {
  token: string;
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
      "token" in value &&
      typeof value.token === "string" &&
      value.token &&
      "expiresAt" in value &&
      typeof value.expiresAt === "number" &&
      Number.isFinite(value.expiresAt)
    ) {
      return { token: value.token, expiresAt: value.expiresAt };
    }
  } catch {
    // An unavailable or malformed browser store cannot restore a session.
  }
  return null;
}

export function storeSessionToken(session: SessionToken) {
  sessionStorage.setItem(storageKey, JSON.stringify(session));
}

export function clearSessionToken(expectedToken?: string) {
  if (expectedToken && readSessionToken()?.token !== expectedToken) return;
  sessionStorage.removeItem(storageKey);
  events.dispatchEvent(new Event("cleared"));
}

export function onSessionCleared(callback: () => void) {
  events.addEventListener("cleared", callback);
  return () => events.removeEventListener("cleared", callback);
}
