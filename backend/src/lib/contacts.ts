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

// ==================== CONTACTS ====================

interface ContactData {
  name: string;
  secondName?: string | null;
  lastName?: string | null;
  address?: string | null;
  notes?: string | null;
}

type ContactUpdateData = Partial<ContactData>;

// Создание контакта.
// userId всегда берётся из JWT, а не из тела запроса.
export async function createContact(
  userId: number,
  data: ContactData,
) {
  return await db.orm.Contact.create({
    ...data,
    userId,
  });
}

// Получение контактов конкретного пользователя.
export async function getAllContacts(userId: number) {
  return await db.orm.Contact
    .where({ userId })
    .include("categories", (categories) =>
      categories.include("category"),
    )
    .include("contactMethods", (methods) =>
      methods.include("type"),
    )
    .orderBy((contact) => contact.name.asc())
    .all();
}

// Редактирование только собственного контакта.
export async function updateContact(
  id: number,
  userId: number,
  data: ContactUpdateData,
) {
  const contact = await db.orm.Contact
    .where({ id, userId })
    .first();

  if (!contact) {
    return null;
  }

  await db.orm.Contact
    .where({ id, userId })
    .update(data);

  return await db.orm.Contact
    .where({ id, userId })
    .first();
}

// Удаление собственного контакта.
export async function deleteContact(
  id: number,
  userId: number,
) {
  return await db.transaction(async (tx) => {
    const contact = await tx.orm.Contact
      .where({ id, userId })
      .first();

    if (!contact) {
      return null;
    }

    // Удаляем все связи, в которых участвует контакт.
    await tx.orm.Relation.where((relation) =>
      or(
        relation.id1.eq(id),
        relation.id2.eq(id),
      ),
    ).deleteAndCount();

    // Контактные данные, даты и назначения категорий
    // удалятся благодаря ON DELETE CASCADE.
    await tx.orm.Contact
      .where({ id, userId })
      .delete();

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
async function checkRelationOwnership(
  userId: number,
  data: RelationData,
) {
  const [contact1, contact2, type] = await Promise.all([
    db.orm.Contact
      .where({ id: data.id1, userId })
      .first(),

    db.orm.Contact
      .where({ id: data.id2, userId })
      .first(),

    db.orm.RelationType
      .where({ id: data.typeId, userId })
      .first(),
  ]);

  if (!contact1 || !contact2 || !type) {
    throw new ResourceNotFoundError();
  }
}

// Получение только связей текущего пользователя.
export async function getAllRelations(userId: number) {
  const [contacts, relationTypes, relations] = await Promise.all([
    db.orm.Contact
      .where({ userId })
      .all(),

    db.orm.RelationType
      .where({ userId })
      .all(),

    db.orm.Relation
      .include("type")
      .all(),
  ]);

  const contactIds = new Set(
    contacts.map((contact) => contact.id),
  );

  const typeIds = new Set(
    relationTypes.map((type) => type.id),
  );

  return relations.filter(
    (relation) =>
      contactIds.has(relation.id1) &&
      contactIds.has(relation.id2) &&
      typeIds.has(relation.typeId),
  );
}

// Создание направленной связи.
export async function createRelation(
  userId: number,
  data: RelationData,
) {
  await checkRelationOwnership(userId, data);

  return await db.orm.Relation.create(data);
}

// Создание двунаправленной связи.
export async function createBidirectionalRelation(
  userId: number,
  data: RelationData,
) {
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