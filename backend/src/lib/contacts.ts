import { db } from "../../prisma/db";

export async function createContact(data: {
  name: string;
  secondName?: string;
  lastName?: string;
  categoryTypeId?: number;
  address?: string;
  notes?: string;
}) {
  return await db.orm.Contact.create(data);
}

export async function getAllContacts() {
  return await db.orm.Contact.include("category")
    .include("contactMethods", (methods) => methods.include("type"))
    .orderBy((contact) => contact.name.asc())
    .all();
}

export async function updateContact(
  id: number,
  data: {
    name?: string;
    secondName?: string;
    lastName?: string;
    categoryTypeId?: number;
    address?: string;
    notes?: string;
  },
) {
  return await db.orm.Contact.where({ id }).update(data);
}

export async function deleteContact(id: number) {
  await db.orm.Relation.where({ id1: id }).delete();
  await db.orm.Relation.where({ id2: id }).delete();
  return await db.orm.Contact.where({ id }).delete();
}

export async function getAllRelations() {
  return await db.orm.Relation.include("type").all();
}

export async function createRelation(data: {
  id1: number;
  id2: number;
  typeId: number;
}) {
  return await db.orm.Relation.create(data);
}
