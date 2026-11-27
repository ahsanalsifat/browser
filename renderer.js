const { ipcRenderer } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

const START_PAGE_URL = pathToFileURL(path.join(__dirname, 'start.html')).href;

const tabBar = document.getElementById('tab-bar');
const paneLeft = document.getElementById('pane-left');
const paneRight = document.getElementById('pane-right');
const urlForm = document.getElementById('url-form');
const urlInput = document.getElementById('url-input');
const btnBack = document.getElementById('btn-back');
const btnForward = document.getElementById('btn-forward');
const btnReload = document.getElementById('btn-reload');
const btnHome = document.getElementById('btn-home');
const btnSplit = document.getElementById('btn-split');

let tabs = [];
let activeTabId = null;
let splitMode = false;
let activePane = 'left'; // 'left' | 'right'
let nextId = 1;

function normalizeUrl(raw) {
  const trimmed = raw.trim();
  if (!trimmed) return 'https://www.google.com';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.includes('.') && !trimmed.includes(' ')) {
    return `https://${trimmed}`;
  }
  return `https://www.google.com/search?q=${encodeURIComponent(trimmed)}`;
}

function formatDisplayUrl(url) {
  return url === START_PAGE_URL ? '' : url;
}

function createTab(url = START_PAGE_URL, pane = activePane) {
  const id = `tab-${nextId++}`;
  const webview = document.createElement('webview');
  webview.src = url;
  webview.dataset.tabId = id;

  const targetPane = pane === 'right' ? paneRight : paneLeft;
  targetPane.appendChild(webview);

  const tab = {
    id,
    title: 'New Tab',
    customTitle: null,
    url,
    pane,
    webview
  };

  webview.addEventListener('page-title-updated', (e) => {
    tab.title = e.title || 'New Tab';
    renderTabs();
  });

  webview.addEventListener('did-navigate', (e) => {
    tab.url = e.url;
    if (tab.id === activeTabId) {
      urlInput.value = formatDisplayUrl(e.url);
    }
  });

  webview.addEventListener('did-navigate-in-page', (e) => {
    tab.url = e.url;
    if (tab.id === activeTabId) {
      urlInput.value = formatDisplayUrl(e.url);
    }
  });

  // Enable 2-finger horizontal trackpad swipe inside the webview
  webview.addEventListener('dom-ready', () => {
    webview.executeJavaScript(`
      if (!window.__swipeNavAttached) {
        window.__swipeNavAttached = true;
        let lastSwipe = 0;
        window.addEventListener('wheel', (e) => {
          const now = Date.now();
          if (now - lastSwipe < 500) return;
          if (Math.abs(e.deltaX) > 45 && Math.abs(e.deltaX) > Math.abs(e.deltaY) * 2) {
            lastSwipe = now;
            if (e.deltaX < 0) history.back();
            else history.forward();
          }
        }, { passive: true });
      }
    `).catch(() => {});
  });

  tabs.push(tab);
  activateTab(id);
}

function activateTab(id) {
  const tab = tabs.find((t) => t.id === id);
  if (!tab) return;

  activeTabId = id;
  activePane = tab.pane;

  paneLeft.classList.toggle('active-pane', activePane === 'left');
  paneRight.classList.toggle('active-pane', activePane === 'right');

  tabs.forEach((t) => {
    if (t.pane === tab.pane) {
      t.webview.classList.toggle('active', t.id === id);
    }
  });

  urlInput.value = formatDisplayUrl(tab.url);
  renderTabs();
}

function closeTab(id) {
  const index = tabs.findIndex((t) => t.id === id);
  if (index === -1) return;

  const [removed] = tabs.splice(index, 1);
  removed.webview.remove();

  if (tabs.length === 0) {
    createTab();
    return;
  }

  if (activeTabId === id) {
    const next = tabs[Math.min(index, tabs.length - 1)];
    activateTab(next.id);
  } else {
    renderTabs();
  }
}

