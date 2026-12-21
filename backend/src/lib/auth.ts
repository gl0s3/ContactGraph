import { SHORT_TEXT_LIMIT } from "./limits";
import "dotenv/config";

import { randomUUID } from "node:crypto";
import type { Request, Response, RequestHandler } from "express";
import { SignJWT, jwtVerify } from "jose";

import { db } from "../../prisma/db";
import { hashPassword, verifyPassword } from "./password";
import { EMAIL_TYPE, PHONE_TYPE, TELEGRAM_TYPE } from "./types";

// ==================== CONFIGURATION ====================

const JWT_SECRET_VALUE = process.env.JWT_SECRET;

if (!JWT_SECRET_VALUE || Buffer.byteLength(JWT_SECRET_VALUE) < 32) {
  throw new Error("JWT_SECRET отсутствует или слишком короткий");
}

const JWT_SECRET = new TextEncoder().encode(JWT_SECRET_VALUE);

const JWT_ISSUER = "contactgraph";
const JWT_AUDIENCE = "contactgraph-api";

const TOKEN_EXPIRES_IN = "1h";
const TOKEN_EXPIRES_SECONDS = 3600;

const LEGACY_IMPORT_EMAIL = "legacy-import@contactgraph.invalid";

// ==================== ERRORS ====================

export class AuthError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = "AuthError";
  }
}

// ==================== USER TYPES ====================

export interface AuthUser {
  id: number;
  name: string;
  email: string;
}

// ==================== TOKEN ====================

// A single backend process owns the session registry. Restarting it signs everyone out.
const sessions = new Map<string, { userId: number; expires: number; browser: boolean }>();
setInterval(() => {
  const now = Date.now();
  for (const [id, session] of sessions) if (session.expires <= now) sessions.delete(id);
}, 60000).unref();

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict",
  path: "/api",
} as const;

export async function sendSession(req: Request, res: Response, user: AuthUser) {
  const id = randomUUID();
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setJti(id)
    .setSubject(String(user.id))
    .setIssuer(JWT_ISSUER)
    .setAudience(JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(TOKEN_EXPIRES_IN)
    .sign(JWT_SECRET);
  const browser = req.get("X-Session-Mode") === "cookie";
  const ttl = TOKEN_EXPIRES_SECONDS * 1000;
  sessions.set(id, { userId: user.id, expires: Date.now() + ttl, browser });
  if (browser) {
    res.cookie("cg_" + id, token, { ...cookieOptions, maxAge: ttl });
    return res.json({ user, sessionId: id, expiresIn: TOKEN_EXPIRES_SECONDS });
  }
  return res.json({ user, token, tokenType: "Bearer", expiresIn: TOKEN_EXPIRES_SECONDS });
}

export function revokeSession(res: Response, all = false) {
  const id = res.locals.sessionId;
  if (sessions.get(id)?.browser) res.clearCookie("cg_" + id, cookieOptions);
  sessions.delete(id);
  if (all) {
    for (const [key, session] of sessions)
      if (session.userId === res.locals.authUser.id) sessions.delete(key);
  }
}

// ==================== REGISTER ====================

export async function registerUser(body: unknown) {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new AuthError(400, "Некорректные данные");
  }

  const data = body as Record<string, unknown>;

  const { name, email, password } = data;

  if (typeof name !== "string" || name.trim().length === 0 || name.length > SHORT_TEXT_LIMIT) {
    throw new AuthError(400, `Имя обязательно и должно содержать не более ${SHORT_TEXT_LIMIT} символов`);
  }

  if (
    typeof email !== "string" ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  ) {
    throw new AuthError(400, "Некорректный email");
  }

  if (
    typeof password !== "string" ||
    !password.trim() ||
    password.length < 8 ||
    Buffer.byteLength(password, "utf8") > 128
  ) {
    throw new AuthError(400, "Пароль должен содержать не менее 8 символов");
  }

  const normalizedName = name.trim();
  const normalizedEmail = email.trim().toLowerCase();

  if (normalizedEmail === LEGACY_IMPORT_EMAIL) {
    throw new AuthError(400, "Этот email зарезервирован");
  }

  const passwordHash = await hashPassword(password);

  // Создаём пользователя внутри транзакции.
  const user = await db.transaction(async (tx) => {
    const existingUser = await tx.orm.User.where({ email: normalizedEmail }).first();

    if (existingUser) {
      throw new AuthError(409, "Пользователь с таким email уже существует");
    }

    const created = await tx.orm.User.create({
      name: normalizedName,
      email: normalizedEmail,
      passwordHash,
    });
    if (!created) throw new Error("Не удалось создать пользователя");

    const userId = created.id;
    const isDefault = 1;
    await tx.orm.ContactMethodType.createAll(
      [PHONE_TYPE, EMAIL_TYPE, TELEGRAM_TYPE].map((name) => ({
        name,
        userId,
        isDefault,
        isUnique: 1,
      })),
    );
    await tx.orm.CategoryType.createAll([
      { name: "Семья", color: "#e64980", userId, isDefault },
      { name: "Друзья", color: "#228be6", userId, isDefault },
      { name: "Работа", color: "#2f9e44", userId, isDefault },
      { name: "Учёба", color: "#51cf66", userId, isDefault },
    ]);
    await tx.orm.RelationType.createAll(
      ["Родственник", "Друг", "Коллега"].map((name) => ({ name, userId, isDefault })),
    );
    await tx.orm.ImportantDateType.create({ name: "День рождения", userId, isDefault });
    return created;
  });

  return { id: user.id, name: user.name, email: user.email };
}

