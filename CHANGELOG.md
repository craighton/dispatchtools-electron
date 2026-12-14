# Changelog

All notable changes to this project are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project
adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.5] - 2026-12-14

### Security

- Permission requests are now allowlisted (Electron grants everything by
  default): dispatchtools.com gets notifications, geolocation, fullscreen and
  clipboard-write; other pages only fullscreen; device pickers are blocked.
- `shell.openExternal` only receives http/https/mailto/tel URLs.
- IPC handlers verify the sender: site channels only from dispatchtools.com (or
  the offline page), toolbar channels only from the toolbar. Notification text
  is length-limited.
- faa.gov (and other `IN_APP_DOMAINS`) windows no longer get the
  `window.dispatchtools` bridge; `<webview>` embedding is blocked app-wide.
- Packaged apps contain only `package.json`, `src/`, the window icon and
  runtime dependencies — previously local builds also bundled docs, CI config,
  `.idea/` and local tool settings.
- The Windows portable `.exe` now gets the same hardening fuses as the other
  builds.
- CI: actions pinned to commit SHAs, least-privilege token permissions, no
  persisted git credentials, no dependency cache in the release workflow, and a
  concurrency guard against duplicate releases. New `ci.yml` (install, syntax
  check, runtime-dependency audit, package) and Dependabot for npm and Actions.

### Added

- **RVR Monitor** compact view in the toolbar (`/rvr/compact`).

### Fixed

- Recover from `ERR_TOO_MANY_REDIRECTS` caused by a stale cached 301 (e.g.
  Advisories after the site switched `/advzy` → `/advzy/` to `/advzy/` →
  `/advzy`): clear the HTTP cache once — cookies and login are kept — and retry.
- Linux `.rpm` build on current runners: rpm >= 4.20 runs `%install` in a
  subdirectory, so electron-installer-redhat's relative `cp usr/*` found
  nothing. Use a patched spec template (`build/rpm/spec.ejs`).
- Windows portable `.exe` on tag builds: electron-builder 27 crashed
  (`Cannot read properties of null (reading 'publish')`) when it saw a CI tag
  without a publish policy. `make:portable` now passes `--publish never` (the
  workflow uploads the `.exe` itself).

### Changed

- Toolbar: "Home" and "Open in Browser" are now icon-only buttons (tooltips
  and accessible labels unchanged), and the compact-tool buttons sit under a
  "Compact Views" heading. The toolbar Back button is removed (Back stays in the
  menu with Cmd+[ / Alt+Left).
- Update Electron 42 → 45.7.0 (42 is out of support). Electron 44+ requires
  macOS 13 or later and no longer ships 32-bit Windows builds.
- Update Electron Forge 7 → 8.0.1 and `@electron/fuses` 1 → 2.1.3;
  `update-electron-app` → 3.3.0.
- Require Node.js 24 LTS (>= 24.11.0) for development and CI (`.nvmrc`,
  `engines`) — the line Electron 45 itself embeds.
- CI: `actions/checkout` and `actions/setup-node` v4 → v7.
- Refresh transitive dependencies within their ranges.
- Allow-list the install scripts of the DMG/Squirrel build helpers
  (`allowScripts` in `package.json`), which npm 12 blocks by default.
- Replace the archived `electron-squirrel-startup` runtime dependency with an
  equivalent in-house module (`src/main/squirrelStartup.js`).
- Move the Windows portable build to electron-builder 27.0.0-alpha.17 (pinned
  exactly), which drops its deprecated and vulnerable dependency tree.
- Force current `@electron/asar`, `tar` and `image-size` under the installer
  tooling via `package.json` `overrides`.
- Build-tool audit findings drop from 60 to 12 and deprecation warnings from 9
  to 4 (all from electron-winstaller and electron-installer-common, which have
  no fixed release yet); the shipped app's dependencies have none.

## [0.1.4] - 2026-06-22

### Changed

- Hide the File/Edit/View/Window/Help menu bar on Windows and Linux — the
  toolbar chrome covers navigation. Menu keyboard shortcuts still work and Alt
  reveals the bar; macOS (system menu bar) is unchanged.

## [0.1.3] - 2026-06-22

### Changed

- Require Node.js >= 22.12.0 (Electron 42's minimum), declared in `package.json`
  `engines`, pinned in `.nvmrc`, and consumed by CI via `node-version-file`.
- Update Electron to 42.4.1 (patch).

## [0.1.2] - 2026-06-22

### Added

- Toolbar buttons that pop out the compact tools — **NAS Status**, **Weather
  Monitor**, **D-ATIS Monitor**, and **Advisories** — each into its own window so
  it can be moved to a separate monitor. The tool list lives in `config.js`.
- Single-file portable Windows build (`DispatchTools-Portable-<version>.exe`),
  produced by electron-builder and attached to each GitHub Release. It runs with
  no installation and no extraction.

### Changed

- Space-free executable names on every platform (`DispatchTools`); the Windows
  installer is now `DispatchTools-Setup.exe`.
- Replaced the Windows portable **zip** with the single-file portable **.exe**.
  The auto-updating Squirrel installer is unchanged.
- `CLAUDE.md` is no longer tracked in the repository.

### Fixed

- Linux `.deb`/`.rpm` builds failing with a "re-bundle using executableName"
  error after the executable was renamed — the maker `bin` is now pinned to
  `DispatchTools`.

## [0.1.1]

### Added

- Auto-update for packaged builds via [update.electronjs.org], wired to the
  GitHub Releases of `craighton/dispatchtools-electron`.
- A GitHub Actions release workflow that builds and publishes Windows, macOS, and
  Linux artifacts when a version tag (`v*`) is pushed.
- Production application icons: a multi-resolution macOS `.icns`, a
  multi-resolution Windows `.ico`, and a Linux `.png`, plus the installer
  (Squirrel/DMG) and runtime window icons.
- `README.md` and a proprietary, All-Rights-Reserved `LICENSE`.

## [0.1.0]

### Added

- Initial desktop shell around the live site at dispatchtools.com: native
  toolbar chrome and application menus, persisted window bounds, an offline
  fallback page, OS notifications, `dispatchtools://` deep links, single-instance
  enforcement, and compact pop-out windows for dispatcher panels.

[update.electronjs.org]: https://github.com/electron/update.electronjs.org
