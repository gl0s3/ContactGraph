import { db } from "../../prisma/db";

export const PHONE_TYPE = "Phone";
export const EMAIL_TYPE = "Email";

function isStandardContactMethod(name: string) {
  const key = name.toLowerCase();
  return key === PHONE_TYPE.toLowerCase() || key === EMAIL_TYPE.toLowerCase();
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

export async function getAllContactMethodTypes(userId: number) {
  return await db.orm.ContactMethodType.where({ userId })
    .orderBy((item) => item.name.asc())
    .all();
}

export async function createContactMethodType(data: { name: string; userId: number }) {
  return await db.orm.ContactMethodType.create(data);
}

export async function updateContactMethodType(id: number, userId: number, data: { name: string }) {
  const item = await db.orm.ContactMethodType.where({ id, userId }).first();

  if (!item) {
    return null;
  }

  if ((item.isDefault || isStandardContactMethod(item.name)) && data.name !== item.name) {
    throw new DictionaryError(409, "Стандартный тип контактных данных нельзя переименовать");
  }

  await db.orm.ContactMethodType.where({ id, userId }).update(data);

  return await db.orm.ContactMethodType.where({ id, userId }).first();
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
