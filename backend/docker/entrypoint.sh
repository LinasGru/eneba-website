#!/bin/sh
# Runs on every container start (each Render deploy / wake-up from sleep).
set -e

# Apply pending DB migrations. Idempotent: does nothing when the schema is current.
php bin/console doctrine:migrations:migrate --no-interaction --allow-no-migration

# Files written above as root (cache/logs) must stay writable by Apache's user.
chown -R www-data:www-data var

exec "$@"
