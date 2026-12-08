const { app, BrowserWindow, shell, session, ipcMain } = require('electron');
const path = require('path');
const { autoUpdater } = require('electron-updater');

// Que los juegos no se pongan lentos cuando la ventana está detrás (OBS / LIVE Studio los capturan)
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
// Permitir conectarse a TikFinity (localhost) sin el aviso de "red local"
app.commandLine.appendSwitch('disable-features', 'LocalNetworkAccessChecks,PrivateNetworkAccessSendPreflights,PrivateNetworkAccessRespectPreflightResults,BlockInsecurePrivateNetworkRequests');

const ICON = path.join(__dirname, 'build', 'icon.png');
let splash = null, mainWin = null, opened = false;

const gameWindowOptions = {
  autoHideMenuBar: true, backgroundColor: '#000000', icon: ICON, width: 1280, height: 760,
  webPreferences: { backgroundThrottling: false, preload: path.join(__dirname, 'preload.js') },
};

function createSplash(){
  splash = new BrowserWindow({ width: 480, height: 320, frame: false, resizable: false, show: false, backgroundColor: '#0d0d13', icon: ICON,
    webPreferences: { preload: path.join(__dirname, 'preload.js') } });
  splash.loadFile('updater.html');
  splash.once('ready-to-show', ()=> splash.show());
}
function send(type, data){ if (splash && !splash.isDestroyed()) splash.webContents.send('updater', { type, ...data }); }

function openPanel(){
  if (opened) return; opened = true;
  mainWin = new BrowserWindow({ width: 1440, height: 900, minWidth: 1100, minHeight: 700, backgroundColor: '#0d0d13', autoHideMenuBar: true, icon: ICON, show: false,
    webPreferences: { backgroundThrottling: false, preload: path.join(__dirname, 'preload.js') } });
  mainWin.loadFile(path.join('web', 'Panel.html'));
  mainWin.webContents.setWindowOpenHandler(({ url })=>{
    if (url.startsWith('file:')) return { action: 'allow', overrideBrowserWindowOptions: gameWindowOptions };
    shell.openExternal(url); return { action: 'deny' };
  });
  mainWin.webContents.on('did-create-window', (win)=>{
    win.webContents.setWindowOpenHandler(({ url })=>{ if (url.startsWith('file:')) return { action:'allow', overrideBrowserWindowOptions: gameWindowOptions }; shell.openExternal(url); return { action:'deny' }; });
  });
  mainWin.once('ready-to-show', ()=>{ mainWin.show(); if (splash && !splash.isDestroyed()) splash.close(); });
  mainWin.on('closed', ()=> app.quit());
}

function checkUpdates(){
  if (!app.isPackaged){ send('status', { text: 'Modo desarrollo' }); return setTimeout(openPanel, 800); }
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  let timer = setTimeout(()=>{ send('status', { text: 'Sin respuesta del servidor, abriendo…' }); openPanel(); }, 20000);
  autoUpdater.on('checking-for-update', ()=> send('status', { text: 'Buscando actualizaciones…' }));
  autoUpdater.on('update-available', (info)=>{ clearTimeout(timer); send('available', { version: info.version, text: 'Descargando la versión ' + info.version + '…' }); });
  autoUpdater.on('download-progress', (p)=> send('progress', { percent: p.percent, speed: p.bytesPerSecond }));
  autoUpdater.on('update-downloaded', (info)=>{ send('installing', { text: 'Instalando la versión ' + info.version + '…' }); setTimeout(()=> autoUpdater.quitAndInstall(true, true), 1500); });
  autoUpdater.on('update-not-available', ()=>{ clearTimeout(timer); send('status', { text: '¡Todo al día!' }); setTimeout(openPanel, 700); });
  autoUpdater.on('error', (err)=>{ clearTimeout(timer); send('status', { text: 'Sin conexión a actualizaciones, abriendo…' }); console.error(err); setTimeout(openPanel, 1200); });
  autoUpdater.checkForUpdates().catch(()=>{});
}

ipcMain.handle('app-version', ()=> app.getVersion());

app.whenReady().then(()=>{
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb)=> cb(true));
  session.defaultSession.setPermissionCheckHandler(()=> true);
  createSplash();
  splash.webContents.once('did-finish-load', checkUpdates);
});
app.on('window-all-closed', ()=> app.quit());
