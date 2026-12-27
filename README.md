# ЭкоСтупино — Новости

Кроссбраузерное расширение (Chrome + Firefox, Manifest V3), которое показывает
новости с сайта [ЭкоСтупино](https://экоступино.рф) прямо в popup браузера:
картинка, заголовок, дата и кнопка «Читать полностью», открывающая статью
на сайте в новой вкладке.

## Возможности

- Popup показывает последние новости (новые сверху) из кэша мгновенно.
- Фоновое обновление раз в 60 минут через `chrome.alarms` (со случайной
  задержкой 0–10 минут, чтобы не совпадать по времени с другими пользователями).
- Условные GET-запросы с `If-None-Match` (ETag): при 304 сервер не отдаёт
  тело ответа — минимум трафика.
- Кэш в `storage.local`; при открытии popup запрос делается только если кэш
  старше 60 минут. Кнопка «Обновить» с cooldown 5 минут.
- Бэкофф при ошибках сети/5xx: 5 → 15 → 60 минут; уважается `Retry-After`.
- Бейдж на иконке: число новостей новее `lastSeenAt`; сбрасывается при
  открытии popup.
- Светлая и тёмная тема (через `prefers-color-scheme`).

## Установка готовой сборки

Скачайте артефакт релиза (GitHub → Releases):

- **Chrome:** `ecostupino-news-chrome-vX.Y.Z.crx` или `.zip`.
  - `.zip` — распакуйте, откройте `chrome://extensions`, включите «Режим
    разработчика», «Загрузить распакованное расширение» → папка.
  - `.crx` — на Linux обычно устанавливается перетаскиванием в
    `chrome://extensions` в режиме разработчика. Установка мимо Chrome Web
    Store ограничена политиками браузера/ОС; для гарантированного развёртывания
    используйте политики `ExtensionSettings` / `ExtensionInstallSources`
    или Chromium.
- **Firefox:** `ecostupino-news-firefox-vX.Y.Z.xpi`.
  - Неподписанный `.xpi` ставится временно через `about:debugging`
    («Этот(add-on) → Загрузить временный add-on») или в Firefox Developer Edition.

## Сборка из исходников

Требования: Node.js (22+) и Python 3 с virtualenv.

```bash
# 1. Зависимости (crx3, web-ext)
npm install

# 2. Python-окружение для генерации иконок
python -m venv .venv
source .venv/bin/activate.fish   # fish; для bash: source .venv/bin/activate
pip install cairosvg

# 3. Иконки PNG из logo.svg
python scripts/make-icons.py

# 4. Ключ подписи CRX (создаётся ОДИН РАЗ, если ещё нет)
node scripts/keygen.mjs
# Ключ хранится вне репозитория:
#   /home/arpeks/Keys/ecostupino-news-extension/private.pem
# Публичный ключ (base64) прописывается в поле "key" манифеста — это фиксирует ID расширения.

# 5. Сборка
node scripts/build.mjs
# Результат: dist/chrome/, dist/firefox/ и артефакты в dist/:
#   ecostupino-news-chrome-vX.Y.Z.zip
#   ecostupino-news-chrome-vX.Y.Z.crx  (если есть ключ)
#   ecostupino-news-firefox-vX.Y.Z.xpi
```

Путь к приватному ключу можно переопределить переменной окружения
`CRX_KEY_PATH`. Без ключа сборка не падает — просто собирается zip/xpi
и выводится предупреждение.

**Важно:** ключ не перегенерировать — смена ключа меняет ID расширения и
ломает обновления у установленных пользователей. Приватный ключ никогда
не попадает в репозиторий (см. `.gitignore`: `*.pem`).

## Релиз

Версия единая: `package.json` = манифесты = тег `vX.Y.Z`.

1. Обновите версию в `package.json` (и в манифестах, если она задаётся отдельно).
2. `git tag vX.Y.Z && git push origin vX.Y.Z`
3. GitHub Actions (`.github/workflows/release.yml`) по тегу `v*.*.*`:
   проверяет совпадение версии тега с манифестом, собирает обе сборки,
   подписывает CRX (если в секретах репозитория есть `CRX_PRIVATE_KEY` —
   base64 от PEM) и создаёт GitHub Release с zip + crx + xpi.
4. Опциональная подпись для Firefox (`web-ext sign`, unlisted) выполняется
   только если заданы секреты `AMO_JWT_ISSUER` и `AMO_JWT_SECRET`.

Секреты для CI (Settings → Secrets and variables → Actions):

| Секрет | Назначение |
|---|---|
| `CRX_PRIVATE_KEY` | base64 от приватного PEM-ключа — подпись CRX3 |
| `AMO_JWT_ISSUER`, `AMO_JWT_SECRET` | подпись .xpi для Firefox (addons.mozilla.org) |

## Структура

```
src/manifest.base.json   — базовый манифест (собирается в Chrome/Firefox-варианты)
src/background.js        — service worker: alarms, кэш, условные GET, бэкофф, бейдж
src/popup/               — popup (vanilla JS + CSS)
src/lib/                 — webextension-polyfill (вендорный)
src/icons/               — logo.svg + PNG 16/32/48/128
scripts/build.mjs        — сборка dist/chrome, dist/firefox, zip/xpi/crx
scripts/make-icons.py    — SVG → PNG (cairosvg)
scripts/keygen.mjs       — генерация RSA-ключа и ID расширения
```

## Лицензия

[PolyForm Noncommercial 1.0.0](LICENSE) — коммерческое использование запрещено.
© arpeks.