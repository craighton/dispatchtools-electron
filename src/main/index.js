'use strict';

// Quit immediately if launched by the Squirrel.Windows installer (handles
// shortcut creation/removal during install/update/uninstall).
if (require('./squirrelStartup').handleSquirrelEvent()) {
  process.exit(0);
}

const path = require('path');
const { app, ipcMain, Notification, session } = require('electron');
const { PROTOCOL, COMPACT_TOOLS } = require('./config');
const {
  createMainWindow,
  getMainWindow,
  getSiteContents,
  focusMainWindow,
  loadSite,
  openCompactTool,
} = require('./window');
const { buildMenu } = require('./menu');
const { initAutoUpdates } = require('./updater');
const { deepLinkToAppUrl, findDeepLink } = require('./deepLinks');
const {
  isAppUrl,
  isLocalFileUrl,
  openExternalSafely,
  applyPermissionPolicy,
  senderUrl,
} = require('./security');

// --- Single instance --------------------------------------------------------
// A second launch (including via a deep link) should focus the running window,
// not spawn another process.
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  registerProtocolClient();

  app.on('second-instance', (_event, argv) => {
    focusMainWindow();
    handleDeepLink(findDeepLink(argv));
  });

  // macOS delivers deep links here rather than through argv.
  app.on('open-url', (event, url) => {
    event.preventDefault();
    focusMainWindow();
    handleDeepLink(url);
  });

  // Defense in depth: no page may embed a <webview> (they're disabled in our
  // webPreferences already; this also blocks any future window that forgets).
  app.on('web-contents-created', (_event, contents) => {
    contents.on('will-attach-webview', (event) => event.preventDefault());
  });

  app.whenReady().then(() => {
    applyPermissionPolicy(session.defaultSession);

    // Register IPC before the window loads so the toolbar's synchronous
    // getCompactTools() request always has a handler waiting.
    registerIpc();
    createMainWindow();
    buildMenu();
    initAutoUpdates();

    // A deep link present in the initial argv (cold start on Windows/Linux).
    handleDeepLink(findDeepLink(process.argv));

    app.on('activate', () => {
      if (getMainWindow() === null) createMainWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}

// --- Helpers ----------------------------------------------------------------

function registerProtocolClient() {
  // In dev, argv is [electron, ., ...] — register explicitly so deep links work
  // when running unpackaged on Windows.
  if (process.defaultApp && process.argv.length >= 2) {
    app.setAsDefaultProtocolClient(PROTOCOL, process.execPath, [path.resolve(process.argv[1])]);
  } else {
    app.setAsDefaultProtocolClient(PROTOCOL);
  }
}

function handleDeepLink(deepLink) {
  if (!deepLink) return;
  const target = deepLinkToAppUrl(deepLink);
  focusMainWindow();
  if (target) loadSite(target);
}

// --- IPC sender checks ------------------------------------------------------
// The main process is the security boundary, so every channel checks who sent
// it rather than trusting that only the intended page has the bridge.

// The live site (or our offline page standing in for it).
function fromSiteOrOffline(event) {
  const url = senderUrl(event);
  return isAppUrl(url) || isLocalFileUrl(url);
}

// The toolbar chrome: the main window's own webContents, showing our local file.
function fromToolbar(event) {
  const win = getMainWindow();
  return Boolean(win && event.sender === win.webContents && isLocalFileUrl(senderUrl(event)));
}

const clip = (value, max) => (typeof value === 'string' ? value.slice(0, max) : '');

function registerIpc() {
  // Renderer-triggered native notifications (exposed via the preload bridge).
  // Only the live site may raise them, with bounded string content.
  ipcMain.handle('dispatchtools:notify', (event, payload) => {
    if (!isAppUrl(senderUrl(event))) return false;
    if (!Notification.isSupported()) return false;
    const { title, body } = payload && typeof payload === 'object' ? payload : {};
    new Notification({
      title: clip(title, 200) || 'Dispatch Tools',
      body: clip(body, 1000),
    }).show();
    return true;
  });

  // Offline page "Retry" button asks the main window to reload the live site.
  ipcMain.on('dispatchtools:reload-app', (event) => {
    if (fromSiteOrOffline(event)) loadSite();
  });

  // Toolbar chrome actions (src/renderer/toolbar.html via the chrome preload).
  ipcMain.on('dispatchtools:chrome-home', (event) => {
    if (fromToolbar(event)) loadSite();
  });
  ipcMain.on('dispatchtools:chrome-open-external', (event) => {
    if (!fromToolbar(event)) return;
    const url = getSiteContents()?.getURL();
    if (url && /^https?:/i.test(url)) openExternalSafely(url);
  });

  // Compact tool buttons: hand the toolbar its button list (minus the internal
  // path) and pop the requested tool into its own window.
  ipcMain.on('dispatchtools:get-compact-tools', (event) => {
    event.returnValue = fromToolbar(event)
      ? COMPACT_TOOLS.map(({ id, label, title }) => ({ id, label, title }))
      : [];
  });
  ipcMain.on('dispatchtools:chrome-open-compact', (event, id) => {
    if (fromToolbar(event) && typeof id === 'string') openCompactTool(id);
  });
}
