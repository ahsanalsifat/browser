const { ipcRenderer } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

const START_PAGE_URL = pathToFileURL(path.join(__dirname, 'start.html')).href;

const tabBar    = document.getElementById('tab-bar');
const paneLeft  = document.getElementById('pane-left');
const paneRight = document.getElementById('pane-right');
const urlForm   = document.getElementById('url-form');
const urlInput  = document.getElementById('url-input');
const urlSuggestions = document.getElementById('url-suggestions');
const btnBack   = document.getElementById('btn-back');
const btnForward= document.getElementById('btn-forward');
const btnReload = document.getElementById('btn-reload');
const btnHome   = document.getElementById('btn-home');
const addLinkDialog = document.getElementById('add-link-dialog');
const quickAddForm = document.getElementById('quick-add-form');
const quickLinkName = document.getElementById('quick-link-name');
const quickLinkUrl = document.getElementById('quick-link-url');

let tabs       = [];
let activeTabId= null;
let splitMode  = false;
let activePane = 'left';
let nextId     = 1;
let suggestionItems = [];
let selectedSuggestionIndex = -1;
let suggestionRequestId = 0;
let suggestionTimer = null;

const HISTORY_KEY = 'cb_browser_history_v1';
const START_PAGE_LINKS = [
  { title: 'Google', url: 'https://www.google.com' },
  { title: 'YouTube', url: 'https://www.youtube.com' },
  { title: 'GitHub', url: 'https://github.com' }
];

/* ── helpers ─────────────────────────────────────────── */
function normalizeUrl(raw) {
  const t = raw.trim();
  if (!t) return START_PAGE_URL;
  if (/^https?:\/\//i.test(t)) return t;
  if (t.includes('.') && !t.includes(' ')) return `https://${t}`;
  return `https://www.google.com/search?q=${encodeURIComponent(t)}`;
}

function displayUrl(url) {
  return url.startsWith('file://') ? '' : url;
}

function readHistory() {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]'); }
  catch { return []; }
}

function saveVisitedPage(tab) {
  if (!/^https?:\/\//i.test(tab.url)) return;
  let host = '';
  try { host = new URL(tab.url).hostname; } catch { return; }
  const history = readHistory().filter(item => item.url !== tab.url);
  history.unshift({ title: tab.title || host, url: tab.url, visitedAt: Date.now() });
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 100))); }
  catch {}
}

function makeSuggestions(value) {
  const query = value.trim().toLowerCase();
  if (!query) return [];

  const sites = [...START_PAGE_LINKS, ...readHistory()];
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
    url: `https://www.google.com/search?q=${encodeURIComponent(value.trim())}`,
    type: 'search'
  });
  return matches;
}

function hideSuggestions() {
  urlSuggestions.hidden = true;
  urlInput.setAttribute('aria-expanded', 'false');
  selectedSuggestionIndex = -1;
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
  urlSuggestions.hidden = false;
  urlInput.setAttribute('aria-expanded', 'true');
}

