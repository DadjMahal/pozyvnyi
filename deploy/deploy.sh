#!/bin/bash
# Pull-based CD: git pull + оновити образи з ghcr.io + перезапустити. Жодних збірок і вхідних SSH.
set -e
cd /home/ubuntu/projects/pozyvnyi
F="deploy/docker-compose.prod.yml"

export APP_SHA=$(git rev-parse --short HEAD)
git fetch origin main --quiet
LOCAL=$(git rev-parse HEAD)
REMOTE=$(git rev-parse origin/main)

OLD_BE=$(docker inspect --format '{{.Image}}' pozyvnyi-backend-1 2>/dev/null || true)

if [ "$LOCAL" = "$REMOTE" ]; then
  echo "$(date '+%F %T') код без змін"
else
  echo "$(date '+%F %T') новий код: $(git rev-parse --short $LOCAL) -> $(git rev-parse --short $REMOTE)"
  git pull origin main --ff-only --quiet
fi

# пулл завжди (образи можуть оновитись і без змін коду), з жорсткою перевіркою
if ! docker compose -f $F pull backend frontend admin; then
  echo "$(date '+%F %T') PULL FAILED — наступний тик спробує знову"
fi

# оновити стек (нові образи / перший запуск)
docker compose -f $F up -d --remove-orphans
docker compose -f $F exec -T backend php artisan migrate --force || true
docker image prune -f > /dev/null 2>&1 || true
V=$(curl -s -m 5 http://127.0.0.1:8000/api/stats | grep -o '"version":"[^"]*"' || true)
NEW_BE=$(docker inspect --format '{{.Image}}' pozyvnyi-backend-1 2>/dev/null || true)
if [ -n "$OLD_BE" ] && [ "$OLD_BE" != "$NEW_BE" ]; then echo "$(date '+%F %T') образ backend оновлено"; fi
echo "$(date '+%F %T') деплой готово: $(git rev-parse --short HEAD) $V | $(docker ps --format '{{.Names}}: {{.Status}}' | grep -c pozyvnyi) контейнерів"
