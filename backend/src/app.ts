import { SHORT_TEXT_LIMIT } from "./lib/limits";
import { handleError, rateLimit, securityHeaders } from "./lib/security";
import express from "express";

import {
  updateRelation,
  RelationConflictError,
  createContact,
  createRelation,
  getAllContacts,
  getAllRelations,
  updateContact,
  deleteContact,
  deleteRelation,
  ResourceNotFoundError,
  ContactInputError,
  isValidPhone,
  isValidEmail,
} from "./lib/contacts";

import {
  DictionaryError,
  getAllCategoryTypes,
  createCategoryType,
  updateCategoryType,
  deleteCategoryType,
  getAllRelationTypes,
  createRelationType,
  updateRelationType,
  deleteRelationType,
  getAllContactMethodTypes,
  createContactMethodType,
  updateContactMethodType,
  deleteContactMethodType,
  getAllImportantDateTypes,
  createImportantDateType,
  updateImportantDateType,
  deleteImportantDateType,
} from "./lib/types";

import {
  AuthError,
  authenticateToken,
  deleteAccount,
  loginUser,
  registerUser,
  sendSession,
  revokeSession,
} from "./lib/auth";

export const app = express();

app.disable("x-powered-by");
if (process.env.TRUST_PROXY === "1") app.set("trust proxy", 1);
app.use(securityHeaders);
app.use(rateLimit(300, 60));
app.use(["/auth/register", "/auth/login"], rateLimit(15, 300));
app.use(express.json({ limit: "64kb" }));

// ==================== AUTH ====================

// Регистрация
app.post("/auth/register", async (req, res) => {
  try {
    const result = await registerUser(req.body);

    return sendSession(req, res.status(201), result);
  } catch (error) {
    if (error instanceof AuthError) {
      return res.status(error.statusCode).json({
        error: error.message,
      });
    }

    console.error("Ошибка регистрации:", error);

    return res.status(500).json({
      error: "Ошибка при регистрации",
    });
  }
});

// Вход
app.post("/auth/login", async (req, res) => {
  try {
    const result = await loginUser(req.body);

    return sendSession(req, res.status(200), result);
  } catch (error) {
    if (error instanceof AuthError) {
      return res.status(error.statusCode).json({
        error: error.message,
      });
    }

    console.error("Ошибка авторизации:", error);

    return res.status(500).json({
      error: "Ошибка при входе",
    });
  }
});

// Информация о текущем пользователе
app.get("/auth/me", authenticateToken, (req, res) => {
  return res.status(200).json({
    user: res.locals.authUser,
  });
});

app.post("/auth/logout", authenticateToken, (_req, res) => {
  revokeSession(res);
  return res.sendStatus(204);
});

app.delete("/auth/me", authenticateToken, async (_req, res) => {
  try {
    await deleteAccount(res.locals.authUser.id);
    revokeSession(res, true);
    return res.sendStatus(204);
  } catch (error) {
    console.error("Ошибка при удалении аккаунта:", error);
    return res.status(500).json({ error: "Не удалось удалить аккаунт" });
  }
});

// ==================== CONTACTS ====================

// Получение всех контактов пользователя.
app.get("/contacts", authenticateToken, async (req, res) => {
  try {
    const userId = res.locals.authUser.id;

    const contacts = await getAllContacts(userId);

    return res.status(200).json(contacts);
  } catch (error) {
    console.error("Ошибка при загрузке контактов:", error);

    return res.status(500).json({
      error: "Ошибка при загрузке контактов",
    });
  }
});

