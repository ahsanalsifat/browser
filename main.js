const { app, BrowserWindow, ipcMain, session, powerSaveBlocker, Menu, clipboard, powerMonitor, dialog, shell } = require('electron');
const { autoUpdater } = require('electron-updater');
const { execFile } = require('child_process');
const path = require('path');
const fs = require('fs');
const https = require('https');

app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-quic');
app.commandLine.appendSwitch('disable-blink-features', 'AutomationControlled');
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=4096');

ipcMain.handle('search-suggestions', (_event, rawQuery) => {
  const query = typeof rawQuery === 'string' ? rawQuery.trim().slice(0, 160) : '';
  if (!query) return [];
  const requestUrl = `https://suggestqueries.google.com/complete/search?client=firefox&q=${encodeURIComponent(query)}`;

  return new Promise(resolve => {
    let finished = false;
    const finish = suggestions => {
      if (finished) return;
      finished = true;
      resolve(suggestions);
    };

    const request = https.get(requestUrl, {
      headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0' }
    }, response => {
      if (response.statusCode < 200 || response.statusCode >= 300) {
        response.resume();
        finish([]);
        return;
      }
      let body = '';
      response.setEncoding('utf8');
      response.on('data', chunk => {
        body += chunk;
        if (body.length > 65536) request.destroy(new Error('Suggestion response too large'));
      });
      response.on('end', () => {
        try {
          const data = JSON.parse(body);
          const suggestions = Array.isArray(data?.[1]) ? data[1] : [];
          finish(suggestions.filter(item => typeof item === 'string').slice(0, 6));
        } catch {
          finish([]);
        }
      });
    });

    request.setTimeout(4500, () => request.destroy(new Error('Suggestion request timed out')));
    request.on('error', () => finish([]));
  });
});

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 800,
    minHeight: 500,
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 14, y: 14 },
    backgroundColor: '#ffffff',
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      webviewTag: true,
      spellcheck: false,
      // Keep background pages from competing with the selected page for CPU.
      backgroundThrottling: true
    }
  });

  win.loadFile(path.join(__dirname, 'index.html'));

  win.webContents.on('context-menu', (_e, params) => {
    const template = [];
    if (params.selectionText && params.selectionText.trim()) {
      if (params.isEditable) template.push({ label: 'Cut', role: 'cut' });
      template.push({ label: 'Copy', role: 'copy' });
    }
    if (params.isEditable) {
      template.push({ label: 'Paste', role: 'paste' });
      template.push({ label: 'Select All', role: 'selectAll' });
    }
    if (template.length) {
      Menu.buildFromTemplate(template).popup({ window: win });
    }
  });

  ipcMain.on('start-page-navigate', (_event, url) => {
    win.webContents.send('start-page-navigate', url);
  });

  ipcMain.on('open-add-link-dialog', () => {
    win.webContents.send('open-add-link-dialog');
  });

  ipcMain.on('webview-history-swipe', (_event, tabId, direction) => {
    win.webContents.send('webview-history-swipe', tabId, direction);
  });

  win.on('swipe', (_event, direction) => {
    if (direction === 'left' || direction === 'right') {
      win.webContents.send('trackpad-swipe', direction);
    }
  });
}

let awakeBlockerId = null;

ipcMain.handle('set-awake', (_event, enabled) => {
  if (enabled) {
    if (awakeBlockerId === null || !powerSaveBlocker.isStarted(awakeBlockerId)) {
      awakeBlockerId = powerSaveBlocker.start('prevent-display-sleep');
    }
    return true;
  }
  if (awakeBlockerId !== null && powerSaveBlocker.isStarted(awakeBlockerId)) {
    powerSaveBlocker.stop(awakeBlockerId);
  }
  awakeBlockerId = null;
  return false;
});

