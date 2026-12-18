FROM php:8.3-cli
# sha коміта, вшитий у образ (видно в /api/stats.version)
ARG APP_SHA=dev
ENV APP_SHA=${APP_SHA}
RUN apt-get update && apt-get install -y --no-install-recommends git unzip libpq-dev libzip-dev libicu-dev \
    libfreetype6-dev libjpeg62-turbo-dev libpng-dev ffmpeg \
    && docker-php-ext-configure gd --with-freetype --with-jpeg \
    && docker-php-ext-install pdo_pgsql zip intl bcmath pcntl gd \
    && rm -rf /var/lib/apt/lists/*
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
WORKDIR /app
COPY . .
# Новий Composer за замовчуванням блокує встановлення через security-advisories.
# Для локального стенду вимикаємо блокування (оновлення Laravel 11 -> 12 — окрема задача).
RUN composer config --global policy.advisories.block false \
    && composer install --prefer-dist --no-interaction --no-scripts \
    && mkdir -p storage/app/private storage/app/public storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache \
    && chmod -R 775 storage bootstrap/cache
EXPOSE 8000
CMD ["php", "artisan", "serve", "--host=0.0.0.0", "--port=8000"]
