const { ipcRenderer } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

const START_PAGE_URL = pathToFileURL(path.join(__dirname, 'start.html')).href;
const WEBVIEW_PRELOAD_URL = pathToFileURL(path.join(__dirname, 'webview-preload.js')).href;

const compactStrip = document.getElementById('compact-strip');
const favoritesItemsEl = document.getElementById('favorites-items');
const btnFavoritesHome = document.getElementById('btn-favorites-home');
const btnSplit = document.getElementById('btn-split');
const btnNewTab = document.getElementById('btn-new-tab');
const paneLeft  = document.getElementById('pane-left');
const paneRight = document.getElementById('pane-right');
const urlSuggestions = document.getElementById('url-suggestions');
const btnBack   = document.getElementById('btn-back');
const btnForward= document.getElementById('btn-forward');
const btnReload = document.getElementById('btn-reload');
const btnMusic = document.getElementById('btn-music');
const btnHome   = document.getElementById('btn-home');
let musicTabId = null;
let musicPaused = false;

function syncMusicButton() {
  if (!btnMusic) return;
  const tab = tabs.find(t => t.id === musicTabId);
  if (!tab) {
    btnMusic.hidden = true;
    btnMusic.classList.remove('playing');
    return;
  }
  btnMusic.hidden = false;
  btnMusic.classList.toggle('playing', !musicPaused);
  btnMusic.textContent = musicPaused ? '♫ ▶' : '♫ ⏸';
  btnMusic.title = musicPaused ? 'Resume music' : 'Pause music';
}
const addLinkDialog = document.getElementById('add-link-dialog');
const quickAddForm = document.getElementById('quick-add-form');
const quickLinkName = document.getElementById('quick-link-name');
const quickLinkUrl = document.getElementById('quick-link-url');
const renameTabDialog = document.getElementById('rename-tab-dialog');
const renameTabForm = document.getElementById('rename-tab-form');
const renameTabInput = document.getElementById('rename-tab-input');
const btnNote = document.getElementById('btn-note');
const floatingNote = document.getElementById('floating-note');
const floatingNoteHeader = document.getElementById('floating-note-header');
const floatingNoteText = document.getElementById('floating-note-text');
const btnClearNote = document.getElementById('btn-clear-note');
const btnCloseNote = document.getElementById('btn-close-note');
const btnFloatTab = document.getElementById('btn-float-tab');
const btnAwake = document.getElementById('btn-awake');
let awakeEnabled = false;
const floatingTab = document.getElementById('floating-tab');
const floatingTabHeader = document.getElementById('floating-tab-header');
const btnFloatScope = document.getElementById('btn-float-scope');
const btnCloseFloatTab = document.getElementById('btn-close-float-tab');
const floatingTabForm = document.getElementById('floating-tab-form');
const floatingTabUrl = document.getElementById('floating-tab-url');
const floatingTabWebview = document.getElementById('floating-tab-webview');
let floatingTabOpen = false;
let floatingTabScope = 'all';
let floatingTabOwnerId = null;
let floatingTabInitialized = false;
let renamingTabId = null;

let tabs       = [];
let activeTabId= null;
let splitMode  = false;
let activePane = 'left';
let lastActiveTabByPane = { left: null, right: null };
let nextId     = 1;
let suggestionItems = [];
let selectedSuggestionIndex = -1;
let suggestionRequestId = 0;
let suggestionTimer = null;
let activeUrlInput = null;

const HISTORY_KEY = 'cb_browser_history_v1';
const DAILY_LINKS_KEY = 'cb_daily_links_v3';
const DEFAULT_LINKS = [
  { name: 'ChatGPT', url: 'https://chatgpt.com' },
  { name: 'Gemini', url: 'https://gemini.google.com' }
];

/* ── helpers ─────────────────────────────────────────── */
function normalizeUrl(raw) {
  const t = raw.trim();
  if (!t) return START_PAGE_URL;
  if (/^https?:\/\//i.test(t)) return t;
  if (t.includes('.') && !t.includes(' ')) return `https://${t}`;
  return `https://www.google.com/search?hl=en&q=${encodeURIComponent(t)}`;
}

function displayUrl(url) {
  return url.startsWith('file://') ? '' : url;
}

const AUTO_OPEN_WORD_DOC_KEY = 'cb_auto_open_word_doc_v1';

function isAutoOpenWordDocEnabled() {
  try {
    return localStorage.getItem(AUTO_OPEN_WORD_DOC_KEY) !== 'false';
  } catch {
    return true;
  }
}

function openSavedWordDocTab(res) {
  if (!res?.html) return;
  const dataUrl = `data:text/html;charset=utf-8,${encodeURIComponent(res.html)}`;
  createTab(dataUrl, activePane);
  const created = tabs[tabs.length - 1];
  if (created) {
    created.customTitle = `📄 ${res.title || 'Saved Document'}`;
    renderTabs();
  }
}

function displayHostOrTitle(tab) {
  const prefix = tab.frozen ? '❄️ ' : '';
  if (tab.customTitle) return prefix + tab.customTitle;
  if (!tab.url || tab.url.startsWith('file://')) return tab.frozen ? '❄️ Home' : '';
  if (tab.url.startsWith('data:')) return prefix + (tab.title || 'Saved Document');
  try {
    return prefix + new URL(tab.url).hostname.replace(/^www\./, '');
  } catch {
    return prefix + tab.url;
  }
}

let cachedHistory = null;
let cachedDailyLinks = null;

function readDailyLinks() {
  if (cachedDailyLinks) return cachedDailyLinks;
  try {
    const v = localStorage.getItem(DAILY_LINKS_KEY);
    cachedDailyLinks = v ? JSON.parse(v) : DEFAULT_LINKS;
    return cachedDailyLinks;
  } catch {
    return DEFAULT_LINKS;
  }
}

function readHistory() {
  if (cachedHistory) return cachedHistory;
  try {
    cachedHistory = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    return cachedHistory;
  } catch {
    return [];
  }
}

let historySaveTimer = null;
let renderTabsRaf = null;

function scheduleRenderTabs() {
  if (renderTabsRaf !== null) return;
  renderTabsRaf = requestAnimationFrame(() => {
    renderTabsRaf = null;
    if (document.activeElement !== activeUrlInput) renderTabs();
  });
}

function saveVisitedPage(tab) {
  if (!/^https?:\/\//i.test(tab.url)) return;
  let host = '';
  try { host = new URL(tab.url).hostname; } catch { return; }
  const nextTitle = tab.title || host;
  const current = readHistory();
  if (current[0]?.url === tab.url && current[0]?.title === nextTitle) return;
  const history = current.filter(item => item.url !== tab.url);
  history.unshift({ title: nextTitle, url: tab.url, visitedAt: Date.now() });
  cachedHistory = history.slice(0, 100);
  clearTimeout(historySaveTimer);
  historySaveTimer = setTimeout(() => {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(cachedHistory)); } catch {}
  }, 800);
}

const POPULAR_SITES = [
  { title: 'Google', url: 'https://www.google.com' },
  { title: 'YouTube', url: 'https://www.youtube.com' },
  { title: 'GitHub', url: 'https://github.com' },
  { title: 'Facebook', url: 'https://www.facebook.com' },
  { title: 'Instagram', url: 'https://www.instagram.com' },
  { title: 'ChatGPT', url: 'https://chatgpt.com' },
  { title: 'Gmail', url: 'https://mail.google.com' },
  { title: 'Google Drive', url: 'https://drive.google.com' },
  { title: 'LinkedIn', url: 'https://www.linkedin.com' },
  { title: 'Reddit', url: 'https://www.reddit.com' },
  { title: 'Wikipedia', url: 'https://www.wikipedia.org' },
  { title: 'X', url: 'https://x.com' }
];

