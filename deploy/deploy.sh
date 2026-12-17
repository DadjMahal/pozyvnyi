#!/bin/bash
# Pull-based CD: git pull + оновити образи з ghcr.io + перезапустити. Жодних збірок і вхідних SSH.
set -e
cd /home/ubuntu/projects/pozyvnyi
F="deploy/docker-compose.prod.yml"

git fetch origin main --quiet
LOCAL=$(git rev-parse HEAD)
REMOTE=$(git rev-parse origin/main)

if [ "$LOCAL" = "$REMOTE" ]; then
  echo "$(date '+%F %T') код без змін"
else
  echo "$(date '+%F %T') новий код: $(git rev-parse --short $LOCAL) -> $(git rev-parse --short $REMOTE)"
  git pull origin main --ff-only --quiet
  docker compose -f $F pull backend frontend admin --quiet 2>/dev/null || docker compose -f $F pull backend frontend admin
fi

# оновити стек (нові образи / перший запуск)
docker compose -f $F up -d --remove-orphans
docker compose -f $F exec -T backend php artisan migrate --force || true
docker image prune -f > /dev/null 2>&1 || true
echo "$(date '+%F %T') деплой готово: $(git rev-parse --short HEAD) | $(docker ps --format '{{.Names}}: {{.Status}}' | grep -c pozyvnyi) контейнерів"
