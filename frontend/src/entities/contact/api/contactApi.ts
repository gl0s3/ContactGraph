import { api } from "@/shared/api";
import type { Contact, ContactFormValues } from "../model/contact";

// The current contacts API accepts only scalar fields from the existing Contact schema.
function toPayload(values: ContactFormValues) {
  return {
    name: values.name.trim(),
    lastName: values.lastName.trim(),
    notes: values.notes.trim(),
  };
}

export async function fetchContacts(): Promise<Contact[]> {
  const { data } = await api.get<Contact[]>("/contacts");
  if (!Array.isArray(data)) throw new Error("Сервер вернул неверный формат данных");
  return data;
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
