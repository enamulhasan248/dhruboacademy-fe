#!/usr/bin/env bash
# Builds and (re)starts one web environment. Run on the VPS from the repo clone, after the code is updated:
#   bash deploy/deploy.sh production|staging
# Normally started by the server's gh-deploy (GitHub Actions push), which pulls the branch first.
set -euo pipefail
APP_ENV=${1:?usage: deploy.sh production|staging}
case "$APP_ENV" in production|staging) ;; *) echo "unknown environment: $APP_ENV" >&2; exit 2 ;; esac
export APP_ENV ENV_DIR=/opt/dhruboacademy/$APP_ENV
cd "$(dirname "$0")"
docker network inspect dhrubo-edge >/dev/null 2>&1 || docker network create dhrubo-edge >/dev/null
docker compose -p "dhrubo-$APP_ENV-fe" --env-file "$ENV_DIR/fe.env" -f docker-compose.yml up -d --build --wait --remove-orphans
docker image prune -f >/dev/null
echo "web $APP_ENV deployed"
