# Встановлення ПОЗИВНОГО

Проєкт складається з трьох частин:

| Папка | Що це | Адреса (локально) |
|---|---|---|
| `backend/` | API на Laravel 11 (PHP 8.3), черги, планувальник, вебхук monobank | http://localhost:8000/api |
| `frontend/` | сайт і кабінет військового (Next.js 15, React 19) | http://localhost:3000 |
| `admin/` | окрема адмінка (Next.js 15) | http://localhost:3001 |

Потрібні PostgreSQL 16 і Redis 7 (у Docker вони підніматимуться самі).

---

## Варіант A. Docker (рекомендовано, найпростіше)

**Що встановити:** Docker Desktop (Windows/macOS) або Docker Engine + Compose v2 (Linux).

```bash
# 1. Розпакувати архів і перейти в папку проєкту
cd pozyvnyi

# 2. Створити файл налаштувань бекенду
cp backend/.env.example backend/.env          # Windows: copy backend\.env.example backend\.env

# 3. Зібрати й запустити все
docker compose up --build -d

# 4. Згенерувати ключ застосунку (записується в backend/.env)
docker compose exec backend php artisan key:generate
docker compose restart backend queue scheduler

# 5. Створити таблиці та демо-дані
docker compose exec backend php artisan migrate --seed

# 6. (опційно) запустити тести бекенду
docker compose exec backend php artisan test
```

Після цього відкриються:
- **Сайт:** http://localhost:3000 — демо-військові `grim`, `ksena`, `bober`. Вхід: `grim@pozyvnyi.local` / `password123`
- **Адмінка:** http://localhost:3001 — `admin@pozyvnyi.local` / `change-me-now` (пароль змініть у `backend/.env`, `ADMIN_PASSWORD`, і запустіть сідер знову на чистій базі)
- **API:** http://localhost:8000/api/stats — має повернути JSON

Зупинити: `docker compose down`. Повністю стерти дані бази: `docker compose down -v`.

---

## Варіант B. Без Docker (локально)

**Що встановити:**
- PHP 8.3+ з розширеннями `pdo_pgsql`, `zip`, `intl`, `bcmath`, `openssl`, `mbstring`, `curl`
- Composer 2
- PostgreSQL 16 (створити базу `pozyvnyi`, користувача `pozyvnyi` з паролем `pozyvnyi`)
- Redis 7
- Node.js 20 LTS (з npm)

### Бекенд
```bash
cd backend
cp .env.example .env
# У .env перевірте DB_HOST=127.0.0.1 і REDIS_HOST=127.0.0.1 (замість db і redis)
composer install
php artisan key:generate
php artisan migrate --seed
php artisan storage:link
php artisan serve --port=8000            # залиште працювати
```
В окремих терміналах (для черг і планувальника):
```bash
php artisan queue:work --tries=3
php artisan schedule:work
```
Тести: `php artisan test`.

### Сайт
```bash
cd frontend
cp .env.example .env.local               # за замовчуванням API = http://localhost:8000
npm install
npm run dev                              # http://localhost:3000
```

### Адмінка
```bash
cd admin
cp .env.example .env.local
npm install
npm run dev -- -p 3001                   # http://localhost:3001
```

---

## Перевірка, що все працює

1. `http://localhost:8000/api/stats` — JSON із `tracked`, `reports`, `reportRate`.
2. `http://localhost:3000` — каталог з трьома картками, відкривається профіль `/grim`.
3. Тап на смаколик → модалка доплати → кнопка «Перейти до monobank» створює намір (в адмінці він з'явиться в розділі «Наміри донатів»).
4. `http://localhost:3001` — вхід адміном, дашборд відкривається.
5. `docker compose exec backend php artisan test` — тести зіставлення донатів (`DonationMatcherTest`) проходять.

---

## Підключення monobank (для реальних донатів)

1. Публічна адреса для вебхуків. Локально: `docker compose --profile tunnel up tunnel`, скопіюйте HTTPS-адресу з логів і вставте в `backend/.env` як `MONO_WEBHOOK_BASE`. Потім `docker compose restart backend queue`.
2. Військовий у кабінеті → вкладка **monobank** → токен з api.monobank.ua → вибір банок.
3. Перед продом обов'язково перевірте на живій банці:
   - параметр суми в посиланні (`MONO_JAR_AMOUNT_PARAM`, за джерелом це `amount`);
   - параметр коментаря (`MONO_JAR_COMMENT_PARAM`, **не підтверджено**, за замовчуванням `t`);
   - підпис вебхука (`MONO_VERIFY_SIGNATURE`, вимкнено; формат описаний спільнотою, не офіційно).

Якщо параметр коментаря інший, донат усе одно розпізнається за «кодовими копійками» (₴150.37), але код `PZ-…` не підставиться автоматично — донатер вставлятиме його вручну.

---

## Важливо перед запуском для людей

- **Юридично:** особистий API monobank призначений для особистого використання. Сервіс, що збирає токени багатьох військових, може підпадати під заборону корпоративного використання. Для продакшну потрібен договір із monobank і корпоративний API. Це ризик, а не формальність.
- **Дія.Підпис і Дія.Шерінг** — зараз заглушка (чекбокс). Справжня верифікація потребує інтеграції.
- **EXIF і геотеги** з фото/відео не видаляються автоматично (TODO).
- **Сповіщення** військовим про донати не реалізовані.
- **Документи верифікації** (ПІБ, фото документа, селфі) зберігаються в закритому сховищі `storage/app/private` і видаляються через 30 днів після перевірки. Перед запуском потрібні політика конфіденційності і згода користувачів.
- Соцмережі (Instagram, TikTok, X) підключаються через OAuth. Для цього потрібні власні застосунки в кожній платформі та їхні ключі в `backend/.env`. Без них підключення кнопок працюватиме як заглушка помилки.

---

## Типові проблеми

| Симптом | Що зробити |
|---|---|
| `backend` одразу зупиняється | `docker compose logs backend`; найчастіше не згенеровано `APP_KEY` — виконайте крок 4 |
| `SQLSTATE … connection refused` | база ще не готова; `docker compose restart backend` або перевірте `DB_HOST` |
| На сайті порожньо / помилка CORS | у `backend/.env` перевірте `FRONTEND_URL` і `ADMIN_URL` (адреси без слеша в кінці) |
| Фото не відкриваються | виконайте `php artisan storage:link` (у Docker це робиться автоматично) |
| `Port already in use` | зупиніть процес, що займає 3000/3001/8000/5432, або змініть порт у `docker-compose.yml` |
| Donate не зараховується | перевірте в адмінці розділ «Підключення monobank» (вебхук `active`) і «Донати»; ручне зіставлення — кнопка «Зіставити» |