function makeSuggestions(value) {
  const query = value.trim().toLowerCase();
  if (!query) return [];
  const dailySites = readDailyLinks().map(item => ({ title: item.name, url: item.url }));
  const sites = [...dailySites, ...readHistory(), ...POPULAR_SITES];
  const seen = new Set();
  const matches = [];

  for (const item of sites) {
    let host = '';
    try { host = new URL(item.url).hostname; } catch { continue; }
    const key = host.toLowerCase();
    if (seen.has(key)) continue;
    if (![item.title, item.url, host].some(text => text?.toLowerCase().includes(query))) continue;
    seen.add(key);
    matches.push({ title: item.title || host, detail: host, url: item.url, type: 'website' });
    if (matches.length === 5) break;
  }

  if (!/\s/.test(value.trim()) && (value.includes('.') || /^https?:\/\//i.test(value.trim()))) {
    const url = normalizeUrl(value);
    let host = '';
    try { host = new URL(url).hostname; } catch {}
    if (host && !seen.has(host.toLowerCase())) {
      matches.push({ title: host, detail: 'Open website', url, type: 'website' });
    }
  }

  matches.push({
    title: `Search Google for “${value.trim()}”`,
    detail: 'Search',
    url: `https://www.google.com/search?hl=en&q=${encodeURIComponent(value.trim())}`,
    type: 'search'
  });

  return matches;
}

function hideSuggestions() {
  urlSuggestions.hidden = true;
  if (activeUrlInput) activeUrlInput.setAttribute('aria-expanded', 'false');
  selectedSuggestionIndex = -1;
}

document.addEventListener('pointerdown', e => {
  if (!urlSuggestions.hidden && !e.target.closest('#url-suggestions') && !e.target.closest('.compact-tab.active')) {
    hideSuggestions();
    activeUrlInput?.blur();
  }
});

function positionSuggestions() {
  if (!activeUrlInput) return;
  const rect = activeUrlInput.closest('.compact-tab.active')?.getBoundingClientRect() || activeUrlInput.getBoundingClientRect();
  urlSuggestions.style.top = (rect.bottom + 6) + 'px';
  urlSuggestions.style.left = Math.max(12, rect.left) + 'px';
  urlSuggestions.style.width = Math.max(320, Math.min(540, rect.width + 80)) + 'px';
}

function renderSuggestionOptions(items) {
  suggestionItems = items;
  urlSuggestions.replaceChildren();
  selectedSuggestionIndex = -1;

  if (!suggestionItems.length) {
    hideSuggestions();
    return;
  }

  suggestionItems.forEach((item, index) => {
    const option = document.createElement('button');
    option.type = 'button';
    option.className = 'url-suggestion';
    option.setAttribute('role', 'option');
    option.setAttribute('aria-selected', 'false');

    const title = document.createElement('span');
    title.className = 'url-suggestion-title';
    title.textContent = item.title;

    const detail = document.createElement('span');
    detail.className = 'url-suggestion-detail';
    detail.textContent = item.detail;

    option.append(title, detail);
    option.addEventListener('pointerdown', event => event.preventDefault());
    option.addEventListener('click', () => chooseSuggestion(index));
    urlSuggestions.appendChild(option);
  });

  positionSuggestions();
  urlSuggestions.hidden = false;
  if (activeUrlInput) activeUrlInput.setAttribute('aria-expanded', 'true');
}

function renderSuggestions(fetchOnline = true) {
  if (!activeUrlInput) return;
  const query = activeUrlInput.value.trim();
  const requestId = ++suggestionRequestId;
  clearTimeout(suggestionTimer);
  renderSuggestionOptions(makeSuggestions(query));

  const looksLikeAddress = /^https?:\/\//i.test(query) || /^[^\s@]+\.[^\s@]+$/.test(query);
  if (!fetchOnline || query.length < 2 || looksLikeAddress || query.includes('@') || document.activeElement !== activeUrlInput) return;

  suggestionTimer = setTimeout(async () => {
    try {
      const predictions = await ipcRenderer.invoke('search-suggestions', query);
      if (!activeUrlInput || requestId !== suggestionRequestId || activeUrlInput.value.trim() !== query || urlSuggestions.hidden) return;
      const local = makeSuggestions(query);
      const sites = local.filter(item => item.type === 'website');
      const exactSearch = local.find(item => item.type === 'search');
      const online = predictions.map(text => ({
        title: text,
        detail: 'Google Search',
        url: `https://www.google.com/search?hl=en&q=${encodeURIComponent(text)}`,
        type: 'search'
      }));
      const seen = new Set();
      const combined = [...sites.slice(0, 4), ...online, exactSearch].filter(item => {
        if (!item) return false;
        const key = item.title.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      }).slice(0, 9);
      renderSuggestionOptions(combined);
    } catch {
      // Local history and saved-site suggestions remain available offline.
    }
  }, 100);
}

function chooseSuggestion(index) {
  const item = suggestionItems[index];
  if (!item) return;
  if (activeUrlInput) activeUrlInput.value = item.url;
  const tab = tabs.find(t => t.id === activeTabId);
  if (tab) tab.webview.loadURL(item.url);
  hideSuggestions();
}

function highlightSuggestion(index) {
  const options = [...urlSuggestions.querySelectorAll('.url-suggestion')];
  if (!options.length) return;
  selectedSuggestionIndex = (index + options.length) % options.length;
  options.forEach((option, optionIndex) => {
    const selected = optionIndex === selectedSuggestionIndex;
    option.setAttribute('aria-selected', String(selected));
    if (selected) option.scrollIntoView({ block: 'nearest' });
  });
}

/* ── favorites bar (synced with Daily Links) ───────────── */
function renderFavoritesBar() {
  if (!favoritesItemsEl) return;
  favoritesItemsEl.replaceChildren();
  const links = readDailyLinks();

  links.forEach(link => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'favorite-item';
    btn.title = link.url;

    const cleanHost = (() => {
      try { return new URL(link.url).hostname.replace(/^www\./, ''); } catch { return ''; }
    })();

    const icon = document.createElement('img');
    icon.className = 'favorite-favicon';
    icon.alt = '';
    icon.referrerPolicy = 'no-referrer';
    const sources = cleanHost
      ? [
          `https://www.google.com/s2/favicons?domain=${encodeURIComponent(cleanHost)}&sz=64`,
          `https://icons.duckduckgo.com/ip3/${encodeURIComponent(cleanHost)}.ico`
        ]
      : [];
    let srcIdx = 0;
    if (sources.length) {
      icon.src = sources[0];
      icon.addEventListener('error', () => {
        srcIdx += 1;
        if (srcIdx < sources.length) {
          icon.src = sources[srcIdx];
        } else {
          icon.hidden = true;
        }
      });
    } else {
      icon.hidden = true;
    }

    const label = document.createElement('span');
    label.className = 'favorite-label';
    label.textContent = link.name;

    btn.append(icon, label);
    btn.addEventListener('click', () => {
      const tab = tabs.find(t => t.id === activeTabId);
      if (tab) tab.webview.loadURL(link.url);
    });
    favoritesItemsEl.appendChild(btn);
  });
}

window.addEventListener('storage', (event) => {
  if (event.key === DAILY_LINKS_KEY) renderFavoritesBar();
});

/* ── tab creation ─────────────────────────────────────── */
function createTab(url = START_PAGE_URL, pane = activePane) {
  const id      = `tab-${nextId++}`;
  const webview = document.createElement('webview');
  webview.src   = url;
  webview.dataset.tabId = id;
  webview.setAttribute('allowpopups', '');
  webview.setAttribute('partition', 'persist:browser');
  webview.setAttribute('preload', WEBVIEW_PRELOAD_URL);
  webview.setAttribute('webpreferences', 'spellcheck=no,backgroundThrottling=yes');

  const targetPane = pane === 'right' ? paneRight : paneLeft;
  targetPane.appendChild(webview);

  const tab = {
    id, title: 'New Tab', customTitle: null, url, pane, webview, favicon: null,
    pendingHistoryDirection: null, animationTimer: null, swipeDisabled: false, zoomFactor: 1, frozen: false,
    sleeping: false, lastActiveAt: Date.now()
  };

  webview.addEventListener('focus', () => {
    hideSuggestions();
    closeActiveTabMenu();
    if (document.activeElement === activeUrlInput) activeUrlInput?.blur();
  });

  webview.addEventListener('dom-ready', () => {
    try { webview.setVisualZoomLevelLimits(1, 3); } catch {}
    if (tab.zoomFactor !== 1) {
      try { webview.setZoomFactor(tab.zoomFactor); } catch {}
    }
    webview.executeJavaScript(`
      if (!window.__cbZoomInstalled) {
        window.__cbZoomInstalled = true;
        var lastZoomAt = 0;
        window.addEventListener('wheel', function(e) {
          if (!e.ctrlKey && !e.metaKey) return;
          if (!e.deltaY) return;
          var now = Date.now();
          if (now - lastZoomAt < 60) return;
          lastZoomAt = now;
          console.info(e.deltaY < 0 ? '__CB_PINCH_ZOOM__:in' : '__CB_PINCH_ZOOM__:out');
        }, { passive: true });
      }
      if (!window.__cbSwipeInstalled) {
        window.__cbSwipeInstalled = true;
        var accX = 0, accTimer = null, lastSwipeAt = 0;
        function canScrollHoriz(el, dx) {
          while (el && el !== document.documentElement && el !== document.body) {
            var st = window.getComputedStyle(el);
            if ((st.overflowX === 'auto' || st.overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 2) {
              if (dx < 0 && el.scrollLeft > 0) return true;
              if (dx > 0 && el.scrollLeft + el.clientWidth < el.scrollWidth - 1) return true;
            }
            el = el.parentElement;
          }
          var doc = document.scrollingElement || document.documentElement;
          if (doc && doc.scrollWidth > doc.clientWidth + 2) {
            if (dx < 0 && doc.scrollLeft > 0) return true;
            if (dx > 0 && doc.scrollLeft + doc.clientWidth < doc.scrollWidth - 1) return true;
          }
          return false;
        }
        window.addEventListener('wheel', function(e) {
          // Vertical scrolling is the common path: leave it to Chromium without
          // walking the page DOM or scheduling gesture-reset timers.
          if (e.ctrlKey || e.metaKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY) * 1.6 || Math.abs(e.deltaX) < 6) {
            accX = 0;
            return;
          }
          var now = Date.now();
          if (now - lastSwipeAt < 650) return;
          accX += e.deltaX;
          clearTimeout(accTimer);
          accTimer = setTimeout(function() { accX = 0; }, 160);
          if (Math.abs(accX) >= 95) {
            lastSwipeAt = now;
            var dir = accX < 0 ? 'back' : 'forward';
            accX = 0;
            console.info('__CB_SWIPE__:' + dir);
          }
        }, { passive: true });
      }
    `).catch(() => {});
  });

  webview.addEventListener('console-message', (e) => {
    if (typeof e.message === 'string' && e.message.startsWith('__CB_DAILY_LINKS__:')) {
      try {
        const json = e.message.slice('__CB_DAILY_LINKS__:'.length);
        JSON.parse(json);
        localStorage.setItem(DAILY_LINKS_KEY, json);
        renderFavoritesBar();
      } catch {}
    } else if (e.message === '__CB_PINCH_ZOOM__:in' || e.message === '__CB_PINCH_ZOOM__:out') {
      setTabZoom(tab, tab.zoomFactor + (e.message.endsWith(':in') ? 0.1 : -0.1));
    } else if (e.message === '__CB_SWIPE__:back' || e.message === '__CB_SWIPE__:forward') {
      const now = Date.now();
      if (tab.swipeDisabled || now - lastSwipe < 600) return;
      lastSwipe = now;
      navigateHistory(tab, e.message.endsWith(':forward') ? 'forward' : 'back');
    } else if (typeof e.message === 'string' && e.message.startsWith('__CB_TYPE_SEARCH__:')) {
      const ch = e.message.slice('__CB_TYPE_SEARCH__:'.length);
      if (tab.id === activeTabId && activeUrlInput && !document.querySelector('dialog[open]')) {
        activeUrlInput.focus();
        activeUrlInput.value = (activeUrlInput.value || '') + ch;
        renderSuggestions(true);
      }
    }
  });

  webview.addEventListener('page-title-updated', (e) => {
    const nextTitle = e.title || 'New Tab';
    if (tab.title === nextTitle) return;
    tab.title = nextTitle;
    saveVisitedPage(tab);
    if (tab.id !== activeTabId || tab.customTitle) scheduleRenderTabs();
  });

  webview.addEventListener('page-favicon-updated', (e) => {
    const nextFavicon = e.favicons?.[0];
    if (!nextFavicon || tab.favicon === nextFavicon) return;
    tab.favicon = nextFavicon;
    scheduleRenderTabs();
  });

  webview.addEventListener('did-navigate', (e) => {
    tab.url = e.url;
    saveVisitedPage(tab);
    tab.favicon = null;
    scheduleRenderTabs();
    animateHistoryNavigation(tab);
  });

  webview.addEventListener('did-navigate-in-page', (e) => {
    const prevHost = displayHostOrTitle(tab);
    tab.url = e.url;
    animateHistoryNavigation(tab);
    if (tab.id === activeTabId && document.activeElement !== activeUrlInput) {
      if (displayHostOrTitle(tab) !== prevHost) {
        renderTabs();
      } else {
        activeUrlInput && (activeUrlInput.value = displayHostOrTitle(tab));
      }
    }
  });

  webview.addEventListener('media-started-playing', () => {
    tab.hasMedia = true;
    tab.mediaPlaying = true;
    musicTabId = tab.id;
    musicPaused = false;
    syncMusicButton();
  });

  webview.addEventListener('media-paused', () => {
    tab.mediaPlaying = false;
    if (musicTabId === tab.id) {
      musicPaused = true;
      syncMusicButton();
    }
  });

  webview.addEventListener('did-start-loading', () => {
    tab.loading = true;
    if (tab.id === activeTabId) syncLoadProgress(tab);
  });

  webview.addEventListener('did-stop-loading', () => {
    tab.loading = false;
    if (tab.id === activeTabId) syncLoadProgress(tab);
  });

  webview.addEventListener('found-in-page', (e) => {
    if (tab.id !== activeTabId || !findCountEl || !e.result) return;
    findCountEl.textContent = `${e.result.activeMatchOrdinal}/${e.result.matches}`;
  });

  webview.addEventListener('did-fail-load', (e) => {
    if (!e.isMainFrame || e.errorCode === -3 || tab.frozen) return;
    if (navigator.onLine && /^https?:\/\//i.test(tab.url)) {
      setTimeout(() => {
        if (!tab.frozen && tabs.includes(tab)) webview.reload();
      }, 1500);
    }
  });

  webview.addEventListener('new-window', (e) => {
    if (e.url && /^https?:\/\//i.test(e.url) && e.disposition !== 'new-window') {
      e.preventDefault();
      createTab(e.url, tab.pane);
    }
  });

  tabs.push(tab);
  activateTab(id);
}

