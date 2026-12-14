'use strict';

// Security helpers shared by the main process: which origins are trusted, which
// URLs may be handed to the OS, which permissions pages get, and which senders
// may use which IPC channels. Kept in one place so the policy is auditable.

const { shell } = require('electron');
const { ALLOWED_HOSTS } = require('./config');

// Schemes the OS may open on the site's behalf. Anything else (file:, smb:,
// custom app schemes, javascript:, ...) is dropped: shell.openExternal with
// attacker-influenced URLs is a known code-execution vector.
const EXTERNAL_SCHEMES = new Set(['https:', 'http:', 'mailto:', 'tel:']);

// Permissions the primary site actually uses (notifications for alerts,
// geolocation for location-aware tools, fullscreen, copy buttons). Everything
// else (camera, microphone, MIDI, HID/USB/serial, ...) is denied, and other
// origins (e.g. faa.gov windows) get nothing beyond fullscreen.
const APP_PERMISSIONS = new Set([
  'notifications',
  'geolocation',
  'fullscreen',
  'clipboard-sanitized-write',
]);
const OTHER_PERMISSIONS = new Set(['fullscreen']);

function parse(url) {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

// True for the primary site (https, or http only for a local dev override).
function isAppUrl(url) {
  const u = parse(url);
  if (!u) return false;
  if (ALLOWED_HOSTS.includes(u.hostname.toLowerCase())) return u.protocol === 'https:';
  // DISPATCHTOOLS_URL=http://localhost:8080 for local development.
  const devBase = process.env.DISPATCHTOOLS_URL && parse(process.env.DISPATCHTOOLS_URL);
  return Boolean(devBase && u.origin === devBase.origin);
}

// Our own bundled pages (offline fallback, toolbar chrome).
function isLocalFileUrl(url) {
  const u = parse(url);
  return Boolean(u && u.protocol === 'file:');
}

// Open a URL in the user's default app only if its scheme is safe.
function openExternalSafely(url) {
  const u = parse(url);
  if (!u || !EXTERNAL_SCHEMES.has(u.protocol)) {
    console.warn('[security] blocked openExternal for', u ? u.protocol : 'invalid URL');
    return false;
  }
  shell.openExternal(u.toString()).catch(() => {});
  return true;
}

function permissionAllowed(permission, requestingUrl) {
  if (isAppUrl(requestingUrl)) return APP_PERMISSIONS.has(permission);
  return OTHER_PERMISSIONS.has(permission);
}

// Electron grants every permission request by default; replace that with an
// allowlist keyed on the requesting origin.
function applyPermissionPolicy(session) {
  session.setPermissionRequestHandler((wc, permission, callback, details) => {
    const origin = (details && (details.requestingUrl || details.securityOrigin)) || wc.getURL();
    callback(permissionAllowed(permission, origin));
  });
  session.setPermissionCheckHandler((wc, permission, requestingOrigin) => {
    return permissionAllowed(permission, requestingOrigin || (wc && wc.getURL()));
  });
  // No device pickers (WebHID / WebUSB / Web Serial / Bluetooth) for any page.
  session.setDevicePermissionHandler(() => false);
}

// URL of the frame that sent an IPC message ('' if it's gone).
function senderUrl(event) {
  return (event.senderFrame && event.senderFrame.url) || '';
}

module.exports = {
  isAppUrl,
  isLocalFileUrl,
  openExternalSafely,
  applyPermissionPolicy,
  senderUrl,
};
