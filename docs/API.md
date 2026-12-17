# API (коротко)

Базовий префікс `/api`. Авторизація — `Authorization: Bearer <token>` (Laravel Sanctum). Суми — **у копійках**.

## Публічне
| Метод | Шлях | Опис |
|---|---|---|
| GET | `/stats` | лічильники для головної + банер |
| GET | `/soldiers?q=&filter=verified\|urgent` | каталог (картки) |
| GET | `/soldiers/{slug}` | повна сторінка військового (з токеном — `liked`/`confirmed`) |
| POST | `/intents` | створити намір донату → `code`, `jarUrl`, `suggestedAmount` |
| GET | `/intents/{code}` | статус наміру (`created/opened/matched/expired`) |
| POST | `/intents/{code}/opened` | донатер відкрив банку |
| POST | `/auth/register`, `/auth/login` | `{name, login, password, role}` / `{login, password, client?}` |
| GET/POST | `/webhooks/monobank/{secret}` | перевірка адреси / події monobank |
| GET | `/social/{network}/callback` | OAuth callback соцмереж |

## Авторизований користувач
`GET /auth/me`, `POST /auth/logout`, `POST /posts/{id}/like`, `POST /reports/{id}/confirm`, `POST /complaints`,
`GET /chats`, `GET|POST /chats/{slug}/messages`.

## Кабінет військового (`/me`, роль `soldier`)
`GET|PATCH /me/soldier`, `PUT /me/design`, `GET|POST /me/verification` (multipart), `GET /me/stats`, `GET /me/donations`,
`POST|DELETE /me/fun-items`, `POST|PATCH /me/goals`, `POST /me/goals/{id}/close`, `POST|DELETE /me/links`,
`POST|DELETE /me/posts` (multipart), `POST /me/reports` (multipart: `receipts[]`, `photos[]`),
`GET /me/monobank`, `POST /me/monobank/token`, `POST /me/monobank/jars`, `POST /me/monobank/lite`,
`POST /me/monobank/jars/{id}/primary`, `DELETE /me/monobank`,
`GET /me/social`, `GET /me/social/{n}/connect`, `POST /me/social/{n}/sync`, `PATCH|DELETE /me/social/{n}`, `PATCH /me/social-items/{id}`,
`GET /me/threads`, `GET|POST /me/threads/{id}/messages`.

## Адмінка (`/admin`, ролі `moderator`, `admin`)
`GET /admin/dashboard` · верифікації: `GET /admin/verifications`, `GET …/{id}/file/{document|selfie}`, `POST …/{id}/approve|reject` ·
військові: `GET /admin/soldiers`, `GET|PATCH /admin/soldiers/{id}`, `POST …/{id}/recalc-trust` ·
донати: `GET /admin/donations?match=`, `GET …/{id}/candidates`, `POST …/{id}/match|unmatch`, `GET /admin/intents` ·
monobank: `GET /admin/monobank`, `POST /admin/monobank/{id}/resubscribe` ·
модерація: `GET|PATCH /admin/reports`, `GET /admin/complaints`, `POST …/{id}/resolve` · `GET /admin/audit` ·
лише `admin`: `GET|PATCH /admin/users`, `GET|PUT /admin/settings`.