/* ── activate tab ─────────────────────────────────────── */
function activateTab(id) {
  const tab = tabs.find(t => t.id === id);
  if (!tab) return;
  activeTabId = id;
  activePane  = tab.pane;
  lastActiveTabByPane[tab.pane] = id;
  paneLeft .classList.toggle('active-pane', activePane === 'left');
  paneRight.classList.toggle('active-pane', activePane === 'right');
  if (!splitMode) {
    paneLeft.classList.toggle('hidden', activePane !== 'left');
    paneRight.classList.toggle('hidden', activePane !== 'right');
  } else {
    paneLeft.classList.remove('hidden');
    paneRight.classList.remove('hidden');
  }

  const TAB_SLEEP_IDLE_MS = 5 * 60 * 1000;

  function sleepTab(tab) {
    if (!tab || tab.sleeping || tab.frozen) return;
    if (!tab.url || tab.url === 'about:blank' || tab.url.startsWith('file://')) return;
    tab.sleeping = true;
    try { tab.webview.src = 'about:blank'; } catch {}
    scheduleRenderTabs();
  }

  function wakeTab(tab) {
    if (!tab) return;
    tab.lastActiveAt = Date.now();
    if (!tab.sleeping) return;
    tab.sleeping = false;
    if (tab.url && tab.url !== 'about:blank') {
      try { tab.webview.loadURL(tab.url); } catch {}
    }
    scheduleRenderTabs();
  }

  setInterval(() => {
    const now = Date.now();
    tabs.forEach(t => {
      const isVisible = t.id === activeTabs.left || (splitMode && t.id === activeTabs.right);
      if (isVisible || t.sleeping || t.frozen) return;
      if (t.webview?.dataset?.playing === '1') return;
      if (now - (t.lastActiveAt || now) >= TAB_SLEEP_IDLE_MS) {
        sleepTab(t);
      }
    });
  }, 60 * 1000);

  tabs.forEach(t => {
    if (t.pane === tab.pane) {
      t.webview.classList.toggle('active', t.id === id);
    }
  });
  wakeTab(tab);

  scheduleRenderTabs();
  syncFloatingTabVisibility();
  syncLoadProgress(tab);
  const activeEl = compactStrip.querySelector('.compact-tab.active');
  if (activeEl) activeEl.scrollIntoView({ behavior: 'auto', inline: 'nearest', block: 'nearest' });
  if (tab.url.split('?')[0] === START_PAGE_URL) {
    requestAnimationFrame(() => {
      if (!document.querySelector('dialog[open]') && !floatingNote?.contains(document.activeElement)) {
        activeUrlInput?.focus();
      }
    });
  }
}

/* ── close tab ───────────────────────────────────────── */
function closeTab(id) {
  const tab = tabs.find(t => t.id === id);
  if (tab) closeTabs([tab], tab.pane);
}

function confirmFrizzWarning(message, actionLabel, onConfirm) {
  const dialog = document.getElementById('confirm-dialog');
  const msgEl = document.getElementById('confirm-dialog-message');
  const cancelBtn = document.getElementById('cancel-confirm-dialog');
  const acceptBtn = document.getElementById('accept-confirm-dialog');
  if (!dialog || !msgEl || !cancelBtn || !acceptBtn) {
    onConfirm();
    return;
  }
  msgEl.textContent = message;
  acceptBtn.textContent = actionLabel;
  const cleanup = () => {
    cancelBtn.removeEventListener('click', onCancel);
    acceptBtn.removeEventListener('click', onAccept);
  };
  const onCancel = () => { cleanup(); dialog.close(); };
  const onAccept = () => { cleanup(); dialog.close(); onConfirm(); };
  cancelBtn.addEventListener('click', onCancel);
  acceptBtn.addEventListener('click', onAccept);
  if (!dialog.open) dialog.showModal();
}

function reloadTabSafe(tab) {
  if (!tab) return;
  if (tab.frozen) {
    confirmFrizzWarning('This tab is frizzed. Reloading may lose unsaved work. Continue?', 'Reload', () => {
      tab.webview.reload();
    });
    return;
  }
  tab.webview.reload();
}

function closeTabs(tabsToClose, fallbackPane = activePane, bypassFrizzCheck = false) {
  if (!tabsToClose.length) return;
  if (!bypassFrizzCheck && tabsToClose.some(tab => tab.frozen)) {
    const count = tabsToClose.filter(tab => tab.frozen).length;
    const msg = count === 1
      ? 'This tab is frizzed. Are you sure you want to close it?'
      : `${count} frizzed tabs are included. Are you sure you want to close them?`;
    confirmFrizzWarning(msg, 'Close', () => closeTabs(tabsToClose, fallbackPane, true));
    return;
  }
  const closingIds = new Set(tabsToClose.map(tab => tab.id));
  const activeTabWasClosed = closingIds.has(activeTabId);

  tabsToClose.forEach(tab => tab.webview.remove());
  tabs = tabs.filter(tab => !closingIds.has(tab.id));
  if (musicTabId && closingIds.has(musicTabId)) {
    const otherPlaying = tabs.find(t => t.mediaPlaying);
    musicTabId = otherPlaying ? otherPlaying.id : null;
    musicPaused = false;
    syncMusicButton();
  }

  if (!tabs.length) {
    activeTabId = null;
    createTab(START_PAGE_URL, fallbackPane);
    return;
  }

  if (activeTabWasClosed) {
    const replacement = tabs.find(tab => tab.pane === fallbackPane) || tabs[0];
    activateTab(replacement.id);
  } else {
    renderTabs();
  }
}

let activeTabMenuClose = null;

function closeActiveTabMenu() {
  if (activeTabMenuClose) {
    activeTabMenuClose();
  } else {
    document.querySelector('.tab-context-menu')?.remove();
  }
}