function readDetails(items: unknown, dates: boolean) {
  if (items === undefined) return undefined;
  if (!Array.isArray(items)) throw new ContactInputError("Ожидается список");
  if (items.length > 50) throw new ContactInputError("Максимум 50 записей");
  return items.map((item) => {
    if (
      !item ||
      !Number.isSafeInteger(item.typeId) ||
      item.typeId < 1 ||
      typeof item.value !== "string" ||
      !item.value.trim()
    ) {
      throw new ContactInputError("Укажите тип и значение для каждой записи");
    }
    if (!dates && item.value.length > SHORT_TEXT_LIMIT)
      throw new ContactInputError(`Способ связи должен содержать не более ${SHORT_TEXT_LIMIT} символов`);
    const value = item.value.trim();
    if (
      dates &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(value) ||
        !Number.isFinite(Date.parse(value)) ||
        new Date(value).toISOString().slice(0, 10) !== value)
    ) {
      throw new ContactInputError("Некорректная дата");
    }
    const noteLimit = dates ? SHORT_TEXT_LIMIT : 2000;
    if (item.notes != null && (typeof item.notes !== "string" || item.notes.length > noteLimit))
      throw new ContactInputError("Некорректное примечание");
    return {
      typeId: Number(item.typeId),
      value: String(value),
      notes: typeof item.notes === "string" ? item.notes.trim() : null,
    };
  });
}

function readContactFields(body: unknown) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new ContactInputError("Некорректные данные");
  }
  const {
    name,
    secondName,
    lastName,
    address,
    notes,
    phone,
    email,
    categoryIds,
    importantDates,
    contactMethods,
    ...unknown
  } = body as Record<string, unknown>;
  if (contactMethods !== undefined && (phone !== undefined || email !== undefined))
    throw new ContactInputError("Передайте способы связи одним списком");
  if (Object.keys(unknown).length) throw new ContactInputError("Переданы неизвестные поля");
  if (name !== undefined && (typeof name !== "string" || !name.trim())) {
    throw new ContactInputError("Имя должно быть непустой строкой");
  }
  if (phone !== undefined) {
    if (typeof phone !== "string" || !isValidPhone(phone)) {
      throw new ContactInputError("Введите корректный телефон в международном формате");
    }
  }
  if (
    email !== undefined &&
    email !== null &&
    (typeof email !== "string" || (email.trim() && !isValidEmail(email.trim())))
  ) {
    throw new ContactInputError("Некорректная электронная почта");
  }

  for (const [key, limit] of Object.entries({
    name: SHORT_TEXT_LIMIT,
    secondName: SHORT_TEXT_LIMIT,
    lastName: SHORT_TEXT_LIMIT,
    address: 512,
    notes: 4000,
    phone: SHORT_TEXT_LIMIT,
    email: SHORT_TEXT_LIMIT,
  })) {
    const value = (body as Record<string, unknown>)[key];
    if (typeof value === "string" && value.length > limit)
      throw new ContactInputError("Превышена длина поля " + key + " (максимум " + limit + ")");
  }
  const optionalFields = { secondName, lastName, address, notes };
  const fields: Partial<Record<keyof typeof optionalFields, string | null>> = {};
  for (const key of ["secondName", "lastName", "address", "notes"] as const) {
    const value = optionalFields[key];
    if (value !== undefined && value !== null && typeof value !== "string") {
      throw new ContactInputError("Некорректный формат дополнительных данных");
    }
    if (value !== undefined) fields[key] = value;
  }

  let selectedIds: number[] | undefined;
  if (categoryIds !== undefined) {
    if (
      !Array.isArray(categoryIds) ||
      categoryIds.length > 100 ||
      !categoryIds.every(
        (id: unknown): id is number => typeof id === "number" && Number.isSafeInteger(id) && id > 0,
      )
    ) {
      throw new ContactInputError("Некорректный список категорий");
    }
    selectedIds = [...new Set(categoryIds)];
  }

  return {
    ...fields,
    name: name?.trim(),
    phone: typeof phone === "string" ? phone : undefined,
    email: typeof email === "string" ? email.trim() || null : email,
    categoryIds: selectedIds,
    contactMethods: readDetails(contactMethods, false)?.map(({ typeId, value }) => ({
      typeId,
      value,
    })),
    importantDates: readDetails(importantDates, true),
  };
}

