import { or } from "@prisma/orm-sqlite/orm-client";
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
  return await db.transaction(async (tx) => {
    await tx.orm.Relation.where((relation) =>
      or(relation.id1.eq(id), relation.id2.eq(id)),
    ).deleteAndCount();
    return await tx.orm.Contact.where({ id }).delete();
  });
}

export async function getAllRelations() {
  return await db.orm.Relation.include("type").all();
}

interface RelationData {
  id1: number;
  id2: number;
  typeId: number;
}

export async function createRelation(data: RelationData) {
  return await db.orm.Relation.create(data);
}

export async function createBidirectionalRelation(data: RelationData) {
  const { id1, id2, typeId } = data;
  return await db.orm.Relation.createAll([data, { id1: id2, id2: id1, typeId }], {
    onConflict: "skip",
    conflictOn: ["id1", "id2", "typeId"],
  });
}
