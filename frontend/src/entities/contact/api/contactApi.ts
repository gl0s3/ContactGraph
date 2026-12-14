import { api } from "@/shared/api";
import type { CategoryType } from "@/entities/category";
import type { Contact, Detail, ContactFormValues } from "../model/contact";

interface ContactResponse extends Omit<Contact, "categories"> {
  contactMethods: (Detail & { id: number })[];
  categories: { category: CategoryType }[];
}

function readContact({ contactMethods, categories, ...contact }: ContactResponse): Contact {
  const safeCategories = Array.isArray(categories) ? categories : [];
  const safeMethods = Array.isArray(contactMethods) ? contactMethods : [];

  const methods = [...safeMethods].sort((first, second) => first.id - second.id);
  return {
    ...contact,
    contactMethods: methods,
    importantDate: contact.importantDate ?? [],
    categories: safeCategories.map(({ category }) => category),
  };
}

function toPayload(values: ContactFormValues) {
  return {
    name: values.name.trim(),
    lastName: values.lastName.trim(),
    notes: values.notes.trim(),
    secondName: values.secondName.trim(),
    address: values.address.trim(),
    contactMethods: values.contactMethods.map((m) => ({
      typeId: Number(m.typeId),
      value: m.value.trim(),
    })),
    importantDates: values.importantDates.map((d) => ({ ...d, typeId: Number(d.typeId) })),
    categoryIds: values.categoryIds.map(Number),
  };
}

export async function fetchContacts(): Promise<Contact[]> {
  const { data } = await api.get<ContactResponse[]>("/contacts");
  if (!Array.isArray(data)) throw new Error("Сервер вернул неверный формат данных");
  return data.map(readContact);
}

export async function createContact(values: ContactFormValues): Promise<Contact> {
  const { data } = await api.post<ContactResponse>("/contacts", toPayload(values));
  return readContact(data);
}

export async function updateContact(id: number, values: ContactFormValues): Promise<void> {
  await api.put(`/contacts/${id}`, toPayload(values));
}

export async function deleteContact(id: number): Promise<void> {
  await api.delete(`/contacts/${id}`);
}
