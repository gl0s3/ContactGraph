export interface RelationInput {
  id1: number;
  id2: number;
  typeId: number;
}

export interface Relation extends RelationInput {
  type: RelationType;
}

export interface RelationType {
  id: number;
  name: string;
}
