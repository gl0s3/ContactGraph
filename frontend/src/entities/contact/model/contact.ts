export interface Contact {
  id: number;
  name: string;
  lastName?: string | null;
  address?: string | null;
  notes?: string | null;
}

export interface ContactFormValues {
  name: string;
  lastName: string;
  address: string;
  notes: string;
}

export const emptyContactFormValues: ContactFormValues = {
  name: "",
  lastName: "",
  address: "",
  notes: "",
};

export function contactToFormValues(contact: Contact): ContactFormValues {
  return {
    name: contact.name,
    lastName: contact.lastName ?? "",
    address: contact.address ?? "",
    notes: contact.notes ?? "",
  };
}