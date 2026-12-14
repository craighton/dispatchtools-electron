const path = require('path');
const { FusesPlugin } = require('@electron-forge/plugin-fuses');
const { FuseV1Options, FuseVersion } = require('@electron/fuses');

// Only these paths ship inside app.asar. Everything else in the project folder
// (docs, CI config, editor/IDE folders, local tool settings, build config) stays
// out of the packaged app. Forge prunes devDependencies from node_modules itself.
const PACKAGED_PATHS = [/^\/package\.json$/, /^\/src(\/|$)/, /^\/assets$/, /^\/assets\/icon\.png$/, /^\/node_modules(\/|$)/];

module.exports = {
  packagerConfig: {
    asar: true,
    ignore: (file) => file !== '' && !PACKAGED_PATHS.some((re) => re.test(file)),
    name: 'Dispatch Tools',
    executableName: 'DispatchTools',
    icon: 'assets/icon',
    appBundleId: 'com.dispatchtools.desktop',
    // Registers the dispatchtools:// deep-link scheme in the macOS Info.plist.
    protocols: [
      {
        name: 'Dispatch Tools',
        schemes: ['dispatchtools'],
      },
    ],
  },
  rebuildConfig: {},
  makers: [
    // Windows installer
    {
      name: '@electron-forge/maker-squirrel',
      config: {
        // Squirrel/NuGet package id — must be space-free, so it stays
        // "DispatchTools". The user-facing app name ("Dispatch Tools") comes
        // from packagerConfig.name above.
        name: 'DispatchTools',
        // The installed app executable Squirrel launches — must match
        // packagerConfig.executableName so Squirrel finds it.
        exe: 'DispatchTools.exe',
        // Installer filename — keep it space-free too (default would be
        // "Dispatch Tools Setup.exe").
        setupExe: 'DispatchTools-Setup.exe',
        // Icon shown in the installer wizard and Add/Remove Programs.
        setupIcon: 'assets/icon.ico',
      },
    },
    // macOS ZIP — required for Squirrel.Mac auto-update (DMG is the human
    // installer). The Windows portable build is a single self-extracting .exe
    // produced by electron-builder instead (see electron-builder.yml /
    // `npm run make:portable`), not a Forge zip.
    {
      name: '@electron-forge/maker-zip',
      platforms: ['darwin'],
    },
    {
      name: '@electron-forge/maker-dmg',
      config: {
        // Volume icon for the mounted DMG installer window.
        icon: 'assets/icon.icns',
      },
      platforms: ['darwin'],
    },
    // Linux. `bin` must match packagerConfig.executableName ('DispatchTools'),
    // otherwise the deb/rpm makers look for a "Dispatch Tools" binary that
    // doesn't exist and fail with a "re-bundle using executableName" error.
    {
      name: '@electron-forge/maker-deb',
      config: {
        options: {
          bin: 'DispatchTools',
          mimeType: ['x-scheme-handler/dispatchtools'],
        },
      },
    },
    {
      name: '@electron-forge/maker-rpm',
      config: {
        options: {
          bin: 'DispatchTools',
          // Patched spec template for rpm >= 4.20 (see the file's header).
          specTemplate: path.join(__dirname, 'build', 'rpm', 'spec.ejs'),
        },
      },
    },
  ],
  // `npm run publish` uploads the built artifacts to a GitHub Release. Installed
  // apps then auto-update from that release via update.electronjs.org (wired in
  // src/main/updater.js, gated on config.UPDATE_REPO). Requires a GITHUB_TOKEN
  // env var with `repo` scope when publishing. The repo must be PUBLIC for the
  // free update service to serve it.
  publishers: [
    {
      name: '@electron-forge/publisher-github',
      config: {
        repository: { owner: 'craighton', name: 'dispatchtools-electron' },
        prerelease: false,
        // Set draft:false so the release is live (and updatable) immediately on
        // publish. Flip to true if you'd rather review releases before they ship.
        draft: false,
      },
    },
  ],
  plugins: [
    {
      name: '@electron-forge/plugin-auto-unpack-natives',
      config: {},
    },
    // Hardens the packaged app by flipping Electron fuses.
    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      [FuseV1Options.EnableCookieEncryption]: true,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
      // Must stay ON: the toolbar and offline pages load from file:// inside
      // app.asar, and with this fuse off Electron refuses to render them (blank
      // toolbar, no offline page). Turning it off would need those pages served
      // via a custom app:// protocol instead.
      [FuseV1Options.GrantFileProtocolExtraPrivileges]: true,
    }),
  ],
};
