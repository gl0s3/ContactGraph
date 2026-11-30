import type { Relation, RelationInput, RelationType } from "../model/relation";

const JSON_HEADERS = { "Content-Type": "application/json" };

async function request(url: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(url, init);

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(typeof body?.error === "string" ? body.error : `HTTP ${response.status}`);
  }

  return response;
}

export async function fetchRelations(): Promise<Relation[]> {
  const response = await request("/relations");
  return (await response.json()) as Relation[];
}

export async function createRelation(
  relation: RelationInput & { bidirectional?: boolean },
): Promise<void> {
  await request("/relations", {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify(relation),
  });
}

export async function fetchRelationTypes(): Promise<RelationType[]> {
  const response = await request("/relation-types");
  return (await response.json()) as RelationType[];
}

export async function createRelationType(name: string): Promise<RelationType> {
  const response = await request("/relation-types", {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify({ name }),
  });
  return (await response.json()) as RelationType;
}
