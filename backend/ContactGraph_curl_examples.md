# ContactGraph — примеры использования API через curl

В этом документе собраны команды для ручного тестирования backend ContactGraph через `curl`.

Команды рассчитаны на Ubuntu и предполагают, что backend запущен на `http://localhost:3000`.

## Содержание

1. [Подготовка](#1-подготовка)
2. [Регистрация и авторизация](#2-регистрация-и-авторизация)
3. [Проверка защищённых маршрутов](#3-проверка-защищённых-маршрутов)
4. [Категории](#4-категории)
5. [Контакты](#5-контакты)
6. [Типы отношений и отношения](#6-типы-отношений-и-отношения)
7. [Проверка изоляции пользователей](#7-проверка-изоляции-пользователей)
8. [Проверка ошибок](#8-проверка-ошибок)
9. [Краткая справка по curl](#9-краткая-справка-по-curl)
10. [Что пока не покрыто API](#10-что-пока-не-покрыто-api)

---

## 1. Подготовка

### 1.1. Запуск backend

В первом терминале:

```bash
cd ~/ContactGraph
npm run dev
```

Оставь терминал открытым: в нём будут отображаться логи сервера.

Все дальнейшие команды выполняй во втором терминале.

### 1.2. Базовый адрес API

В примерах используется:

```text
http://localhost:3000
```

Если backend запущен на другом порту, замени адрес во всех командах.

### 1.3. Переменные для JWT

Выполни:

```bash
TOKEN1=""
TOKEN2=""
```

- `TOKEN1` будет содержать токен первого пользователя.
- `TOKEN2` — токен второго пользователя.

Токен нужен для обращения к защищённым маршрутам. Не публикуй его и не добавляй в Git.

Переменные действуют только в текущем терминале. После закрытия терминала их нужно получить заново.

---

## 2. Регистрация и авторизация

### 2.1. Зарегистрировать первого пользователя

Команда:

```bash
curl -i -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test User",
    "email": "test@example.com",
    "password": "TestPassword123"
  }'
```

Что здесь происходит:

- `curl` отправляет HTTP-запрос;
- `-i` показывает HTTP-заголовки вместе с телом ответа;
- `-X POST` задаёт HTTP-метод POST;
- `-H` добавляет заголовок;
- `Content-Type: application/json` сообщает, что тело запроса содержит JSON;
- `-d` задаёт тело запроса.

Ожидаемый статус при успешной регистрации:

```http
HTTP/1.1 201 Created
```

Пример тела ответа:

```json
{
  "user": {
    "id": 2,
    "name": "Test User",
    "email": "test@example.com"
  },
  "token": "eyJ...",
  "tokenType": "Bearer",
  "expiresIn": 3600
}
```

ID и сам токен будут другими.

При регистрации сервер проверяет данные, проверяет уникальность email, хеширует пароль, создаёт пользователя и выдаёт JWT.

Если такой email уже зарегистрирован, используй другой адрес или выполни вход в существующий аккаунт.

### 2.2. Войти и сохранить токен в TOKEN1

Чтобы не копировать JWT вручную, выполни:

```bash
TOKEN1=$(curl -s -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "TestPassword123"
  }' | python3 -c 'import sys,json; print(json.load(sys.stdin)["token"])')
```

Команда отправляет email и пароль на `/auth/login`, читает JSON-ответ и сохраняет поле `token` в переменную `TOKEN1`.

Проверить, что переменная заполнена:

```bash
if [ -n "$TOKEN1" ]; then
  echo "TOKEN1 получен"
else
  echo "TOKEN1 пуст: проверь email, пароль и ответ сервера"
fi
```

Необязательно выводить сам JWT через `echo "$TOKEN1"`: это секретный токен.

### 2.3. Проверить текущего пользователя

```bash
curl -i http://localhost:3000/auth/me \
  -H "Authorization: Bearer $TOKEN1"
```

Ожидается `200 OK` и информация о первом пользователе:

```json
{
  "user": {
    "id": 2,
    "name": "Test User",
    "email": "test@example.com"
  }
}
```

Заголовок `Authorization` передаёт JWT. Слово `Bearer` указывает способ передачи токена.

### 2.4. Проверить неправильный пароль

```bash
curl -i -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "WrongPassword123"
  }'
```

Ожидается отказ в авторизации, обычно `401 Unauthorized`.

### 2.5. Проверить повторную регистрацию

Повтори запрос регистрации из пункта 2.1 с тем же email `test@example.com`.

Ожидается ошибка: email уже занят. Повторно создавать пользователя с таким адресом нельзя.

---

## 3. Проверка защищённых маршрутов

### 3.1. Запрос без токена

```bash
curl -i http://localhost:3000/contacts
```

Ожидается:

```http
HTTP/1.1 401 Unauthorized
```

Это проверяет, что маршрут не отдаёт защищённые данные анонимному клиенту.

### 3.2. Запрос с токеном

```bash
curl -i http://localhost:3000/contacts \
  -H "Authorization: Bearer $TOKEN1"
```

Ожидается `200 OK`. Если у пользователя пока нет контактов, тело ответа будет:

```json
[]
```

Пустой массив — нормальный ответ, а не ошибка.

### 3.3. Получить JSON в удобном формате

```bash
curl -s http://localhost:3000/contacts \
  -H "Authorization: Bearer $TOKEN1" | python3 -m json.tool
```

`-s` скрывает служебный прогресс `curl`, а `python3 -m json.tool` форматирует JSON с отступами.

---

## 4. Категории

Категория — это метка для контакта, например «Семья», «Друзья», «Работа» или «Учёба». У категории есть название и цвет.

### 4.1. Создать категорию

```bash
curl -i -X POST http://localhost:3000/category-types \
  -H "Authorization: Bearer $TOKEN1" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Семья",
    "color": "#FF5733"
  }'
```

Пример ответа:

```json
{
  "color": "#ff5733",
  "id": 4,
  "isDefault": 0,
  "name": "Семья",
  "userId": 2
}
```

Значения:

- `id` — идентификатор категории;
- `name` — название;
- `color` — цвет в формате HEX;
- `isDefault` — признак базовой категории;
- `userId` — владелец категории.

`userId` не передаётся клиентом: сервер должен взять его из JWT. В примере `#FF5733` нормализовался в нижний регистр.

Запомни `id` из своего ответа. Далее будем обозначать его как `CATEGORY_ID`.

### 4.2. Получить категории

```bash
curl -i http://localhost:3000/category-types \
  -H "Authorization: Bearer $TOKEN1"
```

Сервер должен вернуть категории только первого пользователя.

Для красивого вывода:

```bash
curl -s http://localhost:3000/category-types \
  -H "Authorization: Bearer $TOKEN1" | python3 -m json.tool
```

### 4.3. Изменить категорию

Замени `4` на реальный ID категории:

```bash
curl -i -X PUT http://localhost:3000/category-types/4 \
  -H "Authorization: Bearer $TOKEN1" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Близкие",
    "color": "#9932CC"
  }'
```

`PUT` используется для изменения существующей записи. В URL указывается ID категории.

### 4.4. Удалить категорию

Замени `4` на реальный ID:

```bash
curl -i -X DELETE http://localhost:3000/category-types/4 \
  -H "Authorization: Bearer $TOKEN1"
```

Ожидается успешный ответ. Связи категории с контактами должны удалиться, но сами контакты удаляться не должны.

> Защита базовых категорий через `isDefault` ещё должна быть отдельно реализована и протестирована, если она требуется проекту.

### 4.5. Остальные словари

По аналогии можно проверить остальные словари.

Получить типы отношений:

```bash
curl -i http://localhost:3000/relation-types \
  -H "Authorization: Bearer $TOKEN1"
```

Создать тип отношения:

```bash
curl -i -X POST http://localhost:3000/relation-types \
  -H "Authorization: Bearer $TOKEN1" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Коллеги"
  }'
```

Получить типы способов связи:

```bash
curl -i http://localhost:3000/contact-method-types \
  -H "Authorization: Bearer $TOKEN1"
```

Создать тип способа связи:

```bash
curl -i -X POST http://localhost:3000/contact-method-types \
  -H "Authorization: Bearer $TOKEN1" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Telegram"
  }'
```

Получить типы важных дат:

```bash
curl -i http://localhost:3000/important-date-types \
  -H "Authorization: Bearer $TOKEN1"
```

Создать тип важной даты:

```bash
curl -i -X POST http://localhost:3000/important-date-types \
  -H "Authorization: Bearer $TOKEN1" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "День рождения"
  }'
```

---

## 5. Контакты

### 5.1. Создать контакт

```bash
curl -i -X POST http://localhost:3000/contacts \
  -H "Authorization: Bearer $TOKEN1" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Иван",
    "secondName": "Иванович",
    "lastName": "Иванов",
    "address": "ivan@example.com",
    "notes": "Друг из университета"
  }'
```

Поля:

| Поле         | Назначение                                                        |
| ------------ | ----------------------------------------------------------------- |
| `name`       | Имя                                                               |
| `secondName` | Отчество                                                          |
| `lastName`   | Фамилия                                                           |
| `address`    | Адрес или строка с контактной информацией согласно текущей модели |
| `notes`      | Заметки                                                           |

В текущем варианте API отдельное поле телефона ещё не добавлено. Не считай `address` полем телефона без соответствующего изменения модели и кода.

Сервер назначает `userId` по токену. Не добавляй `userId` в тело запроса.

Запомни ID созданного контакта. Далее обозначим его как `CONTACT1_ID`.

### 5.2. Создать второй контакт

```bash
curl -i -X POST http://localhost:3000/contacts \
  -H "Authorization: Bearer $TOKEN1" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Пётр",
    "secondName": "Петрович",
    "lastName": "Петров",
    "address": "petr@example.com",
    "notes": "Одногруппник"
  }'
```

Запомни его ID как `CONTACT2_ID`.

### 5.3. Получить список контактов

```bash
curl -i http://localhost:3000/contacts \
  -H "Authorization: Bearer $TOKEN1"
```

В ответе должны находиться только контакты первого пользователя. В зависимости от реализации ORM также возвращаются связанные категории и способы связи.

### 5.4. Отформатировать список контактов

```bash
curl -s http://localhost:3000/contacts \
  -H "Authorization: Bearer $TOKEN1" | python3 -m json.tool
```

### 5.5. Изменить контакт

Замени `20` на ID созданного контакта:

```bash
curl -i -X PUT http://localhost:3000/contacts/20 \
  -H "Authorization: Bearer $TOKEN1" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Иван (обновлено)",
    "notes": "Проверка PUT-запроса"
  }'
```

Сервер должен проверить, что контакт принадлежит пользователю из токена, и изменить только разрешённые поля.

### 5.6. Удалить контакт

Замени `20` на ID контакта:

```bash
curl -i -X DELETE http://localhost:3000/contacts/20 \
  -H "Authorization: Bearer $TOKEN1"
```

Должен удалиться только указанный контакт первого пользователя. Связанные с ним отношения должны быть очищены.

### 5.7. Получить один контакт

В текущем описанном наборе маршрутов отдельный `GET /contacts/:id` не реализован. Для просмотра конкретной записи получи список и найди нужный ID:

```bash
curl -s http://localhost:3000/contacts \
  -H "Authorization: Bearer $TOKEN1" | python3 -m json.tool
```

---

## 6. Типы отношений и отношения

Отношение связывает два контакта. Например, Иван может быть другом Петра.

### 6.1. Получить типы отношений

```bash
curl -i http://localhost:3000/relation-types \
  -H "Authorization: Bearer $TOKEN1"
```

Найди ID нужного типа отношения. Далее обозначим его как `RELATION_TYPE_ID`.

### 6.2. Получить существующие отношения

```bash
curl -i http://localhost:3000/relations \
  -H "Authorization: Bearer $TOKEN1"
```

Если отношений ещё нет, ответом будет:

```json
[]
```

### 6.3. Создать однонаправленное отношение

Подставь реальные ID двух контактов и типа отношения:

```bash
curl -i -X POST http://localhost:3000/relations \
  -H "Authorization: Bearer $TOKEN1" \
  -H "Content-Type: application/json" \
  -d '{
    "id1": 20,
    "id2": 21,
    "typeId": 1,
    "bidirectional": false
  }'
```

Поля:

- `id1` — ID первого контакта;
- `id2` — ID второго контакта;
- `typeId` — ID типа отношения;
- `bidirectional` — нужно ли создать обратное направление.

При `false` создаётся связь `id1 -> id2`.

### 6.4. Создать двунаправленное отношение

```bash
curl -i -X POST http://localhost:3000/relations \
  -H "Authorization: Bearer $TOKEN1" \
  -H "Content-Type: application/json" \
  -d '{
    "id1": 20,
    "id2": 21,
    "typeId": 1,
    "bidirectional": true
  }'
```

При `true` сервер пытается создать две записи:

```text
20 -> 21
21 -> 20
```

Если запись уже существует, повторное создание пропускается.

Сервер должен проверить, что оба контакта и тип отношения принадлежат пользователю, чей токен передан в запросе.

---

## 7. Проверка изоляции пользователей

Это важнейшая проверка многопользовательского приложения.

### 7.1. Зарегистрировать второго пользователя

```bash
curl -i -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Second User",
    "email": "second@example.com",
    "password": "SecondPassword123"
  }'
```

Если email уже занят, выбери другой.

### 7.2. Войти под вторым пользователем и сохранить TOKEN2

```bash
TOKEN2=$(curl -s -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "second@example.com",
    "password": "SecondPassword123"
  }' | python3 -c 'import sys,json; print(json.load(sys.stdin)["token"])')
```

Проверить, что обе переменные заполнены:

```bash
test -n "$TOKEN1" && echo "TOKEN1 получен" || echo "TOKEN1 пуст"
test -n "$TOKEN2" && echo "TOKEN2 получен" || echo "TOKEN2 пуст"
```

### 7.3. Получить контакты второго пользователя

```bash
curl -i http://localhost:3000/contacts \
  -H "Authorization: Bearer $TOKEN2"
```

Если второй пользователь ещё не создавал контакты, ожидается:

```json
[]
```

Контакты первого пользователя не должны появиться в этом ответе.

### 7.4. Получить категории второго пользователя

```bash
curl -i http://localhost:3000/category-types \
  -H "Authorization: Bearer $TOKEN2"
```

В ответе должны быть только категории второго пользователя.

### 7.5. Попытаться изменить чужой контакт

Предположим, контакт первого пользователя имеет ID 20.

Выполни запрос с токеном второго пользователя:

```bash
curl -i -X PUT http://localhost:3000/contacts/20 \
  -H "Authorization: Bearer $TOKEN2" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Попытка изменить чужой контакт"
  }'
```

Ожидается:

```http
HTTP/1.1 404 Not Found
```

Смысл: контакт существует, но не принадлежит пользователю из `TOKEN2`. API не должен позволить его изменить.

### 7.6. Попытаться удалить чужой контакт

```bash
curl -i -X DELETE http://localhost:3000/contacts/20 \
  -H "Authorization: Bearer $TOKEN2"
```

Ожидается `404 Not Found`. Контакт первого пользователя должен остаться нетронутым.

### 7.7. Попытаться изменить чужую категорию

Предположим, категория первого пользователя имеет ID 4:

```bash
curl -i -X PUT http://localhost:3000/category-types/4 \
  -H "Authorization: Bearer $TOKEN2" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Чужая категория",
    "color": "#000000"
  }'
```

Ожидается `404 Not Found`.

### 7.8. Попытаться удалить чужую категорию

```bash
curl -i -X DELETE http://localhost:3000/category-types/4 \
  -H "Authorization: Bearer $TOKEN2"
```

Ожидается `404 Not Found`. Категория первого пользователя должна остаться в базе.

---

## 8. Проверка ошибок

### 8.1. Запрос с неправильным токеном

```bash
curl -i http://localhost:3000/contacts \
  -H "Authorization: Bearer invalid-token"
```

Ожидается `401 Unauthorized`.

### 8.2. Создание контакта без обязательного имени

```bash
curl -i -X POST http://localhost:3000/contacts \
  -H "Authorization: Bearer $TOKEN1" \
  -H "Content-Type: application/json" \
  -d '{
    "lastName": "Безымянный"
  }'
```

Ожидается ошибка валидации, обычно `400 Bad Request`.

### 8.3. Создание категории с неправильным цветом

```bash
curl -i -X POST http://localhost:3000/category-types \
  -H "Authorization: Bearer $TOKEN1" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Неверный цвет",
    "color": "red"
  }'
```

Ожидается ошибка валидации цвета.

### 8.4. Изменение несуществующего контакта

```bash
curl -i -X PUT http://localhost:3000/contacts/999999 \
  -H "Authorization: Bearer $TOKEN1" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Такого контакта нет"
  }'
```

Ожидается `404 Not Found`.

### 8.5. Попытка передать чужой userId

```bash
curl -i -X POST http://localhost:3000/contacts \
  -H "Authorization: Bearer $TOKEN1" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Попытка подменить владельца",
    "userId": 999
  }'
```

Ожидается отказ валидации, если маршрут запрещает неизвестные поля. Даже если лишнее поле игнорируется, сервер ни в коем случае не должен назначить владельца `999`: `userId` должен определяться по JWT.

---

## 9. Краткая справка по curl

| Элемент                               | Значение                                 |
| ------------------------------------- | ---------------------------------------- |
| `curl URL`                            | Отправить GET-запрос                     |
| `-i`                                  | Показать заголовки ответа вместе с телом |
| `-s`                                  | Тихий режим, без служебного прогресса    |
| `-X GET`                              | Явно указать GET                         |
| `-X POST`                             | Явно указать POST                        |
| `-X PUT`                              | Явно указать PUT                         |
| `-X DELETE`                           | Явно указать DELETE                      |
| `-H "Content-Type: application/json"` | Указать формат тела запроса              |
| `-H "Authorization: Bearer $TOKEN1"`  | Передать JWT                             |
| `-d '{...}'`                          | Передать JSON-тело                       |
| `python3 -m json.tool`                | Красиво отформатировать JSON             |

### Что означают основные HTTP-статусы

| Статус                      | Значение                                               |
| --------------------------- | ------------------------------------------------------ |
| `200 OK`                    | Запрос выполнен успешно                                |
| `201 Created`               | Запись успешно создана                                 |
| `400 Bad Request`           | Некорректные данные запроса                            |
| `401 Unauthorized`          | Нет действительной авторизации                         |
| `404 Not Found`             | Запись не найдена или недоступна текущему пользователю |
| `409 Conflict`              | Конфликт, например повторяющийся уникальный email      |
| `500 Internal Server Error` | Внутренняя ошибка сервера                              |

---

## 10. Что пока не покрыто API

По текущему состоянию реализации, описанному в проектной документации, не следует считать готовыми следующие возможности:

1. **Отдельный телефон контакта.** В текущей модели и приведённом POST-запросе используется `address`; отдельное обязательное поле телефона ещё нужно добавить.
2. **Получение одного контакта по ID.** Маршрут `GET /contacts/:id` пока не описан; можно получить список через `GET /contacts`.
3. **Полный CRUD отношений.** В приведённых маршрутах есть получение и создание отношений; отдельные PUT и DELETE для отношений ещё не реализованы.
4. **Удаление аккаунта.** Нужен отдельный маршрут и корректное удаление пользовательских данных.
5. **Серверный logout с отзывом JWT.** Сейчас JWT сам действует до истечения срока; обычный клиентский выход может просто удалить токен на frontend.
6. **Запрет удаления базовых категорий.** Нужна отдельная проверка `isDefault`.
7. **Полная валидация всех маршрутов.** Нужно проверить все входные поля, неизвестные поля и граничные значения.

Не отправляй тестовые пароли и JWT в публичные репозитории, скриншоты или сообщения. Для реального приложения используй уникальные пароли и надёжный секрет `JWT_SECRET`.
