const { app, BrowserWindow, ipcMain } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('path');

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 800,
    minHeight: 500,
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 14, y: 14 },
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      webviewTag: true
    }
  });

  win.loadFile(path.join(__dirname, 'index.html'));

  // Forward start-page link clicks to the renderer
  ipcMain.on('start-page-navigate', (event, url) => {
    win.webContents.send('start-page-navigate', url);
  });

  ipcMain.on('open-add-link-dialog', () => {
    win.webContents.send('open-add-link-dialog');
  });

  ipcMain.on('webview-history-swipe', (_event, tabId, direction) => {
    win.webContents.send('webview-history-swipe', tabId, direction);
  });

  // Forward macOS trackpad swipes
  win.on('swipe', (_event, direction) => {
    if (direction === 'left' || direction === 'right') {
      win.webContents.send('trackpad-swipe', direction);
    }
  });
}

app.whenReady().then(() => {
  createWindow();
  if (app.isPackaged) autoUpdater.checkForUpdatesAndNotify();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
