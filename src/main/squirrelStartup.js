'use strict';

// Squirrel.Windows install/update/uninstall hooks. The Squirrel installer
// launches the app with a --squirrel-* flag at each lifecycle step; the app must
// create/remove its Start menu + desktop shortcuts via Update.exe and exit
// without opening a window.
//
// Replaces the archived `electron-squirrel-startup` package with the same
// behavior (minus its `debug` dependency).

const path = require('path');
const { spawn } = require('child_process');

function runUpdateExe(args) {
  // Update.exe lives one level above the versioned app-x.y.z folder.
  const updateExe = path.resolve(path.dirname(process.execPath), '..', 'Update.exe');
  // Detached + ignored stdio so Update.exe keeps running after we exit.
  spawn(updateExe, args, { detached: true, stdio: 'ignore' }).unref();
}

/**
 * Handle a Squirrel.Windows lifecycle launch, if this is one.
 * @returns {boolean} true when the app was launched by Squirrel and should exit.
 */
function handleSquirrelEvent() {
  if (process.platform !== 'win32') return false;

  const target = path.basename(process.execPath);
  switch (process.argv[1]) {
    case '--squirrel-install':
    case '--squirrel-updated':
      runUpdateExe([`--createShortcut=${target}`]);
      return true;
    case '--squirrel-uninstall':
      runUpdateExe([`--removeShortcut=${target}`]);
      return true;
    case '--squirrel-obsolete':
      return true;
    default:
      return false;
  }
}

module.exports = { handleSquirrelEvent };
