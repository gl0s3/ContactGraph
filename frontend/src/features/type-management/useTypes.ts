import { useEffect, useState } from "react";

import { api } from "@/shared/api";

export interface NamedType {
  id: number;
  name: string;
  isUnique?: number;
  isDefault?: number;
}
export type Path = "/contact-method-types" | "/important-date-types" | "/relation-types";

export function useTypes(path: Path) {
  const [items, setItems] = useState<NamedType[]>([]);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    api
      .get<NamedType[]>(path)
      .then(({ data }) => {
        if (active) {
          setItems(data);
          setError("");
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [path, revision]);
  return { items, setItems, error, reload: () => setRevision((v) => v + 1) };
}