function showTabMenu(event, tab, startRename) {
  closeActiveTabMenu();
  const menu = document.createElement('div');
  menu.className = 'tab-context-menu';
  menu.setAttribute('role', 'menu');

  function addItem(label, action, disabled = false, danger = false) {
    const item = document.createElement('button');
    item.className = 'tab-context-menu-item' + (danger ? ' danger' : '');
    item.type = 'button';
    item.textContent = label;
    item.setAttribute('role', 'menuitem');
    item.disabled = disabled;
    item.addEventListener('click', () => {
      closeMenu();
      action();
    });
    menu.appendChild(item);
  }

  function addSeparator() {
    const separator = document.createElement('div');
    separator.className = 'tab-context-menu-separator';
    menu.appendChild(separator);
  }

  function closeMenu() {
    if (activeTabMenuClose === closeMenu) activeTabMenuClose = null;
    menu.remove();
    document.removeEventListener('pointerdown', onOutsidePointerDown, true);
    document.removeEventListener('keydown', onMenuKeyDown);
    window.removeEventListener('blur', closeMenu);
  }

  function onOutsidePointerDown(pointerEvent) {
    if (!menu.contains(pointerEvent.target)) closeMenu();
  }

  function onMenuKeyDown(keyEvent) {
    if (keyEvent.key === 'Escape') closeMenu();
  }

  const paneTabs = tabs.filter(item => item.pane === tab.pane);
  const tabIndex = paneTabs.findIndex(item => item.id === tab.id);

  const isWebPage = /^https?:\/\//i.test(tab.url);
  addItem('Rename tab', startRename);
  addItem('Add to home screen', () => {
    addLinkToHomeScreen({
      name: (tab.customTitle || tab.title || displayHostOrTitle(tab) || 'Saved Link').trim(),
      url: tab.url,
      icon: tab.favicon || ''
    });
  }, !isWebPage);
  addItem('Save page as Word (.doc)', async () => {
    try {
      const data = await tab.webview.executeJavaScript(
        "({ title: document.title || '', url: location.href || '', text: (document.body && document.body.innerText) || document.documentElement.innerText || '' })"
      );
      const res = await ipcRenderer.invoke('save-word-doc', data);
      if (res?.saved && isAutoOpenWordDocEnabled()) {
        openSavedWordDocTab(res);
      }
    } catch {}
  }, !isWebPage);
  addItem(
    isAutoOpenWordDocEnabled() ? '✓ Auto-open saved Word doc' : 'Auto-open saved Word doc',
    () => {
      try {
        localStorage.setItem(AUTO_OPEN_WORD_DOC_KEY, String(!isAutoOpenWordDocEnabled()));
      } catch {}
    }
  );
  addItem(tab.swipeDisabled ? 'Enable swipe for this tab' : 'Disable swipe for this tab', () => {
    tab.swipeDisabled = !tab.swipeDisabled;
  });
  addItem(tab.frozen ? 'Unfrizz tab' : 'Frizz tab', () => {
    tab.frozen = !tab.frozen;
    renderTabs();
  });
  addItem('Reset Google Login', async () => {
    try {
      await ipcRenderer.invoke('clear-google-auth');
      showVoiceToast('Google login reset — opening Sign In');
      tab.webview.loadURL('https://accounts.google.com/ServiceLogin');
    } catch {}
  });
  addSeparator();
  addItem(`Zoom in (${Math.round(tab.zoomFactor * 100)}%)`, () => setTabZoom(tab, tab.zoomFactor + 0.1), tab.zoomFactor >= 2.5);
  addItem('Zoom out', () => setTabZoom(tab, tab.zoomFactor - 0.1), tab.zoomFactor <= 0.5);
  addItem('Reset zoom', () => setTabZoom(tab, 1), tab.zoomFactor === 1);
  addSeparator();
  addItem('Close tab', () => closeTab(tab.id));
  addSeparator();

  if (splitMode) {
    addItem('Close split view', () => setSplitMode(false));
  } else {
    addItem('Open in split view', () => {
      const otherPane = tab.pane === 'left' ? 'right' : 'left';
      setSplitMode(true, false);
      createTab(tab.url, otherPane);
    });
  }

  addSeparator();
  addItem('Close tabs to the left', () => {
    closeTabs(paneTabs.slice(0, tabIndex), tab.pane);
  }, tabIndex === 0);
  addItem('Close tabs to the right', () => {
    closeTabs(paneTabs.slice(tabIndex + 1), tab.pane);
  }, tabIndex === paneTabs.length - 1);
  addSeparator();
  addItem('Close all tabs', () => closeTabs([...tabs], tab.pane), false, true);

  menu.style.left = '0px';
  menu.style.top = '0px';
  document.body.appendChild(menu);

  const left = Math.max(8, Math.min(event.clientX, window.innerWidth - menu.offsetWidth - 8));
  const top = Math.max(8, Math.min(event.clientY, window.innerHeight - menu.offsetHeight - 8));
  menu.style.left = left + 'px';
  menu.style.top = top + 'px';

  activeTabMenuClose = closeMenu;
  document.addEventListener('pointerdown', onOutsidePointerDown, true);
  document.addEventListener('keydown', onMenuKeyDown);
  window.addEventListener('blur', closeMenu);
  menu.querySelector('button:not(:disabled)')?.focus();
}

/* ── render Safari-style compact tab strip ──────────────── */
function renderTabs() {
  const prevScrollLeft = compactStrip.scrollLeft;
  const fragment = document.createDocumentFragment();
  activeUrlInput = null;

  tabs.forEach(tab => {
    const isActive = tab.id === activeTabId;
    const el = document.createElement('div');
    el.className = `compact-tab ${isActive ? 'active' : ''}`;
    el.dataset.tabId = tab.id;
    el.title = 'Right-click for tab options; double-click to rename';

    const leadingControl = document.createElement('span');
    leadingControl.className = 'tab-leading-control';

    const favicon = document.createElement('img');
    favicon.className = 'tab-favicon';
    favicon.alt = '';
    favicon.hidden = !tab.favicon;
    if (tab.favicon) favicon.src = tab.favicon;

    const fallbackIcon = document.createElement('span');
    fallbackIcon.className = 'tab-favicon-fallback';
    fallbackIcon.textContent = isActive ? '🔍' : '🌐';
    fallbackIcon.hidden = Boolean(tab.favicon);

    const closeBtn = document.createElement('button');
    closeBtn.className = 'tab-close';
    closeBtn.type = 'button';
    closeBtn.textContent = '×';
    closeBtn.title = 'Close tab';
    closeBtn.setAttribute('aria-label', 'Close tab');
    closeBtn.addEventListener('click', e => { e.stopPropagation(); closeTab(tab.id); });

    favicon.addEventListener('error', () => {
      favicon.hidden = true;
      fallbackIcon.hidden = false;
    }, { once: true });

    leadingControl.append(favicon, fallbackIcon, closeBtn);
    el.appendChild(leadingControl);

    if (isActive) {
      const form = document.createElement('form');
      form.className = 'compact-url-form';

      const inp = document.createElement('input');
      inp.id = 'url-input';
      inp.type = 'text';
      inp.autocomplete = 'off';
      inp.placeholder = 'Search or enter website name';
      inp.value = displayHostOrTitle(tab);
      inp.setAttribute('role', 'combobox');
      inp.setAttribute('aria-autocomplete', 'list');
      inp.setAttribute('aria-controls', 'url-suggestions');
      inp.setAttribute('aria-expanded', 'false');

      let selectAllOnMouseUp = false;

      inp.addEventListener('focus', () => {
        inp.value = displayUrl(tab.url);
        inp.select();
        selectAllOnMouseUp = Boolean(inp.value);
        el.classList.add('editing');
        renderSuggestions(false);
      });

      inp.addEventListener('mouseup', (e) => {
        if (selectAllOnMouseUp) {
          e.preventDefault();
          inp.select();
          selectAllOnMouseUp = false;
        }
      });

      inp.addEventListener('click', () => {
        if (inp.value && inp.selectionStart === inp.selectionEnd) inp.select();
      });

      inp.addEventListener('input', () => renderSuggestions(true));

      inp.addEventListener('blur', () => {
        setTimeout(() => {
          hideSuggestions();
          el.classList.remove('editing');
          inp.value = displayHostOrTitle(tab);
        }, 120);
      });

      el.addEventListener('click', (e) => {
        if (!e.target.closest('.tab-close')) inp.focus();
      });

      inp.addEventListener('keydown', event => {
        if (event.key === 'ArrowDown' && !urlSuggestions.hidden) {
          event.preventDefault();
          highlightSuggestion(selectedSuggestionIndex + 1);
        } else if (event.key === 'ArrowUp' && !urlSuggestions.hidden) {
          event.preventDefault();
          highlightSuggestion(selectedSuggestionIndex < 0 ? suggestionItems.length - 1 : selectedSuggestionIndex - 1);
        } else if (event.key === 'Escape') {
          hideSuggestions();
          inp.blur();
        }
      });

      form.addEventListener('submit', e => {
        e.preventDefault();
        if (selectedSuggestionIndex >= 0) {
          chooseSuggestion(selectedSuggestionIndex);
        } else {
          hideSuggestions();
          tab.webview.loadURL(normalizeUrl(inp.value));
          inp.blur();
        }
      });

      form.appendChild(inp);
      el.appendChild(form);
      activeUrlInput = inp;
    } else {
      const titleSpan = document.createElement('span');
      titleSpan.className = 'tab-title';
      titleSpan.textContent = tab.customTitle || tab.title;

      function startRename() {
        const inp = document.createElement('input');
        inp.className = 'tab-rename-input';
        inp.value = tab.customTitle || tab.title;
        function commit() {
          tab.customTitle = inp.value.trim() || null;
          renderTabs();
        }
        inp.addEventListener('blur', commit);
        inp.addEventListener('keydown', ev => {
          if (ev.key === 'Enter') commit();
          if (ev.key === 'Escape') renderTabs();
        });
        el.replaceChild(inp, titleSpan);
        inp.focus();
        inp.select();
      }

      titleSpan.addEventListener('dblclick', e => { e.stopPropagation(); startRename(); });
      el.appendChild(titleSpan);
      el.addEventListener('click', () => activateTab(tab.id));
    }

    el.addEventListener('contextmenu', e => {
      e.preventDefault();
      showTabMenu(e, tab, () => {
        renamingTabId = tab.id;
        renameTabInput.value = tab.customTitle || tab.title || '';
        if (!renameTabDialog.open) renameTabDialog.showModal();
        renameTabInput.focus();
        renameTabInput.select();
      });
    });

    fragment.appendChild(el);
  });
  compactStrip.replaceChildren(fragment);
  compactStrip.scrollLeft = prevScrollLeft;
}

/* ── nav & utility buttons ──────────────────────────────── */
function navigateHistory(tab, direction) {
  if (!tab) return;
  const canNavigate = direction === 'back' ? tab.webview.canGoBack() : tab.webview.canGoForward();
  if (!canNavigate) return;
  tab.pendingHistoryDirection = direction;
  if (direction === 'back') tab.webview.goBack();
  else tab.webview.goForward();
}

