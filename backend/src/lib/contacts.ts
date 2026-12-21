import { parsePhoneNumberFromString } from "libphonenumber-js/max";
import { and, or } from "@prisma/orm-sqlite/orm-client";
import { db } from "../../prisma/db";
import { checkUniqueMethods, telegramUsername, EMAIL_TYPE, PHONE_TYPE } from "./types";

// Ошибка, если запись не принадлежит пользователю
// или вообще не существует.
export class ResourceNotFoundError extends Error {
  constructor(message = "Запись не найдена") {
    super(message);
    this.name = "ResourceNotFoundError";
  }
}

// ==================== CONTACTS ====================

export class ContactInputError extends Error {}
export function isValidPhone(value: string) {
  const phone = parsePhoneNumberFromString(value, { extract: false });
  return phone?.isValid() && !phone.ext && phone.number === value;
}
export function isValidEmail(value: string) {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

interface ContactData {
  name: string;
  secondName?: string | null;
  lastName?: string | null;
  address?: string | null;
  notes?: string | null;
  phone?: string;
  contactMethods?: { typeId: number; value: string }[];
  importantDates?: { typeId: number; value: string; notes: string | null }[];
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
    type = await tx.orm.ContactMethodType.create({ userId, name, isDefault: 1, isUnique: 1 });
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
  if (type.isUnique) await checkUniqueMethods(tx, type);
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

async function saveDetails(
  tx: Transaction,
  userId: number,
  contactId: number,
  data: ContactUpdateData,
) {
  if (data.contactMethods) {
    const types = new Map(
      (await tx.orm.ContactMethodType.where({ userId }).all()).map((type) => [type.id, type]),
    );
    for (const method of data.contactMethods) {
      const type = types.get(method.typeId)?.name.toLowerCase();
      if (!type) throw new ResourceNotFoundError("Тип способа связи не найден");
      if (type === "telegram") {
        const username = telegramUsername(method.value);
        if (!username) throw new ContactInputError("Введите корректное имя пользователя Telegram");
      }
      if (type === PHONE_TYPE.toLowerCase() && !isValidPhone(method.value))
        throw new ContactInputError("Введите телефон в международном формате");
      if (type === EMAIL_TYPE.toLowerCase() && !isValidEmail(method.value))
        throw new ContactInputError("Некорректная электронная почта");
    }
    await tx.orm.ContactMethod.where({ contactId }).deleteAndCount();
    if (data.contactMethods.length)
      await tx.orm.ContactMethod.createAll(
        data.contactMethods.map((item) => ({ ...item, contactId })),
      );
    for (const id of new Set(data.contactMethods.map((m) => m.typeId))) {
      const type = types.get(id);
      if (type?.isUnique) await checkUniqueMethods(tx, type);
    }
  }
  if (data.importantDates) {
    const owned = new Set(
      (await tx.orm.ImportantDateType.where({ userId }).all()).map((type) => type.id),
    );
    if (data.importantDates.some((item) => !owned.has(item.typeId)))
      throw new ResourceNotFoundError("Тип даты не найден");
    await tx.orm.ImportantDate.where({ contactId }).deleteAndCount();
    if (data.importantDates.length)
      await tx.orm.ImportantDate.createAll(
        data.importantDates.map((item) => ({ ...item, value: new Date(item.value), contactId })),
      );
  }
}

export async function createContact(userId: number, data: ContactData) {
  const { phone, email, categoryIds, contactMethods, importantDates, ...fields } = data;
  return await db.transaction(async (tx) => {
    const contact = await tx.orm.Contact.create({ ...fields, userId });
    if (!contact) throw new Error("Не удалось создать контакт");
    await saveContactMethod(tx, userId, contact.id, PHONE_TYPE, phone);
    await saveContactMethod(tx, userId, contact.id, EMAIL_TYPE, email);
    await saveDetails(tx, userId, contact.id, { contactMethods, importantDates });
    await saveCategories(tx, userId, contact.id, categoryIds);
    return tx.orm.Contact.where({ id: contact.id, userId })
      .include("categories", (categories) => categories.include("category"))
      .include("importantDate", (dates) => dates.include("type"))
      .include("contactMethods", (methods) => methods.include("type"))
      .first();
  });
}

export async function getAllContacts(userId: number) {
  const contacts = await db.orm.Contact.where({ userId })
    .include("categories", (categories) => categories.include("category"))
    .include("importantDate", (dates) => dates.include("type"))
    .include("contactMethods", (methods) => methods.include("type"))
    .orderBy((contact) => contact.name.asc())
    .all();
  return contacts
    .filter((contact) => contact.id !== -userId)
    .map((contact) => ({
      ...contact,
      phone:
        contact.contactMethods
          .toSorted((first, second) => first.id - second.id)
          .find((method) => method.type.name.toLowerCase() === PHONE_TYPE.toLowerCase())?.value ??
        "",
      categoryIds: contact.categories.map(({ categoryId }) => categoryId),
    }));
}

export async function updateContact(id: number, userId: number, data: ContactUpdateData) {
  const { phone, email, categoryIds, contactMethods, importantDates, ...fields } = data;
  return await db.transaction(async (tx) => {
    const contact = await tx.orm.Contact.where({ id, userId }).first();
    if (!contact) return null;
    if (Object.values(fields).some((value) => value !== undefined)) {
      await tx.orm.Contact.where({ id, userId }).update(fields);
    }
    await saveContactMethod(tx, userId, id, PHONE_TYPE, phone);
    await saveContactMethod(tx, userId, id, EMAIL_TYPE, email);
    await saveDetails(tx, userId, contact.id, { contactMethods, importantDates });
    await saveCategories(tx, userId, id, categoryIds);
    return tx.orm.Contact.where({ id, userId })
      .include("categories", (categories) => categories.include("category"))
      .include("importantDate", (dates) => dates.include("type"))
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
  // Positive IDs are allocated by SQLite. Each account owns one reserved negative ID.
  if (data.id1 === -userId || data.id2 === -userId) {
    await db.orm.Contact.createAll([{ id: -userId, userId, name: "Я" }], {
      onConflict: "skip",
      conflictOn: ["id"],
    });
  }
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
  const [contacts, types] = await Promise.all([
    db.orm.Contact.where({ userId }).all(),
    db.orm.RelationType.where({ userId }).all(),
  ]);
  if (!contacts.length || !types.length) return [];
  const ids = contacts.map(({ id }) => id);
  const typeIds = types.map(({ id }) => id);
  const rows = await db.orm.Relation.where((relation) =>
    and(relation.id1.in(ids), relation.id2.in(ids), relation.typeId.in(typeIds)),
  )
    .include("type")
    .all();
  // Older databases may contain both orders of the same typed relationship.
  const unique = new Map<string, (typeof rows)[number]>();
  for (const row of rows) {
    const relation = orderedRelation(row);
    unique.set([relation.id1, relation.id2, relation.typeId].join("/"), relation);
  }
  return [...unique.values()];
}

function orderedRelation<T extends RelationData>(data: T): T {
  return data.id1 < data.id2 ? data : { ...data, id1: data.id2, id2: data.id1 };
}

function matchingRelation(tx: Transaction, { id1, id2, typeId }: RelationData) {
  return tx.orm.Relation.where((r) =>
    and(
      r.typeId.eq(typeId),
      or(and(r.id1.eq(id1), r.id2.eq(id2)), and(r.id1.eq(id2), r.id2.eq(id1))),
    ),
  );
}

export class RelationConflictError extends Error {}

async function insertRelation(tx: Transaction, data: RelationData) {
  if (await matchingRelation(tx, data).first())
    throw new RelationConflictError("Такая связь уже существует");
  return tx.orm.Relation.create(orderedRelation(data));
}

export async function createRelation(userId: number, data: RelationData) {
  await checkRelationOwnership(userId, data);
  return db.transaction((tx) => insertRelation(tx, data));
}

export async function deleteRelation(userId: number, data: RelationData) {
  await checkRelationOwnership(userId, data);
  return db.transaction((tx) => matchingRelation(tx, data).deleteAndCount());
}

export async function updateRelation(
  userId: number,
  previous: RelationData,
  next: RelationData,
) {
  await checkRelationOwnership(userId, previous);
  await checkRelationOwnership(userId, next);
  await db.transaction(async (tx) => {
    if (!(await matchingRelation(tx, previous).deleteAndCount()))
      throw new ResourceNotFoundError();
    await insertRelation(tx, next);
  });
}