ipcMain.handle('gemini-transcribe', (_event, payload) => {
  const apiKey = String(payload?.apiKey || '').trim();
  const audioBase64 = String(payload?.audioBase64 || '');
  const mimeType = String(payload?.mimeType || 'audio/webm').split(';')[0] || 'audio/webm';
  if (!apiKey || !audioBase64) {
    return Promise.resolve({ ok: false, error: 'Missing API key or audio' });
  }

  const body = JSON.stringify({
    contents: [
      {
        parts: [
          {
            text: 'Transcribe only clear human speech verbatim into plain text with normal punctuation. Ignore background noise, horns, music, or silence. If there is no clear speech, return an empty string.'
          },
          {
            inlineData: {
              mimeType,
              data: audioBase64
            }
          }
        ]
      }
    ],
    generationConfig: {
      temperature: 0
    }
  });

  return new Promise(resolve => {
    let done = false;
    const finish = res => {
      if (done) return;
      done = true;
      resolve(res);
    };

    const req = https.request(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body)
        }
      },
      res => {
        let raw = '';
        res.setEncoding('utf8');
        res.on('data', chunk => { raw += chunk; });
        res.on('end', () => {
          try {
            const json = JSON.parse(raw);
            if (res.statusCode < 200 || res.statusCode >= 300) {
              finish({ ok: false, error: json?.error?.message || `HTTP ${res.statusCode}` });
              return;
            }
            const text = (json?.candidates?.[0]?.content?.parts || [])
              .map(p => p.text || '')
              .join('')
              .trim();
            finish({ ok: true, text });
          } catch {
            finish({ ok: false, error: 'Invalid response from Gemini' });
          }
        });
      }
    );

    req.setTimeout(25000, () => {
      req.destroy(new Error('Request timed out'));
      finish({ ok: false, error: 'Gemini request timed out' });
    });
    req.on('error', err => finish({ ok: false, error: err?.message || 'Network error' }));
    req.write(body);
    req.end();
  });
});

app.on('before-quit', () => {
  if (awakeBlockerId !== null && powerSaveBlocker.isStarted(awakeBlockerId)) {
    powerSaveBlocker.stop(awakeBlockerId);
  }
});

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildWordHtml(title, url, text) {
  const paragraphs = String(text || '')
    .split(/\r?\n+/)
    .map(line => line.trim())
    .filter(Boolean)
    .map(line => `<p class="line">${escapeHtml(line)}</p>`)
    .join('\n');
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>${escapeHtml(title || 'Webpage')}</title>
<style>
  body { font-family: Calibri, Arial, sans-serif; font-size: 11pt; line-height: 1.5; color: #111111; margin: 24pt; }
  h1 { font-size: 16pt; margin: 0 0 4pt 0; }
  p.url { color: #555555; font-size: 9.5pt; margin: 0 0 14pt 0; word-break: break-all; }
  p.line { margin: 0 0 8pt 0; }
</style>
</head>
<body>
<h1>${escapeHtml(title || 'Webpage')}</h1>
${url ? `<p class="url">${escapeHtml(url)}</p>` : ''}
${paragraphs || '<p class="line">(No visible text found on this page.)</p>'}
</body>
</html>`;
}

async function saveWordDocDialog(win, payload) {
  const safeName = String(payload?.title || 'webpage')
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80) || 'webpage';
  const defaultPath = path.join(app.getPath('documents'), `${safeName}.doc`);
  const result = await dialog.showSaveDialog(win || undefined, {
    title: 'Save Page as Word Document',
    defaultPath,
    filters: [{ name: 'Word Document', extensions: ['doc'] }]
  });
  if (result.canceled || !result.filePath) return { saved: false };
  const filePath = result.filePath.toLowerCase().endsWith('.doc') ? result.filePath : `${result.filePath}.doc`;
  const html = buildWordHtml(payload?.title, payload?.url, payload?.text);
  fs.writeFileSync(filePath, '\ufeff' + html, 'utf8');
  shell.showItemInFolder(filePath);
  return { saved: true, filePath, html, title: payload?.title || safeName };
}

ipcMain.handle('save-word-doc', async (event, payload) => {
  const win = BrowserWindow.fromWebContents(event.sender) || BrowserWindow.getAllWindows()[0];
  return saveWordDocDialog(win, payload);
});

ipcMain.handle('clear-google-auth', async () => {
  const browserSession = session.fromPartition('persist:browser');
  const origins = [
    'https://accounts.google.com',
    'https://mail.google.com',
    'https://myaccount.google.com'
  ];
  for (const origin of origins) {
    try {
      await browserSession.clearStorageData({
        origin,
        storages: ['cookies', 'localstorage', 'indexdb', 'serviceworkers', 'cachestorage']
      });
    } catch {}
  }
  try {
    const cookies = await browserSession.cookies.get({ domain: 'google.com' });
    for (const c of cookies) {
      const cleanDomain = (c.domain || '').replace(/^\./, '');
      const url = `${c.secure ? 'https' : 'http'}://${cleanDomain}${c.path || '/'}`;
      await browserSession.cookies.remove(url, c.name).catch(() => {});
    }
  } catch {}
  return true;
});

