const { app, BrowserWindow, Tray, Menu, ipcMain, nativeImage, screen, net } = require('electron');
const path = require('path');
const fs = require('fs');

const DEFAULTS = {
  school: null,            // { atpt, code, name, address }
  baseball: false,
  teamColor: '#d6001c',
  alwaysOnTop: false,
  autoStart: true,
  zoom: 1,
  apiKey: '',
  favorites: [],           // 좋아하는 메뉴 키워드
  pos: null                // { x, y }
};

let settings = { ...DEFAULTS };
let widget = null;
let settingsWin = null;
let tray = null;
let quitting = false;

const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');

function loadSettings() {
  try {
    settings = { ...DEFAULTS, ...JSON.parse(fs.readFileSync(settingsFile(), 'utf8')) };
  } catch (e) {
    settings = { ...DEFAULTS };
  }
}

function saveSettings() {
  try {
    fs.mkdirSync(path.dirname(settingsFile()), { recursive: true });
    fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2), 'utf8');
  } catch (e) {
    console.error('settings save failed', e);
  }
}

function applyAutoStart() {
  if (!app.isPackaged) return;
  // 사용자 계정 단위 등록이라 관리자 권한이 필요 없음
  app.setLoginItemSettings({ openAtLogin: !!settings.autoStart, path: process.env.PORTABLE_EXECUTABLE_FILE || process.execPath });
}

function visiblePos(pos, w, h) {
  if (!pos) return null;
  const ok = screen.getAllDisplays().some((d) => {
    const a = d.workArea;
    return pos.x >= a.x - w + 60 && pos.x <= a.x + a.width - 60 && pos.y >= a.y && pos.y <= a.y + a.height - 60;
  });
  return ok ? pos : null;
}

function createWidget() {
  const w = Math.round(320 * settings.zoom);
  const h = Math.round(560 * settings.zoom);
  const area = screen.getPrimaryDisplay().workArea;
  const pos = visiblePos(settings.pos, w, h) || { x: area.x + area.width - w - 24, y: area.y + 24 };

  widget = new BrowserWindow({
    x: pos.x, y: pos.y, width: w, height: h,
    frame: false, transparent: true, resizable: false, maximizable: false,
    skipTaskbar: true, show: false, hasShadow: false,
    alwaysOnTop: !!settings.alwaysOnTop,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  widget.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  widget.webContents.on('did-finish-load', () => widget.webContents.setZoomFactor(settings.zoom));
  widget.once('ready-to-show', () => widget.showInactive());

  let moveTimer = null;
  widget.on('moved', () => {
    clearTimeout(moveTimer);
    moveTimer = setTimeout(() => {
      const [x, y] = widget.getPosition();
      settings.pos = { x, y };
      saveSettings();
    }, 300);
  });
  widget.on('close', (e) => {
    if (!quitting) { e.preventDefault(); widget.hide(); }
  });
}

function openSettings() {
  if (settingsWin && !settingsWin.isDestroyed()) { settingsWin.show(); settingsWin.focus(); return; }
  settingsWin = new BrowserWindow({
    width: 440, height: 720, resizable: false, minimizable: false, maximizable: false,
    title: '급식 알림장 설정', autoHideMenuBar: true, show: false,
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  settingsWin.setMenu(null);
  settingsWin.loadFile(path.join(__dirname, 'renderer', 'settings.html'));
  settingsWin.once('ready-to-show', () => settingsWin.show());
}

function toggleWidget() {
  if (!widget) return;
  if (widget.isVisible()) widget.hide(); else widget.showInactive();
  buildTrayMenu();
}

function buildTrayMenu() {
  const menu = Menu.buildFromTemplate([
    { label: widget && widget.isVisible() ? '위젯 숨기기' : '위젯 보이기', click: toggleWidget },
    { label: '설정', click: openSettings },
    { label: '새로고침', click: () => widget && widget.webContents.send('refresh') },
    { type: 'separator' },
    { label: '항상 위에 표시', type: 'checkbox', checked: !!settings.alwaysOnTop, click: (i) => updateSettings({ alwaysOnTop: i.checked }) },
    { type: 'separator' },
    { label: '종료', click: () => { quitting = true; app.quit(); } }
  ]);
  tray.setContextMenu(menu);
}

function createTray() {
  const img = nativeImage.createFromPath(path.join(__dirname, 'build', 'icon.png')).resize({ width: 16, height: 16 });
  tray = new Tray(img);
  tray.setToolTip('급식 알림장');
  tray.on('click', toggleWidget);
  buildTrayMenu();
}

function updateSettings(patch) {
  const prevZoom = settings.zoom;
  settings = { ...settings, ...patch };
  saveSettings();
  if (widget) {
    widget.setAlwaysOnTop(!!settings.alwaysOnTop);
    if (settings.zoom !== prevZoom) widget.webContents.setZoomFactor(settings.zoom);
    widget.webContents.send('settings', settings);
  }
  if ('autoStart' in patch) applyAutoStart();
  if (tray) buildTrayMenu();
  return settings;
}

// ---- 나이스 교육정보 개방 포털 ----
async function neis(endpoint, params) {
  const q = new URLSearchParams({ Type: 'json', pIndex: '1', pSize: '100', ...params });
  if (settings.apiKey) q.set('KEY', settings.apiKey.trim());
  const res = await net.fetch(`https://open.neis.go.kr/hub/${endpoint}?${q.toString()}`);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const data = await res.json();
  const block = data[endpoint];
  if (!block) {
    const code = data.RESULT && data.RESULT.CODE;
    if (code === 'INFO-200') return [];
    throw new Error((data.RESULT && data.RESULT.MESSAGE) || '알 수 없는 응답');
  }
  return block[1].row || [];
}

ipcMain.handle('settings:get', () => settings);
ipcMain.handle('settings:set', (_e, patch) => updateSettings(patch));
ipcMain.handle('settings:open', () => openSettings());

ipcMain.handle('school:search', async (_e, name) => {
  const rows = await neis('schoolInfo', { SCHUL_NM: name });
  return rows.map((r) => ({ atpt: r.ATPT_OFCDC_SC_CODE, code: r.SD_SCHUL_CODE, name: r.SCHUL_NM, address: r.ORG_RDNMA || '', kind: r.SCHUL_KND_SC_NM || '' }));
});

ipcMain.handle('meal:get', async (_e, from, to) => {
  if (!settings.school) return [];
  const rows = await neis('mealServiceDietInfo', {
    ATPT_OFCDC_SC_CODE: settings.school.atpt,
    SD_SCHUL_CODE: settings.school.code,
    MMEAL_SC_CODE: '2', // 중식
    MLSV_FROM_YMD: from,
    MLSV_TO_YMD: to
  });
  return rows.map((r) => ({ date: r.MLSV_YMD, dishes: r.DDISH_NM, kcal: r.CAL_INFO }));
});

ipcMain.on('widget:resize', (_e, cssW, cssH) => {
  if (!widget) return;
  const w = Math.ceil(cssW * settings.zoom);
  const h = Math.ceil(cssH * settings.zoom);
  const [cw, ch] = widget.getSize();
  if (cw !== w || ch !== h) widget.setSize(w, h);
});

// ---- 시작 ----
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => { if (widget) widget.showInactive(); openSettings(); });
  app.whenReady().then(() => {
    loadSettings();
    applyAutoStart();
    createWidget();
    createTray();
    if (!settings.school) openSettings();
  });
  app.on('before-quit', () => { quitting = true; });
  app.on('window-all-closed', (e) => { if (!quitting) e.preventDefault(); });
}
