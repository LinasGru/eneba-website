# Production image for Render (free web service, Docker runtime).
# Two stages: Composer installs vendor/ without dev packages, then a slim PHP + Apache runtime.

# --- Stage 1: dependencies -------------------------------------------------
FROM composer:2 AS vendor
WORKDIR /app
COPY composer.json composer.lock symfony.lock ./
# --no-scripts: Symfony scripts need the full app + PHP extensions; they run in stage 2.
RUN composer install --no-dev --no-scripts --no-autoloader --prefer-dist --no-interaction --ignore-platform-reqs
COPY . .
RUN composer dump-autoload --no-dev --classmap-authoritative

# --- Stage 2: runtime ------------------------------------------------------
FROM php:8.3-apache

# pdo_pgsql for Neon, intl for Symfony, opcache for speed.
RUN apt-get update \
 && apt-get install -y --no-install-recommends libpq-dev libicu-dev \
 && docker-php-ext-install pdo_pgsql intl opcache \
 && rm -rf /var/lib/apt/lists/*

# Production php.ini + our overrides (EGPCS: expose container env vars to Symfony via $_ENV).
RUN mv "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini"
COPY docker/php.ini "$PHP_INI_DIR/conf.d/zz-app.ini"

# Apache: listen on Render's $PORT, serve public/, route everything to index.php.
COPY docker/apache.conf /etc/apache2/sites-available/000-default.conf
RUN echo 'Listen ${PORT}' > /etc/apache2/ports.conf

WORKDIR /var/www/app
COPY --from=vendor /app ./

ENV APP_ENV=prod \
    APP_DEBUG=0 \
    PORT=8080

# Compile the Symfony container at build time (env var values are read at runtime).
RUN php bin/console cache:warmup \
 && chown -R www-data:www-data var

COPY docker/entrypoint.sh /usr/local/bin/entrypoint
RUN chmod +x /usr/local/bin/entrypoint

EXPOSE 8080
ENTRYPOINT ["entrypoint"]
CMD ["apache2-foreground"]
