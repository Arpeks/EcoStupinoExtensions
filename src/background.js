// Chrome MV3: service worker — грузим polyfill через importScripts (классический SW).
// Firefox MV3: polyfill идёт первым в background.scripts, importScripts здесь нет.
if (typeof importScripts === 'function') {
  importScripts('./lib/browser-polyfill.min.js');
}

const API_URL = 'https://api.xn--h1adkccdnij9g.xn--p1ai/news';
const LIMIT = 20;
const PERIOD_MINUTES = 60;
const STALE_MINUTES = 60;
const REFRESH_COOLDOWN_MS = 5 * 60 * 1000;
const ALARM_NAME = 'fetch-news';
const JITTER_MAX_MS = 10 * 60 * 1000;
const BACKOFF_MINUTES = [5, 15, 60];

async function getState() {
  const data = await browser.storage.local.get([
    'items', 'fetchedAt', 'etag', 'lastModified', 'lastSeenAt',
    'errorCount', 'lastRefreshAt'
  ]);
  return {
    items: data.items || [],
    fetchedAt: data.fetchedAt || 0,
    etag: data.etag || null,
    lastModified: data.lastModified || null,
    lastSeenAt: data.lastSeenAt || 0,
    errorCount: data.errorCount || 0,
    lastRefreshAt: data.lastRefreshAt || 0
  };
}

async function updateBadge(state) {
  const unread = state.items.filter((item) => {
    const t = Date.parse(item.date);
    return state.lastSeenAt > 0 && t > state.lastSeenAt;
  }).length;
  await browser.action.setBadgeText({ text: unread > 0 ? String(unread) : '' });
  await browser.action.setBadgeBackgroundColor({ color: '#2e8f43' });
}

function scheduleNext(minutes) {
  return browser.alarms.create(ALARM_NAME, {
    delayInMinutes: minutes,
    periodInMinutes: minutes
  });
}

async function fetchNews() {
  const state = await getState();
  const headers = {};
  if (state.etag) headers['If-None-Match'] = state.etag;
  if (state.lastModified) headers['If-Modified-Since'] = state.lastModified;

  let response;
  try {
    response = await fetch(API_URL, { headers });
  } catch (e) {
    await handleFailure();
    return;
  }

  if (response.status === 304) {
    await browser.storage.local.set({ fetchedAt: Date.now(), errorCount: 0 });
    scheduleNext(PERIOD_MINUTES);
    return;
  }

  if (response.status === 429 || response.status >= 500) {
    const retryAfter = Number(response.headers.get('Retry-After')) || 0;
    const minutes = retryAfter > 0
      ? Math.min(Math.ceil(retryAfter / 60), BACKOFF_MINUTES[BACKOFF_MINUTES.length - 1])
      : null;
    if (minutes !== null) {
      scheduleNext(minutes);
    } else {
      await handleFailure();
    }
    return;
  }

  if (!response.ok) {
    await handleFailure();
    return;
  }

  const list = await response.json();
  const items = list
    .filter((item) => item.is_enable === '1')
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    .slice(0, LIMIT);

  const patch = {
    items,
    fetchedAt: Date.now(),
    errorCount: 0,
    etag: response.headers.get('ETag') || null,
    lastModified: response.headers.get('Last-Modified') || null
  };
  await browser.storage.local.set(patch);
  await updateBadge({ ...state, ...patch });
  scheduleNext(PERIOD_MINUTES);
}

async function handleFailure() {
  const state = await getState();
  const errorCount = state.errorCount + 1;
  await browser.storage.local.set({ errorCount });
  const minutes = BACKOFF_MINUTES[Math.min(errorCount - 1, BACKOFF_MINUTES.length - 1)];
  scheduleNext(minutes);
}

browser.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === ALARM_NAME) {
    await fetchNews();
  }
});

browser.runtime.onInstalled.addListener(async () => {
  const state = await getState();
  if (!state.fetchedAt) {
    await fetchNews();
  }
  const jitterMinutes = Math.random() * (JITTER_MAX_MS / 60000);
  await browser.alarms.create(ALARM_NAME, {
    delayInMinutes: jitterMinutes,
    periodInMinutes: PERIOD_MINUTES
  });
});

browser.runtime.onStartup.addListener(async () => {
  const existing = await browser.alarms.get(ALARM_NAME);
  if (!existing) {
    await browser.alarms.create(ALARM_NAME, { periodInMinutes: PERIOD_MINUTES });
    await fetchNews();
  }
});

browser.runtime.onMessage.addListener((message) => {
  if (message.type === 'get-state') {
    return handleGetState();
  }
  if (message.type === 'refresh') {
    return handleRefresh();
  }
  if (message.type === 'refresh-auto') {
    return handleRefreshAuto();
  }
  if (message.type === 'popup-opened') {
    return handlePopupOpened();
  }
  return undefined;
});

async function handleGetState() {
  const state = await getState();
  const isStale = state.fetchedAt === 0 ||
    Date.now() - state.fetchedAt > STALE_MINUTES * 60 * 1000;
  return {
    items: state.items,
    fetchedAt: state.fetchedAt,
    errorCount: state.errorCount,
    stale: isStale
  };
}

async function handleRefreshAuto() {
  await fetchNews();
  return handleGetState();
}

async function handleRefresh() {
  const state = await getState();
  if (Date.now() - state.lastRefreshAt < REFRESH_COOLDOWN_MS) {
    const waitMinutes = Math.ceil((REFRESH_COOLDOWN_MS - (Date.now() - state.lastRefreshAt)) / 60000);
    return { ok: false, reason: 'cooldown', waitMinutes };
  }
  await browser.storage.local.set({ lastRefreshAt: Date.now() });
  await fetchNews();
  return handleGetState();
}

async function handlePopupOpened() {
  await browser.storage.local.set({ lastSeenAt: Date.now() });
  await browser.action.setBadgeText({ text: '' });
  return { ok: true };
}