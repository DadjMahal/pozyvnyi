#!/bin/bash
# Pull-based CD: нічого не робимо, якщо код і образи не змінились (дешевий no-op тик).
set -e
cd /home/ubuntu/projects/pozyvnyi
F="deploy/docker-compose.prod.yml"

git fetch origin main --quiet
LOCAL=$(git rev-parse HEAD)
REMOTE=$(git rev-parse origin/main)
CODE_CHANGED=$([ "$LOCAL" = "$REMOTE" ] && echo no || echo yes)

if [ "$CODE_CHANGED" = yes ]; then
  echo "$(date '+%F %T') новий код: $(git rev-parse --short $LOCAL) -> $(git rev-parse --short $REMOTE)"
  git pull origin main --ff-only --quiet
fi

# пулл образів: порівнюємо локальні ID з registry — якщо однакові, compose pull швидкий no-op
OLD_BE=$(docker inspect --format '{{.Image}}' pozyvnyi-backend-1 2>/dev/null || true)
OLD_FE=$(docker inspect --format '{{.Image}}' pozyvnyi-frontend-1 2>/dev/null || true)

if [ "$CODE_CHANGED" = no ] && ! docker compose -f $F pull --quiet backend frontend admin 2>/dev/null; then
  echo "$(date '+%F %T') PULL FAILED — наступний тик спробує знову"
  exit 0
fi

NEW_BE=$(docker inspect --format '{{.Image}}' pozyvnyi-backend-1 2>/dev/null || true)
NEW_FE=$(docker inspect --format '{{.Image}}' pozyvnyi-frontend-1 2>/dev/null || true)
IMAGES_CHANGED=$([ "$OLD_BE" = "$NEW_BE" ] && [ "$OLD_FE" = "$NEW_FE" ] && echo no || echo yes)

if [ "$CODE_CHANGED" = no ] && [ "$IMAGES_CHANGED" = no ] && [ -n "$OLD_BE" ]; then
  exit 0   # повний no-op: нічого не перезапускаємо, докер не будимо
fi

[ "$IMAGES_CHANGED" = yes ] && echo "$(date '+%F %T') нові образи — оновлюю"
docker compose -f $F up -d --remove-orphans
docker compose -f $F exec -T backend php artisan migrate --force || true
docker image prune -f > /dev/null 2>&1 || true
export APP_SHA=$(git rev-parse --short HEAD)
V=$(curl -s -m 5 http://127.0.0.1:8000/api/stats | grep -o '"version":"[^"]*"' || true)
echo "$(date '+%F %T') деплой готово: $(git rev-parse --short HEAD) $V | $(docker ps --format '{{.Names}}: {{.Status}}' | grep -c pozyvnyi) контейнерів"
