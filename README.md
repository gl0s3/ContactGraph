<div align="center">
  <img src="frontend/public/favicon.svg" alt="ContactGraph" width="88">
  <h1>ContactGraph</h1>
  <p>Интерактивная книга контактов с визуализацией связей между людьми.</p>
  <p>
    <a href="https://contact-graph.duckdns.org"><strong>Открыть приложение</strong></a>
    ·
    <a href="#быстрый-запуск">Установка</a>
    ·
    <a href="#rest-api">API</a>
  </p>
  <p>
    <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white">
    <img alt="React" src="https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=61DAFB">
    <img alt="Vite" src="https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white">
    <img alt="Mantine" src="https://img.shields.io/badge/Mantine-339AF0?style=flat-square&logo=mantine&logoColor=white">
    <img alt="Express" src="https://img.shields.io/badge/Express-222222?style=flat-square&logo=express&logoColor=white">
    <img alt="Prisma" src="https://img.shields.io/badge/Prisma-2D3748?style=flat-square&logo=prisma&logoColor=white">
    <img alt="SQLite" src="https://img.shields.io/badge/SQLite-003B57?style=flat-square&logo=sqlite&logoColor=white">
    <img alt="Docker" src="https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white">
  </p>
  <p>
    <img alt="Contributors" src="https://img.shields.io/github/contributors/gl0s3/ContactGraph?style=flat-square">
    <img alt="Last commit" src="https://img.shields.io/github/last-commit/gl0s3/ContactGraph?style=flat-square">
  </p>
</div>

## О проекте

ContactGraph объединяет адресную книгу и интерактивный граф, позволяя хранить контакты, группировать их по категориям и видеть отношения между людьми.


## Функциональность

- Регистрация, вход, выход и удаление аккаунта.
- Персональная книга контактов с поиском, фильтрацией и редактированием.
- Настраиваемые категории, способы связи и важные даты.
- Создание, редактирование и удаление связей между контактами.
- Интерактивный граф с масштабированием, перетаскиванием узлов и открытием карточки контакта.
- Поиск человека на графе и настройка его высоты.
- Импорт и экспорт контактов в формате JSON.
- Светлая и тёмная темы, настройки оформления.

## Технологический стек

| Frontend | Backend | Инфраструктура |
| --- | --- | --- |
| React, TypeScript | Node.js, TypeScript | Docker, Docker Compose |
| Vite, Mantine | Express, REST API | Caddy, HTTPS |
| Axios, Phosphor Icons | Prisma, SQLite, JWT | Git, GitHub, Jira |
| react-force-graph-2d | Node.js Test Runner | ESLint, Prettier |


## Архитектура

```mermaid
flowchart LR
    Browser["Браузер"]
    Frontend["React + Mantine"]
    Backend["Express REST API"]
    Database[("SQLite")]

    Browser --> Frontend
    Frontend <-->|HTTP /api| Backend
    Backend <-->|Prisma| Database
```

Клиентская часть организована по принципам Feature-Sliced Design. Backend отвечает за бизнес-логику, авторизацию, проверку данных и работу с SQLite. В production Caddy обслуживает frontend и проксирует запросы к API.

## Структура проекта

```text
ContactGraph/
├── frontend/
│   ├── public/
│   └── src/
│       ├── app/
│       ├── pages/
│       ├── widgets/
│       ├── features/
│       ├── entities/
│       └── shared/
├── backend/
│   ├── src/
│   ├── prisma/
│   ├── migrations/
│   └── test/
├── compose.yaml
├── compose.production.yaml
├── package.json
└── README.md
```

## Быстрый запуск

