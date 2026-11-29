import type { Relation } from "../model/relation";

export async function fetchRelations(): Promise<Relation[]> {
  const response = await fetch("/relations");
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json()) as Relation[];
}