const { ipcRenderer } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

const START_PAGE_URL = pathToFileURL(path.join(__dirname, 'start.html')).href;

const tabBar    = document.getElementById('tab-bar');
const paneLeft  = document.getElementById('pane-left');
const paneRight = document.getElementById('pane-right');
const urlForm   = document.getElementById('url-form');
const urlInput  = document.getElementById('url-input');
const btnBack   = document.getElementById('btn-back');
const btnForward= document.getElementById('btn-forward');
const btnReload = document.getElementById('btn-reload');
const btnHome   = document.getElementById('btn-home');
const btnSplit  = document.getElementById('btn-split');

let tabs       = [];
let activeTabId= null;
let splitMode  = false;
let activePane = 'left';
let nextId     = 1;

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

/* ── tab creation ─────────────────────────────────────── */
function createTab(url = START_PAGE_URL, pane = activePane) {
  const id      = `tab-${nextId++}`;
  const webview = document.createElement('webview');
  webview.src   = url;
  webview.dataset.tabId = id;
  webview.setAttribute('allowpopups', '');

  const targetPane = pane === 'right' ? paneRight : paneLeft;
  targetPane.appendChild(webview);

  const tab = { id, title: 'New Tab', customTitle: null, url, pane, webview };

  webview.addEventListener('page-title-updated', (e) => {
    tab.title = e.title || 'New Tab';
    renderTabs();
  });

  webview.addEventListener('did-navigate', (e) => {
    tab.url = e.url;
    if (tab.id === activeTabId) urlInput.value = displayUrl(e.url);
  });

  webview.addEventListener('did-navigate-in-page', (e) => {
    tab.url = e.url;
    if (tab.id === activeTabId) urlInput.value = displayUrl(e.url);
  });

  // Inject swipe-to-navigate inside each webview page
  webview.addEventListener('dom-ready', () => {
    webview.executeJavaScript(`
      (function(){
        if (window.__swipeAttached) return;
        window.__swipeAttached = true;
        let last = 0;
        window.addEventListener('wheel', function(e){
          const now = Date.now();
          if (now - last < 600) return;
          const ax = Math.abs(e.deltaX), ay = Math.abs(e.deltaY);
          if (ax > 50 && ax > ay * 2) {
            last = now;
            if (e.deltaX < 0) history.back(); else history.forward();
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

    const closeBtn = document.createElement('span');
    closeBtn.className = 'tab-close';
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', e => { e.stopPropagation(); closeTab(tab.id); });

    el.appendChild(titleSpan);
    el.appendChild(closeBtn);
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
  if (tab) tab.webview.loadURL(normalizeUrl(urlInput.value));
});

/* ── nav buttons ──────────────────────────────────────── */
function goBack()    { const t = tabs.find(t=>t.id===activeTabId); if(t&&t.webview.canGoBack())    t.webview.goBack(); }
function goForward() { const t = tabs.find(t=>t.id===activeTabId); if(t&&t.webview.canGoForward()) t.webview.goForward(); }

btnBack.addEventListener   ('click', goBack);
btnForward.addEventListener('click', goForward);
btnReload.addEventListener ('click', () => { const t=tabs.find(t=>t.id===activeTabId); if(t) t.webview.reload(); });
btnHome.addEventListener   ('click', () => { const t=tabs.find(t=>t.id===activeTabId); if(t) t.webview.loadURL(START_PAGE_URL); });

/* ── Swipe from toolbar area ─────────────────────────── */
ipcRenderer.on('trackpad-swipe', (_e, dir) => {
  if (dir === 'left')  goBack();
  if (dir === 'right') goForward();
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
btnSplit.addEventListener('click', () => {
  splitMode = !splitMode;
  btnSplit.classList.toggle('active', splitMode);
  paneRight.classList.toggle('hidden', !splitMode);

  if (splitMode && !tabs.some(t => t.pane === 'right')) {
    createTab(START_PAGE_URL, 'right');
  } else if (!splitMode) {
    activePane = 'left';
    const lt = tabs.find(t => t.pane === 'left');
    if (lt) activateTab(lt.id);
  }
});

/* ── boot ────────────────────────────────────────────── */
createTab(START_PAGE_URL, 'left');
