// browser.* предоставляется вендорным webextension-polyfill (подключён в popup.html).

const API_ORIGIN = 'https://api.xn--h1adkccdnij9g.xn--p1ai';
const SITE_NEWS_URL = 'https://экоступино.рф/news/';

const listEl = document.getElementById('list');
const noticeEl = document.getElementById('notice');
const updatedAtEl = document.getElementById('updated-at');
const refreshBtn = document.getElementById('refresh-btn');
const cardTemplate = document.getElementById('card-template');

const dateFormat = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'
});
const timeFormat = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' });

const DESC_LIMIT = 160;

function shortDescription(item) {
  const raw = (item.text || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  if (!raw) return '';
  if (raw.length <= DESC_LIMIT) return raw;
  const cut = raw.slice(0, DESC_LIMIT);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > 80 ? cut.slice(0, lastSpace) : cut).trimEnd() + '...';
}

function imageUrl(item) {
  if (!item.img) return '';
  if (item.img.startsWith('http://') || item.img.startsWith('https://')) return item.img;
  return API_ORIGIN + item.img;
}

function renderNotice(text) {
  noticeEl.textContent = text || '';
  noticeEl.hidden = !text;
}

function renderState(text) {
  listEl.replaceChildren();
  const div = document.createElement('div');
  div.className = 'state';
  div.textContent = text;
  listEl.append(div);
}

function renderCards(items, fetchedAt) {
  listEl.replaceChildren();
  if (!items.length) {
    renderState('Новостей пока нет');
    return;
  }
  for (const item of items) {
    const card = cardTemplate.content.cloneNode(true);
    const img = card.querySelector('.card__image');
    const placeholder = card.querySelector('.card__placeholder');
    const url = imageUrl(item);
    if (url) {
      img.src = url;
    } else {
      img.hidden = true;
    }
    img.addEventListener('error', () => {
      img.hidden = true;
      placeholder.hidden = false;
    });
    if (!url) placeholder.hidden = false;

    card.querySelector('.card__title').textContent = item.title || 'Без заголовка';
    const desc = card.querySelector('.card__desc');
    const description = shortDescription(item);
    desc.textContent = description;
    desc.hidden = !description;
    const date = Date.parse(item.date);
    card.querySelector('.card__date').textContent = Number.isNaN(date) ? '' : dateFormat.format(date);
    const link = card.querySelector('.card__link');
    link.href = SITE_NEWS_URL + item.id;
    listEl.append(card);
  }
  updatedAtEl.textContent = fetchedAt ? 'Обновлено: ' + timeFormat.format(fetchedAt) : '—';
}

async function send(type) {
  return browser.runtime.sendMessage({ type });
}

async function renderFromState(state) {
  renderCards(state.items, state.fetchedAt);
  if (state.errorCount > 0 && state.items.length) {
    const when = state.fetchedAt ? ' на ' + timeFormat.format(state.fetchedAt) : '';
    renderNotice('Не удалось обновить данные. Показаны кэшированные новости' + when + '.');
  } else {
    renderNotice('');
  }
}

async function init() {
  refreshBtn.disabled = true;
  renderState('Загрузка…');
  await send('popup-opened');

  const state = await send('get-state');
  await renderFromState(state);

  if (state.stale) {
    refreshBtn.disabled = false;
    const fresh = await send('refresh-auto');
    await renderFromState(fresh);
  }
  refreshBtn.disabled = false;
}

refreshBtn.addEventListener('click', async () => {
  refreshBtn.disabled = true;
  renderState('Обновление…');
  const result = await send('refresh');
  if (result && result.ok === false) {
    renderNotice('Подождите ещё ' + result.waitMinutes + ' мин — обновление чаще нельзя.');
    const state = await send('get-state');
    await renderFromState(state);
  } else {
    await renderFromState(result);
  }
  refreshBtn.disabled = false;
});

init();