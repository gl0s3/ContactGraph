import { db } from "../../prisma/db";

// ==================== CATEGORY TYPES ====================

export async function getAllCategoryTypes() {
  return await db.orm.CategoryType.orderBy((item) => item.name.asc()).all();
}

export async function createCategoryType(data: { name: string }) {
  return await db.orm.CategoryType.create(data);
}

export async function updateCategoryType(
  id: number,
  data: { name: string },
) {
  return await db.orm.CategoryType.where({ id }).update(data);
}

export async function deleteCategoryType(id: number) {
  return await db.orm.CategoryType.where({ id }).delete();
}

// ==================== RELATION TYPES ====================

export async function getAllRelationTypes() {
  return await db.orm.RelationType.orderBy((item) => item.name.asc()).all();
}

export async function createRelationType(data: { name: string }) {
  return await db.orm.RelationType.create(data);
}

export async function updateRelationType(
  id: number,
  data: { name: string },
) {
  return await db.orm.RelationType.where({ id }).update(data);
}

export async function deleteRelationType(id: number) {
  return await db.orm.RelationType.where({ id }).delete();
}

// ==================== CONTACT METHOD TYPES ====================

export async function getAllContactMethodTypes() {
  return await db.orm.ContactMethodType.orderBy((item) =>
    item.name.asc(),
  ).all();
}

export async function createContactMethodType(data: { name: string }) {
  return await db.orm.ContactMethodType.create(data);
}

export async function updateContactMethodType(
  id: number,
  data: { name: string },
) {
  return await db.orm.ContactMethodType.where({ id }).update(data);
}

export async function deleteContactMethodType(id: number) {
  return await db.orm.ContactMethodType.where({ id }).delete();
}

// ==================== IMPORTANT DATE TYPES ====================

export async function getAllImportantDateTypes() {
  return await db.orm.ImportantDateType.orderBy((item) =>
    item.name.asc(),
  ).all();
}

export async function createImportantDateType(data: { name: string }) {
  return await db.orm.ImportantDateType.create(data);
}

export async function updateImportantDateType(
  id: number,
  data: { name: string },
) {
  return await db.orm.ImportantDateType.where({ id }).update(data);
}

export async function deleteImportantDateType(id: number) {
  return await db.orm.ImportantDateType.where({ id }).delete();
}