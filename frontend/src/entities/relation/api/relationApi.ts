import { api } from "@/shared/api";
import type { Relation, RelationInput, RelationType } from "../model/relation";

export async function fetchRelations(): Promise<Relation[]> {
  const { data } = await api.get<Relation[]>("/relations");
  return data;
}

export async function createRelation(
  relation: RelationInput & { bidirectional?: boolean },
): Promise<void> {
  await api.post("/relations", relation);
}

export async function fetchRelationTypes(): Promise<RelationType[]> {
  const { data } = await api.get<RelationType[]>("/relation-types");
  return data;
}

export async function createRelationType(name: string): Promise<RelationType> {
  const { data } = await api.post<RelationType>("/relation-types", { name });
  return data;
}

export async function deleteRelation({ id1, id2, typeId }: RelationInput) {
  await api.delete(`/relations/${id1}/${id2}/${typeId}`);
}

export async function updateRelation(
  { id1, id2, typeId }: RelationInput,
  next: RelationInput & { bidirectional: boolean },
) {
  await api.put(`/relations/${id1}/${id2}/${typeId}`, next);
}
