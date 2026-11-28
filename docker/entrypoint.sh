#!/usr/bin/env sh
set -eu

cd /var/www/html

mkdir -p storage/framework/cache/data \
         storage/framework/sessions \
         storage/framework/views \
         storage/logs \
         bootstrap/cache

chown -R www-data:www-data storage bootstrap/cache
chmod -R ug+rwx storage bootstrap/cache

if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
    echo "[entrypoint] Running database migrations..."
    attempt=1
    max_attempts=15
    until php artisan migrate --force --no-interaction; do
        if [ "$attempt" -ge "$max_attempts" ]; then
            echo "[entrypoint] Database migration failed after ${max_attempts} attempts."
            exit 1
        fi
        echo "[entrypoint] Waiting for database (${attempt}/${max_attempts})..."
        attempt=$((attempt + 1))
        sleep 2
    done
fi

if [ "${RUN_SEEDER:-true}" = "true" ]; then
    echo "[entrypoint] Running idempotent seeders..."
    php artisan db:seed --force --no-interaction
fi

echo "[entrypoint] Starting web server..."
exec "$@"
