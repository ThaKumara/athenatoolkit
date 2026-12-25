const { app, BrowserWindow, Menu, ipcMain, dialog, shell } = require('electron');
const path = require('path'), fs = require('fs');

app.setPath('userData', path.join(app.getPath('appData'), 'ATHENA'));
const BASE = path.join(process.env.PUBLIC || 'C:\\Users\\Public', 'ATHENA');   // same folder for every Windows user, so the shared plugin needs no per-user paths
const INBOX = path.join(BASE, 'inbox');
const EXE = process.env.PORTABLE_EXECUTABLE_FILE || process.execPath;
function publishExePath() { try { fs.mkdirSync(INBOX, { recursive: true }); fs.writeFileSync(path.join(BASE, 'athena-path.txt'), EXE); } catch {} }
let win = null, ready = false, queue = [];
const busy = new Set();

function flush() { if (ready && win && queue.length) win.webContents.send('zb:files', queue.splice(0)); }
async function stable(p) {               // wait until ZBrush finished writing the file
  let last = -1;
  for (let i = 0; i < 60; i++) {
    let s; try { s = fs.statSync(p).size; } catch { return null; }
    if (s > 0 && s === last) { try { const b = fs.readFileSync(p); fs.unlinkSync(p); return b; } catch {} }
    last = s; await new Promise(r => setTimeout(r, 400));
  }
  return null;
}
function scan() {
  let list = []; try { list = fs.readdirSync(INBOX); } catch { return; }
  for (const f of list) {
    if (!/\.(obj|stl)$/i.test(f) || busy.has(f)) continue;
    busy.add(f);
    stable(path.join(INBOX, f)).then(b => { if (b) { queue.push({ name: f, data: b }); flush(); } }).finally(() => busy.delete(f));
  }
}