app.post("/contacts", authenticateToken, async (req, res) => {
  try {
    const { name, phone, ...fields } = readContactFields(req.body);
    if (!name) throw new ContactInputError("Введите имя");
    const contact = await createContact(res.locals.authUser.id, { ...fields, name, phone });
    return res.status(201).json(contact);
  } catch (error) {
    if (error instanceof DictionaryError)
      return res.status(error.statusCode).json({ error: error.message });
    if (error instanceof ContactInputError) return res.status(400).json({ error: error.message });
    if (error instanceof ResourceNotFoundError)
      return res.status(404).json({ error: error.message });
    console.error("Ошибка при создании контакта:", error);
    return res.status(500).json({ error: "Ошибка при создании контакта" });
  }
});

app.put("/contacts/:id", authenticateToken, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0)
      throw new ContactInputError("Некорректный ID контакта");
    const fields = readContactFields(req.body);
    if (Object.values(fields).every((value) => value === undefined)) {
      throw new ContactInputError("Нет данных для изменения");
    }
    const contact = await updateContact(id, res.locals.authUser.id, fields);
    if (!contact) return res.status(404).json({ error: "Контакт не найден" });
    return res.status(200).json(contact);
  } catch (error) {
    if (error instanceof DictionaryError)
      return res.status(error.statusCode).json({ error: error.message });
    if (error instanceof ContactInputError) return res.status(400).json({ error: error.message });
    if (error instanceof ResourceNotFoundError)
      return res.status(404).json({ error: error.message });
    console.error("Ошибка при обновлении контакта:", error);
    return res.status(500).json({ error: "Ошибка при обновлении контакта" });
  }
});

app.delete("/contacts/:id", authenticateToken, async (req, res) => {
  try {
    const userId = res.locals.authUser.id;
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        error: "Некорректный ID контакта",
      });
    }

    const deletedContact = await deleteContact(id, userId);

    if (!deletedContact) {
      return res.status(404).json({
        error: "Контакт не найден",
      });
    }

    return res.status(200).json({
      message: "Контакт удалён",
      contact: deletedContact,
    });
  } catch (error) {
    console.error("Ошибка при удалении контакта:", error);

    return res.status(500).json({
      error: "Ошибка при удалении контакта",
    });
  }
});

// ==================== RELATIONS ====================

// Получение связей пользователя.
app.get("/relations", authenticateToken, async (req, res) => {
  try {
    const userId = res.locals.authUser.id;

    const relations = await getAllRelations(userId);

    return res.status(200).json(relations);
  } catch (error) {
    console.error("Ошибка при загрузке связей:", error);

    return res.status(500).json({
      error: "Ошибка при загрузке связей",
    });
  }
});

const SQLITE_CONSTRAINT_FOREIGNKEY = 787;
const SQLITE_CONSTRAINT_PRIMARYKEY = 1555;

// Создание связи.
app.post("/relations", authenticateToken, saveRelation);
app.put("/relations/:id1/:id2/:typeId", authenticateToken, saveRelation);

async function saveRelation(req: import("express").Request, res: import("express").Response) {
  const userId = res.locals.authUser.id;

  const { id1, id2, typeId, bidirectional = false } = req.body ?? {};

  if (
    ![id1, id2].every((id) => Number.isSafeInteger(id) && (id > 0 || id === -userId)) ||
    !Number.isSafeInteger(typeId) ||
    typeId < 1
  ) {
    return res.status(400).json({
      error: "Некорректные участники или тип связи",
    });
  }

  if (id1 === id2) {
    return res.status(400).json({
      error: "Выберите два разных контакта",
    });
  }

  if (bidirectional !== false) {
    return res.status(400).json({
      error: "Двунаправленные связи не поддерживаются",
    });
  }

  try {
    const data = { id1, id2, typeId };

    if (req.method === "PUT") {
      const previous = {
        id1: Number(req.params.id1),
        id2: Number(req.params.id2),
        typeId: Number(req.params.typeId),
      };
      if (!Object.values(previous).every(Number.isSafeInteger))
        return res.status(400).json({ error: "Некорректная связь" });
      await updateRelation(userId, previous, data);
      return res.sendStatus(204);
    }
    const relation = await createRelation(userId, data);

    return res.status(201).json(relation);
  } catch (error) {
    if (error instanceof RelationConflictError)
      return res.status(409).json({ error: error.message });
    if (error instanceof ResourceNotFoundError) {
      return res.status(404).json({
        error: "Контакт или тип связи не найден",
      });
    }

    const cause = error instanceof Error ? error.cause : undefined;

    const code = cause instanceof Error && "errcode" in cause ? cause.errcode : undefined;

    if (code === SQLITE_CONSTRAINT_FOREIGNKEY) {
      return res.status(404).json({
        error: "Контакт или тип связи не найден",
      });
    }

    if (code === SQLITE_CONSTRAINT_PRIMARYKEY) {
      return res.status(409).json({
        error: "Такая связь уже существует",
      });
    }

    console.error("Ошибка при создании связи:", error);

    return res.status(500).json({
      error: "Ошибка при создании связи",
    });
  }
}

