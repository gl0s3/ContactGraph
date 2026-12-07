#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/bd69fa6d837d689929eadb2484a89b7e11d1a33da2295aed4b4de948b7dc38f1/contract';
import startContract from '../../snapshots/bd69fa6d837d689929eadb2484a89b7e11d1a33da2295aed4b4de948b7dc38f1/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/d9e875ae3982fe23a25607abf25f1a41f8c83de3e8d0ee172c1a8300f610a3bb/contract';
import endContract from '../../snapshots/d9e875ae3982fe23a25607abf25f1a41f8c83de3e8d0ee172c1a8300f610a3bb/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  col,
  dataTransform,
  foreignKey,
  sql,
  unique,
} from '@prisma/orm-sqlite/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        table: 'categories',
        columns: [
          col('category_id', 'INTEGER', {
            notNull: true,
            codecRef: { codecId: 'sqlite/integer@1' },
          }),
          col('contact_id', 'INTEGER', {
            notNull: true,
            codecRef: { codecId: 'sqlite/integer@1' },
          }),
          col('id', 'INTEGER PRIMARY KEY AUTOINCREMENT'),
        ],
        constraints: [
          unique(['category_id', 'contact_id']),
          foreignKey(['contact_id'], 'contacts', ['id'], { onDelete: 'cascade' }),
          foreignKey(['category_id'], 'category_types', ['id'], { onDelete: 'cascade' }),
        ],
      }),
      this.createIndex({
        table: 'categories',
        index: 'categories_category_id_idx_da7213d4',
        columns: ['category_id'],
      }),
      this.createIndex({
        table: 'categories',
        index: 'categories_contact_id_idx_f6f6ad79',
        columns: ['contact_id'],
      }),
      dataTransform({
        id: 'data_migration.reserve-legacy-dictionary-owner',
        label: 'Keep existing dictionaries under a reserved account',
        table: 'users',
        description: 'Create a non-login owner for imported dictionaries',
        run: () => `INSERT INTO users (name, email, password_hash, created_at, "updatedAt")
          SELECT 'Импортированные данные', 'legacy-import@contactgraph.invalid', 'disabled',
                 datetime('now'), datetime('now')
          WHERE EXISTS (SELECT 1 FROM category_types UNION ALL SELECT 1 FROM contact_method_types
                        UNION ALL SELECT 1 FROM important_date_types UNION ALL SELECT 1 FROM relation_types)
          ON CONFLICT(email) DO NOTHING`,
      }),
      this.recreateTable({
        tableName: 'category_types',
        contractTable: {
          columns: [
            {
              name: 'color',
              typeSql: 'TEXT',
              default: { kind: 'literal', value: '#228be6' },
              codecRef: { codecId: 'sqlite/text@1' },
              nullable: false,
            },
            {
              name: 'id',
              typeSql: 'INTEGER',
              nullable: false,
              inlineAutoincrementPrimaryKey: true,
            },
            {
              name: 'is_default',
              typeSql: 'INTEGER',
              default: { kind: 'literal', value: '0' },
              codecRef: { codecId: 'sqlite/integer@1' },
              nullable: false,
            },
            {
              name: 'name',
              typeSql: 'TEXT',
              codecRef: { codecId: 'sqlite/text@1' },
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
          uniques: [{ columns: ['user_id', 'name'] }],
          foreignKeys: [
            {
              columns: ['user_id'],
              references: { table: 'users', columns: ['id'] },
              onDelete: 'cascade',
            },
          ],
        },
        schemaColumnNames: ['id', 'name'],
        copyExpressions: {
          user_id: "(SELECT id FROM users WHERE email = 'legacy-import@contactgraph.invalid')",
        },
        indexes: [{ name: 'category_types_user_id_idx_6c952402', columns: ['user_id'] }],
        summary:
          'Recreates table category_types to apply schema changes: database/category_types/column:user_id; database/category_types/foreign-key:user_id->.users(id); database/category_types/unique:user_id,name; database/category_types/unique:name; database/category_types/column:color; database/category_types/column:is_default',
        postchecks: [
          {
            description: 'verify "user_id" nullability on "category_types"',
            sql: `SELECT COUNT(*) > 0 FROM pragma_table_info('category_types') WHERE name = 'user_id' AND "notnull" = 1`,
            requiredColumn: { column: 'user_id', reason: 'newField' },
          },
          {
            description: 'verify "color" nullability on "category_types"',
            sql: `SELECT COUNT(*) > 0 FROM pragma_table_info('category_types') WHERE name = 'color' AND "notnull" = 1`,
          },
          {
            description: 'verify "is_default" nullability on "category_types"',
            sql: `SELECT COUNT(*) > 0 FROM pragma_table_info('category_types') WHERE name = 'is_default' AND "notnull" = 1`,
          },
          {
            description: 'verify unique constraint (user_id, name) on "category_types"',
            sql: `SELECT EXISTS (SELECT 1 FROM pragma_index_list('category_types') l WHERE l."unique" = 1 AND (SELECT COUNT(*) FROM pragma_index_info(l.name)) = 2 AND (SELECT COUNT(*) FROM pragma_index_info(l.name) WHERE name IN ('user_id', 'name')) = 2)`,
          },
          {
            description:
              'verify "category_types" has no unique constraint besides the expected ones',
            sql: "SELECT NOT EXISTS (SELECT 1 FROM pragma_index_list('category_types') l WHERE l.origin = 'u' AND NOT (((SELECT COUNT(*) FROM pragma_index_info(l.name)) = 2 AND (SELECT COUNT(*) FROM pragma_index_info(l.name) WHERE name IN ('user_id', 'name')) = 2)))",
          },
          {
            description: 'verify foreign key (user_id) → users(id) on "category_types"',
            sql: `SELECT EXISTS (SELECT 1 FROM pragma_foreign_key_list('category_types') f WHERE f."table" = 'users' AND f.on_delete = 'CASCADE' AND f.on_update = 'NO ACTION' GROUP BY f.id HAVING COUNT(*) = 1 AND SUM(CASE WHEN (f."from", f."to") IN (('user_id', 'id')) THEN 1 ELSE 0 END) = 1)`,
          },
          {
            description: 'verify "category_types" has exactly 1 foreign keys',
            sql: "SELECT (SELECT COUNT(DISTINCT id) FROM pragma_foreign_key_list('category_types')) = 1",
          },
        ],
        operationClass: 'widening',
      }),
      this.recreateTable({
        tableName: 'contact_method_types',
        contractTable: {
          columns: [
            {
              name: 'id',
              typeSql: 'INTEGER',
              nullable: false,
              inlineAutoincrementPrimaryKey: true,
            },
            {
              name: 'is_default',
              typeSql: 'INTEGER',
              default: { kind: 'literal', value: '0' },
              codecRef: { codecId: 'sqlite/integer@1' },
              nullable: false,
            },
            {
              name: 'name',
              typeSql: 'TEXT',
              codecRef: { codecId: 'sqlite/text@1' },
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
          uniques: [{ columns: ['user_id', 'name'] }],
          foreignKeys: [
            {
              columns: ['user_id'],
              references: { table: 'users', columns: ['id'] },
              onDelete: 'cascade',
            },
          ],
        },
        schemaColumnNames: ['id', 'name'],
        copyExpressions: {
          user_id: "(SELECT id FROM users WHERE email = 'legacy-import@contactgraph.invalid')",
        },
        indexes: [{ name: 'contact_method_types_user_id_idx_6c952402', columns: ['user_id'] }],
        summary:
          'Recreates table contact_method_types to apply schema changes: database/contact_method_types/column:user_id; database/contact_method_types/foreign-key:user_id->.users(id); database/contact_method_types/unique:user_id,name; database/contact_method_types/unique:name; database/contact_method_types/column:is_default',
        postchecks: [
          {
            description: 'verify "user_id" nullability on "contact_method_types"',
            sql: `SELECT COUNT(*) > 0 FROM pragma_table_info('contact_method_types') WHERE name = 'user_id' AND "notnull" = 1`,
            requiredColumn: { column: 'user_id', reason: 'newField' },
          },
          {
            description: 'verify "is_default" nullability on "contact_method_types"',
            sql: `SELECT COUNT(*) > 0 FROM pragma_table_info('contact_method_types') WHERE name = 'is_default' AND "notnull" = 1`,
          },
          {
            description: 'verify unique constraint (user_id, name) on "contact_method_types"',
            sql: `SELECT EXISTS (SELECT 1 FROM pragma_index_list('contact_method_types') l WHERE l."unique" = 1 AND (SELECT COUNT(*) FROM pragma_index_info(l.name)) = 2 AND (SELECT COUNT(*) FROM pragma_index_info(l.name) WHERE name IN ('user_id', 'name')) = 2)`,
          },
          {
            description:
              'verify "contact_method_types" has no unique constraint besides the expected ones',
            sql: "SELECT NOT EXISTS (SELECT 1 FROM pragma_index_list('contact_method_types') l WHERE l.origin = 'u' AND NOT (((SELECT COUNT(*) FROM pragma_index_info(l.name)) = 2 AND (SELECT COUNT(*) FROM pragma_index_info(l.name) WHERE name IN ('user_id', 'name')) = 2)))",
          },
          {
            description: 'verify foreign key (user_id) → users(id) on "contact_method_types"',
            sql: `SELECT EXISTS (SELECT 1 FROM pragma_foreign_key_list('contact_method_types') f WHERE f."table" = 'users' AND f.on_delete = 'CASCADE' AND f.on_update = 'NO ACTION' GROUP BY f.id HAVING COUNT(*) = 1 AND SUM(CASE WHEN (f."from", f."to") IN (('user_id', 'id')) THEN 1 ELSE 0 END) = 1)`,
          },
          {
            description: 'verify "contact_method_types" has exactly 1 foreign keys',
            sql: "SELECT (SELECT COUNT(DISTINCT id) FROM pragma_foreign_key_list('contact_method_types')) = 1",
          },
        ],
        operationClass: 'widening',
      }),
      this.recreateTable({
        tableName: 'contact_methods',
        contractTable: {
          columns: [
            {
              name: 'contact_id',
              typeSql: 'INTEGER',
              codecRef: { codecId: 'sqlite/integer@1' },
              nullable: false,
            },
            {
              name: 'id',
              typeSql: 'INTEGER',
              nullable: false,
              inlineAutoincrementPrimaryKey: true,
            },
            {
              name: 'type_id',
              typeSql: 'INTEGER',
              codecRef: { codecId: 'sqlite/integer@1' },
              nullable: false,
            },
            {
              name: 'value',
              typeSql: 'TEXT',
              codecRef: { codecId: 'sqlite/text@1' },
              nullable: false,
            },
          ],
          primaryKey: { columns: ['id'] },
          uniques: [],
          foreignKeys: [
            {
              columns: ['contact_id'],
              references: { table: 'contacts', columns: ['id'] },
              onDelete: 'cascade',
            },
            {
              columns: ['type_id'],
              references: { table: 'contact_method_types', columns: ['id'] },
              onDelete: 'cascade',
            },
          ],
        },
        schemaColumnNames: ['contact_id', 'id', 'type_id', 'value'],
        indexes: [
          { name: 'contact_methods_contact_id_idx_f6f6ad79', columns: ['contact_id'] },
          { name: 'contact_methods_type_id_idx_907568e1', columns: ['type_id'] },
        ],
        summary:
          'Recreates table contact_methods to apply schema changes: database/contact_methods/foreign-key:contact_id->.contacts(id); database/contact_methods/foreign-key:type_id->.contact_method_types(id)',
        postchecks: [
          {
            description: 'verify foreign key (contact_id) → contacts(id) on "contact_methods"',
            sql: `SELECT EXISTS (SELECT 1 FROM pragma_foreign_key_list('contact_methods') f WHERE f."table" = 'contacts' AND f.on_delete = 'CASCADE' AND f.on_update = 'NO ACTION' GROUP BY f.id HAVING COUNT(*) = 1 AND SUM(CASE WHEN (f."from", f."to") IN (('contact_id', 'id')) THEN 1 ELSE 0 END) = 1)`,
          },
          {
            description:
              'verify foreign key (type_id) → contact_method_types(id) on "contact_methods"',
            sql: `SELECT EXISTS (SELECT 1 FROM pragma_foreign_key_list('contact_methods') f WHERE f."table" = 'contact_method_types' AND f.on_delete = 'CASCADE' AND f.on_update = 'NO ACTION' GROUP BY f.id HAVING COUNT(*) = 1 AND SUM(CASE WHEN (f."from", f."to") IN (('type_id', 'id')) THEN 1 ELSE 0 END) = 1)`,
          },
          {
            description: 'verify "contact_methods" has exactly 2 foreign keys',
            sql: "SELECT (SELECT COUNT(DISTINCT id) FROM pragma_foreign_key_list('contact_methods')) = 2",
          },
        ],
        operationClass: 'widening',
      }),
      dataTransform({
        id: 'data_migration.copy-legacy-categories',
        label: 'Preserve existing category assignments',
        table: 'categories',
        description: 'Copy the old category column to the join table',
        run: () => `INSERT INTO categories (category_id, contact_id)
          SELECT "categoryTypeId", id FROM contacts WHERE "categoryTypeId" IS NOT NULL
          ON CONFLICT(category_id, contact_id) DO NOTHING`,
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
            {
              columns: ['user_id'],
              references: { table: 'users', columns: ['id'] },
              onDelete: 'cascade',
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
          'user_id',
        ],
        indexes: [{ name: 'contacts_user_id_idx_6c952402', columns: ['user_id'] }],
        summary:
          'Recreates table contacts to apply schema changes: database/contacts/foreign-key:user_id->.users(id); database/contacts/foreign-key:categoryTypeId->.category_types(id)',
        postchecks: [
          {
            description: 'verify foreign key (user_id) → users(id) on "contacts"',
            sql: `SELECT EXISTS (SELECT 1 FROM pragma_foreign_key_list('contacts') f WHERE f."table" = 'users' AND f.on_delete = 'CASCADE' AND f.on_update = 'NO ACTION' GROUP BY f.id HAVING COUNT(*) = 1 AND SUM(CASE WHEN (f."from", f."to") IN (('user_id', 'id')) THEN 1 ELSE 0 END) = 1)`,
          },
          {
            description: 'verify "contacts" has exactly 1 foreign keys',
            sql: "SELECT (SELECT COUNT(DISTINCT id) FROM pragma_foreign_key_list('contacts')) = 1",
          },
        ],
        operationClass: 'destructive',
      }),
      this.recreateTable({
        tableName: 'important_date_types',
        contractTable: {
          columns: [
            {
              name: 'id',
              typeSql: 'INTEGER',
              nullable: false,
              inlineAutoincrementPrimaryKey: true,
            },
            {
              name: 'is_default',
              typeSql: 'INTEGER',
              default: { kind: 'literal', value: '0' },
              codecRef: { codecId: 'sqlite/integer@1' },
              nullable: false,
            },
            {
              name: 'name',
              typeSql: 'TEXT',
              codecRef: { codecId: 'sqlite/text@1' },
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
          uniques: [{ columns: ['user_id', 'name'] }],
          foreignKeys: [
            {
              columns: ['user_id'],
              references: { table: 'users', columns: ['id'] },
              onDelete: 'cascade',
            },
          ],
        },
        schemaColumnNames: ['id', 'name'],
        copyExpressions: {
          user_id: "(SELECT id FROM users WHERE email = 'legacy-import@contactgraph.invalid')",
        },
        indexes: [{ name: 'important_date_types_user_id_idx_6c952402', columns: ['user_id'] }],
        summary:
          'Recreates table important_date_types to apply schema changes: database/important_date_types/column:user_id; database/important_date_types/foreign-key:user_id->.users(id); database/important_date_types/unique:user_id,name; database/important_date_types/unique:name; database/important_date_types/column:is_default',
        postchecks: [
          {
            description: 'verify "user_id" nullability on "important_date_types"',
            sql: `SELECT COUNT(*) > 0 FROM pragma_table_info('important_date_types') WHERE name = 'user_id' AND "notnull" = 1`,
            requiredColumn: { column: 'user_id', reason: 'newField' },
          },
          {
            description: 'verify "is_default" nullability on "important_date_types"',
            sql: `SELECT COUNT(*) > 0 FROM pragma_table_info('important_date_types') WHERE name = 'is_default' AND "notnull" = 1`,
          },
          {
            description: 'verify unique constraint (user_id, name) on "important_date_types"',
            sql: `SELECT EXISTS (SELECT 1 FROM pragma_index_list('important_date_types') l WHERE l."unique" = 1 AND (SELECT COUNT(*) FROM pragma_index_info(l.name)) = 2 AND (SELECT COUNT(*) FROM pragma_index_info(l.name) WHERE name IN ('user_id', 'name')) = 2)`,
          },
          {
            description:
              'verify "important_date_types" has no unique constraint besides the expected ones',
            sql: "SELECT NOT EXISTS (SELECT 1 FROM pragma_index_list('important_date_types') l WHERE l.origin = 'u' AND NOT (((SELECT COUNT(*) FROM pragma_index_info(l.name)) = 2 AND (SELECT COUNT(*) FROM pragma_index_info(l.name) WHERE name IN ('user_id', 'name')) = 2)))",
          },
          {
            description: 'verify foreign key (user_id) → users(id) on "important_date_types"',
            sql: `SELECT EXISTS (SELECT 1 FROM pragma_foreign_key_list('important_date_types') f WHERE f."table" = 'users' AND f.on_delete = 'CASCADE' AND f.on_update = 'NO ACTION' GROUP BY f.id HAVING COUNT(*) = 1 AND SUM(CASE WHEN (f."from", f."to") IN (('user_id', 'id')) THEN 1 ELSE 0 END) = 1)`,
          },
          {
            description: 'verify "important_date_types" has exactly 1 foreign keys',
            sql: "SELECT (SELECT COUNT(DISTINCT id) FROM pragma_foreign_key_list('important_date_types')) = 1",
          },
        ],
        operationClass: 'widening',
      }),
      this.recreateTable({
        tableName: 'important_dates',
        contractTable: {
          columns: [
            {
              name: 'contact_id',
              typeSql: 'INTEGER',
              codecRef: { codecId: 'sqlite/integer@1' },
              nullable: false,
            },
            {
              name: 'id',
              typeSql: 'INTEGER',
              nullable: false,
              inlineAutoincrementPrimaryKey: true,
            },
            {
              name: 'notes',
              typeSql: 'TEXT',
              codecRef: { codecId: 'sqlite/text@1' },
              nullable: true,
            },
            {
              name: 'type_id',
              typeSql: 'INTEGER',
              codecRef: { codecId: 'sqlite/integer@1' },
              nullable: false,
            },
            {
              name: 'value',
              typeSql: 'TEXT',
              codecRef: { codecId: 'sqlite/datetime@1' },
              nullable: false,
            },
          ],
          primaryKey: { columns: ['id'] },
          uniques: [],
          foreignKeys: [
            {
              columns: ['contact_id'],
              references: { table: 'contacts', columns: ['id'] },
              onDelete: 'cascade',
            },
            {
              columns: ['type_id'],
              references: { table: 'important_date_types', columns: ['id'] },
              onDelete: 'cascade',
            },
          ],
        },
        schemaColumnNames: ['contact_id', 'id', 'notes', 'type_id', 'value'],
        indexes: [
          { name: 'important_dates_contact_id_idx_f6f6ad79', columns: ['contact_id'] },
          { name: 'important_dates_type_id_idx_907568e1', columns: ['type_id'] },
        ],
        summary:
          'Recreates table important_dates to apply schema changes: database/important_dates/foreign-key:contact_id->.contacts(id); database/important_dates/foreign-key:type_id->.important_date_types(id)',
        postchecks: [
          {
            description: 'verify foreign key (contact_id) → contacts(id) on "important_dates"',
            sql: `SELECT EXISTS (SELECT 1 FROM pragma_foreign_key_list('important_dates') f WHERE f."table" = 'contacts' AND f.on_delete = 'CASCADE' AND f.on_update = 'NO ACTION' GROUP BY f.id HAVING COUNT(*) = 1 AND SUM(CASE WHEN (f."from", f."to") IN (('contact_id', 'id')) THEN 1 ELSE 0 END) = 1)`,
          },
          {
            description:
              'verify foreign key (type_id) → important_date_types(id) on "important_dates"',
            sql: `SELECT EXISTS (SELECT 1 FROM pragma_foreign_key_list('important_dates') f WHERE f."table" = 'important_date_types' AND f.on_delete = 'CASCADE' AND f.on_update = 'NO ACTION' GROUP BY f.id HAVING COUNT(*) = 1 AND SUM(CASE WHEN (f."from", f."to") IN (('type_id', 'id')) THEN 1 ELSE 0 END) = 1)`,
          },
          {
            description: 'verify "important_dates" has exactly 2 foreign keys',
            sql: "SELECT (SELECT COUNT(DISTINCT id) FROM pragma_foreign_key_list('important_dates')) = 2",
          },
        ],
        operationClass: 'widening',
      }),
      this.recreateTable({
        tableName: 'relation_types',
        contractTable: {
          columns: [
            {
              name: 'id',
              typeSql: 'INTEGER',
              nullable: false,
              inlineAutoincrementPrimaryKey: true,
            },
            {
              name: 'is_default',
              typeSql: 'INTEGER',
              default: { kind: 'literal', value: '0' },
              codecRef: { codecId: 'sqlite/integer@1' },
              nullable: false,
            },
            {
              name: 'name',
              typeSql: 'TEXT',
              codecRef: { codecId: 'sqlite/text@1' },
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
          uniques: [{ columns: ['user_id', 'name'] }],
          foreignKeys: [
            {
              columns: ['user_id'],
              references: { table: 'users', columns: ['id'] },
              onDelete: 'cascade',
            },
          ],
        },
        schemaColumnNames: ['id', 'name'],
        copyExpressions: {
          user_id: "(SELECT id FROM users WHERE email = 'legacy-import@contactgraph.invalid')",
        },
        indexes: [{ name: 'relation_types_user_id_idx_6c952402', columns: ['user_id'] }],
        summary:
          'Recreates table relation_types to apply schema changes: database/relation_types/column:user_id; database/relation_types/foreign-key:user_id->.users(id); database/relation_types/unique:user_id,name; database/relation_types/unique:name; database/relation_types/column:is_default',
        postchecks: [
          {
            description: 'verify "user_id" nullability on "relation_types"',
            sql: `SELECT COUNT(*) > 0 FROM pragma_table_info('relation_types') WHERE name = 'user_id' AND "notnull" = 1`,
            requiredColumn: { column: 'user_id', reason: 'newField' },
          },
          {
            description: 'verify "is_default" nullability on "relation_types"',
            sql: `SELECT COUNT(*) > 0 FROM pragma_table_info('relation_types') WHERE name = 'is_default' AND "notnull" = 1`,
          },
          {
            description: 'verify unique constraint (user_id, name) on "relation_types"',
            sql: `SELECT EXISTS (SELECT 1 FROM pragma_index_list('relation_types') l WHERE l."unique" = 1 AND (SELECT COUNT(*) FROM pragma_index_info(l.name)) = 2 AND (SELECT COUNT(*) FROM pragma_index_info(l.name) WHERE name IN ('user_id', 'name')) = 2)`,
          },
          {
            description:
              'verify "relation_types" has no unique constraint besides the expected ones',
            sql: "SELECT NOT EXISTS (SELECT 1 FROM pragma_index_list('relation_types') l WHERE l.origin = 'u' AND NOT (((SELECT COUNT(*) FROM pragma_index_info(l.name)) = 2 AND (SELECT COUNT(*) FROM pragma_index_info(l.name) WHERE name IN ('user_id', 'name')) = 2)))",
          },
          {
            description: 'verify foreign key (user_id) → users(id) on "relation_types"',
            sql: `SELECT EXISTS (SELECT 1 FROM pragma_foreign_key_list('relation_types') f WHERE f."table" = 'users' AND f.on_delete = 'CASCADE' AND f.on_update = 'NO ACTION' GROUP BY f.id HAVING COUNT(*) = 1 AND SUM(CASE WHEN (f."from", f."to") IN (('user_id', 'id')) THEN 1 ELSE 0 END) = 1)`,
          },
          {
            description: 'verify "relation_types" has exactly 1 foreign keys',
            sql: "SELECT (SELECT COUNT(DISTINCT id) FROM pragma_foreign_key_list('relation_types')) = 1",
          },
        ],
        operationClass: 'widening',
      }),
      this.recreateTable({
        tableName: 'relations',
        contractTable: {
          columns: [
            {
              name: 'created_at',
              typeSql: 'TEXT',
              default: { kind: 'function', expression: sql`now()` },
              codecRef: { codecId: 'sqlite/datetime@1' },
              nullable: false,
            },
            {
              name: 'id1',
              typeSql: 'INTEGER',
              codecRef: { codecId: 'sqlite/integer@1' },
              nullable: false,
            },
            {
              name: 'id2',
              typeSql: 'INTEGER',
              codecRef: { codecId: 'sqlite/integer@1' },
              nullable: false,
            },
            {
              name: 'type_id',
              typeSql: 'INTEGER',
              codecRef: { codecId: 'sqlite/integer@1' },
              nullable: false,
            },
            {
              name: 'updatedAt',
              typeSql: 'TEXT',
              codecRef: { codecId: 'sqlite/datetime@1' },
              nullable: false,
            },
          ],
          primaryKey: { columns: ['id1', 'id2', 'type_id'] },
          uniques: [],
          foreignKeys: [
            {
              columns: ['id1'],
              references: { table: 'contacts', columns: ['id'] },
              onDelete: 'cascade',
            },
            {
              columns: ['id2'],
              references: { table: 'contacts', columns: ['id'] },
              onDelete: 'cascade',
            },
            {
              columns: ['type_id'],
              references: { table: 'relation_types', columns: ['id'] },
              onDelete: 'cascade',
            },
          ],
        },
        schemaColumnNames: ['created_at', 'id1', 'id2', 'type_id', 'updatedAt'],
        indexes: [
          { name: 'relations_id1_idx_fbe90e91', columns: ['id1'] },
          { name: 'relations_id2_idx_0229a7ab', columns: ['id2'] },
          { name: 'relations_type_id_idx_907568e1', columns: ['type_id'] },
        ],
        summary:
          'Recreates table relations to apply schema changes: database/relations/foreign-key:id1->.contacts(id); database/relations/foreign-key:id2->.contacts(id); database/relations/foreign-key:type_id->.relation_types(id)',
        postchecks: [
          {
            description: 'verify foreign key (id1) → contacts(id) on "relations"',
            sql: `SELECT EXISTS (SELECT 1 FROM pragma_foreign_key_list('relations') f WHERE f."table" = 'contacts' AND f.on_delete = 'CASCADE' AND f.on_update = 'NO ACTION' GROUP BY f.id HAVING COUNT(*) = 1 AND SUM(CASE WHEN (f."from", f."to") IN (('id1', 'id')) THEN 1 ELSE 0 END) = 1)`,
          },
          {
            description: 'verify foreign key (id2) → contacts(id) on "relations"',
            sql: `SELECT EXISTS (SELECT 1 FROM pragma_foreign_key_list('relations') f WHERE f."table" = 'contacts' AND f.on_delete = 'CASCADE' AND f.on_update = 'NO ACTION' GROUP BY f.id HAVING COUNT(*) = 1 AND SUM(CASE WHEN (f."from", f."to") IN (('id2', 'id')) THEN 1 ELSE 0 END) = 1)`,
          },
          {
            description: 'verify foreign key (type_id) → relation_types(id) on "relations"',
            sql: `SELECT EXISTS (SELECT 1 FROM pragma_foreign_key_list('relations') f WHERE f."table" = 'relation_types' AND f.on_delete = 'CASCADE' AND f.on_update = 'NO ACTION' GROUP BY f.id HAVING COUNT(*) = 1 AND SUM(CASE WHEN (f."from", f."to") IN (('type_id', 'id')) THEN 1 ELSE 0 END) = 1)`,
          },
          {
            description: 'verify "relations" has exactly 3 foreign keys',
            sql: "SELECT (SELECT COUNT(DISTINCT id) FROM pragma_foreign_key_list('relations')) = 3",
          },
        ],
        operationClass: 'widening',
      }),
      this.dropColumn({ table: 'contacts', column: 'categoryTypeId' }),
      this.dropIndex({ table: 'contacts', index: 'contacts_categoryTypeId_idx_ff910a5e' }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
