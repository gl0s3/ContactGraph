#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/a1b154c0f418b0a82c6978df85883be0844f42ab640868a1944b1229f334512b/contract';
import endContract from '../../snapshots/a1b154c0f418b0a82c6978df85883be0844f42ab640868a1944b1229f334512b/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/bbe4b1605a32ff4c998ff5c1847031e9e15b79165e4799be1aa7823fe46c22fc/contract';
import startContract from '../../snapshots/bbe4b1605a32ff4c998ff5c1847031e9e15b79165e4799be1aa7823fe46c22fc/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, dataTransform } from '@prisma/orm-sqlite/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createIndex({
        table: 'contact_methods',
        index: 'contact_methods_type_id_value_contact_id_idx_e194e74e',
        columns: ['type_id', 'value', 'contact_id'],
      }),
      dataTransform({
        id: 'data_migration.unique-standard-methods',
        label: 'Enable unique phone numbers and emails',
        table: 'contact_method_types',
        description: 'Leave shared addresses and numbers available for existing contacts',
        run: () => `UPDATE contact_method_types SET is_unique = 1
          WHERE lower(name) IN ('phone', 'email')
          AND NOT EXISTS (
            SELECT 1 FROM contact_methods WHERE type_id = contact_method_types.id
            GROUP BY lower(trim(value)) HAVING count(DISTINCT contact_id) > 1
          )`,
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