function getCleanChromeUa() {
  const chromeMatch = (app.userAgentFallback || '').match(/Chrome\/[\d.]+/);
  const chromeVer = chromeMatch ? chromeMatch[0] : 'Chrome/130.0.0.0';
  const platformToken = process.platform === 'win32'
    ? 'Windows NT 10.0; Win64; x64'
    : 'Macintosh; Intel Mac OS X 10_15_7';
  return `Mozilla/5.0 (${platformToken}) AppleWebKit/537.36 (KHTML, like Gecko) ${chromeVer} Safari/537.36`;
}

function getFirefoxAuthUa() {
  const platformToken = process.platform === 'win32'
    ? 'Windows NT 10.0; Win64; x64; rv:133.0'
    : 'Macintosh; Intel Mac OS X 10.15; rv:133.0';
  return `Mozilla/5.0 (${platformToken}) Gecko/20100101 Firefox/133.0`;
}

function isGoogleAuthUrl(url) {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host === 'accounts.google.com' || host.endsWith('.accounts.google.com');
  } catch {
    return false;
  }
}

app.on('web-contents-created', (_event, contents) => {
  if (contents.getType() !== 'webview') return;
  try { contents.setBackgroundThrottling(true); } catch {}
  try { contents.setBackgroundThrottling(true); } catch {}
  const applyPinchZoom = () => {
    try { contents.setVisualZoomLevelLimits(1, 3); } catch {}
  };
  applyPinchZoom();
  contents.on('dom-ready', applyPinchZoom);
  contents.on('did-finish-load', applyPinchZoom);
  contents.on('zoom-changed', (_e, zoomDirection) => {
    try {
      const cur = contents.getZoomFactor();
      const next = Math.min(2.5, Math.max(0.5, Math.round((cur + (zoomDirection === 'in' ? 0.1 : -0.1)) * 10) / 10));
      contents.setZoomFactor(next);
    } catch {}
  });
  contents.setWindowOpenHandler(({ url, features }) => {
    if (!url || !/^https?:\/\//i.test(url)) return { action: 'deny' };
    // Keep OAuth / sized popup windows working natively, and open normal links as new tabs
    if (features && features.trim().length > 0) {
      return { action: 'allow' };
    }
    const hostWin = BrowserWindow.getAllWindows()[0];
    if (hostWin && !hostWin.isDestroyed()) {
      hostWin.webContents.send('open-url-in-tab', url);
    }
    return { action: 'deny' };
  });
  contents.on('context-menu', (_e, params) => {
    const template = [];
    if (params.selectionText && params.selectionText.trim()) {
      if (params.isEditable) template.push({ label: 'Cut', role: 'cut' });
      template.push({ label: 'Copy', role: 'copy' });
    }
    if (params.isEditable) {
      template.push({ label: 'Paste', role: 'paste' });
      template.push({ label: 'Select All', role: 'selectAll' });
    }
    if (params.linkURL) {
      if (template.length) template.push({ type: 'separator' });
      template.push({
        label: 'Open Link in New Tab',
        click: () => {
          const hostWin = BrowserWindow.fromWebContents(contents) || BrowserWindow.getAllWindows()[0];
          if (hostWin && !hostWin.isDestroyed()) hostWin.webContents.send('open-url-in-tab', params.linkURL);
        }
      });
      template.push({ label: 'Copy Link Address', click: () => clipboard.writeText(params.linkURL) });
    }
    if (!template.length) {
      if (contents.canGoBack()) template.push({ label: 'Back', click: () => contents.goBack() });
      if (contents.canGoForward()) template.push({ label: 'Forward', click: () => contents.goForward() });
      template.push({ label: 'Reload', click: () => contents.reload() });
      template.push({ type: 'separator' });
      template.push({
        label: 'Save Page as Word (.doc)',
        click: async () => {
          try {
            const data = await contents.executeJavaScript("({ title: document.title || '', url: location.href || '', text: (document.body && document.body.innerText) || document.documentElement.innerText || '' })");
            const hostWin = BrowserWindow.fromWebContents(contents) || BrowserWindow.getAllWindows()[0];
            const res = await saveWordDocDialog(hostWin, data);
            if (res?.saved && hostWin && !hostWin.isDestroyed()) {
              hostWin.webContents.send('word-doc-saved', res);
            }
          } catch {}
        }
      });
      template.push({ type: 'separator' });
      template.push({ label: 'Select All', role: 'selectAll' });
    }
    Menu.buildFromTemplate(template).popup({ window: BrowserWindow.fromWebContents(contents) || undefined });
  });
});

const BLOCKED_TRACKER_DOMAINS = new Set([
  'doubleclick.net', 'googlesyndication.com', 'googleadservices.com',
  'google-analytics.com', 'googletagmanager.com', 'googletagservices.com',
  'adservice.google.com', 'pagead2.googlesyndication.com',
  'ads.pubmatic.com', 'adnxs.com', 'rubiconproject.com', 'openx.net',
  'criteo.com', 'criteo.net', 'taboola.com', 'outbrain.com',
  'scorecardresearch.com', 'quantserve.com', 'moatads.com',
  'amazon-adsystem.com', 'facebook.net', 'connect.facebook.net',
  'analytics.twitter.com', 'ads-twitter.com', 'hotjar.com',
  'mixpanel.com', 'segment.io', 'segment.com', 'amplitude.com',
  'sentry.io', 'bugsnag.com', 'newrelic.com', 'nr-data.net'
]);

function isBlockedTrackerUrl(rawUrl) {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    if (BLOCKED_TRACKER_DOMAINS.has(host)) return true;
    const parts = host.split('.');
    for (let i = 1; i < parts.length - 1; i++) {
      if (BLOCKED_TRACKER_DOMAINS.has(parts.slice(i).join('.'))) return true;
    }
    return false;
  } catch {
    return false;
  }
}

