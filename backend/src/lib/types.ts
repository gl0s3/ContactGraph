import { db } from "../../prisma/db";

// ==================== CATEGORY TYPES ====================

export async function getAllCategoryTypes(userId: number) {
  return await db.orm.CategoryType
    .where({ userId })
    .orderBy((item) => item.name.asc())
    .all();
}

export async function createCategoryType(data: {
  name: string;
  color?: string;
  userId: number;
}) {
  return await db.orm.CategoryType.create(data);
}

export async function updateCategoryType(
  id: number,
  userId: number,
  data: {
    name: string;
    color?: string;
  },
) {
  const category = await db.orm.CategoryType
    .where({ id, userId })
    .first();

  if (!category) {
    return null;
  }

  await db.orm.CategoryType
    .where({ id, userId })
    .update(data);

  return await db.orm.CategoryType
    .where({ id, userId })
    .first();
}

export async function deleteCategoryType(
  id: number,
  userId: number,
) {
  const category = await db.orm.CategoryType
    .where({ id, userId })
    .first();

  if (!category) {
    return null;
  }

  await db.orm.CategoryType
    .where({ id, userId })
    .delete();

  return category;
}

// ==================== RELATION TYPES ====================

export async function getAllRelationTypes(userId: number) {
  return await db.orm.RelationType
    .where({ userId })
    .orderBy((item) => item.name.asc())
    .all();
}

export async function createRelationType(data: {
  name: string;
  userId: number;
}) {
  return await db.orm.RelationType.create(data);
}

export async function updateRelationType(
  id: number,
  userId: number,
  data: { name: string },
) {
  const item = await db.orm.RelationType
    .where({ id, userId })
    .first();

  if (!item) {
    return null;
  }

  await db.orm.RelationType
    .where({ id, userId })
    .update(data);

  return await db.orm.RelationType
    .where({ id, userId })
    .first();
}

export async function deleteRelationType(
  id: number,
  userId: number,
) {
  const item = await db.orm.RelationType
    .where({ id, userId })
    .first();

  if (!item) {
    return null;
  }

  await db.orm.RelationType
    .where({ id, userId })
    .delete();

  return item;
}

// ==================== CONTACT METHOD TYPES ====================

export async function getAllContactMethodTypes(userId: number) {
  return await db.orm.ContactMethodType
    .where({ userId })
    .orderBy((item) => item.name.asc())
    .all();
}

export async function createContactMethodType(data: {
  name: string;
  userId: number;
}) {
  return await db.orm.ContactMethodType.create(data);
}

export async function updateContactMethodType(
  id: number,
  userId: number,
  data: { name: string },
) {
  const item = await db.orm.ContactMethodType
    .where({ id, userId })
    .first();

  if (!item) {
    return null;
  }

  await db.orm.ContactMethodType
    .where({ id, userId })
    .update(data);

  return await db.orm.ContactMethodType
    .where({ id, userId })
    .first();
}

export async function deleteContactMethodType(
  id: number,
  userId: number,
) {
  const item = await db.orm.ContactMethodType
    .where({ id, userId })
    .first();

  if (!item) {
    return null;
  }

  await db.orm.ContactMethodType
    .where({ id, userId })
    .delete();

  return item;
}

// ==================== IMPORTANT DATE TYPES ====================

export async function getAllImportantDateTypes(userId: number) {
  return await db.orm.ImportantDateType
    .where({ userId })
    .orderBy((item) => item.name.asc())
    .all();
}

export async function createImportantDateType(data: {
  name: string;
  userId: number;
}) {
  return await db.orm.ImportantDateType.create(data);
}

export async function updateImportantDateType(
  id: number,
  userId: number,
  data: { name: string },
) {
  const item = await db.orm.ImportantDateType
    .where({ id, userId })
    .first();

  if (!item) {
    return null;
  }

  await db.orm.ImportantDateType
    .where({ id, userId })
    .update(data);

  return await db.orm.ImportantDateType
    .where({ id, userId })
    .first();
}

export async function deleteImportantDateType(
  id: number,
  userId: number,
) {
  const item = await db.orm.ImportantDateType
    .where({ id, userId })
    .first();

  if (!item) {
    return null;
  }

  await db.orm.ImportantDateType
    .where({ id, userId })
    .delete();

  return item;
}