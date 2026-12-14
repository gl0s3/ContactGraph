import { db } from "../../prisma/db";

export const TELEGRAM_TYPE = "Telegram";
export const PHONE_TYPE = "Phone";
export const EMAIL_TYPE = "Email";

function isStandardContactMethod(name: string) {
  const key = name.toLowerCase();
  return key === "telegram" || key === PHONE_TYPE.toLowerCase() || key === EMAIL_TYPE.toLowerCase();
}

export class DictionaryError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
  ) {
    super(message);
  }
}

function ensureRemovable(item: { isDefault: number }) {
  if (item.isDefault) throw new DictionaryError(409, "Стандартную запись нельзя удалить");
}

function checkCategoryName(
  categories: { id: number; name: string }[],
  name: string,
  currentId?: number,
) {
  if (
    categories.some(
      (category) => category.id !== currentId && category.name.toLowerCase() === name.toLowerCase(),
    )
  ) {
    throw new DictionaryError(409, "Категория с таким названием уже существует");
  }
}

// ==================== CATEGORY TYPES ====================

export async function getAllCategoryTypes(userId: number) {
  return await db.orm.CategoryType.where({ userId })
    .orderBy((item) => item.name.asc())
    .all();
}

export async function createCategoryType(data: { name: string; color?: string; userId: number }) {
  return await db.transaction(async (tx) => {
    checkCategoryName(await tx.orm.CategoryType.where({ userId: data.userId }).all(), data.name);
    return tx.orm.CategoryType.create(data);
  });
}

export async function updateCategoryType(
  id: number,
  userId: number,
  data: {
    name: string;
    color?: string;
  },
) {
  return await db.transaction(async (tx) => {
    const categories = await tx.orm.CategoryType.where({ userId }).all();
    if (!categories.some((category) => category.id === id)) return null;
    checkCategoryName(categories, data.name, id);
    return tx.orm.CategoryType.where({ id, userId }).update(data);
  });
}

export async function deleteCategoryType(id: number, userId: number) {
  const category = await db.orm.CategoryType.where({ id, userId }).first();

  if (!category) {
    return null;
  }

  ensureRemovable(category);
  await db.orm.CategoryType.where({ id, userId }).delete();

  return category;
}

// ==================== RELATION TYPES ====================

export async function getAllRelationTypes(userId: number) {
  return await db.orm.RelationType.where({ userId })
    .orderBy((item) => item.name.asc())
    .all();
}

export async function createRelationType(data: { name: string; userId: number }) {
  return await db.orm.RelationType.create(data);
}

export async function updateRelationType(id: number, userId: number, data: { name: string }) {
  const item = await db.orm.RelationType.where({ id, userId }).first();

  if (!item) {
    return null;
  }

  await db.orm.RelationType.where({ id, userId }).update(data);

  return await db.orm.RelationType.where({ id, userId }).first();
}

export async function deleteRelationType(id: number, userId: number) {
  return db.transaction(async (tx) => {
    const item = await tx.orm.RelationType.where({ id, userId }).first();

    if (!item) {
      return null;
    }

    ensureRemovable(item);
    if (await tx.orm.Relation.where({ typeId: id }).first())
      throw new DictionaryError(
        409,
        "Этот тип используется. Сначала удалите или измените связанные записи.",
      );
    await tx.orm.RelationType.where({ id, userId }).delete();

    return item;
  });
}

// ==================== CONTACT METHOD TYPES ====================