// ==================== DICTIONARY ROUTES ====================

app.delete("/relations/:id1/:id2/:typeId", authenticateToken, async (req, res) => {
  const { id1, id2, typeId } = req.params;
  const data = { id1: Number(id1), id2: Number(id2), typeId: Number(typeId) };
  if (!Object.values(data).every(Number.isSafeInteger))
    return res.status(400).json({ error: "Некорректная связь" });
  try {
    const count = await deleteRelation(res.locals.authUser.id, data);
    if (!count) return res.status(404).json({ error: "Связь не найдена" });
    return res.sendStatus(204);
  } catch (error) {
    if (error instanceof ResourceNotFoundError)
      return res.status(404).json({ error: "Связь не найдена" });
    throw error;
  }
});

type DictionaryCreateData = {
  name: string;
  userId: number;
  color?: string;
  isUnique?: number;
};

type DictionaryUpdateData = {
  name: string;
  color?: string;
  isUnique?: number;
};

type DictionaryFunctions = {
  getAll: (userId: number) => Promise<unknown>;

  create: (data: DictionaryCreateData) => Promise<unknown>;

  update: (id: number, userId: number, data: DictionaryUpdateData) => Promise<unknown>;

  remove: (id: number, userId: number) => Promise<unknown>;
};

// Проверка HEX-цвета.
function isValidColor(color: unknown): color is string {
  return typeof color === "string" && /^#[0-9a-fA-F]{6}$/.test(color);
}