function animateHistoryNavigation(tab) {
  const direction = tab.pendingHistoryDirection;
  if (!direction) return;
  tab.pendingHistoryDirection = null;
  clearTimeout(tab.animationTimer);
  tab.webview.classList.remove('navigate-back', 'navigate-forward');
  void tab.webview.offsetWidth;
  const className = direction === 'back' ? 'navigate-back' : 'navigate-forward';
  tab.webview.classList.add(className);
  tab.animationTimer = setTimeout(() => tab.webview.classList.remove(className), 240);
}

function goBack() {
  navigateHistory(tabs.find(tab => tab.id === activeTabId), 'back');
}

function goForward() {
  navigateHistory(tabs.find(tab => tab.id === activeTabId), 'forward');
}

btnBack?.addEventListener('click', goBack);
btnForward?.addEventListener('click', goForward);
btnReload.addEventListener('click', () => { const t = tabs.find(t => t.id === activeTabId); if (t) reloadTabSafe(t); });
btnMusic?.addEventListener('click', async () => {
  const target = tabs.find(t => t.id === musicTabId) || tabs.find(t => t.id === activeTabId);
  if (!target) return;
  const shouldPause = !musicPaused;
  try {
    await target.webview.executeJavaScript(`
      (function(pause) {
        var els = document.querySelectorAll('audio, video');
        for (var i = 0; i < els.length; i++) {
          try {
            if (pause) {
              if (!els[i].paused) { els[i].dataset.cbPaused = '1'; els[i].pause(); }
            } else {
              if (els[i].dataset.cbPaused === '1' || els[i].paused) { delete els[i].dataset.cbPaused; els[i].play(); }
            }
          } catch (e) {}
        }
      })(${shouldPause})
    `);
    musicPaused = shouldPause;
    syncMusicButton();
  } catch {}
});
btnHome.addEventListener('click', () => { const t = tabs.find(t => t.id === activeTabId); if (t) t.webview.loadURL(START_PAGE_URL); });
btnFavoritesHome?.addEventListener('click', () => { const t = tabs.find(t => t.id === activeTabId); if (t) t.webview.loadURL(START_PAGE_URL); });
btnNewTab?.addEventListener('click', () => createTab(START_PAGE_URL, activePane));
btnSplit?.addEventListener('click', () => setSplitMode(!splitMode));

const FLOATING_NOTE_KEY = 'cb_floating_note_v1';
if (floatingNoteText) {
  try { floatingNoteText.value = localStorage.getItem(FLOATING_NOTE_KEY) || ''; } catch {}
  floatingNoteText.addEventListener('input', () => {
    try { localStorage.setItem(FLOATING_NOTE_KEY, floatingNoteText.value); } catch {}
  });
}

function toggleFloatingNote(forceOpen) {
  if (!floatingNote) return;
  const show = typeof forceOpen === 'boolean' ? forceOpen : floatingNote.hidden;
  floatingNote.hidden = !show;
  btnNote?.classList.toggle('active', show);
  if (show) floatingNoteText?.focus();
}

btnNote?.addEventListener('click', () => toggleFloatingNote());
btnClearNote?.addEventListener('click', () => {
  if (!floatingNoteText) return;
  floatingNoteText.value = '';
  try { localStorage.setItem(FLOATING_NOTE_KEY, ''); } catch {}
  floatingNoteText.focus();
});
btnCloseNote?.addEventListener('click', () => toggleFloatingNote(false));

if (floatingNote && floatingNoteHeader) {
  let dragging = false;
  let offsetX = 0;
  let offsetY = 0;
  floatingNoteHeader.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    dragging = true;
    const rect = floatingNote.getBoundingClientRect();
    offsetX = e.clientX - rect.left;
    offsetY = e.clientY - rect.top;
    floatingNoteHeader.setPointerCapture(e.pointerId);
  });
  floatingNoteHeader.addEventListener('pointermove', e => {
    if (!dragging) return;
    const left = Math.max(8, Math.min(window.innerWidth - floatingNote.offsetWidth - 8, e.clientX - offsetX));
    const top = Math.max(56, Math.min(window.innerHeight - floatingNote.offsetHeight - 8, e.clientY - offsetY));
    floatingNote.style.left = left + 'px';
    floatingNote.style.top = top + 'px';
    floatingNote.style.right = 'auto';
    floatingNote.style.bottom = 'auto';
  });
  floatingNoteHeader.addEventListener('pointerup', () => { dragging = false; });
}

const TODO_LIST_KEY = 'cb_todo_list_v1';
const btnTodo = document.getElementById('btn-todo');
const floatingTodo = document.getElementById('floating-todo');
const floatingTodoHeader = document.getElementById('floating-todo-header');
const btnClearTodo = document.getElementById('btn-clear-todo');
const btnCloseTodo = document.getElementById('btn-close-todo');
const todoForm = document.getElementById('todo-form');
const todoInput = document.getElementById('todo-input');
const todoListEl = document.getElementById('todo-list');

