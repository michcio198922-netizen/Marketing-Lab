'use strict';
const { app, BrowserWindow, ipcMain, dialog, shell, clipboard } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let mainWindow;
function dataPath() { return path.join(app.getPath('userData'), 'marketing-lab-data.json'); }
function isObject(x) { return x && typeof x === 'object' && !Array.isArray(x); }
function validStore(x) {
  return isObject(x) && ['decoders', 'scripts', 'posts'].every(k => Array.isArray(x[k]) && x[k].length <= 10000)
    && JSON.stringify(x).length <= 12 * 1024 * 1024;
}
function normalizeStore(x) {
  if (!isObject(x)) return { version: 1, decoders: [], scripts: [], posts: [] };
  return { version: 1, decoders: Array.isArray(x.decoders) ? x.decoders : [], scripts: Array.isArray(x.scripts) ? x.scripts : [], posts: Array.isArray(x.posts) ? x.posts : [] };
}
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400, height: 900, minWidth: 1050, minHeight: 690,
    show: false, backgroundColor: '#0a0c11', title: 'Marketing Lab', autoHideMenuBar: true,
    icon: path.join(__dirname, 'assets', 'icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, sandbox: true, nodeIntegration: false,
      webSecurity: true, devTools: !app.isPackaged
    }
  });
  mainWindow.loadFile('index.html');
  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file://')) event.preventDefault();
  });
}
app.whenReady().then(() => {
  ipcMain.handle('data:load', async () => {
    try { return normalizeStore(JSON.parse(await fs.readFile(dataPath(), 'utf8'))); }
    catch (e) { if (e.code === 'ENOENT') return normalizeStore(null); throw new Error('Nie można odczytać danych: ' + e.message); }
  });
  ipcMain.handle('data:save', async (_event, data) => {
    if (!validStore(data)) throw new Error('Nieprawidłowy lub zbyt duży zapis.');
    await fs.mkdir(app.getPath('userData'), { recursive: true });
    const p = dataPath(); const tmp = p + '.tmp';
    await fs.writeFile(tmp, JSON.stringify(normalizeStore(data), null, 2), 'utf8');
    // Windows rename() does not consistently replace an existing destination.
    try { await fs.rename(tmp, p); }
    catch (e) { if (e.code === 'EEXIST' || e.code === 'EPERM') { await fs.copyFile(tmp, p); await fs.unlink(tmp); } else throw e; }
    return true;
  });
  ipcMain.handle('files:video', async () => {
    const r = await dialog.showOpenDialog(mainWindow, { title: 'Wybierz film MP4', properties: ['openFile'], filters: [{ name: 'Wideo', extensions: ['mp4', 'webm', 'mov', 'm4v'] }] });
    if (r.canceled || !r.filePaths?.[0]) return null;
    return { path: r.filePaths[0], url: pathToFileURL(r.filePaths[0]).href, filename: path.basename(r.filePaths[0]) };
  });
  ipcMain.handle('clipboard:write', (_event, text) => { clipboard.writeText(String(text ?? '').slice(0, 100000)); return true; });
  ipcMain.handle('links:open', async (_event, text) => {
    let url;
    try { url = new URL(String(text)); } catch { throw new Error('Wklej prawidłowy link.'); }
    const host = url.hostname.toLowerCase();
    if (url.protocol !== 'https:' || !['tiktok.com','www.tiktok.com','vm.tiktok.com','m.tiktok.com','instagram.com','www.instagram.com','m.instagram.com'].includes(host)) {
      throw new Error('Obsługujemy tylko linki HTTPS do TikToka i Instagrama.');
    }
    await shell.openExternal(url.href); return true;
  });
  ipcMain.handle('files:backup', async (_event, data) => {
    if (!validStore(data)) throw new Error('Nieprawidłowy zestaw danych.');
    const r = await dialog.showSaveDialog(mainWindow, { title:'Eksportuj kopię zapasową', defaultPath: 'marketing-lab-backup.json', filters:[{name:'JSON',extensions:['json']}] });
    if (r.canceled || !r.filePath) return false;
    await fs.writeFile(r.filePath, JSON.stringify(normalizeStore(data), null, 2), 'utf8'); return true;
  });
  ipcMain.handle('files:import', async () => {
    const r = await dialog.showOpenDialog(mainWindow, { title:'Importuj kopię zapasową', properties:['openFile'], filters:[{name:'JSON',extensions:['json']}] });
    if (r.canceled || !r.filePaths?.[0]) return null;
    const stat = await fs.stat(r.filePaths[0]);
    if (stat.size > 12 * 1024 * 1024) throw new Error('Plik kopii jest za duży.');
    const obj = JSON.parse(await fs.readFile(r.filePaths[0], 'utf8'));
    if (!validStore(obj)) throw new Error('Nieprawidłowy plik kopii Marketing Lab.');
    return normalizeStore(obj);
  });
  ipcMain.handle('files:csv', async (_event, csv) => {
    if (typeof csv !== 'string' || csv.length > 10 * 1024 * 1024) throw new Error('Zbyt duży eksport CSV.');
    const r = await dialog.showSaveDialog(mainWindow, { title:'Eksport wyników', defaultPath:'marketing-lab-filmy.csv', filters:[{name:'CSV',extensions:['csv']}] });
    if (r.canceled || !r.filePath) return false;
    await fs.writeFile(r.filePath, '\ufeff' + csv, 'utf8'); return true;
  });
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