function registerDictionaryRoutes(
  path: string,
  functions: DictionaryFunctions,
  options: { supportsColor?: boolean } = {},
) {
  // ==================== GET ====================

  app.get(path, authenticateToken, async (req, res) => {
    try {
      const userId = res.locals.authUser.id;

      const items = await functions.getAll(userId);

      return res.status(200).json(items);
    } catch (error) {
      console.error(`Ошибка при загрузке ${path}:`, error);

      return res.status(500).json({
        error: "Ошибка при загрузке данных",
      });
    }
  });

  // ==================== POST ====================

  app.post(path, authenticateToken, async (req, res) => {
    try {
      const userId = res.locals.authUser.id;
      if (req.body?.isDefault !== undefined) {
        return res.status(400).json({ error: "Поле isDefault устанавливает сервер" });
      }
      const name = req.body?.name;
      const color = req.body?.color;
      const isUnique = req.body?.isUnique;
      if (
        isUnique !== undefined &&
        (path !== "/contact-method-types" || typeof isUnique !== "boolean")
      )
        return res.status(400).json({ error: "Некорректный параметр уникальности" });

      if (typeof name !== "string" || name.trim().length === 0 || name.length > SHORT_TEXT_LIMIT) {
        return res.status(400).json({
          error: `Введите название от 1 до ${SHORT_TEXT_LIMIT} символов`,
        });
      }

      if (options.supportsColor && color !== undefined && !isValidColor(color)) {
        return res.status(400).json({
          error: "Цвет должен иметь формат #RRGGBB",
        });
      }

      const data: DictionaryCreateData = {
        name: name.trim(),
        userId,
        ...(isUnique === undefined ? {} : { isUnique: Number(isUnique) }),
        ...(options.supportsColor && color !== undefined ? { color: color.toLowerCase() } : {}),
      };

      const item = await functions.create(data);

      return res.status(201).json(item);
    } catch (error) {
      if (error instanceof DictionaryError) {
        return res.status(error.statusCode).json({ error: error.message });
      }
      console.error(`Ошибка при создании записи в ${path}:`, error);

      return res.status(500).json({
        error: "Ошибка при создании записи",
      });
    }
  });

  // ==================== PUT ====================

  app.put(`${path}/:id`, authenticateToken, async (req, res) => {
    try {
      const userId = res.locals.authUser.id;
      const id = Number(req.params.id);

      if (req.body?.isDefault !== undefined) {
        return res.status(400).json({ error: "Поле isDefault устанавливает сервер" });
      }
      const name = req.body?.name;
      const color = req.body?.color;
      const isUnique = req.body?.isUnique;
      if (
        isUnique !== undefined &&
        (path !== "/contact-method-types" || typeof isUnique !== "boolean")
      )
        return res.status(400).json({ error: "Некорректный параметр уникальности" });

      if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
          error: "Некорректный ID",
        });
      }

      if (typeof name !== "string" || name.trim().length === 0 || name.length > SHORT_TEXT_LIMIT) {
        return res.status(400).json({
          error: `Введите название от 1 до ${SHORT_TEXT_LIMIT} символов`,
        });
      }

      if (options.supportsColor && color !== undefined && !isValidColor(color)) {
        return res.status(400).json({
          error: "Цвет должен иметь формат #RRGGBB",
        });
      }

      const data: DictionaryUpdateData = {
        name: name.trim(),
        ...(isUnique === undefined ? {} : { isUnique: Number(isUnique) }),
        ...(options.supportsColor && color !== undefined ? { color: color.toLowerCase() } : {}),
      };

      const item = await functions.update(id, userId, data);

      if (!item) {
        return res.status(404).json({
          error: "Запись не найдена",
        });
      }

      return res.status(200).json(item);
    } catch (error) {
      if (error instanceof DictionaryError) {
        return res.status(error.statusCode).json({ error: error.message });
      }
      console.error(`Ошибка при обновлении записи в ${path}:`, error);

      return res.status(500).json({
        error: "Ошибка при обновлении записи",
      });
    }
  });

  // ==================== DELETE ====================

  app.delete(`${path}/:id`, authenticateToken, async (req, res) => {
    try {
      const userId = res.locals.authUser.id;
      const id = Number(req.params.id);

      if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
          error: "Некорректный ID",
        });
      }

      const item = await functions.remove(id, userId);

      if (!item) {
        return res.status(404).json({
          error: "Запись не найдена",
        });
      }

      return res.status(200).json({
        message: "Запись удалена",
        item,
      });
    } catch (error) {
      if (error instanceof DictionaryError) {
        return res.status(error.statusCode).json({ error: error.message });
      }
      console.error(`Ошибка при удалении записи из ${path}:`, error);

      return res.status(500).json({
        error: "Ошибка при удалении записи. Возможно, она используется.",
      });
    }
  });
}

// ==================== REGISTER DICTIONARIES ====================

// Категории: поддерживают цвета.
registerDictionaryRoutes(
  "/category-types",
  {
    getAll: getAllCategoryTypes,
    create: createCategoryType,
    update: updateCategoryType,
    remove: deleteCategoryType,
  },
  {
    supportsColor: true,
  },
);

// Типы отношений.
registerDictionaryRoutes("/relation-types", {
  getAll: getAllRelationTypes,
  create: createRelationType,
  update: updateRelationType,
  remove: deleteRelationType,
});

// Типы контактных данных.
registerDictionaryRoutes("/contact-method-types", {
  getAll: getAllContactMethodTypes,
  create: createContactMethodType,
  update: updateContactMethodType,
  remove: deleteContactMethodType,
});

// Типы важных дат.
registerDictionaryRoutes("/important-date-types", {
  getAll: getAllImportantDateTypes,
  create: createImportantDateType,
  update: updateImportantDateType,
  remove: deleteImportantDateType,
});

app.use(handleError);