app.whenReady().then(() => {
  const cleanUa = getCleanChromeUa();
  const firefoxUa = getFirefoxAuthUa();
  app.userAgentFallback = cleanUa;
  const browserSession = session.fromPartition('persist:browser');
  browserSession.setUserAgent(cleanUa, 'en-US,en');
  browserSession.webRequest.onBeforeRequest(
    { urls: ['http://*/*', 'https://*/*'] },
    (details, callback) => {
      if (details.resourceType !== 'mainFrame' && isBlockedTrackerUrl(details.url)) {
        callback({ cancel: true });
        return;
      }
      callback({});
    }
  );
  browserSession.webRequest.onBeforeSendHeaders(
    { urls: ['https://chatgpt.com/*', 'https://*.chatgpt.com/*', 'https://*.openai.com/*', 'https://gemini.google.com/*', 'https://accounts.google.com/*', 'https://*.accounts.google.com/*'] },
    (details, callback) => {
      const updated = { ...details.requestHeaders };
      const isGoogleAuth = isGoogleAuthUrl(details.url);
      if (isGoogleAuth) {
        for (const key of Object.keys(updated)) {
          if (/^sec-ch-ua/i.test(key) || /^x-requested-with$/i.test(key)) {
            delete updated[key];
          }
        }
        updated['User-Agent'] = firefoxUa;
        updated['Accept-Language'] = 'en-US,en;q=0.9';
        callback({ requestHeaders: updated });
        return;
      }
      for (const key of Object.keys(updated)) {
        if (/^sec-ch-ua/i.test(key) && typeof updated[key] === 'string') {
          updated[key] = updated[key].replace(/Electron|Flow\s*Browser|Custom\s*Browser/gi, 'Google Chrome');
        }
      }
      callback({ requestHeaders: updated });
    }
  );
  session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => callback(true));
  browserSession.setPermissionRequestHandler((_webContents, _permission, callback) => callback(true));
  browserSession.on('will-download', (_event, item) => {
    const fileName = item.getFilename();
    const hostWin = BrowserWindow.getAllWindows()[0];
    if (hostWin && !hostWin.isDestroyed()) {
      hostWin.webContents.send('download-status', { state: 'started', fileName });
    }
    item.once('done', (_e, state) => {
      if (hostWin && !hostWin.isDestroyed()) {
        hostWin.webContents.send('download-status', { state, fileName });
      }
    });
  });
  createWindow();
  powerMonitor.on('resume', () => {
    BrowserWindow.getAllWindows().forEach(w => {
      if (!w.isDestroyed()) w.webContents.send('system-resumed');
    });
  });
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      ...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : []),
      { role: 'fileMenu' },
      { role: 'editMenu' },
      { role: 'viewMenu' },
      { role: 'windowMenu' }
    ])
  );
  if (app.isPackaged) autoUpdater.checkForUpdatesAndNotify();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
