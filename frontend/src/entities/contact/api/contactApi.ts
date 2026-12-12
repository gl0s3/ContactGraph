import { api } from "@/shared/api";
import type { CategoryType } from "@/entities/category";
import type { Contact, ContactFormValues } from "../model/contact";

interface ContactResponse extends Omit<Contact, "phone" | "email" | "categories"> {
  contactMethods: { id: number; value: string; type: { name: string } }[];
  categories: { category: CategoryType }[];
}

function readContact({ contactMethods, categories, ...contact }: ContactResponse): Contact {
  const safeCategories = Array.isArray(categories) ? categories : [];
  const safeMethods = Array.isArray(contactMethods) ? contactMethods : [];

  const methods = [...safeMethods].sort((first, second) => first.id - second.id);
  return {
    ...contact,
    phone: methods.find(({ type }) => type.name.toLowerCase() === "phone")?.value,
    email: methods.find(({ type }) => type.name.toLowerCase() === "email")?.value,
    categories: safeCategories.map(({ category }) => category),
  };
}

function toPayload(values: ContactFormValues) {
  return {
    name: values.name.trim(),
    lastName: values.lastName.trim(),
    notes: values.notes.trim(),
    phone: values.phone,
    email: values.email.trim(),
    categoryIds: values.categoryIds.map(Number),
  };
}

export async function fetchContacts(): Promise<Contact[]> {
  const { data } = await api.get<ContactResponse[]>("/contacts");
  if (!Array.isArray(data)) throw new Error("Сервер вернул неверный формат данных");
  return data.map(readContact);
}

export async function createContact(values: ContactFormValues): Promise<void> {
  await api.post("/contacts", toPayload(values));
}

export async function updateContact(id: number, values: ContactFormValues): Promise<void> {
  await api.put(`/contacts/${id}`, toPayload(values));
}

export async function deleteContact(id: number): Promise<void> {
  await api.delete(`/contacts/${id}`);
}
