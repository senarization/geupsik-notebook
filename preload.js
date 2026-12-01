const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (patch) => ipcRenderer.invoke('settings:set', patch),
  openSettings: () => ipcRenderer.invoke('settings:open'),
  searchSchool: (name) => ipcRenderer.invoke('school:search', name),
  getMeals: (from, to) => ipcRenderer.invoke('meal:get', from, to),
  resize: (w, h) => ipcRenderer.send('widget:resize', w, h),
  onSettings: (fn) => ipcRenderer.on('settings', (_e, s) => fn(s)),
  onRefresh: (fn) => ipcRenderer.on('refresh', () => fn())
});