// ==================== LOGIN ====================

export async function loginUser(body: unknown) {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new AuthError(400, "Некорректные данные");
  }

  const data = body as Record<string, unknown>;

  const { email, password } = data;

  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    email.length > 254 ||
    Buffer.byteLength(password, "utf8") > 128
  ) {
    throw new AuthError(400, "Некорректные данные");
  }

  const normalizedEmail = email.trim().toLowerCase();

  if (normalizedEmail === LEGACY_IMPORT_EMAIL) {
    throw new AuthError(401, "Неверный email или пароль");
  }

  const user = await db.orm.User.where({ email: normalizedEmail }).first();

  // Не сообщаем, существует ли такой email.
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    throw new AuthError(401, "Неверный email или пароль");
  }

  return { id: user.id, name: user.name, email: user.email };
}

// ==================== AUTH MIDDLEWARE ====================

export const authenticateToken: RequestHandler = async (req, res, next) => {
  const sessionId = req.get("X-Session-Id");
  const prefix = "cg_" + sessionId + "=";
  const token = sessionId
    ? req.headers.cookie
        ?.split(/;\s*/)
        .find((part) => part.startsWith(prefix))
        ?.slice(prefix.length)
    : /^Bearer\s+(\S+)$/.exec(req.headers.authorization ?? "")?.[1];
  if (!token) return res.status(401).json({ error: "Требуется авторизация" });

  let userId: number;

  try {
    const { payload } = await jwtVerify(token, JWT_SECRET, {
      algorithms: ["HS256"],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    });

    userId = Number(payload.sub);

    const active = payload.jti && sessions.get(payload.jti);
    if (
      !active ||
      active.userId !== userId ||
      active.expires <= Date.now() ||
      active.browser !== Boolean(sessionId) ||
      (sessionId && sessionId !== payload.jti)
    ) {
      throw new Error("Сеанс завершён");
    }
    res.locals.sessionId = payload.jti;
    if (!Number.isSafeInteger(userId) || userId <= 0) {
      throw new Error("Некорректный user ID");
    }
  } catch {
    return res.status(401).json({
      error: "Недействительный или просроченный токен",
    });
  }

  try {
    const user = await db.orm.User.where({ id: userId }).first();

    if (!user) {
      return res.status(401).json({
        error: "Пользователь не найден",
      });
    }

    // Сохраняем информацию об авторизованном пользователе.
    res.locals.authUser = {
      id: user.id,
      name: user.name,
      email: user.email,
    } satisfies AuthUser;

    next();
  } catch (error) {
    next(error);
  }
};
export async function deleteAccount(userId: number) {
  await db.orm.User.where({ id: userId }).deleteAndCount();
}
