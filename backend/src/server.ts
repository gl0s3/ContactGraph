import express from "express";
import { parsePhoneNumberFromString } from "libphonenumber-js/max";

import {
  createBidirectionalRelation,
  createContact,
  createRelation,
  getAllContacts,
  getAllRelations,
  updateContact,
  deleteContact,
  ResourceNotFoundError,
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

import { AuthError, authenticateToken, deleteAccount, loginUser, registerUser } from "./lib/auth";

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// ==================== AUTH ====================

// Регистрация
app.post("/auth/register", async (req, res) => {
  try {
    const result = await registerUser(req.body);

    return res.status(201).json(result);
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

    return res.status(200).json(result);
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

app.delete("/auth/me", authenticateToken, async (_req, res) => {
  try {
    await deleteAccount(res.locals.authUser.id);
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

class ContactInputError extends Error {}

function readContactFields(body: unknown) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new ContactInputError("Некорректные данные");
  }
  const { name, secondName, lastName, address, notes, phone, email, categoryIds, ...unknown } =
    body as Record<string, unknown>;
  if (Object.keys(unknown).length) throw new ContactInputError("Переданы неизвестные поля");
  if (name !== undefined && (typeof name !== "string" || !name.trim())) {
    throw new ContactInputError("Имя должно быть непустой строкой");
  }
  if (phone !== undefined) {
    const parsedPhone =
      typeof phone === "string" && phone.startsWith("+")
        ? parsePhoneNumberFromString(phone, { extract: false })
        : undefined;
    if (!parsedPhone?.isValid() || parsedPhone.ext || parsedPhone.number !== phone) {
      throw new ContactInputError("Введите корректный телефон в международном формате");
    }
  }
  if (
    email !== undefined &&
    email !== null &&
    (typeof email !== "string" ||
      email.length > 254 ||
      (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())))
  ) {
    throw new ContactInputError("Некорректная электронная почта");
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
  };
}

app.post("/contacts", authenticateToken, async (req, res) => {
  try {
    const { name, phone, ...fields } = readContactFields(req.body);
    if (!name || !phone) throw new ContactInputError("Имя и телефон обязательны");
    const contact = await createContact(res.locals.authUser.id, { ...fields, name, phone });
    return res.status(201).json(contact);
  } catch (error) {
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
app.post("/relations", authenticateToken, async (req, res) => {
  const userId = res.locals.authUser.id;

  const { id1, id2, typeId, bidirectional = false } = req.body ?? {};

  if (![id1, id2, typeId].every((id) => Number.isSafeInteger(id) && id > 0)) {
    return res.status(400).json({
      error: "Поля id1, id2 и typeId должны быть положительными целыми числами",
    });
  }

  if (id1 === id2) {
    return res.status(400).json({
      error: "Выберите два разных контакта",
    });
  }

  if (typeof bidirectional !== "boolean") {
    return res.status(400).json({
      error: "Поле bidirectional должно быть логическим значением",
    });
  }

  try {
    const data = { id1, id2, typeId };

    if (bidirectional) {
      const relations = await createBidirectionalRelation(userId, data);

      if (relations.length === 0) {
        return res.status(409).json({
          error: "Такая связь уже существует в обе стороны",
        });
      }

      return res.status(201).json(relations);
    }

    const relation = await createRelation(userId, data);

    return res.status(201).json(relation);
  } catch (error) {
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
});

// ==================== DICTIONARY ROUTES ====================

type DictionaryCreateData = {
  name: string;
  userId: number;
  color?: string;
};

type DictionaryUpdateData = {
  name: string;
  color?: string;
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

      if (typeof name !== "string" || name.trim().length === 0) {
        return res.status(400).json({
          error: "Поле name обязательно и должно быть непустой строкой",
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

      if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
          error: "Некорректный ID",
        });
      }

      if (typeof name !== "string" || name.trim().length === 0) {
        return res.status(400).json({
          error: "Поле name обязательно и должно быть непустой строкой",
        });
      }

      if (options.supportsColor && color !== undefined && !isValidColor(color)) {
        return res.status(400).json({
          error: "Цвет должен иметь формат #RRGGBB",
        });
      }

      const data: DictionaryUpdateData = {
        name: name.trim(),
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

// ==================== START SERVER ====================

const server = app.listen(PORT, () => {
  console.log(`Сервер запущен на http://localhost:${PORT}`);
});

server.on("error", (error) => {
  console.error("ОШИБКА СЕРВЕРА:", error);
});
