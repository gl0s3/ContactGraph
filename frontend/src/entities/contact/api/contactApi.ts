import type { Contact, ContactFormValues } from "../model/contact";

const JSON_HEADERS = { "Content-Type": "application/json" };

async function request(url: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(url, init);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response;
}

function toPayload(values: ContactFormValues) {
  return {
    name: values.name.trim(),
    lastName: values.lastName.trim(),
    address: values.address.trim(),
    notes: values.notes.trim(),
  };
}

export async function fetchContacts(): Promise<Contact[]> {
  const response = await request("/contacts");
  const data: unknown = await response.json();
  if (!Array.isArray(data)) throw new Error("Сервер вернул неверный формат данных");
  return data as Contact[];
}

export async function createContact(values: ContactFormValues): Promise<void> {
  await request("/contacts", {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify(toPayload(values)),
  });
}

export async function updateContact(id: number, values: ContactFormValues): Promise<void> {
  await request(`/contacts/${id}`, {
    method: "PUT",
    headers: JSON_HEADERS,
    body: JSON.stringify(toPayload(values)),
  });
}

export async function deleteContact(id: number): Promise<void> {
  await request(`/contacts/${id}`, { method: "DELETE" });
}