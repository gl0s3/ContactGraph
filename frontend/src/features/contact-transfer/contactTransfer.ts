import { createResolver, type Ask } from "./importConflicts";
import { createCategory, fetchCategories } from "@/entities/category";
import {
  createContact,
  fetchContacts,
  type Contact,
  type ContactFormValues,
} from "@/entities/contact";
import { type NamedType, type Path } from "@/features/type-management/useTypes";
import { validateDate, validateMethod } from "@/features/contact-form/model/validateMethod";
import { normalizePhone } from "@/features/contact-form/model/phone";
import { SHORT_TEXT_LIMIT } from "@/shared/model/limits";
import { api } from "@/shared/api";

interface PortableDetail {
  type: string;
  value: string;
  notes: string;
  isUnique?: boolean;
}

export interface PortableContact {
  name: string;
  secondName: string;
  lastName: string;
  address: string;
  notes: string;
  categories: { name: string; color: string }[];
  contactMethods: PortableDetail[];
  importantDates: PortableDetail[];
}

function portable(contact: Contact): PortableContact {
  return {
    name: contact.name,
    secondName: contact.secondName ?? "",
    lastName: contact.lastName ?? "",
    address: contact.address ?? "",
    notes: contact.notes ?? "",
    categories: contact.categories.map(({ name, color }) => ({ name, color })),
    contactMethods: contact.contactMethods.map((method) => ({
      type: method.type.name,
      value: method.value,
      notes: "",
      ...("isUnique" in method.type ? { isUnique: Boolean(method.type.isUnique) } : {}),
    })),
    importantDates: contact.importantDate.map((date) => ({
      type: date.type.name,
      value: date.value.slice(0, 10),
      notes: date.notes ?? "",
    })),
  };
}

export async function exportContacts() {
  const contacts = await fetchContacts();
  const blob = new Blob(
    [JSON.stringify({ version: 1, contacts: contacts.map(portable) }, null, 2)],
    {
      type: "application/json",
    },
  );
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "contactgraph-contacts.json";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Ожидается объект");
  }
  return value as Record<string, unknown>;
}

function string(value: unknown, label: string, limit: number, required = false): string {
  if (value == null && !required) return "";
  if (typeof value !== "string" || value.length > limit || (required && !value.trim())) {
    throw new Error(`Поле «${label}»: ожидается строка до ${limit} символов`);
  }
  return value.trim();
}

function list(value: unknown, label: string, limit: number): unknown[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > limit) {
    throw new Error(`Поле «${label}»: ожидается список до ${limit} записей`);
  }
  return value;
}

function readDetail(value: unknown, isDate: boolean): PortableDetail {
  const item = record(value);
  const type = string(item.type, "тип", SHORT_TEXT_LIMIT, true);
  let detail = string(item.value, "значение", SHORT_TEXT_LIMIT, true);
  const kind = isDate ? "date" : type.toLowerCase();
  if (kind === "phone") detail = normalizePhone(detail) ?? detail;
  const issue = isDate ? validateDate(detail) : validateMethod(kind, detail);
  if (issue) throw new Error(issue);
  if (item.isUnique !== undefined && typeof item.isUnique !== "boolean") {
    throw new Error("Некорректный признак уникального способа связи");
  }
  return {
    type,
    value: detail,
    notes: isDate ? string(item.notes, "примечание", SHORT_TEXT_LIMIT) : "",
    ...(typeof item.isUnique === "boolean" && !isDate ? { isUnique: item.isUnique } : {}),
  };
}

