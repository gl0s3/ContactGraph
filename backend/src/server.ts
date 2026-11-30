import express from "express";

import {
  createBidirectionalRelation,
  createContact,
  createRelation,
  getAllContacts,
  getAllRelations,
  updateContact,
  deleteContact,
} from "./lib/contacts";

import {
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

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// ==================== CONTACTS ====================

app.get("/contacts", async (req, res) => {
  try {
    const contacts = await getAllContacts();
    res.status(200).json(contacts);
  } catch (error) {
    console.error("Ошибка при загрузке контактов:", error);
    res.status(500).json({ error: "Ошибка при загрузке контактов" });
  }
});

app.post("/contacts", async (req, res) => {
  try {
    if (!req.body || Object.keys(req.body).length === 0) {
      return res.status(400).json({
        error: "Вы забыли передать JSON с данными!",
      });
    }

    const newContact = await createContact(req.body);
    res.status(201).json(newContact);
  } catch (error) {
    console.error("Ошибка при создании контакта:", error);
    res.status(500).json({ error: "Ошибка при создании контакта" });
  }
});

app.put("/contacts/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        error: "Некорректный ID контакта",
      });
    }

    const updatedContact = await updateContact(id, req.body);
    res.status(200).json(updatedContact);
  } catch (error) {
    console.error("Ошибка при обновлении контакта:", error);
    res.status(500).json({
      error: "Ошибка при обновлении контакта",
    });
  }
});

app.delete("/contacts/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        error: "Некорректный ID контакта",
      });
    }

    const deletedContact = await deleteContact(id);

    res.status(200).json({
      message: "Контакт удалён",
      contact: deletedContact,
    });
  } catch (error) {
    console.error("Ошибка при удалении контакта:", error);
    res.status(500).json({
      error: "Ошибка при удалении контакта",
    });
  }
});

// ==================== RELATIONS ====================

app.get("/relations", async (req, res) => {
  try {
    const relations = await getAllRelations();
    res.status(200).json(relations);
  } catch (error) {
    console.error("Ошибка при загрузке связей:", error);
    res.status(500).json({
      error: "Ошибка при загрузке связей",
    });
  }
});

const SQLITE_CONSTRAINT_FOREIGNKEY = 787;
const SQLITE_CONSTRAINT_PRIMARYKEY = 1555;

app.post("/relations", async (req, res) => {
  const { id1, id2, typeId, bidirectional = false } = req.body ?? {};

  if (![id1, id2, typeId].every((id) => Number.isSafeInteger(id) && id > 0)) {
    return res.status(400).json({
      error: "Поля id1, id2 и typeId должны быть положительными целыми числами",
    });
  }

  if (id1 === id2) {
    return res.status(400).json({ error: "Выберите два разных контакта" });
  }

  if (typeof bidirectional !== "boolean") {
    return res.status(400).json({ error: "Поле bidirectional должно быть логическим значением" });
  }

  try {
    const data = { id1, id2, typeId };
    if (bidirectional) {
      const relations = await createBidirectionalRelation(data);
      if (relations.length === 0) {
        return res.status(409).json({ error: "Такая связь уже существует в обе стороны" });
      }
      return res.status(201).json(relations);
    }

    const relation = await createRelation(data);
    res.status(201).json(relation);
  } catch (error) {
    const cause = error instanceof Error ? error.cause : undefined;
    const code =
      cause instanceof Error && "errcode" in cause ? cause.errcode : undefined;

    if (code === SQLITE_CONSTRAINT_FOREIGNKEY) {
      return res.status(404).json({ error: "Контакт или тип связи не найден" });
    }

    if (code === SQLITE_CONSTRAINT_PRIMARYKEY) {
      return res.status(409).json({ error: "Такая связь уже существует" });
    }

    console.error("Ошибка при создании связи:", error);
    res.status(500).json({ error: "Ошибка при создании связи" });
  }
});

// ==================== DICTIONARY ROUTES ====================

type DictionaryFunctions = {
  getAll: () => Promise<unknown>;
  create: (data: { name: string }) => Promise<unknown>;
  update: (id: number, data: { name: string }) => Promise<unknown>;
  remove: (id: number) => Promise<unknown>;
};

function registerDictionaryRoutes(
  path: string,
  functions: DictionaryFunctions,
) {
  // Получение всех записей
  app.get(path, async (req, res) => {
    try {
      const items = await functions.getAll();
      res.status(200).json(items);
    } catch (error) {
      console.error(`Ошибка при загрузке ${path}:`, error);
      res.status(500).json({
        error: "Ошибка при загрузке данных",
      });
    }
  });

  // Создание записи
  app.post(path, async (req, res) => {
    try {
      const name = req.body?.name;

      if (typeof name !== "string" || name.trim().length === 0) {
        return res.status(400).json({
          error: "Поле name обязательно и должно быть непустой строкой",
        });
      }

      const item = await functions.create({
        name: name.trim(),
      });

      res.status(201).json(item);
    } catch (error) {
      console.error(`Ошибка при создании записи в ${path}:`, error);
      res.status(500).json({
        error: "Ошибка при создании записи",
      });
    }
  });

  // Изменение записи
  app.put(`${path}/:id`, async (req, res) => {
    try {
      const id = Number(req.params.id);
      const name = req.body?.name;

      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
          error: "Некорректный ID",
        });
      }

      if (typeof name !== "string" || name.trim().length === 0) {
        return res.status(400).json({
          error: "Поле name обязательно и должно быть непустой строкой",
        });
      }

      const item = await functions.update(id, {
        name: name.trim(),
      });

      res.status(200).json(item);
    } catch (error) {
      console.error(`Ошибка при обновлении записи в ${path}:`, error);
      res.status(500).json({
        error: "Ошибка при обновлении записи",
      });
    }
  });

  // Удаление записи
  app.delete(`${path}/:id`, async (req, res) => {
    try {
      const id = Number(req.params.id);

      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
          error: "Некорректный ID",
        });
      }

      const item = await functions.remove(id);

      res.status(200).json({
        message: "Запись удалена",
        item,
      });
    } catch (error) {
      console.error(`Ошибка при удалении записи из ${path}:`, error);
      res.status(500).json({
        error: "Ошибка при удалении записи. Возможно, она используется.",
      });
    }
  });
}

// ==================== REGISTER DICTIONARIES ====================

registerDictionaryRoutes("/category-types", {
  getAll: getAllCategoryTypes,
  create: createCategoryType,
  update: updateCategoryType,
  remove: deleteCategoryType,
});

registerDictionaryRoutes("/relation-types", {
  getAll: getAllRelationTypes,
  create: createRelationType,
  update: updateRelationType,
  remove: deleteRelationType,
});

registerDictionaryRoutes("/contact-method-types", {
  getAll: getAllContactMethodTypes,
  create: createContactMethodType,
  update: updateContactMethodType,
  remove: deleteContactMethodType,
});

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
