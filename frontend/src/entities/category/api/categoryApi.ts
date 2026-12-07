import type { Category } from "../model/category";

const CATEGORY_COLORS = ["#ff6b6b", "#4dabf7", "#51cf66", "#ffd43b", "#cc5de8", "#ff922b", "#20c997", "#f06595"];

export async function fetchCategories(): Promise<Category[]> {
  const response = await fetch("/category-types");
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json()) as Category[];
}

export function randomCategoryColor(): string {
  return CATEGORY_COLORS[Math.floor(Math.random() * CATEGORY_COLORS.length)];
}

export async function createCategory(name: string, color: string): Promise<Category> {
  const response = await fetch("/category-types", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, color }),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json()) as Category;
}