let todoItems = (() => {
  try {
    const parsed = JSON.parse(localStorage.getItem(TODO_LIST_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
})();

function saveTodoItems() {
  try { localStorage.setItem(TODO_LIST_KEY, JSON.stringify(todoItems)); } catch {}
}

function renderTodoList() {
  if (!todoListEl) return;
  todoListEl.replaceChildren();
  todoItems.forEach((item, index) => {
    const li = document.createElement('li');
    li.className = 'todo-item' + (item.done ? ' done' : '');

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = Boolean(item.done);
    cb.addEventListener('change', () => {
      todoItems[index].done = cb.checked;
      saveTodoItems();
      renderTodoList();
    });

    const span = document.createElement('span');
    span.className = 'todo-text';
    span.textContent = item.text;

    const searchBtn = document.createElement('button');
    searchBtn.type = 'button';
    searchBtn.className = 'todo-action-btn';
    searchBtn.textContent = '🔍';
    searchBtn.title = 'Search in new tab';
    searchBtn.addEventListener('click', () => {
      createTab(normalizeUrl(item.text), activePane);
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'todo-action-btn';
    delBtn.textContent = '×';
    delBtn.title = 'Delete';
    delBtn.addEventListener('click', () => {
      todoItems.splice(index, 1);
      saveTodoItems();
      renderTodoList();
    });

    li.append(cb, span, searchBtn, delBtn);
    todoListEl.appendChild(li);
  });
}

function toggleFloatingTodo(forceOpen) {
  if (!floatingTodo) return;
  const show = typeof forceOpen === 'boolean' ? forceOpen : floatingTodo.hidden;
  floatingTodo.hidden = !show;
  btnTodo?.classList.toggle('active', show);
  if (show) todoInput?.focus();
}

renderTodoList();
btnTodo?.addEventListener('click', () => toggleFloatingTodo());
btnCloseTodo?.addEventListener('click', () => toggleFloatingTodo(false));
btnClearTodo?.addEventListener('click', () => {
  const hasDone = todoItems.some(item => item.done);
  todoItems = hasDone ? todoItems.filter(item => !item.done) : [];
  saveTodoItems();
  renderTodoList();
});

todoForm?.addEventListener('submit', e => {
  e.preventDefault();
  const text = todoInput?.value.trim();
  if (!text) return;
  todoItems.unshift({ id: Date.now(), text, done: false });
  saveTodoItems();
  renderTodoList();
  todoInput.value = '';
  todoInput.focus();
});

if (floatingTodo && floatingTodoHeader) {
  let dragging = false;
  let offsetX = 0;
  let offsetY = 0;
  floatingTodoHeader.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    dragging = true;
    const rect = floatingTodo.getBoundingClientRect();
    offsetX = e.clientX - rect.left;
    offsetY = e.clientY - rect.top;
    floatingTodoHeader.setPointerCapture(e.pointerId);
  });
  floatingTodoHeader.addEventListener('pointermove', e => {
    if (!dragging) return;
    const left = Math.max(8, Math.min(window.innerWidth - floatingTodo.offsetWidth - 8, e.clientX - offsetX));
    const top = Math.max(56, Math.min(window.innerHeight - floatingTodo.offsetHeight - 8, e.clientY - offsetY));
    floatingTodo.style.left = left + 'px';
    floatingTodo.style.top = top + 'px';
    floatingTodo.style.right = 'auto';
    floatingTodo.style.bottom = 'auto';
  });
  floatingTodoHeader.addEventListener('pointerup', () => { dragging = false; });
}

const GEMINI_KEY_STORAGE = 'cb_gemini_api_key_v1';
const btnVoice = document.getElementById('btn-voice');
const voiceToast = document.getElementById('voice-toast');
const geminiKeyDialog = document.getElementById('gemini-key-dialog');
const geminiKeyForm = document.getElementById('gemini-key-form');
const geminiKeyInput = document.getElementById('gemini-key-input');
const cancelGeminiKey = document.getElementById('cancel-gemini-key');

let mediaRecorder = null;
let voiceStream = null;
let voiceChunks = [];
let voiceListening = false;
let voiceChunkTimer = null;
let voiceToastTimer = null;
let voiceTargetWasUrl = false;
let voiceTranscribeQueue = Promise.resolve();

function getGeminiApiKey() {
  try { return (localStorage.getItem(GEMINI_KEY_STORAGE) || '').trim(); } catch { return ''; }
}

function showGeminiKeyDialog() {
  if (!geminiKeyDialog) return;
  if (geminiKeyInput) geminiKeyInput.value = getGeminiApiKey();
  if (!geminiKeyDialog.open) geminiKeyDialog.showModal();
  geminiKeyInput?.focus();
}

cancelGeminiKey?.addEventListener('click', () => {
  geminiKeyDialog?.close();
});

geminiKeyForm?.addEventListener('submit', event => {
  event.preventDefault();
  const key = geminiKeyInput?.value.trim() || '';
  if (!key) return;
  try { localStorage.setItem(GEMINI_KEY_STORAGE, key); } catch {}
  geminiKeyDialog?.close();
  showVoiceToast('Gemini key saved — click 🎤 to speak');
});

function showVoiceToast(message, duration = 3500) {
  if (!voiceToast) return;
  voiceToast.textContent = message;
  voiceToast.hidden = false;
  clearTimeout(voiceToastTimer);
  voiceToastTimer = setTimeout(() => {
    voiceToast.hidden = true;
  }, duration);
}

async function insertTextIntoActiveTab(text) {
  if (!text) return false;
  if (voiceTargetWasUrl && activeUrlInput) {
    activeUrlInput.focus();
    const start = typeof activeUrlInput.selectionStart === 'number' ? activeUrlInput.selectionStart : activeUrlInput.value.length;
    const end = typeof activeUrlInput.selectionEnd === 'number' ? activeUrlInput.selectionEnd : activeUrlInput.value.length;
    activeUrlInput.value = activeUrlInput.value.slice(0, start) + text + activeUrlInput.value.slice(end);
    if (typeof activeUrlInput.setSelectionRange === 'function') {
      activeUrlInput.setSelectionRange(start + text.length, start + text.length);
    }
    activeUrlInput.scrollLeft = activeUrlInput.scrollWidth;
    renderSuggestions(true);
    return true;
  }
  const tab = tabs.find(t => t.id === activeTabId);
  if (!tab) return false;
  try { tab.webview.focus(); } catch {}
  try {
    return await tab.webview.executeJavaScript(`(function(text) {
      function isVisible(node) {
        if (!node || !node.getClientRects) return false;
        var rects = node.getClientRects();
        if (!rects || !rects.length) return false;
        var style = window.getComputedStyle(node);
        return style.visibility !== 'hidden' && style.display !== 'none';
      }
      function isEditable(node) {
        if (!node || node.disabled || node.readOnly) return false;
        if (node.isContentEditable) return true;
        var tag = node.tagName;
        if (tag === 'TEXTAREA') return true;
        if (tag === 'INPUT') {
          var t = (node.type || 'text').toLowerCase();
          return ['text', 'search', 'url', 'email', 'tel', ''].includes(t);
        }
        return false;
      }
      function getDeepActive(root) {
        var el = root.activeElement;
        while (el && el.shadowRoot && el.shadowRoot.activeElement) {
          el = el.shadowRoot.activeElement;
        }
        return el;
      }
      var el = getDeepActive(document);
      if (!isEditable(el)) {
        var candidates = document.querySelectorAll('#prompt-textarea, input[name="search_query"], input[name="q"], textarea, [contenteditable="true"], input[type="search"], input[type="text"], input:not([type])');
        el = null;
        for (var i = 0; i < candidates.length; i++) {
          if (isEditable(candidates[i]) && isVisible(candidates[i])) {
            el = candidates[i];
            break;
          }
        }
      }
      if (!el) return false;
      el.focus();
      if (el.isContentEditable) {
        document.execCommand('insertText', false, text);
        el.dispatchEvent(new InputEvent('input', { bubbles: true, data: text, inputType: 'insertText' }));
        return true;
      }
      if ('value' in el) {
        var start = typeof el.selectionStart === 'number' ? el.selectionStart : el.value.length;
        var end = typeof el.selectionEnd === 'number' ? el.selectionEnd : el.value.length;
        var nextVal = el.value.slice(0, start) + text + el.value.slice(end);
        var proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        var setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
        if (setter) setter.call(el, nextVal);
        else el.value = nextVal;
        if (typeof el.setSelectionRange === 'function') {
          el.setSelectionRange(start + text.length, start + text.length);
        }
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
      }
      return false;
    })(${JSON.stringify(text)})`);
  } catch {
    return false;
  }
}

function cleanupVoiceStream() {
  clearTimeout(voiceChunkTimer);
  voiceChunkTimer = null;
  if (voiceStream) {
    voiceStream.getTracks().forEach(t => t.stop());
    voiceStream = null;
  }
  mediaRecorder = null;
  voiceListening = false;
  btnVoice?.classList.remove('listening');
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = String(reader.result || '');
      const comma = dataUrl.indexOf(',');
      resolve(comma >= 0 ? dataUrl.slice(comma + 1) : '');
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function enqueueVoiceChunk(blob, apiKey, mimeType) {
  if (!blob || blob.size < 1200) return;
  voiceTranscribeQueue = voiceTranscribeQueue.then(async () => {
    try {
      const audioBase64 = await blobToBase64(blob);
      const res = await ipcRenderer.invoke('gemini-transcribe', {
        apiKey,
        audioBase64,
        mimeType
      });
      if (!res?.ok) {
        showVoiceToast(`Gemini error: ${res?.error || 'Check API key'}`, 4500);
        return;
      }
      const spoken = (res.text || '').trim();
      if (!spoken) return;
      const ok = await insertTextIntoActiveTab(spoken + ' ');
      if (voiceListening) {
        showVoiceToast(ok ? `Listening: "${spoken}"` : 'Select a text box on the page first', 4000);
      } else {
        showVoiceToast(ok ? `Typed: "${spoken}"` : 'Select a text box on the page first');
      }
    } catch {}
  });
}

let voiceAudioCtx = null;
let voiceVadTimer = null;

function stopVoiceVad() {
  clearInterval(voiceVadTimer);
  voiceVadTimer = null;
  if (voiceAudioCtx) {
    try { voiceAudioCtx.close(); } catch {}
    voiceAudioCtx = null;
  }
}

function startNextVoiceChunk(apiKey, mimeType) {
  if (!voiceListening || !voiceStream) return;
  const chunks = [];
  const rec = new MediaRecorder(voiceStream, { mimeType });
  mediaRecorder = rec;
  let spokeInChunk = false;
  let lastSpeechAt = Date.now();
  const startedAt = Date.now();

  let analyser = null;
  let dataArr = null;
  try {
    if (!voiceAudioCtx) voiceAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const src = voiceAudioCtx.createMediaStreamSource(voiceStream);
    analyser = voiceAudioCtx.createAnalyser();
    analyser.fftSize = 512;
    src.connect(analyser);
    dataArr = new Uint8Array(analyser.fftSize);
  } catch {}

  rec.ondataavailable = e => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };
  rec.onstop = () => {
    clearInterval(voiceVadTimer);
    voiceVadTimer = null;
    const blob = new Blob(chunks, { type: rec.mimeType || mimeType });
    if (spokeInChunk || !voiceListening) {
      enqueueVoiceChunk(blob, apiKey, rec.mimeType || mimeType);
    }
    if (voiceListening && voiceStream) {
      startNextVoiceChunk(apiKey, mimeType);
    }
  };
  rec.start();

  clearInterval(voiceVadTimer);
  voiceVadTimer = setInterval(() => {
    if (rec.state !== 'recording') return;
    const now = Date.now();
    if (analyser && dataArr) {
      analyser.getByteTimeDomainData(dataArr);
      let sum = 0;
      for (let i = 0; i < dataArr.length; i++) {
        const v = (dataArr[i] - 128) / 128;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / dataArr.length);
      if (rms > 0.02) {
        spokeInChunk = true;
        lastSpeechAt = now;
      }
    } else {
      spokeInChunk = true;
    }
    const elapsed = now - startedAt;
    const silenceMs = now - lastSpeechAt;
    if ((spokeInChunk && silenceMs >= 380 && elapsed >= 600) || elapsed >= 2800) {
      try { rec.stop(); } catch {}
    }
  }, 120);
}

async function startVoiceMode() {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    showGeminiKeyDialog();
    return;
  }
  if (voiceListening) {
    voiceListening = false;
    clearTimeout(voiceChunkTimer);
    stopVoiceVad();
    btnVoice?.classList.remove('listening');
    const rec = mediaRecorder;
    if (rec && rec.state === 'recording') {
      try { rec.stop(); } catch {}
    }
    if (voiceStream) {
      voiceStream.getTracks().forEach(t => t.stop());
      voiceStream = null;
    }
    mediaRecorder = null;
    showVoiceToast('Finishing transcription...', 2500);
    return;
  }
  voiceTargetWasUrl = Boolean(activeUrlInput && document.activeElement === activeUrlInput);
  try {
    voiceStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
      ? 'audio/webm;codecs=opus'
      : 'audio/webm';
    voiceListening = true;
    btnVoice?.classList.add('listening');
    showVoiceToast('Listening live... speak naturally, click 🎤 to stop', 60000);
    startNextVoiceChunk(apiKey, mimeType);
  } catch {
    stopVoiceVad();
    cleanupVoiceStream();
    showVoiceToast('Microphone permission denied');
  }
}

btnVoice?.addEventListener('pointerdown', e => e.preventDefault());
btnVoice?.addEventListener('click', () => startVoiceMode());
btnVoice?.addEventListener('contextmenu', e => {
  e.preventDefault();
  showGeminiKeyDialog();
});

btnAwake?.addEventListener('click', async () => {
  awakeEnabled = !awakeEnabled;
  btnAwake.classList.toggle('active', awakeEnabled);
  try {
    await ipcRenderer.invoke('set-awake', awakeEnabled);
  } catch {}
});

function syncFloatingTabVisibility() {
  if (!floatingTab) return;
  const visible = floatingTabOpen && (floatingTabScope === 'all' || floatingTabOwnerId === activeTabId);
  floatingTab.hidden = !visible;
  btnFloatTab?.classList.toggle('active', visible);
}

function openFloatingUrl(rawUrl) {
  if (!floatingTabWebview) return;
  const target = normalizeUrl(rawUrl);
  if (!floatingTabInitialized) floatingTabWebview.setAttribute('preload', WEBVIEW_PRELOAD_URL);
  floatingTabInitialized = true;
  floatingTabWebview.src = target;
  if (floatingTabUrl) floatingTabUrl.value = target;
}

function toggleFloatingTab(forceOpen) {
  if (!floatingTab) return;
  const nextOpen = typeof forceOpen === 'boolean' ? forceOpen : !floatingTabOpen || floatingTab.hidden;
  floatingTabOpen = nextOpen;
  if (nextOpen) {
    if (floatingTabScope === 'single' && !floatingTabOwnerId) floatingTabOwnerId = activeTabId;
    if (!floatingTabInitialized) openFloatingUrl('https://chatgpt.com');
  }
  syncFloatingTabVisibility();
}

btnFloatTab?.addEventListener('click', () => toggleFloatingTab());
btnCloseFloatTab?.addEventListener('click', () => toggleFloatingTab(false));

btnFloatScope?.addEventListener('click', () => {
  if (floatingTabScope === 'all') {
    floatingTabScope = 'single';
    floatingTabOwnerId = activeTabId;
    btnFloatScope.textContent = 'Only This Tab';
  } else {
    floatingTabScope = 'all';
    floatingTabOwnerId = null;
    btnFloatScope.textContent = '📌 Pinned';
  }
  syncFloatingTabVisibility();
});

floatingTab?.querySelectorAll('[data-float-url]').forEach(btn => {
  btn.addEventListener('click', () => openFloatingUrl(btn.dataset.floatUrl));
});

floatingTabForm?.addEventListener('submit', e => {
  e.preventDefault();
  if (floatingTabUrl?.value.trim()) openFloatingUrl(floatingTabUrl.value);
});

floatingTabWebview?.addEventListener('focus', () => {
  hideSuggestions();
  closeActiveTabMenu();
});

floatingTabWebview?.addEventListener('did-navigate', e => {
  if (floatingTabUrl && document.activeElement !== floatingTabUrl) floatingTabUrl.value = e.url;
});

if (floatingTab && floatingTabHeader) {
  let dragging = false;
  let offsetX = 0;
  let offsetY = 0;
  floatingTabHeader.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    dragging = true;
    const rect = floatingTab.getBoundingClientRect();
    offsetX = e.clientX - rect.left;
    offsetY = e.clientY - rect.top;
    floatingTabHeader.setPointerCapture(e.pointerId);
  });
  floatingTabHeader.addEventListener('pointermove', e => {
    if (!dragging) return;
    const left = Math.max(8, Math.min(window.innerWidth - floatingTab.offsetWidth - 8, e.clientX - offsetX));
    const top = Math.max(56, Math.min(window.innerHeight - floatingTab.offsetHeight - 8, e.clientY - offsetY));
    floatingTab.style.left = left + 'px';
    floatingTab.style.top = top + 'px';
    floatingTab.style.bottom = 'auto';
  });
  floatingTabHeader.addEventListener('pointerup', () => { dragging = false; });
}

