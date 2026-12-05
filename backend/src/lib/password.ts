import {
  randomBytes,
  scrypt,
  timingSafeEqual,
} from "node:crypto";

const KEY_LENGTH = 64;

const SCRYPT_N = 1 << 15;
const SCRYPT_R = 8;
const SCRYPT_P = 1;

// Асинхронное получение хэша пароля.
function deriveKey(
  password: string,
  salt: Buffer,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      password,
      salt,
      KEY_LENGTH,
      {
        N: SCRYPT_N,
        r: SCRYPT_R,
        p: SCRYPT_P,
        maxmem: 128 * 1024 * 1024,
      },
      (error, derivedKey) => {
        if (error) {
          reject(error);
          return;
        }

        resolve(Buffer.from(derivedKey));
      },
    );
  });
}

// Создание хэша пароля.
export async function hashPassword(
  password: string,
): Promise<string> {
  const salt = randomBytes(16);

  const hash = await deriveKey(password, salt);

  return [
    "scrypt",
    SCRYPT_N,
    SCRYPT_R,
    SCRYPT_P,
    salt.toString("base64url"),
    hash.toString("base64url"),
  ].join("$");
}

// Проверка введённого пароля.
export async function verifyPassword(
  password: string,
  storedHash: string,
): Promise<boolean> {
  try {
    const parts = storedHash.split("$");

    if (parts.length !== 6 || parts[0] !== "scrypt") {
      return false;
    }

    const [, n, r, p, saltString, hashString] = parts;

    if (
      Number(n) !== SCRYPT_N ||
      Number(r) !== SCRYPT_R ||
      Number(p) !== SCRYPT_P
    ) {
      return false;
    }

    const salt = Buffer.from(saltString, "base64url");
    const originalHash = Buffer.from(hashString, "base64url");

    if (
      salt.length !== 16 ||
      originalHash.length !== KEY_LENGTH
    ) {
      return false;
    }

    const candidateHash = await deriveKey(password, salt);

    return timingSafeEqual(originalHash, candidateHash);
  } catch {
    return false;
  }
}