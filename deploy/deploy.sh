#!/bin/bash
# Pull-based CD: сервер сам тягне з GitHub і перезбирає те, що змінилось.
# Жодних вхідних SSH — нічого не можна забанити.
# Встановлення: systemd-юніт deploy-pozyvnyi.timer (кожні 2 хв) або запуск вручну.
set -e
cd /home/ubuntu/projects/pozyvnyi

git fetch origin main --quiet
LOCAL=$(git rev-parse HEAD)
REMOTE=$(git rev-parse origin/main)

if [ "$LOCAL" = "$REMOTE" ]; then
  echo "$(date '+%F %T') без змін"
  exit 0
fi

echo "$(date '+%F %T') новий код: $LOCAL -> $REMOTE"
git pull origin main --ff-only --quiet

# перезбірка (docker сам перезбере тільки те, де змінився код)
docker compose build --quiet backend queue scheduler
docker compose build --quiet frontend admin
docker compose up -d --remove-orphans

# міграції всередині бекенда
docker compose exec -T backend php artisan migrate --force || true

docker image prune -f > /dev/null 2>&1 || true
echo "$(date '+%F %T') деплой готово: $(git rev-parse --short HEAD)"