function showAddLinkDialog() {
  if (!addLinkDialog.open) addLinkDialog.showModal();
  quickLinkName.focus();
}

ipcRenderer.on('open-add-link-dialog', showAddLinkDialog);

document.getElementById('cancel-add-link').addEventListener('click', () => {
  addLinkDialog.close();
  quickAddForm.reset();
});

document.getElementById('cancel-rename-tab').addEventListener('click', () => {
  renameTabDialog.close();
  renameTabForm.reset();
  renamingTabId = null;
});

renameTabForm.addEventListener('submit', event => {
  event.preventDefault();
  const tab = tabs.find(t => t.id === renamingTabId);
  if (tab) {
    tab.customTitle = renameTabInput.value.trim() || null;
    renderTabs();
  }
  renameTabDialog.close();
  renameTabForm.reset();
  renamingTabId = null;
});

async function addLinkToHomeScreen(link) {
  if (!link?.name || !link?.url) return;
  const homeTabs = tabs.filter(tab => tab.url.split('?')[0] === START_PAGE_URL);
  if (homeTabs.length > 0) {
    try {
      await homeTabs[0].webview.executeJavaScript(`window.addDailyLink(${JSON.stringify(link)})`);
      for (const extraTab of homeTabs.slice(1)) {
        extraTab.webview.executeJavaScript('window.render && window.render()').catch(() => {});
      }
      renderFavoritesBar();
      return;
    } catch {}
  }
  openStartPageWithLink(link);
}

quickAddForm.addEventListener('submit', async event => {
  event.preventDefault();
  const link = {
    name: quickLinkName.value.trim(),
    url: normalizeUrl(quickLinkUrl.value)
  };
  if (!link.name || !link.url) return;

  await addLinkToHomeScreen(link);
  addLinkDialog.close();
  quickAddForm.reset();
});

function openStartPageWithLink(link) {
  const addUrl = new URL(START_PAGE_URL);
  addUrl.searchParams.set('addName', link.name);
  addUrl.searchParams.set('addUrl', link.url);
  if (link.icon) addUrl.searchParams.set('addIcon', link.icon);
  createTab(addUrl.href, activePane);
}

/* ── Swipe from toolbar area ─────────────────────────── */
ipcRenderer.on('trackpad-swipe', (_e, dir) => {
  const tab = tabs.find(t => t.id === activeTabId);
  if (!tab || tab.swipeDisabled) return;
  if (dir === 'left') goForward();
  if (dir === 'right') goBack();
});

ipcRenderer.on('webview-history-swipe', (_e, tabId, direction) => {
  const tab = tabs.find(t => t.id === tabId);
  if (!tab || tab.swipeDisabled) return;
  if (direction === 'back' || direction === 'forward') {
    navigateHistory(tab, direction);
  }
});

compactStrip.addEventListener('wheel', e => {
  if (compactStrip.scrollWidth <= compactStrip.clientWidth) return;
  if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && e.deltaY !== 0) {
    e.preventDefault();
    compactStrip.scrollLeft += e.deltaY;
  }
}, { passive: false });

let lastSwipe = 0;
let hostSwipeAccX = 0;
let hostSwipeTimer = null;
let lastWheelZoom = 0;
window.addEventListener('wheel', e => {
  if (e.ctrlKey || e.metaKey) {
    if (e.deltaY === 0) return;
    e.preventDefault();
    const now = Date.now();
    if (now - lastWheelZoom < 40) return;
    lastWheelZoom = now;
    const tab = tabs.find(t => t.id === activeTabId);
    if (tab) setTabZoom(tab, tab.zoomFactor + (e.deltaY < 0 ? 0.1 : -0.1));
    return;
  }
  if (e.target && e.target.closest && e.target.closest('.compact-strip')) return;
  const ax = Math.abs(e.deltaX), ay = Math.abs(e.deltaY);
  // Ordinary page scroll stays entirely in Chromium's passive scroll path.
  if (ax <= ay * 1.6 || ax < 6) return;
  const tab = tabs.find(t => t.id === activeTabId);
  if (!tab || tab.swipeDisabled) return;
  const now = Date.now();
  if (now - lastSwipe < 650) return;
  hostSwipeAccX += e.deltaX;
  clearTimeout(hostSwipeTimer);
  hostSwipeTimer = setTimeout(() => { hostSwipeAccX = 0; }, 160);
  if (Math.abs(hostSwipeAccX) >= 95) {
    lastSwipe = now;
    const goBackward = hostSwipeAccX < 0;
    hostSwipeAccX = 0;
    goBackward ? goBack() : goForward();
  }
}, { passive: false });

function setTabZoom(tab, nextZoom) {
  if (!tab) return;
  const clamped = Math.min(2.5, Math.max(0.5, Math.round(nextZoom * 10) / 10));
  tab.zoomFactor = clamped;
  try { tab.webview.setZoomFactor(clamped); } catch {}
}

window.addEventListener('keydown', e => {
  const tab = tabs.find(t => t.id === activeTabId);
  if (!tab) return;
  if (
    !e.metaKey && !e.ctrlKey && !e.altKey &&
    e.key.length === 1 &&
    tab.url.split('?')[0] === START_PAGE_URL &&
    activeUrlInput &&
    document.activeElement !== activeUrlInput &&
    !document.querySelector('dialog[open]') &&
    !floatingNote?.contains(document.activeElement) &&
    !floatingTodo?.contains(document.activeElement) &&
    !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)
  ) {
    activeUrlInput.focus();
    return;
  }
  if (
    !e.metaKey && !e.ctrlKey && !e.altKey &&
    (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'PageDown' || e.key === 'PageUp') &&
    !document.querySelector('dialog[open]') &&
    urlSuggestions.hidden &&
    !floatingNote?.contains(document.activeElement) &&
    !floatingTodo?.contains(document.activeElement) &&
    !floatingTab?.contains(document.activeElement) &&
    (!['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName) ||
      (document.activeElement === activeUrlInput && !activeUrlInput.value))
  ) {
    e.preventDefault();
    const delta = e.key === 'ArrowDown' ? 140 : e.key === 'ArrowUp' ? -140 : e.key === 'PageDown' ? 520 : -520;
    tab.webview.executeJavaScript(`window.scrollBy({ top: ${delta}, behavior: 'smooth' });`).catch(() => {});
    return;
  }
  if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
  if (e.key === '=' || e.key === '+') {
    e.preventDefault();
    setTabZoom(tab, tab.zoomFactor + 0.1);
  } else if (e.key === '-') {
    e.preventDefault();
    setTabZoom(tab, tab.zoomFactor - 0.1);
  } else if (e.key === '0') {
    e.preventDefault();
    setTabZoom(tab, 1);
  } else if (e.key.toLowerCase() === 'r') {
    e.preventDefault();
    reloadTabSafe(tab);
  } else if (e.key.toLowerCase() === 't') {
    e.preventDefault();
    createTab(START_PAGE_URL, activePane);
  } else if (e.key.toLowerCase() === 'w') {
    e.preventDefault();
    closeTab(tab.id);
  } else if (e.key.toLowerCase() === 'l') {
    e.preventDefault();
    activeUrlInput?.focus();
    activeUrlInput?.select();
  } else if (e.key.toLowerCase() === 'f') {
    e.preventDefault();
    openFindBar();
  } else if (e.key === '[') {
    e.preventDefault();
    goBack();
  } else if (e.key === ']') {
    e.preventDefault();
    goForward();
  }
});

