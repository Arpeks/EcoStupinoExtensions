# QWEN.md — «ЭкоСтупино - Новости»

## Проект
Кроссбраузерное расширение (Chrome + Firefox, Manifest V3): показывает новости
с сайта ЭкоСтупино через API. Popup: карточки новостей (картинка, заголовок,
дата, кнопка «Читать полностью» → статья на сайте в новой вкладке).
Репозиторий расширения: /home/arpeks/Projects/BrowserExtensions/EcoStupino
Remote (куда пушить): git@github.com:Arpeks/EcoStupinoExtensions.git
GitHub-репозиторий работает с SHA-256 — локальный git инициализирован
с `--object-format=sha256`.
Работаем ТОЛЬКО внутри этого репозитория.

## Окружение
- ОС: CachyOS, оболочка fish (не bash!). Активация venv: `source .venv/bin/activate.fish`
- Node.js + npm есть. Агент: Qwen Code (npm).
- Модели (провайдер routerai.ru, переключение `/model`):
  - qwen/qwen4-35b-a3b — основная, рутинный кодинг;
  - qwen/qwen4-max — архитектура и сложные решения;
  - openai/gpt-6.2-sol, anthropic/claude-sonnet-5.5 — трудный дебаг и ревью.
- Ключи API — только в ~/.qwen/.env или переменных окружения. НИКОГДА не коммитить.

## ЖЁСТКИЕ ПРАВИЛА
1. Каждое действие (логический шаг) нужно коммитить. Пушить — ТОЛЬКО в конце
   работы или когда я явно разрешу. Теги тоже не пушить без разрешения.
2. Python-библиотеки устанавливаем ТОЛЬКО в venv (если venv нет — создаём):
   `python -m venv .venv; source .venv/bin/activate.fish; pip install ...`
