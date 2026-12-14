# ContactGraph

ContactGraph — веб-приложение для управления контактами и визуализации связей между людьми в виде интерактивного графа.

Командный учебный проект студентов ИТМО.

**[Открыть приложение](https://contact-graph.duckdns.org)**

## Функциональность

- Регистрация, авторизация и управление аккаунтом.
- Создание, редактирование, удаление и поиск контактов.
- Управление категориями контактов.
- Добавление нескольких способов связи и важных дат.
- Поддержка Telegram с переходом в профиль пользователя.
- Валидация и проверка уникальности контактных данных.
- Создание, редактирование и удаление отношений между контактами.
- Интерактивный граф с отображением категорий и связей.
- Адаптивный интерфейс.
- Светлая и тёмная темы.
- Защищённая авторизация и изоляция данных пользователей.

## Технологический стек

| Frontend | Backend | Инструменты |
|---|---|---|
| React | Node.js | Git / GitHub |
| TypeScript | TypeScript | Jira |
| Vite | Express | Docker |
| Mantine | Prisma | Docker Compose |
| Axios | SQLite | Caddy |
| React Force Graph | JWT | ESLint |
| Phosphor Icons | REST API | Prettier |

## Структура проекта

```text
ContactGraph/
├── frontend/                  # Клиентская часть
│   ├── public/
│   └── src/
│       ├── app/
│       ├── pages/
│       ├── widgets/
│       ├── features/
│       ├── entities/
│       └── shared/
├── backend/                   # Серверная часть
│   ├── src/
│   ├── prisma/
│   ├── migrations/
│   └── test/
├── compose.yaml               # Docker для разработки
├── compose.production.yaml    # Docker для production
├── package.json
└── README.md
```

Клиентская часть организована по методологии Feature-Sliced Design.

## Установка и запуск

### Клонирование репозитория

```bash
git clone https://github.com/gl0s3/ContactGraph.git
cd ContactGraph
```

### Настройка окружения

Создайте файл конфигурации:

```bash
cp backend/.env.example backend/.env
```

Сгенерируйте секрет для JWT:

```bash
openssl rand -hex 32
```

Добавьте полученное значение в `backend/.env`:

```dotenv
JWT_SECRET=your_generated_secret
```

### Запуск через Docker

Необходимы Docker и Docker Compose.

```bash
docker compose up --build
```

После запуска приложение доступно по адресу:

- Frontend: http://localhost:5173
- Backend: http://localhost:3000

Остановка контейнеров:

```bash
docker compose down
```

База данных хранится в отдельном Docker volume и сохраняется после остановки контейнеров.

### Запуск без Docker

Необходимы Node.js 24.11+ и npm.

Установите зависимости:

```bash
npm ci
npm run setup
```

Примените миграции:

```bash
npm run db:migrate
```

Запустите приложение:

```bash
npm run dev
```

## Production

Для production используется Docker Compose и Caddy. Caddy обслуживает статическую сборку frontend, проксирует запросы к backend и обеспечивает HTTPS.

Запуск:

```bash
DOMAIN=contact-graph.duckdns.org \
docker compose -f compose.production.yaml up -d --build
```

Просмотр логов:

```bash
docker compose -f compose.production.yaml logs -f
```

Остановка:

```bash
docker compose -f compose.production.yaml down
```

## Команды разработки

Все команды выполняются из корневой директории проекта.

| Команда | Назначение |
|---|---|
| `npm run setup` | Установка зависимостей |
| `npm run dev` | Запуск frontend и backend |
| `npm run dev:front` | Запуск frontend |
| `npm run dev:back` | Запуск backend |
| `npm run db:migrate` | Применение миграций |
| `npm run build` | Сборка frontend |
| `npm run lint` | Проверка ESLint |
| `npm run format` | Форматирование кода |
| `npm run format:check` | Проверка форматирования |
| `npm --prefix backend test` | Запуск тестов API |

## REST API

Frontend взаимодействует с сервером через REST API с префиксом `/api`.

### Авторизация

| Метод | Endpoint | Назначение |
|---|---|---|
| POST | `/auth/register` | Регистрация |
| POST | `/auth/login` | Вход |
| POST | `/auth/logout` | Выход |
| GET | `/auth/me` | Получение профиля |
| DELETE | `/auth/me` | Удаление аккаунта |

### Контакты

| Метод | Endpoint | Назначение |
|---|---|---|
| GET | `/contacts` | Получение контактов |
| POST | `/contacts` | Создание контакта |
| PUT | `/contacts/:id` | Редактирование контакта |
| DELETE | `/contacts/:id` | Удаление контакта |

### Отношения

| Метод | Endpoint | Назначение |
|---|---|---|
| GET | `/relations` | Получение отношений |
| POST | `/relations` | Создание отношения |
| PUT | `/relations/:id1/:id2/:typeId` | Редактирование отношения |
| DELETE | `/relations/:id1/:id2/:typeId` | Удаление отношения |

### Справочники

| Endpoint | Назначение |
|---|---|
| `/category-types` | Категории контактов |
| `/relation-types` | Типы отношений |
| `/contact-method-types` | Типы способов связи |
| `/important-date-types` | Типы важных дат |

Для справочников доступны операции получения, создания, редактирования и удаления записей.

## База данных

В проекте используется SQLite и Prisma.

Основные сущности:

- User — пользователи.
- Contact — контакты.
- Category — назначения категорий.
- CategoryType — типы категорий.
- Relation — отношения между контактами.
- RelationType — типы отношений.
- ContactMethod — способы связи.
- ContactMethodType — типы способов связи.
- ImportantDate — важные даты.
- ImportantDateType — типы важных дат.

Каждый пользователь работает со своими контактами, отношениями и справочниками.

## Безопасность

- Авторизация с использованием JWT.
- Хранение JWT в HttpOnly cookies в браузере.
- Secure cookies в production и SameSite=Strict.
- Серверный отзыв сессий при выходе.
- Защита авторизованных запросов от CSRF.
- Ограничение количества запросов и попыток входа.
- Хеширование паролей с помощью scrypt.
- Серверная валидация входных данных.
- Проверка принадлежности данных пользователю.
- HTTPS в production.

## Тестирование

Для запуска автоматических тестов backend:

```bash
npm --prefix backend test
```

Тесты используют отдельную временную базу SQLite и проверяют авторизацию, изоляцию пользователей, валидацию контактных данных, управление отношениями и работу API.

## Разработка

Для управления задачами используется Jira, для совместной разработки — GitHub.

Изменения разрабатываются в отдельных ветках и добавляются в основную ветку через Pull Request.

Для поддержания единого стиля кода используются ESLint и Prettier.