const loadProgressEl = document.getElementById('load-progress');
const findBarEl = document.getElementById('find-bar');
const findInputEl = document.getElementById('find-input');
const findCountEl = document.getElementById('find-count');
const btnFindPrev = document.getElementById('btn-find-prev');
const btnFindNext = document.getElementById('btn-find-next');
const btnFindClose = document.getElementById('btn-find-close');

function syncLoadProgress(tab) {
  if (!loadProgressEl) return;
  loadProgressEl.hidden = !tab?.loading;
}

function openFindBar() {
  if (!findBarEl) return;
  findBarEl.hidden = false;
  findInputEl?.focus();
  findInputEl?.select();
}

function closeFindBar() {
  if (!findBarEl) return;
  findBarEl.hidden = true;
  if (findCountEl) findCountEl.textContent = '';
  const tab = tabs.find(t => t.id === activeTabId);
  try { tab?.webview.stopFindInPage('clearSelection'); } catch {}
}

function runFindInPage(forward = true, findNext = false) {
  const tab = tabs.find(t => t.id === activeTabId);
  const query = findInputEl?.value || '';
  if (!tab || !query) {
    if (findCountEl) findCountEl.textContent = '';
    try { tab?.webview.stopFindInPage('clearSelection'); } catch {}
    return;
  }
  try {
    tab.webview.findInPage(query, { forward, findNext });
  } catch {}
}

findInputEl?.addEventListener('input', () => runFindInPage(true, false));
findInputEl?.addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    e.preventDefault();
    runFindInPage(!e.shiftKey, true);
  } else if (e.key === 'Escape') {
    e.preventDefault();
    closeFindBar();
  }
});
btnFindNext?.addEventListener('click', () => runFindInPage(true, true));
btnFindPrev?.addEventListener('click', () => runFindInPage(false, true));
btnFindClose?.addEventListener('click', closeFindBar);

ipcRenderer.on('download-status', (_e, info) => {
  if (!info?.fileName) return;
  if (info.state === 'started') {
    showVoiceToast(`Downloading ${info.fileName}...`, 4000);
  } else if (info.state === 'completed') {
    showVoiceToast(`Downloaded: ${info.fileName}`, 4000);
  }
});

/* ── start-page link navigation ──────────────────────── */
ipcRenderer.on('start-page-navigate', (_e, url) => {
  const tab = tabs.find(t => t.id === activeTabId);
  if (tab) tab.webview.loadURL(url);
});

ipcRenderer.on('open-url-in-tab', (_e, url) => {
  if (url && /^https?:\/\//i.test(url)) createTab(url, activePane);
});

ipcRenderer.on('word-doc-saved', (_e, res) => {
  if (res?.saved && isAutoOpenWordDocEnabled()) {
    openSavedWordDocTab(res);
  }
});

function nudgeConnections() {
  tabs.forEach(t => {
    if (/^https?:\/\//i.test(t.url)) {
      t.webview.executeJavaScript("window.dispatchEvent(new Event('online'));").catch(() => {});
    }
  });
  if (floatingTabInitialized && floatingTabWebview) {
    floatingTabWebview.executeJavaScript("window.dispatchEvent(new Event('online'));").catch(() => {});
  }
}

ipcRenderer.on('system-resumed', nudgeConnections);
window.addEventListener('online', nudgeConnections);

/* ── Split view ──────────────────────────────────────── */
function setSplitMode(enabled, createDefaultTab = true) {
  splitMode = enabled;
  btnSplit?.classList.toggle('active', splitMode);
  if (splitMode) {
    paneLeft.classList.remove('hidden');
    paneRight.classList.remove('hidden');
    if (createDefaultTab && !tabs.some(t => t.pane === 'right')) {
      createTab(START_PAGE_URL, 'right');
    }
  } else {
    const currentActive = tabs.find(t => t.id === activeTabId);
    const rightTabs = tabs.filter(t => t.pane === 'right');
    const shouldKeepRightActive =
      currentActive &&
      currentActive.pane === 'right' &&
      currentActive.url.split('?')[0] !== START_PAGE_URL;

    rightTabs.forEach(t => {
      const isUntouchedHome = t.url.split('?')[0] === START_PAGE_URL && tabs.length > 1;
      if (isUntouchedHome && (!shouldKeepRightActive || t.id !== currentActive?.id) && tabs.some(item => item.pane === 'left')) {
        t.webview.remove();
        tabs = tabs.filter(item => item.id !== t.id);
      }
    });

    const targetTab =
      (shouldKeepRightActive ? currentActive : null) ||
      tabs.find(t => t.id === lastActiveTabByPane.left) ||
      tabs.find(t => t.pane === 'left') ||
      tabs[0];
    if (targetTab) activateTab(targetTab.id);
  }
}

/* ── saved logins & 1-click autofill ─────────────────── */
const SAVED_LOGINS_KEY = 'cb_saved_logins_v1';
const btnLogins = document.getElementById('btn-logins');
const loginsDialog = document.getElementById('logins-dialog');
const savedLoginsList = document.getElementById('saved-logins-list');
const savedLoginForm = document.getElementById('saved-login-form');
const loginLabelInput = document.getElementById('login-label');
const loginUsernameInput = document.getElementById('login-username');
const loginPasswordInput = document.getElementById('login-password');
const closeLoginsDialogBtn = document.getElementById('close-logins-dialog');

function readSavedLogins() {
  try {
    const arr = JSON.parse(localStorage.getItem(SAVED_LOGINS_KEY) || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function writeSavedLogins(list) {
  try { localStorage.setItem(SAVED_LOGINS_KEY, JSON.stringify(list)); } catch {}
}

async function autofillLoginIntoPage(entry) {
  const tab = tabs.find(t => t.id === activeTabId);
  const targetWebview = (floatingTabOpen && !floatingTab?.hidden && (!tab || tab.url.split('?')[0] === START_PAGE_URL))
    ? floatingTabWebview
    : tab?.webview;
  if (!targetWebview) {
    showVoiceToast('Open a login page first');
    return;
  }
  try {
    const ok = await targetWebview.executeJavaScript(`(function(user, pass) {
      function isVisible(el) {
        if (!el || el.disabled || el.readOnly) return false;
        var r = el.getClientRects();
        if (!r || !r.length) return false;
        var s = window.getComputedStyle(el);
        return s.visibility !== 'hidden' && s.display !== 'none';
      }
      function setVal(el, val) {
        el.focus();
        var setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
        if (setter) setter.call(el, val); else el.value = val;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }
      var filled = false;
      var passInputs = Array.from(document.querySelectorAll('input[type="password"]')).filter(isVisible);
      var userInputs = Array.from(document.querySelectorAll('input[type="email"], input[name="identifier"], input[name="username"], input[name="email"], input[autocomplete="username"], input[type="text"]')).filter(isVisible);
      if (user && userInputs.length) { setVal(userInputs[0], user); filled = true; }
      if (pass && passInputs.length) { setVal(passInputs[0], pass); filled = true; }
      return filled;
    })(${JSON.stringify(entry.username)}, ${JSON.stringify(entry.password)})`);
    showVoiceToast(ok ? `Filled login: ${entry.label}` : 'No login box found on this page');
  } catch {
    showVoiceToast('Open a login page first');
  }
}

function renderSavedLogins() {
  if (!savedLoginsList) return;
  savedLoginsList.replaceChildren();
  const list = readSavedLogins();
  if (!list.length) {
    const empty = document.createElement('li');
    empty.style.cssText = 'font-size:12.5px;opacity:0.65;padding:4px 2px;';
    empty.textContent = 'No saved logins yet. Add one below for 1-click autofill.';
    savedLoginsList.appendChild(empty);
    return;
  }
  list.forEach((entry, idx) => {
    const li = document.createElement('li');
    li.className = 'saved-login-row';
    const info = document.createElement('div');
    info.className = 'saved-login-info';
    const lbl = document.createElement('div');
    lbl.className = 'saved-login-label';
    lbl.textContent = entry.label;
    const usr = document.createElement('div');
    usr.className = 'saved-login-user';
    usr.textContent = entry.username;
    info.append(lbl, usr);

    const actions = document.createElement('div');
    actions.className = 'saved-login-actions';
    const fillBtn = document.createElement('button');
    fillBtn.type = 'button';
    fillBtn.className = 'saved-login-fill';
    fillBtn.textContent = 'Fill';
    fillBtn.addEventListener('click', () => {
      loginsDialog?.close();
      autofillLoginIntoPage(entry);
    });
    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'saved-login-del';
    delBtn.textContent = '×';
    delBtn.title = 'Delete login';
    delBtn.addEventListener('click', () => {
      const next = readSavedLogins();
      next.splice(idx, 1);
      writeSavedLogins(next);
      renderSavedLogins();
    });
    actions.append(fillBtn, delBtn);
    li.append(info, actions);
    savedLoginsList.appendChild(li);
  });
}

btnLogins?.addEventListener('click', () => {
  renderSavedLogins();
  if (!loginsDialog?.open) loginsDialog?.showModal();
  loginLabelInput?.focus();
});

closeLoginsDialogBtn?.addEventListener('click', () => loginsDialog?.close());

savedLoginForm?.addEventListener('submit', e => {
  e.preventDefault();
  const label = loginLabelInput?.value.trim();
  const username = loginUsernameInput?.value.trim();
  const password = loginPasswordInput?.value || '';
  if (!label || !username || !password) return;
  const list = readSavedLogins();
  list.unshift({ label, username, password });
  writeSavedLogins(list);
  savedLoginForm.reset();
  renderSavedLogins();
});

/* ── boot ────────────────────────────────────────────── */
renderFavoritesBar();
createTab(START_PAGE_URL, 'left');
