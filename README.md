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

- **Chrome:** `ecostupino-news-chrome-vX.Y.Z.zip` — распакуйте, откройте
  `chrome://extensions`, включите «Режим разработчика», «Загрузить распакованное
  расширение» → папка с `manifest.json`.
- **Firefox:** `ecostupino-news-firefox-vX.Y.Z.xpi` — временная установка через
  `about:debugging` или постоянная в Developer Edition.

Подробная инструкция по выкладке в Chrome/Firefox (включая Web Store и AMO) —
[DEPLOY.md](DEPLOY.md).

## Сборка из исходников

Требования: Node.js (22+) и Python 3 с virtualenv.

```bash
# 1. Зависимости (web-ext — для линтеров)
npm install

# 2. Python-окружение для генерации иконок
python -m venv .venv
source .venv/bin/activate.fish   # fish; для bash: source .venv/bin/activate
pip install cairosvg

# 3. Иконки PNG из logo.svg
python scripts/make-icons.py

# 4. Сборка
node scripts/build.mjs
# Результат: dist/chrome/, dist/firefox/ и артефакты в dist/:
#   ecostupino-news-chrome-vX.Y.Z.zip
#   ecostupino-news-firefox-vX.Y.Z.xpi
```

Сборка не подписывает артефакты: ни CRX, ни AMO-подписи в репозитории нет.
ID расширения фиксирует публичный ключ в поле `key` манифеста (файл
`src/key.base64.txt`, лежит в репозитории) — приватный ключ репозиторию не нужен.

## Релиз

Версия единая: `package.json` = манифесты = тег `vX.Y.Z`.

1. Обновите версию в `package.json` (и в манифестах, если она задаётся отдельно).
2. `git tag vX.Y.Z && git push origin vX.Y.Z`
3. GitHub Actions (`.github/workflows/release.yml`) по тегу `v*.*.*`:
   проверяет совпадение версии тега с манифестом, собирает обе сборки и создаёт
   GitHub Release с zip + xpi.

Подписанные артефакты не собираются; способы дистрибуции — в [DEPLOY.md](DEPLOY.md).

## Структура

```
src/manifest.base.json   — базовый манифест (собирается в Chrome/Firefox-варианты)
src/background.js        — service worker: alarms, кэш, условные GET, бэкофф, бейдж
src/popup/               — popup (vanilla JS + CSS)
src/lib/                 — webextension-polyfill (вендорный)
src/icons/               — logo.svg + PNG 16/32/48/128
src/key.base64.txt       — публичный ключ для поля "key" манифеста (ID расширения)
scripts/build.mjs        — сборка dist/chrome, dist/firefox, zip/xpi
scripts/make-icons.py    — SVG → PNG (cairosvg)
scripts/keygen.mjs       — генерация RSA-ключа и ID расширения (создан один раз;
                           приватный ключ хранится вне репозитория)
```

## Конфиденциальность

Расширение не собирает и не передаёт персональные данные: новости скачиваются
с публичного API и кэшируются локально в браузере. Полная политика —
[страница конфиденциальности](https://arpeks.github.io/EcoStupinoExtensions/privacy.html)
(публикуется через GitHub Pages — инструкция в [DEPLOY.md](DEPLOY.md)).

## Лицензия

[PolyForm Noncommercial 1.0.0](LICENSE) — коммерческое использование запрещено.
© arpeks.