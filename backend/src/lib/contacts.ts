import { or } from "@prisma/orm-sqlite/orm-client";
import { db } from "../../prisma/db";

// Ошибка, если запись не принадлежит пользователю
// или вообще не существует.
export class ResourceNotFoundError extends Error {
  constructor() {
    super("Запись не найдена");
    this.name = "ResourceNotFoundError";
  }
}

const PHONE_TYPE = "phone";

// ==================== CONTACTS ====================

interface ContactData {
  name: string;
  secondName?: string | null;
  lastName?: string | null;
  address?: string | null;
  notes?: string | null;
}

type ContactUpdateData = Partial<ContactData>;

interface ContactInput extends ContactUpdateData {
  phone?: string;
  categoryIds?: number[];
}

// Создание контакта.
// userId всегда берётся из JWT, а не из тела запроса.
export async function createContact(userId: number, data: ContactInput) {
  const { phone, categoryIds, ...contactData } = data;

  const contact = await db.orm.Contact.create({
    ...contactData,
    name: contactData.name ?? "",
    userId,
  });

  if (phone) await savePhone(contact.id, phone);
  if (categoryIds) await saveCategories(contact.id, categoryIds);

  return contact;
}

// Получение контактов конкретного пользователя.
// Возвращает каждый контакт с полями phone и categoryIds.
export async function getAllContacts(userId: number) {
  const contacts = await db.orm.Contact
    .where({ userId })
    .include("categories", (categories) => categories.include("category"))
    .include("contactMethods", (methods) => methods.include("type"))
    .orderBy((contact) => contact.name.asc())
    .all();

  return contacts.map((contact) => ({
    ...contact,
    phone:
      contact.contactMethods?.find((m) => m.type?.name === PHONE_TYPE)?.value ?? "",
    categoryIds: (contact.categories ?? []).map((c) => c.category.id),
  }));
}

// Редактирование только собственного контакта.
export async function updateContact(id: number, userId: number, data: ContactInput) {
  const contact = await db.orm.Contact.where({ id, userId }).first();

  if (!contact) {
    return null;
  }

  const { phone, categoryIds, ...contactData } = data;

  if (Object.keys(contactData).length > 0) {
    await db.orm.Contact.where({ id, userId }).update(contactData);
  }

  if (phone !== undefined) await savePhone(id, phone);
  if (categoryIds !== undefined) await saveCategories(id, categoryIds);

  return await db.orm.Contact.where({ id, userId }).first();
}

// Удаление собственного контакта.
export async function deleteContact(id: number, userId: number) {
  return await db.transaction(async (tx) => {
    const contact = await tx.orm.Contact.where({ id, userId }).first();

    if (!contact) {
      return null;
    }

    // Удаляем все связи, в которых участвует контакт.
    await tx.orm.Relation.where((relation) =>
      or(relation.id1.eq(id), relation.id2.eq(id)),
    ).deleteAndCount();

    // Телефон и категории: ON DELETE CASCADE удалит их,
    // но явное удаление надёжнее, если каскад не настроен.
    await tx.orm.ContactMethod.where({ contactId: id }).delete();
    await tx.orm.ContactCategory.where({ contactId: id }).delete();

    await tx.orm.Contact.where({ id, userId }).delete();

    return contact;
  });
}

// ==================== RELATIONS ====================

interface RelationData {
  id1: number;
  id2: number;
  typeId: number;
}

// Проверяем, что оба контакта и тип отношения
// принадлежат одному пользователю.
async function checkRelationOwnership(userId: number, data: RelationData) {
  const [contact1, contact2, type] = await Promise.all([
    db.orm.Contact.where({ id: data.id1, userId }).first(),
    db.orm.Contact.where({ id: data.id2, userId }).first(),
    db.orm.RelationType.where({ id: data.typeId, userId }).first(),
  ]);

  if (!contact1 || !contact2 || !type) {
    throw new ResourceNotFoundError();
  }
}

// Получение только связей текущего пользователя.
export async function getAllRelations(userId: number) {
  const [contacts, relationTypes, relations] = await Promise.all([
    db.orm.Contact.where({ userId }).all(),
    db.orm.RelationType.where({ userId }).all(),
    db.orm.Relation.include("type").all(),
  ]);

  const contactIds = new Set(contacts.map((contact) => contact.id));
  const typeIds = new Set(relationTypes.map((type) => type.id));

  return relations.filter(
    (relation) =>
      contactIds.has(relation.id1) &&
      contactIds.has(relation.id2) &&
      typeIds.has(relation.typeId),
  );
}

// Создание направленной связи.
export async function createRelation(userId: number, data: RelationData) {
  await checkRelationOwnership(userId, data);

  return await db.orm.Relation.create(data);
}

// Создание двунаправленной связи.
export async function createBidirectionalRelation(userId: number, data: RelationData) {
  await checkRelationOwnership(userId, data);

  const { id1, id2, typeId } = data;

  return await db.orm.Relation.createAll(
    [data, { id1: id2, id2: id1, typeId }],
    {
      onConflict: "skip",
      conflictOn: ["id1", "id2", "typeId"],
    },
  );
}

// ==================== CATEGORIES ====================

const DEFAULT_CATEGORIES = [
  { name: "семья", color: "#ff6b6b" },
  { name: "работа", color: "#4dabf7" },
  { name: "учёба", color: "#51cf66" },
];

export async function ensureDefaultCategories() {
  for (const category of DEFAULT_CATEGORIES) {
    const existing = await db.orm.CategoryType.where({ name: category.name }).first();
    if (!existing) await db.orm.CategoryType.create(category);
  }
}

// ==================== HELPERS ====================

async function getPhoneTypeId(): Promise<number> {
  const existing = await db.orm.ContactMethodType.where({ name: PHONE_TYPE }).first();
  if (existing) return existing.id;

  const created = await db.orm.ContactMethodType.create({ name: PHONE_TYPE });
  return created.id;
}

// Заменяет телефон контакта
async function savePhone(contactId: number, phone: string) {
  const typeId = await getPhoneTypeId();

  await db.orm.ContactMethod.where({ contactId, typeId }).delete();

  if (phone.trim()) {
    await db.orm.ContactMethod.create({ contactId, typeId, value: phone.trim() });
  }
}

// Заменяет список категорий контакта
async function saveCategories(contactId: number, categoryIds: number[]) {
  await db.orm.ContactCategory.where({ contactId }).delete();

  for (const categoryId of categoryIds) {
    await db.orm.ContactCategory.create({ contactId, categoryId });
  }
}