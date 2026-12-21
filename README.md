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

## Установка и запуск через Docker

Docker — рекомендуемый способ запуска ContactGraph. Он обеспечивает одинаковое окружение для всех разработчиков независимо от операционной системы.

При использовании Docker не требуется отдельно устанавливать Node.js, npm, Prisma и SQLite.

### 1. Установка Docker

#### Arch Linux

```bash
sudo pacman -Syu docker docker-compose docker-buildx git
sudo systemctl enable --now docker
```

#### Ubuntu

Установите Docker из [официального APT-репозитория](https://docs.docker.com/engine/install/ubuntu/).

```bash
sudo apt update
sudo apt install -y ca-certificates curl git
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
```

Добавьте репозиторий Docker:

```bash
sudo tee /etc/apt/sources.list.d/docker.sources <<EOF
Types: deb
URIs: https://download.docker.com/linux/ubuntu
Suites: $(. /etc/os-release && echo "${UBUNTU_CODENAME:-$VERSION_CODENAME}")
Components: stable
Architectures: $(dpkg --print-architecture)
Signed-By: /etc/apt/keyrings/docker.asc
EOF
```

Установите Docker Engine, Compose и Buildx:

```bash
sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo systemctl enable --now docker
```

Если Docker уже установлен из другого источника, сначала проверьте наличие конфликтующих пакетов по официальной инструкции.

#### Настройка прав доступа на Linux

Для запуска Docker без `sudo` выполните:

```bash
sudo groupadd -f docker
sudo usermod -aG docker "$USER"
newgrp docker
```

Выйдите из пользовательского сеанса и войдите обратно либо перезагрузите компьютер, чтобы изменения применились ко всем приложениям.

> [!WARNING]
> Группа `docker` предоставляет привилегии уровня root. Не изменяйте права Docker-сокета через `chmod 777`.

### 2. Проверка установки

```bash
docker --version
docker compose version
docker info
docker run --rm hello-world
```

Если все команды выполняются без ошибок, Docker готов к работе.

### 3. Клонирование репозитория

Для клонирования потребуется [Git](https://git-scm.com/downloads).

```bash
git clone https://github.com/gl0s3/ContactGraph.git
cd ContactGraph
```

Все последующие команды выполняются из корневой директории проекта.

### 4. Настройка окружения

Скопируйте `backend/.env.example` в `backend/.env`.

```bash
cp backend/.env.example backend/.env
```

Сгенерируйте JWT-секрет:

```bash
docker run --rm node:24-bookworm-slim node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Запишите полученное значение в файл `backend/.env`:

```dotenv
JWT_SECRET=your_generated_secret
```

Секрет должен занимать не менее 32 байт.

> [!IMPORTANT]
> Каждый разработчик использует собственный JWT-секрет. Не публикуйте файл `.env` в репозитории.

### 5. Сборка и запуск

Проверьте конфигурацию Docker Compose:

```bash
docker compose config --quiet
```

Соберите и запустите приложение:

```bash
docker compose up --build
```

При первом запуске Docker автоматически:

- Загружает необходимые базовые образы.
- Устанавливает зависимости frontend и backend.
- Собирает Docker-образы приложения.
- Создаёт внутреннюю сеть контейнеров.
- Создаёт постоянное хранилище SQLite.
- Выполняет миграции базы данных.
- Запускает Express и Vite.

После запуска:

| Сервис   | Адрес                                      |
| -------- | ------------------------------------------ |
| Frontend | [http://localhost:5173](http://localhost:5173) |
| Backend  | [http://localhost:3000](http://localhost:3000) |

Для остановки приложения нажмите `Ctrl+C`.

Для запуска в фоновом режиме:

```bash
docker compose up -d
```

### 6. Архитектура Docker

```mermaid
flowchart TD
    Browser["Browser"]

    subgraph Docker["Docker Compose"]
        Frontend["Frontend — React + Vite"]
        Backend["Backend — Express + Prisma"]
        Database[("SQLite — Docker Volume")]

        Frontend -->|"/api → backend:3000"| Backend
        Backend --> Database
    end

    Browser -->|"localhost:5173"| Frontend
```

Frontend и backend работают в отдельных контейнерах и взаимодействуют через внутреннюю сеть Docker Compose.

### 7. Команды Docker

| Команда                              | Назначение                         |
| ------------------------------------ | ---------------------------------- |
| `docker compose build`               | Сборка образов                     |
| `docker compose up`                  | Запуск приложения                  |
| `docker compose up -d`               | Запуск в фоновом режиме            |
| `docker compose up --build`           | Пересборка и запуск                |
| `docker compose down`                | Остановка и удаление контейнеров   |
| `docker compose ps`                  | Статус контейнеров                 |
| `docker compose logs -f`             | Просмотр логов                     |
| `docker compose logs -f backend`     | Просмотр логов backend             |
| `docker compose logs -f frontend`    | Просмотр логов frontend            |
| `docker compose restart`             | Перезапуск контейнеров             |
| `docker compose restart backend`     | Перезапуск backend                 |
| `docker compose exec backend sh`     | Терминал внутри backend            |
| `docker compose exec frontend sh`    | Терминал внутри frontend           |
| `docker compose images`              | Список образов проекта             |
| `docker compose build --no-cache`    | Полная пересборка образов          |
| `docker stats`                       | Мониторинг ресурсов контейнеров    |

### 8. Разработка с использованием Docker

Для разработки используйте любой удобный редактор кода, например VS Code.

Исходный код frontend и backend подключён к контейнерам через bind mounts. Изменения в директориях `src` автоматически применяются без пересборки образов.

Поддерживается:

- Hot Module Replacement (HMR) для frontend.
- Автоматический перезапуск backend при изменении исходного кода.
- Просмотр логов обоих сервисов.
- Независимая локальная база данных.
- Изоляция зависимостей.

При изменении зависимостей, миграций, Dockerfile или конфигурации приложения необходимо пересобрать образы:

```bash
docker compose up --build
```

Для удобной работы с Docker в VS Code рекомендуется установить расширение [Container Tools](https://marketplace.visualstudio.com/items?itemName=ms-azuretools.vscode-containers).

### 9. Хранение данных

База данных SQLite хранится в именованном Docker volume и сохраняется после остановки или удаления контейнеров.

```bash
docker compose down
```

Данные пользователей при этом сохраняются.

> [!CAUTION]
> Команда `docker compose down -v` удаляет также Docker volumes, включая базу данных. Используйте её только при необходимости полного сброса данных.

При запуске через Docker используется отдельная база данных. Существующая локальная база `backend/contacts.db` автоматически не импортируется.

Каждый разработчик имеет собственную локальную базу данных.

### 10. Обновление проекта

После получения изменений из репозитория выполните:

```bash
git pull
docker compose up --build
```

### 11. Решение распространённых проблем

#### Permission denied

Если Docker сообщает об отсутствии прав доступа к `/var/run/docker.sock`, выполните:

```bash
sudo usermod -aG docker "$USER"
newgrp docker
docker info
```

Для постоянного применения прав выйдите из пользовательского сеанса и войдите обратно.

#### Cannot connect to the Docker daemon

Проверьте состояние Docker:

```bash
systemctl status docker
```

При необходимости запустите Docker:

```bash
sudo systemctl start docker
```

#### Port is already allocated

Убедитесь, что порты `3000` и `5173` не используются другими приложениями, включая ContactGraph, запущенный через npm.

#### JWT_SECRET отсутствует или слишком короткий

Проверьте наличие файла `backend/.env` и корректность значения `JWT_SECRET`.

#### Ошибка сборки образов

Попробуйте выполнить повторную сборку без использования кэша:

```bash
docker compose build --no-cache
docker compose up
```

#### Backend не запускается

Проверьте логи backend:

```bash
docker compose logs backend
```

#### Frontend не запускается

Проверьте логи frontend:

```bash
docker compose logs frontend
```

---

## Установка и запуск без Docker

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

Прямые запросы к Express используют пути из таблицы. Браузер добавляет префикс `/api`. При прямом вызове API для всех маршрутов, кроме регистрации и входа, передавайте `Authorization: Bearer <token>`.

| Метод       | Endpoint              | Назначение                            |
| ----------- | --------------------- | ------------------------------------- |
| POST        | `/auth/register`      | Регистрация с именем, email и паролем |
| POST        | `/auth/login`         | Вход по email и паролю                |
| POST        | `/auth/logout`        | Завершение текущей сессии             |
| GET         | `/auth/me`            | Проверка токена и получение профиля   |
| DELETE      | `/auth/me`            | Удаление своего аккаунта и его данных |
| GET, POST   | `/contacts`           | Список и создание контактов           |
| PUT, DELETE | `/contacts/:id`       | Редактирование и удаление контакта    |
| GET, POST   | `/category-types`     | Список и создание категорий           |
| PUT, DELETE | `/category-types/:id` | Редактирование и удаление категории   |

## Разработка

При входе и регистрации фронтенд передаёт `X-Session-Mode: cookie`. Сервер выдаёт JWT на час в cookie с атрибутами `HttpOnly`, `SameSite=Strict`, `Path=/api` и в production также `Secure`. Вкладка хранит в `sessionStorage` только идентификатор сессии и время окончания. Для доступа нужны и cookie, и заголовок `X-Session-Id`. Успешный `POST /auth/logout` отзывает сессию. При потере связи выход очищает данные вкладки, а серверная сессия может действовать до истечения срока.

## Защита и запуск с HTTPS

Один процесс Express хранит активные сессии и счётчики запросов в памяти. При перезапуске потребуется повторный вход. Для нескольких экземпляров backend потребуется общее хранилище. На один IP действует общий лимит 300 запросов в минуту. Для входа и регистрации вместе действует дополнительный лимит 15 запросов за 5 минут. Ответ 429 содержит `Retry-After` в секундах. При локальной разработке через Vite запросы могут учитываться под общим адресом прокси.

Максимальный размер JSON составляет 64 КиБ. У контакта допускается до 100 категорий, 50 способов связи и 50 дат. Для имени при регистрации, каждого поля ФИО, названий справочников и значений способов связи контакта действует лимит в 40 символов. Для адреса лимит составляет 512 символов, для заметок контакта — 4000.

Запустите `npm --prefix backend test` для проверок API с отдельной временной базой SQLite.

Для публикации подготовьте `backend/.env` с отдельным случайным `JWT_SECRET`, направьте доменное имя на сервер и откройте порты 80 и 443. Подставьте своё имя вместо `contacts.example.org`.

```bash
DOMAIN=contacts.example.org docker compose -f compose.production.yaml up -d --build
```

Caddy обслуживает статическую сборку и проксирует `/api` в Express. Только Caddy публикует порты. В этой конфигурации Express доверяет одному прокси (`TRUST_PROXY=1`). Включайте эту настройку только за изолированным прокси. Production использует отдельный том с базой данных. Перед обновлением сделайте резервную копию существующего тома, поскольку при старте автоматически применяются миграции.

Изменения разрабатываются в отдельных ветках и добавляются в основную ветку через Pull Request.

Для поддержания единого стиля кода используются ESLint и Prettier.