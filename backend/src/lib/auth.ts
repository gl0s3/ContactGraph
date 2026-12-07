import "dotenv/config";

import type { RequestHandler } from "express";
import { SignJWT, jwtVerify } from "jose";

import { db } from "../../prisma/db";
import { hashPassword, verifyPassword } from "./password";
import { EMAIL_TYPE, PHONE_TYPE } from "./types";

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

async function createToken(userId: number): Promise<string> {
  return await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(userId))
    .setIssuer(JWT_ISSUER)
    .setAudience(JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(TOKEN_EXPIRES_IN)
    .sign(JWT_SECRET);
}

// ==================== REGISTER ====================

export async function registerUser(body: unknown) {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new AuthError(400, "Некорректные данные");
  }

  const data = body as Record<string, unknown>;

  const { name, email, password } = data;

  if (typeof name !== "string" || name.trim().length === 0 || name.trim().length > 80) {
    throw new AuthError(400, "Имя обязательно и должно содержать не более 80 символов");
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
      [PHONE_TYPE, EMAIL_TYPE].map((name) => ({ name, userId, isDefault })),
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

  const token = await createToken(user.id);

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
    },
    token,
    tokenType: "Bearer",
    expiresIn: TOKEN_EXPIRES_SECONDS,
  };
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

  const token = await createToken(user.id);

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
    },
    token,
    tokenType: "Bearer",
    expiresIn: TOKEN_EXPIRES_SECONDS,
  };
}

// ==================== AUTH MIDDLEWARE ====================

export const authenticateToken: RequestHandler = async (req, res, next) => {
  const authorization = req.headers.authorization;

  if (!authorization) {
    return res.status(401).json({
      error: "Требуется авторизация",
    });
  }

  const parts = authorization.trim().split(/\s+/);

  if (parts.length !== 2 || parts[0] !== "Bearer" || !parts[1]) {
    return res.status(401).json({
      error: "Некорректный формат токена",
    });
  }

  let userId: number;

  try {
    const { payload } = await jwtVerify(parts[1], JWT_SECRET, {
      algorithms: ["HS256"],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    });

    userId = Number(payload.sub);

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