/* ZBrush plugin install */
function zbDirs() {
  const out = new Set(), tryDir = d => { try { if (fs.statSync(d).isDirectory()) out.add(d); } catch {} };
  const docs = path.join(process.env.PUBLIC || 'C:\\Users\\Public', 'Documents');
  try { for (const d of fs.readdirSync(docs)) if (/^ZBrushData/i.test(d)) tryDir(path.join(docs, d, 'ZPlugs64')); } catch {}
  for (const base of [process.env.ProgramFiles, process.env['ProgramFiles(x86)']].filter(Boolean)) {
    const walk = (dir, depth) => {
      let l = []; try { l = fs.readdirSync(dir); } catch { return; }
      for (const d of l) { if (!/zbrush|maxon|pixologic/i.test(d)) continue;
        const p = path.join(dir, d); tryDir(path.join(p, 'ZStartup', 'ZPlugs64')); if (depth < 1) walk(p, depth + 1); }
    };
    walk(base, 0);
  }
  return [...out];
}
const fwd = p => p.replace(/\\/g, '/');
// Same three files you paste by hand into ZPlugs64: athena.zsc, athena.txt and AthenaData\athena_launcher.dll (copied unchanged).
const PLUGIN_FILES = [['athena.zsc', 'athena.zsc'], ['athena.txt', 'athena.txt'], [path.join('dll', 'athena_launcher.dll'), path.join('AthenaData', 'athena_launcher.dll')]];
const MAIN = 'athena.zsc', STALE = '';
const psq = s => "'" + String(s).replace(/'/g, "''") + "'";
function verify(dir, stage) { return PLUGIN_FILES.every(([src, dst]) => { try { return fs.statSync(path.join(dir, dst)).size === fs.statSync(path.join(stage, path.basename(src))).size; } catch { return false; } }); }
async function installTo(dir) {
  try {
    publishExePath();
    // stage the files UNCHANGED (byte-for-byte copy, no text processing) in a temp folder, then copy them into ZPlugs64
    const stage = path.join(require('os').tmpdir(), 'athena-plugin'); fs.mkdirSync(stage, { recursive: true });
    for (const [src] of PLUGIN_FILES) fs.copyFileSync(path.join(__dirname, 'plugin', src), path.join(stage, path.basename(src)));
    try {
      fs.mkdirSync(path.join(dir, 'AthenaData'), { recursive: true });
      for (const [src, dst] of PLUGIN_FILES) fs.copyFileSync(path.join(stage, path.basename(src)), path.join(dir, dst));
    } catch (e) {
      if (!['EPERM', 'EACCES', 'EBUSY'].includes(e.code)) throw e;
      // Program Files is write-protected: ask Windows for permission (UAC prompt) and copy with admin rights
      const ps = `$d=${psq(dir)}; $s=${psq(stage)}; New-Item -ItemType Directory -Force -Path "$d\\AthenaData" | Out-Null; ` +
        `Copy-Item -Force "$s\\athena.zsc" "$d\\athena.zsc"; Copy-Item -Force "$s\\athena.txt" "$d\\athena.txt"; Copy-Item -Force "$s\\athena_launcher.dll" "$d\\AthenaData\\athena_launcher.dll"`;
      const enc = Buffer.from(ps, 'utf16le').toString('base64');
      await new Promise(res => require('child_process').execFile('powershell.exe', ['-NoProfile', '-Command',
        `Start-Process powershell -Verb RunAs -Wait -WindowStyle Hidden -ArgumentList '-NoProfile','-EncodedCommand','${enc}'`], () => res()));
    }
    const sha = f => { try { return require('crypto').createHash('sha256').update(fs.readFileSync(f)).digest('hex').slice(0, 12); } catch { return 'missing'; } };
    const info = PLUGIN_FILES.map(([src, dst]) => { const a = sha(path.join(stage, path.basename(src))), b = sha(path.join(dir, dst)), n = (() => { try { return fs.statSync(path.join(dir, dst)).size; } catch { return 0; } })(); return `${path.basename(dst)}: ${n} bytes, ${b} ${a === b ? '(identical to source)' : '(DIFFERENT from source ' + a + ')'}`; }).join('\n');
    try { fs.appendFileSync(path.join(BASE, 'install-log.txt'), `[${new Date().toISOString()}] ${dir}\n${info}\n\n`); } catch {}
    if (!verify(dir, stage)) return { dir, ok: false, err: 'files were not copied (permission denied or UAC was cancelled)', info };
    return { dir, ok: true, compiled: true, info };
  } catch (e) { return { dir, ok: false, err: e.code || e.message }; }
}
/* Blender addon install (user folder, no admin rights needed) */
function blDirs() {
  const root = path.join(app.getPath('appData'), 'Blender Foundation', 'Blender'), out = [];
  try { for (const d of fs.readdirSync(root)) if (/^\d+\.\d+/.test(d) && fs.statSync(path.join(root, d)).isDirectory()) out.push(path.join(root, d)); } catch {}
  return out;
}
const blTarget = dir => path.join(dir, 'scripts', 'startup', 'athena_blender.py');
function blInstallTo(dir) {
  try {
    publishExePath();
    fs.mkdirSync(path.dirname(blTarget(dir)), { recursive: true });
    fs.copyFileSync(path.join(__dirname, 'plugin', 'blender', 'athena_blender.py'), blTarget(dir));
    const ok = fs.statSync(blTarget(dir)).size === fs.statSync(path.join(__dirname, 'plugin', 'blender', 'athena_blender.py')).size;
    return ok ? { dir, ok: true } : { dir, ok: false, err: 'copy check failed' };
  } catch (e) { return { dir, ok: false, err: e.code || e.message }; }
}
ipcMain.handle('bl:detect', () => blDirs().map(dir => ({ dir, installed: fs.existsSync(blTarget(dir)) })));
ipcMain.handle('bl:install', () => { const d = blDirs(); return d.length ? { results: d.map(blInstallTo) } : { none: true }; });
ipcMain.handle('bl:pick', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Select the Blender version folder (for example ...\\\\Blender Foundation\\\\Blender\\\\4.2)', properties: ['openDirectory'], defaultPath: path.join(app.getPath('appData'), 'Blender Foundation', 'Blender') });
  return r.canceled ? null : { results: [blInstallTo(r.filePaths[0])] };
});
ipcMain.handle('zb:detect', () => zbDirs().map(dir => ({ dir, installed: fs.existsSync(path.join(dir, 'athena.zsc')) || fs.existsSync(path.join(dir, 'athena.txt')) })));
ipcMain.handle('zb:install', async () => { let d = zbDirs(); const zs = d.filter(x => /[\\/]ZStartup[\\/]/i.test(x)); if (zs.length) d = zs; if (!d.length) return { none: true }; const results = []; for (const x of d) results.push(await installTo(x)); return { results }; });
ipcMain.handle('zb:manual', async () => {
  const stage = path.join(require('os').tmpdir(), 'athena-plugin'); fs.mkdirSync(path.join(stage, 'AthenaData'), { recursive: true });
  for (const f of ['athena.zsc', 'athena.txt']) fs.copyFileSync(path.join(__dirname, 'plugin', f), path.join(stage, f));
  fs.copyFileSync(path.join(__dirname, 'plugin', 'dll', 'athena_launcher.dll'), path.join(stage, 'AthenaData', 'athena_launcher.dll'));
  shell.openPath(stage); const d = zbDirs().filter(x => /[\\/]ZStartup[\\/]/i.test(x)); if (d[0]) shell.openPath(d[0]);
  return { stage, target: d[0] || null };
});
ipcMain.handle('zb:pick', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Select the ZBrush ZPlugs64 folder', properties: ['openDirectory'] });
  return r.canceled ? null : { results: [await installTo(r.filePaths[0])] };
});
/* auto update from GitHub Releases (installed version only): the page shows a button once the download is done */
let updater = null, updateVersion = null;
function sendUpdate() { if (ready && win && updateVersion) win.webContents.send('up:ready', updateVersion); }
function checkUpdates() {
  if (!app.isPackaged) return;
  updater = require('electron-updater').autoUpdater;
  updater.on('error', e => { if (win) win.setProgressBar(-1); console.warn('Update check failed:', e.message); });
  updater.on('download-progress', p => { if (win) win.setProgressBar(p.percent / 100); });
  updater.on('update-downloaded', info => { if (win) win.setProgressBar(-1); updateVersion = info.version; sendUpdate(); });
  const check = () => updater.checkForUpdates().catch(() => {});
  check(); setInterval(check, 30 * 60 * 1000);
}
ipcMain.on('up:install', () => { if (updater && updateVersion) updater.quitAndInstall(true, true); });
ipcMain.on('zb:ready', () => { ready = true; scan(); flush(); sendUpdate(); });

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); scan(); } });
  app.whenReady().then(() => {
    fs.mkdirSync(INBOX, { recursive: true });
    publishExePath();
    Menu.setApplicationMenu(null);
    win = new BrowserWindow({ width: 1400, height: 900, minWidth: 900, minHeight: 600, backgroundColor: '#0b0708', title: 'ATHENA', show: false, autoHideMenuBar: true,
      webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false } });
    win.loadFile(path.join(__dirname, 'app', 'index.html'));
    win.once('ready-to-show', () => { win.show(); win.focus(); checkUpdates(); });
    let t; try { fs.watch(INBOX, () => { clearTimeout(t); t = setTimeout(scan, 250); }); } catch {}
  });
  app.on('window-all-closed', () => app.quit());
}
