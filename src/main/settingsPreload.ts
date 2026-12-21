// Preload for the settings panel.
import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('donSettings', {
  get: () => ipcRenderer.invoke('settings:get'),
  set: (patch: unknown) => ipcRenderer.invoke('settings:set', patch),
  preview: (mode: string, level?: string) => ipcRenderer.send('settings:preview', mode, level),
  resetPosition: () => ipcRenderer.send('settings:reset-position'),
  placeTarget: () => ipcRenderer.send('settings:place-target'),
  openFile: () => ipcRenderer.send('settings:open-file'),
  close: () => ipcRenderer.send('settings:close'),
  onUpdate: (cb: (s: unknown) => void) => { ipcRenderer.on('settings:update', (_e, s) => cb(s)); },
});
