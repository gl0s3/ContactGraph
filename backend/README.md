# Backend README

## Database specification

### Image scheme

![db_scheme](./db_schema.png)

### Text scheme

The database supports:

- Personal information management.
- Custom contact categories.
- Multiple contact methods.
- Multiple important dates.
- Directed relationships between contacts.
- Customizable relationship types.

#### 1. Contact

Represents a person and a vertex in the contact graph.

| Field            | Type     | Description                             |
| ---------------- | -------- | --------------------------------------- |
| `id`             | Int      | Unique contact identifier (primary key) |
| `name`           | String   | First name                              |
| `secondName`     | String?  | Middle name or patronymic               |
| `lastName`       | String?  | Last name                               |
| `categoryTypeId` | Int?     | Reference to the contact category       |
| `address`        | String?  | Person's address                        |
| `notes`          | String?  | Additional personal information         |
| `createdAt`      | DateTime | Creation timestamp                      |
| `updatedAt`      | DateTime | Last modification timestamp             |

Relations:

- `category` — assigned contact category.
- `contactMethods` — list of contact methods.
- `importantDate` — list of important dates.
- `relation1` — outgoing relationships.
- `relation2` — incoming relationships.

#### CategoryType

Stores available contact categories.

| Field  | Type   | Description                |
| ------ | ------ | -------------------------- |
| `id`   | Int    | Unique category identifier |
| `name` | String | Unique category name       |

Examples: Family, Friends, Colleagues, Classmates.

#### ContactMethodType

Stores available types of communication methods.

| Field  | Type   | Description                           |
| ------ | ------ | ------------------------------------- |
| `id`   | Int    | Unique contact method type identifier |
| `name` | String | Unique contact method type name       |

Examples: Phone, Email, Telegram, GitHub.

#### ContactMethod

Stores individual communication methods associated with contacts.

| Field       | Type   | Description                          |
| ----------- | ------ | ------------------------------------ |
| `id`        | Int    | Unique contact method identifier     |
| `contactId` | Int    | Reference to the associated contact  |
| `typeId`    | Int    | Reference to the contact method type |
| `value`     | String | Actual contact information           |

#### ImportantDateType

Stores available types of important dates.

| Field  | Type   | Description                 |
| ------ | ------ | --------------------------- |
| `id`   | Int    | Unique date type identifier |
| `name` | String | Unique date type name       |

Examples: Birthday, Anniversary, Graduation.

#### ImportantDate

Stores important dates associated with contacts.

| Field       | Type     | Description                          |
| ----------- | -------- | ------------------------------------ |
| `id`        | Int      | Unique important date identifier     |
| `contactId` | Int      | Reference to the associated contact  |
| `typeId`    | Int      | Reference to the important date type |
| `value`     | DateTime | Actual date                          |
| `notes`     | String?  | Additional event information         |

#### RelationType

Stores available types of relationships between contacts.

| Field  | Type   | Description                         |
| ------ | ------ | ----------------------------------- |
| `id`   | Int    | Unique relationship type identifier |
| `name` | String | Unique relationship type name       |

Examples: Parent, Child, Friend, Colleague, Classmate.

#### Relation

Represents a directed edge between two contacts.

| Field       | Type     | Description                        |
| ----------- | -------- | ---------------------------------- |
| `id1`       | Int      | Source contact identifier          |
| `id2`       | Int      | Target contact identifier          |
| `typeId`    | Int      | Reference to the relationship type |
| `createdAt` | DateTime | Creation timestamp                 |
| `updatedAt` | DateTime | Last modification timestamp        |

The composite primary key consists of:

- `id1`
- `id2`
- `typeId`
  This prevents duplicate relationships of the same type and direction
  while allowing multiple different relationships between two contacts.

### Application Logic

#### Contacts

Every person in the application is represented by a `Contact` record.\
Each contact corresponds to a vertex in the graph.

A contact may contain:

- First name.
- Middle name.
- Last name.
- Address.
- Personal notes.
- Contact category.
- Multiple contact methods.
- Multiple important dates.
- Relationships with other contacts.

Only the first name is required.\
All other personal information is optional.

#### Contact Categories

Each contact can be assigned a single category.

Categories are stored separately in the `CategoryType` table
and are referenced by their identifiers.

Categories can be used for:

- Organizing contacts.
- Filtering contacts.
- Grouping vertices in the graph.
- Visually distinguishing contacts.

For example, different categories may be represented by
different vertex colors.

The user can create, rename, and delete custom categories.

A contact may also exist without an assigned category.

#### Contact Methods

Each contact can have an unlimited number of contact methods.

Every contact method consists of two main components:

- A method type.
- A method value.

The method type is stored in the `ContactMethodType` table,
while the actual value is stored in the `ContactMethod` table.

Example:

| Type     | Value            |
| -------- | ---------------- |
| Phone    | +1 202 555 0142  |
| Email    | alex@example.com |
| Telegram | @alex_example    |
| GitHub   | alex-example     |

A contact can have multiple methods of the same type.

For example, a person may have several phone numbers,
email addresses, or social media accounts.

The system also supports custom contact method types.

#### Important Dates

Each contact can have multiple important dates.

Every important date consists of:

- A date type.
- An actual date.
- Optional notes.

Date types are stored separately in the `ImportantDateType` table.

Individual dates are stored in the `ImportantDate` table.

Example:

| Type          | Date       | Notes                 |
| ------------- | ---------- | --------------------- |
| Birthday      | 2000-05-12 |                       |
| Graduation    | 2026-06-20 | University graduation |
| First Meeting | 2024-09-01 | Met at university     |

The user can create and delete custom important date types.

#### Relationships

Relationships between contacts are represented by directed edges.

Every relationship consists of:

- A source contact.
- A target contact.
- A relationship type.

Relationships are directional and independent.

Creating a relationship from contact A to contact B does not
automatically create a reverse relationship from contact B to contact A.

For example:

```mermaid
graph LR
    A[Alice] -->|Parent| B[Bob]
    B -->|Child| A
```

Alice is Bob's parent, while Bob is Alice's child.

These relationships are stored as two independent records.

The database also supports symmetric relationships represented
by two directed edges:

```mermaid
graph LR
    A[Alice] -->|Friend| B[Bob]
    B -->|Friend| A
```

Multiple relationships between the same contacts are also supported:

```mermaid
graph LR
    A[Alice] -->|Friend| B[Bob]
    A -->|Colleague| B
    A -->|Classmate| B
```

Relationship types are stored separately in the `RelationType` table.

The user can create and delete custom relationship types.

### Custom Type Management

The application supports customizable categories and types.

| Entity              | Creation | Deletion | Multiple per contact |
| ------------------- | -------- | -------- | -------------------- |
| Contact category    | Yes      | Yes      | No                   |
| Contact method type | Yes      | Yes      | Yes                  |
| Important date type | Yes      | Yes      | Yes                  |
| Relationship type   | Yes      | Yes      | Yes                  |

Custom types are stored in separate database tables.
This allows users to extend the system without modifying
the database schema.

Deleting a type that is currently in use must be handled
explicitly by the application to preserve referential integrity.

## 6. Graph Representation

The contact network is represented as a directed labeled multigraph.

- **Vertices:** records from the `Contact` table.
- **Edges:** records from the `Relation` table.
- **Edge labels:** names from the `RelationType` table.
- **Vertex categories:** names from the `CategoryType` table.
- **Vertex metadata:** personal information, contact methods,
  and important dates.

The graph supports:

- Multiple outgoing and incoming edges.
- Multiple relationship types between the same vertices.
- Independent edge directions.
- Custom vertex categories.
- Custom edge labels.
- Dynamic creation and deletion of vertices and edges.

This architecture provides a flexible and extensible foundation
for contact management, interactive graph visualization,
filtering, and relationship analysis.