3. /home/arpeks/Projects/Web/EcoStupino/** — исходники сайта, ТОЛЬКО ЧТЕНИЕ.
   Ничего не менять, не создавать и не удалять там без моего явного запроса.
   Копировать файлы оттуда в наш репозиторий — можно (это чтение).
   Сервер и API тоже не менять.
4. Секреты (ключи API, приватные ключи подписи из /home/arpeks/Keys/) не
   попадают в репозиторий, артефакты, логи и чат. Содержимое приватного
   ключа не выводить нигде.

## API
- Документация: https://api.экоступино.рф/docs , схема: /openapi.json
- Punycode (для host_permissions в манифесте): api.xn--h1adkccdnij9g.xn--p1ai
- Из внешних сетей возможна 403 (защита NetAngels) — читать с локальной машины.
- Точные эндпоинты, параметры и поля ответа взять из docs; если недоступен —
  из исходников сайта (чтение!). Поля не выдумывать — при сомнении спросить меня.
- Формат ссылки на полную статью тоже уточнить по docs/исходникам.

## Политика нагрузки на сервер (обязательно)
- Фон: chrome.alarms, период 60 минут; первый запуск со случайной задержкой
  0–10 минут (jitter), чтобы запросы пользователей не совпадали по времени.
- Кэш в storage.local: { items, fetchedAt, etag, lastModified }.
- Условные GET: If-None-Match / If-Modified-Since, если сервер отдаёт
  ETag/Last-Modified; при 304 обновлять только fetchedAt. Если не отдаёт —
  обычный GET с лимитом (последние ~20 новостей), без пагинации всего архива.
- Ошибки сети/5xx: бэкофф 5 → 15 → 60 минут, не чаще; уважать Retry-After.
- Popup рендерится ИЗ КЭША мгновенно; запрос при открытии — только если кэш
  старше 60 минут. Кнопка «Обновить» с cooldown 5 минут.
- Бейдж на иконке: число новостей новее lastSeenAt; сброс при открытии popup.
- Картинки: loading="lazy", полагаться на HTTP-кэш браузера.

## Popup (UI)
- Ширина ~400px. Шапка: логотип (src/icons/logo.svg), название, кнопка
  «Обновить», время последнего обновления.
- Карточка: картинка (lazy, плейсхолдер если нет), заголовок, краткое описание
  (100-200 символов из text, обрезка по словам с «...»), подвал: кнопка
  «Читать полностью» → новая вкладка со статьёй слева, дата в формате ru-RU
  (Intl.DateTimeFormat) справа.
- Сортировка: новые сверху. Состояния: загрузка / пусто / ошибка (показать кэш
  и подпись «данные на HH:MM»). Светлая/тёмная тема через prefers-color-scheme.
- Vanilla JS + CSS, без фреймворков и тяжёлых сборщиков. Код простой, для новичка.

## Технические решения
- Manifest V3, один код, два манифеста из src/manifest.base.json (собирает скрипт):
  - Chrome: background.service_worker;
  - Firefox: background.scripts + browser_specific_settings.gecko:
    id "ecostupino-news@arpeks.su", strict_min_version "115.0",
    data_collection_permissions: { "required": ["none"] } (требуется AMO).
- webextension-polyfill — вендорный файл src/lib/browser-polyfill.min.js,
  единый Promise-API browser.*. Без бандлера.
- permissions: "alarms", "storage".
  host_permissions: https://api.экоступино.рф/* и punycode-вариант
  (+ домен картинок, если отличается).
- Никакого remote code / eval.

## Иконка расширения
- Источник: /home/arpeks/Projects/Web/EcoStupino/frontend/public/images/logo.svg
  (ТОЛЬКО чтение — скопировать в src/icons/logo.svg, оригинал не менять).
- Chrome не поддерживает SVG в манифесте → конвертировать в PNG 16/32/48/128:
  квадратный холст, прозрачный фон, пропорции логотипа сохранить (вписать).
- Конвертация: scripts/make-icons.py на cairosvg (+ pillow, если нужен холст),
  зависимости — строго в .venv. Готовые PNG коммитим в репозиторий.
  Фолбэнк, если cairosvg не работает: rsvg-convert (librsvg) или resvg.
- PNG используем в icons и action.default_icon обоих манифестов;
  в шапке popup — сам SVG.

## Подпись CRX и ключи
- Ключи хранятся ВНЕ репозитория: /home/arpeks/Keys/<имя-проекта>/,
  для нас: /home/arpeks/Keys/ecostupino-news-extension/private.pem
- scripts/keygen.mjs (Node crypto, без зависимостей):
  - если private.pem уже есть — НЕ перезаписывать, просто использовать;
  - если нет — сгенерировать RSA 2048 ОДИН РАЗ, chmod 600 на файл,
    рядом сохранить public.pem и key.base64.txt (публичный ключ SPKI DER в base64);
  - вывести ID расширения: первые 16 байт SHA-256 от DER публичного ключа,
    hex-цифры 0-f заменить на a-p.
- Публичный ключ (base64) прописать в поле "key" манифеста — фиксирует ID
  и в распакованном виде, и в CRX. Публичный ключ коммитить можно, приватный — НЕЛЬЗЯ.
- Ключ НЕ перегенерировать: смена ключа = смена ID, обновления у
  установленных пользователей сломаются. Потеря ключа = новый ID навсегда.
- build.mjs: после сборки dist/chrome подписать CRX3 (npm-пакет crx3,
  devDependency) → dist/ecostupino-news-chrome-vX.Y.Z.crx.
  Путь к ключу: env CRX_KEY_PATH, по умолчанию /home/arpeks/Keys/ecostupino-news-extension/private.pem.
  Ключа нет — не падать, собрать только zip и предупредить.
- В .gitignore добавить *.pem на всякий случай.
- Примечание: установка .crx мимо Web Store ограничена Chrome (зависит от ОС
  и политик). На Linux обычно ставится перетаскиванием в chrome://extensions
  в режиме разработчика; для гарантированного развёртывания — политики
  ExtensionSettings/ExtensionInstallSources или Chromium.

## Структура
src/manifest.base.json, src/background.js, src/popup/{popup.html,popup.js,popup.css},
src/lib/, src/icons/ (logo.svg + PNG), scripts/build.mjs, scripts/make-icons.py,
scripts/keygen.mjs, .github/workflows/release.yml, README.md (русский), LICENSE,
package.json, .gitignore (node_modules, dist, .venv, *.pem).

## Сборка и релизы
- `node scripts/build.mjs` → dist/chrome/, dist/firefox/ и артефакты:
  ecostupino-news-chrome-vX.Y.Z.zip, ecostupino-news-chrome-vX.Y.Z.crx (при
  наличии ключа), ecostupino-news-firefox-vX.Y.Z.xpi
- Версия единая: package.json = манифесты = тег vX.Y.Z (тег с «v», версия без).
  Patch-версия увеличивается только при изменении кода расширения (src/):
  коммиты CI, скриптов и документов версию не поднимают; инкремент синхронно
  в package.json и src/manifest.base.json (правило пользователя от 27.12.2026).
- .github/workflows/release.yml: триггер push тега v*.*.*; ubuntu-latest;
  node 22; checkout@v6 (SHA-256-репозитории: init как sha1 ломает fetch),
  setup-node@v7 и action-gh-release@v3 — runtime node24; проверка «версия тега ==
  версии манифеста» (иначе fail); сборка; GitHub Release через
  softprops/action-gh-release@v3 с zip + crx + xpi;
  permissions: contents: write; generate_release_notes: true.
- CRX в CI: приватный ключ — в секрете репозитория CRX_PRIVATE_KEY
  (base64 от PEM). Workflow: если секрет непустой — декодировать во временный
  файл ($RUNNER_TEMP, umask 077), передать через CRX_KEY_PATH, после сборки
  удалить файл (if: always()). Секрета нет — crx пропускаем, релиз без него.
  Ключ не логировать, в артефакты не класть.
- Firefox: неподписанный .xpi ставится только временно (about:debugging) или в
  Developer Edition. Опциональный шаг подписи: web-ext sign (unlisted) с
  секретами AMO_JWT_ISSUER / AMO_JWT_SECRET — выполнять только если секреты есть.

## Git и стиль
- Коммиты маленькие, по шагам, Conventional Commits: feat:, fix:, ci:, docs:, chore:.
- Общение, README и документация — на русском. Объяснения кода — в чате после
  кода, комментариев в коде минимум. Код простой и понятный новичку.
- LICENSE: запрет коммерческого использования (PolyForm Noncommercial 1.0.0), © arpeks.

## Проверка готовности
- node scripts/build.mjs собирается без ошибок для обоих браузеров;
- повторный запуск keygen.mjs не меняет ключ и ID; crx собирается и
  переиспользует тот же ключ; приватного ключа нет в репозитории и логах;
- npx web-ext lint --source-dir dist/firefox — без ошибок;
  для Chrome-сборки: npx addons-linter dist/chrome --enable-background-service-worker —
  без ошибок (web-ext для dist/chrome не годится: его правило требует MV2-ключ
  background.scripts, который Chrome MV3 отвергает);
- popup показывает кэш, ошибку и пустое состояние;
- README описывает установку (zip/crx/xpi), сборку, ключи и релиз по тегу.