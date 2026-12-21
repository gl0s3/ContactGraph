import type { CategoryType } from "@/entities/category";

export interface Contact {
  id: number;
  name: string;
  lastName?: string | null;
  phone?: string | null;
  email?: string | null;
  categories: CategoryType[];
  notes?: string | null;
}

export interface ContactFormValues {
  name: string;
  lastName: string;
  phone: string;
  email: string;
  notes: string;
  categoryIds: string[];
}

export const emptyContactFormValues: ContactFormValues = {
  name: "",
  lastName: "",
  phone: "",
  email: "",
  notes: "",
  categoryIds: [],
};

export function contactToFormValues(contact: Contact): ContactFormValues {
  return {
    name: contact.name,
    lastName: contact.lastName ?? "",
    phone: contact.phone ?? "",
    email: contact.email ?? "",
    notes: contact.notes ?? "",
    categoryIds: (contact.categories ?? []).map(({ id }) => String(id)),
  };
}