Рекомендуемый способ запуска — [Docker](https://docs.docker.com/get-docker/) с Docker Compose. Также понадобится Git.

### 1. Клонирование

```bash
git clone https://github.com/gl0s3/ContactGraph.git
cd ContactGraph
```

### 2. Настройка окружения

```bash
cp backend/.env.example backend/.env
docker run --rm node:24-bookworm-slim node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Запишите сгенерированный секрет в `backend/.env`:

```dotenv
JWT_SECRET=your_generated_secret
```

Не публикуйте секрет и файл `.env` в репозитории.

### 3. Запуск

```bash
docker compose up --build
```

Миграции базы данных применяются автоматически.

- Frontend: [http://localhost:5173](http://localhost:5173)
- Backend: [http://localhost:3000](http://localhost:3000)

Остановка приложения:

```bash
docker compose down
```

SQLite хранится в именованном томе Docker. Обычная остановка контейнеров не удаляет данные; команда `docker compose down -v` удаляет том вместе с базой.

## Запуск без Docker

Необходимы Node.js 24.11+ (ветка 24.x), npm и Git.

После клонирования репозитория выполните:

```bash
npm ci
npm run setup
cp backend/.env.example backend/.env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Запишите полученный секрет в `JWT_SECRET` файла `backend/.env`, затем запустите:

```bash
npm run db:migrate
npm run dev
```

Frontend и backend запускаются одновременно. Для остановки нажмите Ctrl+C.

## Импорт и экспорт контактов

В настройках приложения доступен перенос контактов через JSON. Можно импортировать ранее экспортированный файл либо подготовить собственный массив:

```json
{
  "version": 1,
  "contacts": [
    {
      "name": "Александр",
      "lastName": "Иванов",
      "categories": [{ "name": "Учёба", "color": "#7950f2" }]
    },
    {
      "name": "Мария",
      "lastName": "Петрова",
      "categories": [{ "name": "Работа", "color": "#339af0" }]
    }
  ]
}
```

Этот пример содержит вымышленные контакты. Импорт переносит данные контактов, категории, способы связи и важные даты; отношения между контактами необходимо создавать отдельно. Для резервного копирования всей книги вместе со связями используйте копию базы SQLite.

## Production

Для развёртывания на сервере используется Docker Compose и Caddy.

Подготовьте `backend/.env` с отдельным JWT-секретом, настройте DNS домена и доступ к портам 80 и 443.

```bash
DOMAIN=contact-graph.duckdns.org docker compose -f compose.production.yaml up -d --build
```

Обновление приложения:

```bash
git pull --ff-only
DOMAIN=contact-graph.duckdns.org docker compose -f compose.production.yaml up -d --build
```

Просмотр логов:

```bash
DOMAIN=contact-graph.duckdns.org docker compose -f compose.production.yaml logs -f
```

Production использует отдельный том SQLite. Перед обновлением создайте резервную копию базы данных, поскольку миграции применяются автоматически.

## Команды разработки

Все команды выполняются из корня репозитория.

| Команда | Назначение |
| --- | --- |
| `npm run setup` | Установка зависимостей frontend и backend |
| `npm run dev` | Запуск всего приложения |
| `npm run dev:front` | Запуск frontend |
| `npm run dev:back` | Запуск backend |
| `npm run db:migrate` | Применение миграций |
| `npm run build` | Проверка типов и сборка frontend |
| `npm run lint` | Проверка кода ESLint |
| `npm run format` | Форматирование кода |
| `npm run format:check` | Проверка форматирования |
| `npm --prefix backend test` | Запуск тестов API |

## REST API

Прямые запросы к Express используют указанные пути. При работе через frontend и Caddy добавляется префикс `/api`.

| Метод | Endpoint | Назначение |
| --- | --- | --- |
| POST | `/auth/register` | Регистрация |
| POST | `/auth/login` | Вход |
| POST | `/auth/logout` | Завершение сессии |
| GET, DELETE | `/auth/me` | Получение профиля, удаление аккаунта |
| GET, POST | `/contacts` | Получение списка, создание контакта |
| PUT, DELETE | `/contacts/:id` | Изменение, удаление контакта |
| GET, POST | `/relations` | Получение списка, создание связи |
| PUT, DELETE | `/relations/:id1/:id2/:typeId` | Изменение, удаление связи |
| GET, POST | `/category-types` | Список, создание категории |
| PUT, DELETE | `/category-types/:id` | Изменение, удаление категории |
| GET, POST | `/relation-types` | Список, создание типа связи |
| PUT, DELETE | `/relation-types/:id` | Изменение, удаление типа связи |
| GET, POST | `/contact-method-types` | Список, создание типа способа связи |
| PUT, DELETE | `/contact-method-types/:id` | Изменение, удаление типа способа связи |
| GET, POST | `/important-date-types` | Список, создание типа важной даты |
| PUT, DELETE | `/important-date-types/:id` | Изменение, удаление типа важной даты |

Кроме регистрации и входа, маршруты требуют авторизации. При прямых запросах к API передавайте `Authorization: Bearer <token>`. Браузер использует JWT в HttpOnly-cookie и заголовок `X-Session-Id`.
