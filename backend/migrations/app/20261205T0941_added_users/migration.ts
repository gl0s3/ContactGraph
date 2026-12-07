#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/90697b338ec81a8d55a5754a2bc0fd2e1a254899bffac58d290b12f749f633db/contract';
import startContract from '../../snapshots/90697b338ec81a8d55a5754a2bc0fd2e1a254899bffac58d290b12f749f633db/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/bd69fa6d837d689929eadb2484a89b7e11d1a33da2295aed4b4de948b7dc38f1/contract';
import endContract from '../../snapshots/bd69fa6d837d689929eadb2484a89b7e11d1a33da2295aed4b4de948b7dc38f1/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, dataTransform, fn, sql, unique } from '@prisma/orm-sqlite/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        table: 'users',
        columns: [
          col('avatar_url', 'TEXT', { codecRef: { codecId: 'sqlite/text@1' } }),
          col('created_at', 'TEXT', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'sqlite/datetime@1' },
          }),
          col('email', 'TEXT', { notNull: true, codecRef: { codecId: 'sqlite/text@1' } }),
          col('id', 'INTEGER PRIMARY KEY AUTOINCREMENT'),
          col('name', 'TEXT', { notNull: true, codecRef: { codecId: 'sqlite/text@1' } }),
          col('password_hash', 'TEXT', { notNull: true, codecRef: { codecId: 'sqlite/text@1' } }),
          col('updatedAt', 'TEXT', { notNull: true, codecRef: { codecId: 'sqlite/datetime@1' } }),
        ],
        constraints: [unique(['email'])],
      }),
      dataTransform({
        id: 'data_migration.reserve-legacy-contact-owner',
        label: 'Keep existing contacts under a reserved account',
        table: 'users',
        description: 'Create a non-login owner for imported contacts',
        run: () => `INSERT INTO users (name, email, password_hash, created_at, "updatedAt")
          SELECT 'Импортированные данные', 'legacy-import@contactgraph.invalid', 'disabled',
                 datetime('now'), datetime('now')
          WHERE EXISTS (SELECT 1 FROM contacts)
          ON CONFLICT(email) DO NOTHING`,
      }),
      this.recreateTable({
        tableName: 'contacts',
        contractTable: {
          columns: [
            {
              name: 'address',
              typeSql: 'TEXT',
              codecRef: { codecId: 'sqlite/text@1' },
              nullable: true,
            },
            {
              name: 'categoryTypeId',
              typeSql: 'INTEGER',
              codecRef: { codecId: 'sqlite/integer@1' },
              nullable: true,
            },
            {
              name: 'created_at',
              typeSql: 'TEXT',
              default: { kind: 'function', expression: sql`now()` },
              codecRef: { codecId: 'sqlite/datetime@1' },
              nullable: false,
            },
            {
              name: 'id',
              typeSql: 'INTEGER',
              nullable: false,
              inlineAutoincrementPrimaryKey: true,
            },
            {
              name: 'last_name',
              typeSql: 'TEXT',
              codecRef: { codecId: 'sqlite/text@1' },
              nullable: true,
            },
            {
              name: 'name',
              typeSql: 'TEXT',
              codecRef: { codecId: 'sqlite/text@1' },
              nullable: false,
            },
            {
              name: 'notes',
              typeSql: 'TEXT',
              codecRef: { codecId: 'sqlite/text@1' },
              nullable: true,
            },
            {
              name: 'second_name',
              typeSql: 'TEXT',
              codecRef: { codecId: 'sqlite/text@1' },
              nullable: true,
            },
            {
              name: 'updatedAt',
              typeSql: 'TEXT',
              codecRef: { codecId: 'sqlite/datetime@1' },
              nullable: false,
            },
            {
              name: 'user_id',
              typeSql: 'INTEGER',
              codecRef: { codecId: 'sqlite/integer@1' },
              nullable: false,
            },
          ],
          primaryKey: { columns: ['id'] },
          uniques: [],
          foreignKeys: [
            { columns: ['user_id'], references: { table: 'users', columns: ['id'] } },
            {
              columns: ['categoryTypeId'],
              references: { table: 'category_types', columns: ['id'] },
            },
          ],
        },
        schemaColumnNames: [
          'address',
          'categoryTypeId',
          'created_at',
          'id',
          'last_name',
          'name',
          'notes',
          'second_name',
          'updatedAt',
        ],
        copyExpressions: {
          user_id: "(SELECT id FROM users WHERE email = 'legacy-import@contactgraph.invalid')",
        },
        indexes: [
          { name: 'contacts_categoryTypeId_idx_ff910a5e', columns: ['categoryTypeId'] },
          { name: 'contacts_user_id_idx_6c952402', columns: ['user_id'] },
        ],
        summary:
          'Recreates table contacts to apply schema changes: database/contacts/column:user_id; database/contacts/foreign-key:user_id->.users(id)',
        postchecks: [
          {
            description: 'verify "user_id" nullability on "contacts"',
            sql: `SELECT COUNT(*) > 0 FROM pragma_table_info('contacts') WHERE name = 'user_id' AND "notnull" = 1`,
            requiredColumn: { column: 'user_id', reason: 'newField' },
          },
          {
            description: 'verify foreign key (user_id) → users(id) on "contacts"',
            sql: `SELECT EXISTS (SELECT 1 FROM pragma_foreign_key_list('contacts') f WHERE f."table" = 'users' AND f.on_delete = 'NO ACTION' AND f.on_update = 'NO ACTION' GROUP BY f.id HAVING COUNT(*) = 1 AND SUM(CASE WHEN (f."from", f."to") IN (('user_id', 'id')) THEN 1 ELSE 0 END) = 1)`,
          },
          {
            description: 'verify foreign key (categoryTypeId) → category_types(id) on "contacts"',
            sql: `SELECT EXISTS (SELECT 1 FROM pragma_foreign_key_list('contacts') f WHERE f."table" = 'category_types' AND f.on_delete = 'NO ACTION' AND f.on_update = 'NO ACTION' GROUP BY f.id HAVING COUNT(*) = 1 AND SUM(CASE WHEN (f."from", f."to") IN (('categoryTypeId', 'id')) THEN 1 ELSE 0 END) = 1)`,
          },
          {
            description: 'verify "contacts" has exactly 2 foreign keys',
            sql: "SELECT (SELECT COUNT(DISTINCT id) FROM pragma_foreign_key_list('contacts')) = 2",
          },
        ],
        operationClass: 'widening',
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
