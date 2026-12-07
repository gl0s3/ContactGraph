import { and, or } from "@prisma/orm-sqlite/orm-client";
import { db } from "../../prisma/db";
import { EMAIL_TYPE, PHONE_TYPE } from "./types";

// Ошибка, если запись не принадлежит пользователю
// или вообще не существует.
export class ResourceNotFoundError extends Error {
  constructor(message = "Запись не найдена") {
    super(message);
    this.name = "ResourceNotFoundError";
  }
}

// ==================== CONTACTS ====================

interface ContactData {
  name: string;
  secondName?: string | null;
  lastName?: string | null;
  address?: string | null;
  notes?: string | null;
  phone: string;
  email?: string | null;
  categoryIds?: number[];
}

type ContactUpdateData = Partial<ContactData>;
type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function saveContactMethod(
  tx: Transaction,
  userId: number,
  contactId: number,
  name: string,
  value: string | null | undefined,
) {
  if (value === undefined) return;
  const types = (await tx.orm.ContactMethodType.where({ userId }).all()).filter(
    (type) => type.name.toLowerCase() === name.toLowerCase(),
  );
  let type = types.find((candidate) => candidate.name === name) ?? types[0];

  if (!type && value) {
    type = await tx.orm.ContactMethodType.create({ userId, name, isDefault: 1 });
  }
  if (!type) {
    if (value) throw new Error("Не удалось создать тип контактных данных");
    return;
  }

  const typeIds = types.length ? types.map((candidate) => candidate.id) : [type.id];
  const methods = tx.orm.ContactMethod.where((method) =>
    and(method.contactId.eq(contactId), method.typeId.in(typeIds)),
  );
  if (!value) {
    await methods.deleteAndCount();
    return;
  }
  const existing = await methods.orderBy((method) => method.id.asc()).first();
  if (existing) {
    await tx.orm.ContactMethod.where({ id: existing.id }).update({ value });
  } else {
    await tx.orm.ContactMethod.create({ contactId, typeId: type.id, value });
  }
}

async function saveCategories(
  tx: Transaction,
  userId: number,
  contactId: number,
  categoryIds: number[] | undefined,
) {
  if (categoryIds === undefined) return;
  if (categoryIds.length) {
    const categories = await tx.orm.CategoryType.where({ userId }).all();
    const ownedIds = new Set(categories.map((category) => category.id));
    if (categoryIds.some((id) => !ownedIds.has(id))) {
      throw new ResourceNotFoundError("Категория не найдена");
    }
  }

  const current = await tx.orm.Category.where({ contactId }).all();
  const nextIds = new Set(categoryIds);
  const currentIds = new Set(current.map((item) => item.categoryId));

  for (const item of current) {
    if (!nextIds.has(item.categoryId)) await tx.orm.Category.where({ id: item.id }).delete();
  }
  const added = categoryIds.filter((id) => !currentIds.has(id));
  if (added.length) {
    await tx.orm.Category.createAll(added.map((categoryId) => ({ contactId, categoryId })));
  }
}

export async function createContact(userId: number, data: ContactData) {
  const { phone, email, categoryIds, ...fields } = data;
  return await db.transaction(async (tx) => {
    const contact = await tx.orm.Contact.create({ ...fields, userId });
    if (!contact) throw new Error("Не удалось создать контакт");
    await saveContactMethod(tx, userId, contact.id, PHONE_TYPE, phone);
    await saveContactMethod(tx, userId, contact.id, EMAIL_TYPE, email);
    await saveCategories(tx, userId, contact.id, categoryIds);
    return tx.orm.Contact.where({ id: contact.id, userId })
      .include("categories", (categories) => categories.include("category"))
      .include("contactMethods", (methods) => methods.include("type"))
      .first();
  });
}

export async function getAllContacts(userId: number) {
  const contacts = await db.orm.Contact.where({ userId })
    .include("categories", (categories) => categories.include("category"))
    .include("contactMethods", (methods) => methods.include("type"))
    .orderBy((contact) => contact.name.asc())
    .all();
  return contacts.map((contact) => ({
    ...contact,
    phone:
      contact.contactMethods
        .toSorted((first, second) => first.id - second.id)
        .find((method) => method.type.name.toLowerCase() === PHONE_TYPE.toLowerCase())?.value ?? "",
    categoryIds: contact.categories.map(({ categoryId }) => categoryId),
  }));
}

export async function updateContact(id: number, userId: number, data: ContactUpdateData) {
  const { phone, email, categoryIds, ...fields } = data;
  return await db.transaction(async (tx) => {
    const contact = await tx.orm.Contact.where({ id, userId }).first();
    if (!contact) return null;
    if (Object.values(fields).some((value) => value !== undefined)) {
      await tx.orm.Contact.where({ id, userId }).update(fields);
    }
    await saveContactMethod(tx, userId, id, PHONE_TYPE, phone);
    await saveContactMethod(tx, userId, id, EMAIL_TYPE, email);
    await saveCategories(tx, userId, id, categoryIds);
    return tx.orm.Contact.where({ id, userId })
      .include("categories", (categories) => categories.include("category"))
      .include("contactMethods", (methods) => methods.include("type"))
      .first();
  });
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

    // Контактные данные, даты и назначения категорий
    // удалятся благодаря ON DELETE CASCADE.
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
      contactIds.has(relation.id1) && contactIds.has(relation.id2) && typeIds.has(relation.typeId),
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
    [
      data,
      {
        id1: id2,
        id2: id1,
        typeId,
      },
    ],
    {
      onConflict: "skip",
      conflictOn: ["id1", "id2", "typeId"],
    },
  );
}
