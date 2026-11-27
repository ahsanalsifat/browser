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
  const idx = tabs.findIndex(t => t.id === id);
  if (idx === -1) return;
  const [removed] = tabs.splice(idx, 1);
  removed.webview.remove();

  if (!tabs.length) { createTab(); return; }
  if (activeTabId === id) activateTab(tabs[Math.min(idx, tabs.length - 1)].id);
  else renderTabs();
}

/* ── render tab bar ──────────────────────────────────── */
function renderTabs() {
  tabBar.innerHTML = '';

  tabs.forEach(tab => {
    const el = document.createElement('div');
    el.className = `tab ${tab.id === activeTabId ? 'active' : ''}`;
    el.title = 'Right-click or double-click to rename';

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
    el.addEventListener('contextmenu', e => { e.preventDefault(); startRename(); });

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
