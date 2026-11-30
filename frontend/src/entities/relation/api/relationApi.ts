import type { Relation, RelationType } from "../model/relation";

export async function fetchRelations(): Promise<Relation[]> {
  const response = await fetch("/relations");
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json()) as Relation[];
}


export async function createRelation(relation: Relation): Promise<void> {
  const response = await fetch("/relations", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(relation),
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
}


export async function fetchRelationTypes(): Promise<RelationType[]> {
  const response = await fetch("/relation-types");

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  return (await response.json()) as RelationType[];
}