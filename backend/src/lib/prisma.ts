import sqlite from "@prisma/orm-sqlite/runtime";
import { contractFromJson } from "@prisma/orm-sqlite/static";
import type { Contract } from "../../prisma/contract.d";
import contractJson from "../../prisma/contract.json" with { type: "json" };

const contract = contractFromJson<Contract>(contractJson);

export const db = sqlite({
  contract,
  path: "./contacts.db",
});