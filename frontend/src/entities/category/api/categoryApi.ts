import { api } from "@/shared/api";
import type { CategoryType } from "../model/category";

type CategoryValues = Pick<CategoryType, "name" | "color">;

export async function fetchCategories() {
  const { data } = await api.get<CategoryType[]>("/category-types");
  return data;
}

export async function saveCategory(values: CategoryValues, id?: number) {
  if (id === undefined) {
    await api.post("/category-types", values);
  } else {
    await api.put(`/category-types/${id}`, values);
  }
}

export async function deleteCategory(id: number) {
  await api.delete(`/category-types/${id}`);
}
