import type { CategoryType } from "@/entities/category";

export interface Detail {
  typeId: number;
  value: string;
  type: { name: string };
  notes?: string | null;
}

export interface Contact {
  id: number;
  name: string;
  secondName?: string | null;
  lastName?: string | null;
  address?: string | null;
  contactMethods: Detail[];
  importantDate: Detail[];
  categories: CategoryType[];
  notes?: string | null;
}

export interface DetailInput {
  typeId: string;
  value: string;
  notes: string;
}

export interface ContactFormValues {
  name: string;
  secondName: string;
  lastName: string;
  address: string;
  contactMethods: DetailInput[];
  importantDates: DetailInput[];
  notes: string;
  categoryIds: string[];
}

export const emptyContactFormValues: ContactFormValues = {
  name: "",
  secondName: "",
  lastName: "",
  address: "",
  contactMethods: [],
  importantDates: [],
  notes: "",
  categoryIds: [],
};

export function contactToFormValues(contact: Contact): ContactFormValues {
  const toInput = (m: Detail) => ({
    typeId: String(m.typeId),
    value: m.value,
    notes: m.notes ?? "",
  });
  return {
    name: contact.name,
    secondName: contact.secondName ?? "",
    lastName: contact.lastName ?? "",
    address: contact.address ?? "",
    contactMethods: contact.contactMethods.map(toInput),
    importantDates: contact.importantDate.map((d) => ({
      ...toInput(d),
      value: d.value.slice(0, 10),
    })),
    notes: contact.notes ?? "",
    categoryIds: (contact.categories ?? []).map(({ id }) => String(id)),
  };
}

export function methodLabel(name: string) {
  switch (name.toLowerCase()) {
    case "phone":
      return "Телефон";
    case "email":
      return "Электронная почта";
    default:
      return name;
  }
}

export function telegramUsername(value: string) {
  return /^(?:@|(?:https?:\/\/)?t\.me\/)?([a-z][a-z0-9_]{3,30}[a-z0-9])$/i.exec(value.trim())?.[1];
}

export function contactName(contact: Contact) {
  return [contact.lastName, contact.name, contact.secondName].filter(Boolean).join(" ");
}

export function matchesContact(contact: Contact, query: string) {
  const name = contactName(contact).toLocaleLowerCase();
  if (query.split(/\s+/).every((part) => name.includes(part))) return true;
  const digits = /^[+\d\s()-]+$/.test(query) ? query.replace(/\D/g, "") : "";
  return contact.contactMethods.some(({ type, value }) =>
    value.toLocaleLowerCase().includes(query) ||
    (!!digits && type.name.toLowerCase() === "phone" && value.replace(/\D/g, "").includes(digits)),
  );
}