export function parseContacts(text: string): PortableContact[] {
  const value: unknown = JSON.parse(text);
  const rows = Array.isArray(value)
    ? value
    : (() => {
        const file = record(value);
        if (file.version !== 1 || !Array.isArray(file.contacts)) {
          throw new Error("Ожидается файл контактов ContactGraph (версия 1) или массив контактов");
        }
        return file.contacts;
      })();

  return rows.map((row, index) => {
    try {
      const item = record(row);
      const contactMethods = list(item.contactMethods, "способы связи", 50).map((method) =>
        readDetail(method, false),
      );
      if (item.phone != null || item.email != null) {
        if (item.contactMethods !== undefined)
          throw new Error("Укажите способы связи одним списком");
        const phone = string(item.phone, "телефон", SHORT_TEXT_LIMIT);
        const email = string(item.email, "электронная почта", SHORT_TEXT_LIMIT);
        if (phone) contactMethods.push(readDetail({ type: "Phone", value: phone }, false));
        if (email) contactMethods.push(readDetail({ type: "Email", value: email }, false));
      }
      return {
        name: string(item.name, "имя", SHORT_TEXT_LIMIT, true),
        secondName: string(item.secondName, "отчество", SHORT_TEXT_LIMIT),
        lastName: string(item.lastName, "фамилия", SHORT_TEXT_LIMIT),
        address: string(item.address, "адрес", 512),
        notes: string(item.notes, "заметки", 4000),
        contactMethods,
        importantDates: list(item.importantDates, "важные даты", 50).map((date) =>
          readDetail(date, true),
        ),
        categories: list(item.categories, "категории", 100).map((category) => {
          const entry = record(category);
          const name = string(entry.name, "название категории", SHORT_TEXT_LIMIT, true);
          const color = string(entry.color, "цвет категории", 7, true);
          if (!/^#[0-9a-f]{6}$/i.test(color)) throw new Error("Некорректный цвет категории");
          return { name, color };
        }),
      };
    } catch (error) {
      throw new Error(
        `Контакт №${index + 1}: ${error instanceof Error ? error.message : "неверные данные"}`,
        { cause: error },
      );
    }
  });
}

function signature(contact: PortableContact) {
  const details = (items: PortableDetail[]) =>
    items
      .map(({ type, value, notes }) =>
        JSON.stringify([type.toLowerCase(), value.trim(), notes.trim()]),
      )
      .sort();
  return JSON.stringify([
    contact.name.trim(),
    contact.secondName.trim(),
    contact.lastName.trim(),
    contact.address.trim(),
    contact.notes.trim(),
    [...new Set(contact.categories.map(({ name }) => name.toLowerCase()))].sort(),
    details(contact.contactMethods),
    details(contact.importantDates),
  ]);
}

export interface ImportResult {
  created: number;
  skipped: number;
  errors: string[];
}

export async function importContacts(
  contacts: PortableContact[],
  onProgress: (done: number) => void,
  ask: Ask,
): Promise<ImportResult> {
  const [existing, categories, methods, dates] = await Promise.all([
    fetchContacts(),
    fetchCategories(),
    api.get<NamedType[]>("/contact-method-types").then(({ data }) => data),
    api.get<NamedType[]>("/important-date-types").then(({ data }) => data),
  ]);
  const seen = new Set(existing.map((contact) => signature(portable(contact))));
  const result: ImportResult = { created: 0, skipped: 0, errors: [] };

  async function resolveType(path: Path, types: NamedType[], item: PortableDetail) {
    const found = types.find((type) => type.name.toLowerCase() === item.type.toLowerCase());
    if (found) return String(found.id);
    const { data } = await api.post<NamedType>(path, {
      name: item.type,
      ...(path === "/contact-method-types" && item.isUnique !== undefined
        ? { isUnique: item.isUnique }
        : {}),
    });
    types.push(data);
    return String(data.id);
  }

  const resolve = createResolver(ask);
  for (const [index, source] of contacts.entries()) {
    try {
      const contact = await resolve(source, index, categories, methods, dates);
      if (!contact) {
        result.skipped++;
        continue;
      }
      const key = signature(contact);
      if (seen.has(key)) {
        result.skipped++;
        continue;
      }

      const categoryIds = new Set<string>();
      for (const category of contact.categories) {
        let found = categories.find(
          (item) => item.name.toLowerCase() === category.name.toLowerCase(),
        );
        if (!found) {
          found = await createCategory(category);
          categories.push(found);
        }
        categoryIds.add(String(found.id));
      }

      const values: ContactFormValues = {
        name: contact.name,
        secondName: contact.secondName,
        lastName: contact.lastName,
        address: contact.address,
        notes: contact.notes,
        categoryIds: [...categoryIds],
        contactMethods: [],
        importantDates: [],
      };
      for (const item of contact.contactMethods) {
        values.contactMethods.push({
          typeId: await resolveType("/contact-method-types", methods, item),
          value: item.value,
          notes: "",
        });
      }
      for (const item of contact.importantDates) {
        values.importantDates.push({
          typeId: await resolveType("/important-date-types", dates, item),
          value: item.value,
          notes: item.notes,
        });
      }
      const saved = await createContact(values);
      seen.add(key);
      seen.add(signature(portable(saved)));
      result.created++;
    } catch (error) {
      result.errors.push(
        `№${index + 1} (${source.name}): ${error instanceof Error ? error.message : "не удалось импортировать"}`,
      );
    } finally {
      onProgress(index + 1);
    }
  }
  return result;
}