function renderTabs() {
  tabBar.innerHTML = '';

  tabs.forEach((tab) => {
    const el = document.createElement('div');
    el.className = `tab ${tab.id === activeTabId ? 'active' : ''}`;
    el.title = 'Double-click to rename tab';

    const titleSpan = document.createElement('span');
    titleSpan.className = 'tab-title';
    titleSpan.textContent = tab.customTitle || tab.title;

    const startRename = () => {
      const input = document.createElement('input');
      input.className = 'tab-rename-input';
      input.value = tab.customTitle || tab.title;

      const commit = () => {
        const val = input.value.trim();
        tab.customTitle = val || null;
        renderTabs();
      };

      input.addEventListener('blur', commit);
      input.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') commit();
        if (ev.key === 'Escape') renderTabs();
      });

      el.replaceChild(input, titleSpan);
      input.focus();
      input.select();
    };

    // Double-click or right-click to rename tab
    titleSpan.addEventListener('dblclick', (e) => {
      e.stopPropagation();
      startRename();
    });
    el.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      startRename();
    });

    const closeBtn = document.createElement('span');
    closeBtn.className = 'tab-close';
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeTab(tab.id);
    });

    el.appendChild(titleSpan);
    el.appendChild(closeBtn);
    el.addEventListener('click', () => activateTab(tab.id));
    tabBar.appendChild(el);
  });

  const newTabBtn = document.createElement('button');
  newTabBtn.className = 'tab-new-btn';
  newTabBtn.title = 'New Tab';
  newTabBtn.textContent = '+';
  newTabBtn.addEventListener('click', () => createTab());
  tabBar.appendChild(newTabBtn);
}

urlForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const tab = tabs.find((t) => t.id === activeTabId);
  if (!tab) return;
  const targetUrl = normalizeUrl(urlInput.value);
  tab.webview.loadURL(targetUrl);
});

function goBack() {
  const tab = tabs.find((t) => t.id === activeTabId);
  if (tab && tab.webview.canGoBack()) tab.webview.goBack();
}

function goForward() {
  const tab = tabs.find((t) => t.id === activeTabId);
  if (tab && tab.webview.canGoForward()) tab.webview.goForward();
}

btnBack.addEventListener('click', goBack);
btnForward.addEventListener('click', goForward);

// Trackpad swipe support (macOS native swipe + 2-finger horizontal wheel swipe)
ipcRenderer.on('trackpad-swipe', (_event, direction) => {
  if (direction === 'left') goBack();
  if (direction === 'right') goForward();
});

let lastSwipeTime = 0;
window.addEventListener('wheel', (e) => {
  const now = Date.now();
  if (now - lastSwipeTime < 500) return;
  if (Math.abs(e.deltaX) > 45 && Math.abs(e.deltaX) > Math.abs(e.deltaY) * 2) {
    lastSwipeTime = now;
    if (e.deltaX < 0) goBack();
    else goForward();
  }
}, { passive: true });

btnReload.addEventListener('click', () => {
  const tab = tabs.find((t) => t.id === activeTabId);
  if (tab) tab.webview.reload();
});

btnHome.addEventListener('click', () => {
  const tab = tabs.find((t) => t.id === activeTabId);
  if (tab) tab.webview.loadURL(START_PAGE_URL);
});

btnSplit.addEventListener('click', () => {
  splitMode = !splitMode;
  btnSplit.classList.toggle('active', splitMode);
  paneRight.classList.toggle('hidden', !splitMode);

  if (splitMode) {
    const hasRightTab = tabs.some((t) => t.pane === 'right');
    if (!hasRightTab) {
      createTab(START_PAGE_URL, 'right');
    }
  } else {
    activePane = 'left';
    const leftTab = tabs.find((t) => t.pane === 'left');
    if (leftTab) activateTab(leftTab.id);
  }
});

// Start with one tab on the Daily Links start page
createTab(START_PAGE_URL, 'left');
