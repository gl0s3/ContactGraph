import { api } from "@/shared/api";
import type { CategoryType } from "../model/category";

type CategoryValues = Pick<CategoryType, "name" | "color">;

const categoryColors = [
  "#ff6b6b",
  "#4dabf7",
  "#51cf66",
  "#ffd43b",
  "#cc5de8",
  "#ff922b",
  "#20c997",
  "#f06595",
];

export function randomCategoryColor() {
  return categoryColors[Math.floor(Math.random() * categoryColors.length)];
}

export async function createCategory(values: CategoryValues) {
  const { data } = await api.post<CategoryType>("/category-types", values);
  return data;
}

export async function fetchCategories() {
  const { data } = await api.get<CategoryType[]>("/category-types");
  return data;
}

export async function saveCategory(values: CategoryValues, id?: number) {
  if (id === undefined) {
    await createCategory(values);
  } else {
    await api.put(`/category-types/${id}`, values);
  }
}

export async function deleteCategory(id: number) {
  await api.delete(`/category-types/${id}`);
}