function renderSuggestions(fetchOnline = true) {
  const query = urlInput.value.trim();
  const requestId = ++suggestionRequestId;
  clearTimeout(suggestionTimer);
  renderSuggestionOptions(makeSuggestions(query));

  const looksLikeAddress = /^https?:\/\//i.test(query) || /^[^\s@]+\.[^\s@]+$/.test(query);
  if (!fetchOnline || query.length < 2 || looksLikeAddress || query.includes('@') || document.activeElement !== urlInput) return;

  suggestionTimer = setTimeout(async () => {
    try {
      const predictions = await ipcRenderer.invoke('search-suggestions', query);
      if (requestId !== suggestionRequestId || urlInput.value.trim() !== query || urlSuggestions.hidden) return;

      const local = makeSuggestions(query);
      const sites = local.filter(item => item.type === 'website');
      const exactSearch = local.find(item => item.type === 'search');
      const online = predictions.map(text => ({
        title: text,
        detail: 'Google Search',
        url: `https://www.google.com/search?q=${encodeURIComponent(text)}`,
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
  }, 180);
}

function chooseSuggestion(index) {
  const item = suggestionItems[index];
  if (!item) return;
  urlInput.value = item.url;
  const tab = tabs.find(item => item.id === activeTabId);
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

/* ── tab creation ─────────────────────────────────────── */
function createTab(url = START_PAGE_URL, pane = activePane) {
  const id      = `tab-${nextId++}`;
  const webview = document.createElement('webview');
  webview.src   = url;
  webview.dataset.tabId = id;
  webview.setAttribute('allowpopups', '');

  const targetPane = pane === 'right' ? paneRight : paneLeft;
  targetPane.appendChild(webview);

  const tab = {
    id, title: 'New Tab', customTitle: null, url, pane, webview, favicon: null,
    pendingHistoryDirection: null, animationTimer: null
  };

  webview.addEventListener('page-title-updated', (e) => {
    tab.title = e.title || 'New Tab';
    saveVisitedPage(tab);
    renderTabs();
  });

  webview.addEventListener('page-favicon-updated', (e) => {
    if (e.favicons?.length) {
      tab.favicon = e.favicons[0];
      renderTabs();
    }
  });

  webview.addEventListener('did-navigate', (e) => {
    tab.url = e.url;
    saveVisitedPage(tab);
    tab.favicon = null;
    renderTabs();
    animateHistoryNavigation(tab);
    if (tab.id === activeTabId) urlInput.value = displayUrl(e.url);
  });

  webview.addEventListener('did-navigate-in-page', (e) => {
    tab.url = e.url;
    animateHistoryNavigation(tab);
    if (tab.id === activeTabId) urlInput.value = displayUrl(e.url);
  });

  // Inject swipe-to-navigate inside each webview page
  webview.addEventListener('dom-ready', () => {
    webview.executeJavaScript(`
      (function(){
        if (window.__swipeAttached) return;
        window.__swipeAttached = true;
        const tabId = '${id}';
        let last = 0;
        window.addEventListener('wheel', function(e){
          const now = Date.now();
          if (now - last < 600) return;
          const ax = Math.abs(e.deltaX), ay = Math.abs(e.deltaY);
          if (ax > 50 && ax > ay * 2) {
            last = now;
            require('electron').ipcRenderer.send(
              'webview-history-swipe', tabId, e.deltaX < 0 ? 'back' : 'forward'
            );
          }
        }, { passive: true });
      })();
    `).catch(() => {});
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

  paneLeft .classList.toggle('active-pane', activePane === 'left');
  paneRight.classList.toggle('active-pane', activePane === 'right');

  tabs.forEach(t => {
    if (t.pane === tab.pane)
      t.webview.classList.toggle('active', t.id === id);
  });

  urlInput.value = displayUrl(tab.url);
  renderTabs();
}

/* ── close tab ───────────────────────────────────────── */
function closeTab(id) {
  const tab = tabs.find(t => t.id === id);
  if (tab) closeTabs([tab], tab.pane);
}

function closeTabs(tabsToClose, fallbackPane = activePane) {
  if (!tabsToClose.length) return;

  const closingIds = new Set(tabsToClose.map(tab => tab.id));
  const activeTabWasClosed = closingIds.has(activeTabId);
  tabsToClose.forEach(tab => tab.webview.remove());
  tabs = tabs.filter(tab => !closingIds.has(tab.id));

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

function showTabMenu(event, tab, startRename) {
  document.querySelector('.tab-context-menu')?.remove();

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
    menu.remove();
    document.removeEventListener('pointerdown', onOutsidePointerDown);
    document.removeEventListener('keydown', onMenuKeyDown);
  }

  function onOutsidePointerDown(pointerEvent) {
    if (!menu.contains(pointerEvent.target)) closeMenu();
  }

  function onMenuKeyDown(keyEvent) {
    if (keyEvent.key === 'Escape') {
      closeMenu();
    }
  }

  const paneTabs = tabs.filter(item => item.pane === tab.pane);
  const tabIndex = paneTabs.findIndex(item => item.id === tab.id);

  addItem('Rename tab', startRename);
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

  document.addEventListener('pointerdown', onOutsidePointerDown);
  document.addEventListener('keydown', onMenuKeyDown);
  menu.querySelector('button:not(:disabled)')?.focus();
}

/* ── render tab bar ──────────────────────────────────── */
function renderTabs() {
  tabBar.innerHTML = '';

  tabs.forEach(tab => {
    const el = document.createElement('div');
    el.className = `tab ${tab.id === activeTabId ? 'active' : ''}`;
    el.title = 'Right-click for tab options; double-click to rename';

    const titleSpan = document.createElement('span');
    titleSpan.className = 'tab-title';
    titleSpan.textContent = tab.customTitle || tab.title;

    const leadingControl = document.createElement('span');
    leadingControl.className = 'tab-leading-control';
    const favicon = document.createElement('img');
    favicon.className = 'tab-favicon';
    favicon.alt = '';
    favicon.hidden = !tab.favicon;
    if (tab.favicon) favicon.src = tab.favicon;
    const fallbackIcon = document.createElement('span');
    fallbackIcon.className = 'tab-favicon-fallback';
    fallbackIcon.textContent = '🌐';
    fallbackIcon.hidden = Boolean(tab.favicon);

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
        if (ev.key === 'Enter')  commit();
        if (ev.key === 'Escape') renderTabs();
      });

      el.replaceChild(inp, titleSpan);
      inp.focus(); inp.select();
    }

    titleSpan.addEventListener('dblclick', e => { e.stopPropagation(); startRename(); });
    el.addEventListener('contextmenu', e => {
      e.preventDefault();
      showTabMenu(e, tab, startRename);
    });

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

    leadingControl.appendChild(favicon);
    leadingControl.appendChild(fallbackIcon);
    leadingControl.appendChild(closeBtn);
    el.appendChild(leadingControl);
    el.appendChild(titleSpan);
    el.addEventListener('click', () => activateTab(tab.id));
    tabBar.appendChild(el);
  });

  // + New Tab button at the end of tab bar
  const btn = document.createElement('button');
  btn.className = 'tab-new-btn';
  btn.textContent = '+';
  btn.title = 'New Tab';
  btn.addEventListener('click', () => createTab());
  tabBar.appendChild(btn);
}

/* ── URL bar ─────────────────────────────────────────── */
urlForm.addEventListener('submit', e => {
  e.preventDefault();
  const tab = tabs.find(t => t.id === activeTabId);
  if (selectedSuggestionIndex >= 0) {
    chooseSuggestion(selectedSuggestionIndex);
  } else if (tab) {
    hideSuggestions();
    tab.webview.loadURL(normalizeUrl(urlInput.value));
  }
});

urlInput.addEventListener('input', () => renderSuggestions(true));
urlInput.addEventListener('focus', () => {
  urlInput.select();
  renderSuggestions(false);
});
urlInput.addEventListener('click', () => {
  if (urlInput.value && urlInput.selectionStart === urlInput.selectionEnd) urlInput.select();
});
urlInput.addEventListener('blur', () => setTimeout(hideSuggestions, 120));
urlInput.addEventListener('keydown', event => {
  if (event.key === 'ArrowDown' && !urlSuggestions.hidden) {
    event.preventDefault();
    highlightSuggestion(selectedSuggestionIndex + 1);
  } else if (event.key === 'ArrowUp' && !urlSuggestions.hidden) {
    event.preventDefault();
    highlightSuggestion(selectedSuggestionIndex < 0 ? suggestionItems.length - 1 : selectedSuggestionIndex - 1);
  } else if (event.key === 'Escape') {
    hideSuggestions();
  }
});

/* ── nav buttons ──────────────────────────────────────── */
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

btnBack.addEventListener   ('click', goBack);
btnForward.addEventListener('click', goForward);
btnReload.addEventListener ('click', () => { const t=tabs.find(t=>t.id===activeTabId); if(t) t.webview.reload(); });
btnHome.addEventListener   ('click', () => { const t=tabs.find(t=>t.id===activeTabId); if(t) t.webview.loadURL(START_PAGE_URL); });

function showAddLinkDialog() {
  if (!addLinkDialog.open) addLinkDialog.showModal();
  quickLinkName.focus();
}

ipcRenderer.on('open-add-link-dialog', showAddLinkDialog);

document.getElementById('cancel-add-link').addEventListener('click', () => {
  addLinkDialog.close();
  quickAddForm.reset();
});

quickAddForm.addEventListener('submit', async event => {
  event.preventDefault();
  const link = {
    name: quickLinkName.value.trim(),
    url: normalizeUrl(quickLinkUrl.value)
  };
  if (!link.name || !link.url) return;

  const homeTab = tabs.find(tab => tab.url.split('?')[0] === START_PAGE_URL);
  if (homeTab) {
    try {
      await homeTab.webview.executeJavaScript(`window.addDailyLink(${JSON.stringify(link)})`);
    } catch {
      openStartPageWithLink(link);
    }
  } else {
    openStartPageWithLink(link);
  }

  addLinkDialog.close();
  quickAddForm.reset();
});

function openStartPageWithLink(link) {
  const addUrl = new URL(START_PAGE_URL);
  addUrl.searchParams.set('addName', link.name);
  addUrl.searchParams.set('addUrl', link.url);
  createTab(addUrl.href, activePane);
}

/* ── Swipe from toolbar area ─────────────────────────── */
ipcRenderer.on('trackpad-swipe', (_e, dir) => {
  if (dir === 'left')  goBack();
  if (dir === 'right') goForward();
});

ipcRenderer.on('webview-history-swipe', (_e, tabId, direction) => {
  if (direction === 'back' || direction === 'forward') {
    navigateHistory(tabs.find(tab => tab.id === tabId), direction);
  }
});

let lastSwipe = 0;
window.addEventListener('wheel', e => {
  const now = Date.now();
  if (now - lastSwipe < 600) return;
  const ax = Math.abs(e.deltaX), ay = Math.abs(e.deltaY);
  if (ax > 50 && ax > ay * 2) { lastSwipe = now; e.deltaX < 0 ? goBack() : goForward(); }
}, { passive: true });

/* ── start-page link navigation ──────────────────────── */
ipcRenderer.on('start-page-navigate', (_e, url) => {
  const tab = tabs.find(t => t.id === activeTabId);
  if (tab) tab.webview.loadURL(url);
});

/* ── Split view ──────────────────────────────────────── */
function setSplitMode(enabled, createDefaultTab = true) {
  splitMode = enabled;
  paneRight.classList.toggle('hidden', !splitMode);

  if (splitMode && createDefaultTab && !tabs.some(t => t.pane === 'right')) {
    createTab(START_PAGE_URL, 'right');
  } else if (!splitMode) {
    activePane = 'left';
    const lt = tabs.find(t => t.pane === 'left');
    if (lt) activateTab(lt.id);
  }
}

/* ── boot ────────────────────────────────────────────── */
createTab(START_PAGE_URL, 'left');
