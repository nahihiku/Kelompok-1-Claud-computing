#!/usr/bin/env bash
set -euo pipefail

APP_ROOT="/home/site/wwwroot"

echo "[azure-startup] Configuring RuangKita Laravel App Service..."

# 1. Copy custom Nginx config pointing document root to /home/site/wwwroot/public
if [ -f "${APP_ROOT}/azure/nginx-default.conf" ]; then
    cp "${APP_ROOT}/azure/nginx-default.conf" /etc/nginx/sites-available/default
    nginx -t
    service nginx reload
    echo "[azure-startup] Custom Nginx config reloaded (root=/home/site/wwwroot/public)."
else
    echo "[azure-startup] WARNING: ${APP_ROOT}/azure/nginx-default.conf not found!"
fi

# 2. Ensure Laravel writable directories exist
mkdir -p \
    "${APP_ROOT}/storage/framework/cache/data" \
    "${APP_ROOT}/storage/framework/sessions" \
    "${APP_ROOT}/storage/framework/views" \
    "${APP_ROOT}/storage/logs" \
    "${APP_ROOT}/bootstrap/cache"

chmod -R 775 "${APP_ROOT}/storage" "${APP_ROOT}/bootstrap/cache" || true

# 3. Clear stale caches so Azure App Settings take effect immediately
cd "${APP_ROOT}"
if [ -f artisan ]; then
    php artisan config:clear || true
    php artisan route:clear || true
    php artisan view:clear || true
fi

echo "[azure-startup] Startup sequence completed."
