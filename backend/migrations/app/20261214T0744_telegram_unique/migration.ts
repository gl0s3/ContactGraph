#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/bbe4b1605a32ff4c998ff5c1847031e9e15b79165e4799be1aa7823fe46c22fc/contract';
import endContract from '../../snapshots/bbe4b1605a32ff4c998ff5c1847031e9e15b79165e4799be1aa7823fe46c22fc/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/d9e875ae3982fe23a25607abf25f1a41f8c83de3e8d0ee172c1a8300f610a3bb/contract';
import startContract from '../../snapshots/d9e875ae3982fe23a25607abf25f1a41f8c83de3e8d0ee172c1a8300f610a3bb/contract.json' with { type: 'json' };
import { Migration, MigrationCLI } from '@prisma/orm-sqlite/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        table: 'contact_method_types',
        column: {
          name: 'is_unique',
          typeSql: 'INTEGER',
          default: { kind: 'literal', value: '0' },
          codecRef: { codecId: 'sqlite/integer@1' },
          nullable: false,
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
