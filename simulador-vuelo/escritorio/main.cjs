// Ventana de escritorio: abre el mismo HTML del juego a pantalla completa, sin internet.
const { app, BrowserWindow, Menu, session, shell } = require('electron'); const path = require('node:path'); const fs = require('node:fs');
app.commandLine.appendSwitch('force_high_performance_gpu'); app.commandLine.appendSwitch('ignore-gpu-blocklist'); app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
if (!app.requestSingleInstanceLock()) app.quit();
const juego = [path.join(__dirname, 'PampaVFR.html'), path.join(__dirname, '..', 'dist', 'PampaVFR.html')].find(f => fs.existsSync(f)); let v = null;
function abrir() {
  Menu.setApplicationMenu(null); const permitidos = ['pointerLock', 'fullscreen']; session.defaultSession.setPermissionRequestHandler((w, p, si) => si(permitidos.includes(p))); session.defaultSession.setPermissionCheckHandler((w, p) => permitidos.includes(p));
  v = new BrowserWindow({ width: 1600, height: 900, minWidth: 960, minHeight: 600, show: false, fullscreen: !process.argv.includes('--ventana'), backgroundColor: '#05080c', title: 'Pampa VFR', autoHideMenuBar: true, icon: path.join(__dirname, 'icono.png'), webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false, spellcheck: false } });
  v.once('ready-to-show', () => v.show()); v.loadFile(juego); v.webContents.setWindowOpenHandler(({ url }) => { if (/^https:/.test(url)) shell.openExternal(url); return { action: 'deny' }; }); v.webContents.on('will-navigate', e => e.preventDefault());
  v.webContents.on('before-input-event', (e, k) => { if (k.type !== 'keyDown') return; if (k.key === 'F11' || k.key === 'Enter' && k.alt) { v.setFullScreen(!v.isFullScreen()); e.preventDefault(); } if (k.key === 'F12' && k.shift) v.webContents.openDevTools({ mode: 'detach' }); });
  v.on('closed', () => { v = null; });
}
app.on('second-instance', () => { if (v) { if (v.isMinimized()) v.restore(); v.focus(); } }); app.whenReady().then(abrir); app.on('window-all-closed', () => app.quit());