export function telegramUsername(value: string) {
  return /^(?:@|(?:https?:\/\/)?t\.me\/)?([a-z][a-z0-9_]{3,30}[a-z0-9])$/i.exec(value.trim())?.[1];
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function checkUniqueMethods(tx: Tx, type: { id: number; name: string }) {
  const values = new Map<string, number>();
  for (const { value, contactId } of await tx.orm.ContactMethod.where({ typeId: type.id }).all()) {
    const key =
      type.name.toLowerCase() === "telegram"
        ? (telegramUsername(value) ?? value.trim()).toLowerCase()
        : value.trim().toLowerCase();
    if (values.has(key) && values.get(key) !== contactId)
      throw new DictionaryError(409, `Значение для типа «${type.name}» уже используется`);
    values.set(key, contactId);
  }
}

export async function getAllContactMethodTypes(userId: number) {
  const items = await db.orm.ContactMethodType.where({ userId })
    .orderBy((item) => item.name.asc())
    .all();
  // Accounts created before Telegram became a standard method.
  const telegram = items.find((t) => t.name.toLowerCase() === "telegram");
  if (telegram?.isDefault) return items;
  if (telegram) {
    await db.transaction(async (tx) => {
      let isUnique = 1;
      try {
        await checkUniqueMethods(tx, telegram);
      } catch (error) {
        if (!(error instanceof DictionaryError)) throw error;
        // Preserve pre-existing shared usernames until their owner resolves them.
        isUnique = 0;
      }
      await tx.orm.ContactMethodType.where({ id: telegram.id, userId, isDefault: 0 }).update({
        isDefault: 1,
        isUnique,
      });
    });
  } else {
    await db.orm.ContactMethodType.createAll(
      [{ userId, name: TELEGRAM_TYPE, isDefault: 1, isUnique: 1 }],
      { onConflict: "skip", conflictOn: ["userId", "name"] },
    );
  }
  return db.orm.ContactMethodType.where({ userId })
    .orderBy((item) => item.name.asc())
    .all();
}

type MethodSettings = { name: string; isUnique?: number };
export async function createContactMethodType(data: MethodSettings & { userId: number }) {
  if (
    (await getAllContactMethodTypes(data.userId)).some(
      (t) => t.name.toLowerCase() === data.name.toLowerCase(),
    )
  )
    throw new DictionaryError(409, "Тип уже существует");
  return db.orm.ContactMethodType.create(data);
}

export async function updateContactMethodType(id: number, userId: number, data: MethodSettings) {
  return db.transaction(async (tx) => {
    const item = await tx.orm.ContactMethodType.where({ id, userId }).first();
    if (!item) return null;
    if (
      (item.isDefault ||
        isStandardContactMethod(item.name) ||
        isStandardContactMethod(data.name)) &&
      data.name !== item.name
    )
      throw new DictionaryError(409, "Стандартный тип контактных данных нельзя переименовать");
    if (data.isUnique && !item.isUnique) await checkUniqueMethods(tx, item);
    await tx.orm.ContactMethodType.where({ id, userId }).update(data);
    return tx.orm.ContactMethodType.where({ id, userId }).first();
  });
}

export async function deleteContactMethodType(id: number, userId: number) {
  return db.transaction(async (tx) => {
    const item = await tx.orm.ContactMethodType.where({ id, userId }).first();

    if (!item) {
      return null;
    }

    if (isStandardContactMethod(item.name)) {
      throw new DictionaryError(409, "Стандартную запись нельзя удалить");
    }
    ensureRemovable(item);
    if (await tx.orm.ContactMethod.where({ typeId: id }).first())
      throw new DictionaryError(
        409,
        "Этот тип используется. Сначала удалите или измените связанные записи.",
      );
    await tx.orm.ContactMethodType.where({ id, userId }).delete();

    return item;
  });
}

// ==================== IMPORTANT DATE TYPES ====================

export async function getAllImportantDateTypes(userId: number) {
  return await db.orm.ImportantDateType.where({ userId })
    .orderBy((item) => item.name.asc())
    .all();
}

export async function createImportantDateType(data: { name: string; userId: number }) {
  return await db.orm.ImportantDateType.create(data);
}

export async function updateImportantDateType(id: number, userId: number, data: { name: string }) {
  const item = await db.orm.ImportantDateType.where({ id, userId }).first();

  if (!item) {
    return null;
  }

  await db.orm.ImportantDateType.where({ id, userId }).update(data);

  return await db.orm.ImportantDateType.where({ id, userId }).first();
}

export async function deleteImportantDateType(id: number, userId: number) {
  return db.transaction(async (tx) => {
    const item = await tx.orm.ImportantDateType.where({ id, userId }).first();

    if (!item) {
      return null;
    }

    ensureRemovable(item);
    if (await tx.orm.ImportantDate.where({ typeId: id }).first())
      throw new DictionaryError(
        409,
        "Этот тип используется. Сначала удалите или измените связанные записи.",
      );
    await tx.orm.ImportantDateType.where({ id, userId }).delete();

    return item;
  });
}
