// Preload for the character overlay: a tiny, explicit bridge.
import { contextBridge, ipcRenderer } from 'electron';

const on = (ch: string) => (cb: (payload: any) => void) => { ipcRenderer.on(ch, (_e, p) => cb(p)); };

contextBridge.exposeInMainWorld('donBridge', {
  onState: on('don:state'),
  onSettings: on('don:settings'),
  onCue: on('don:cue'),
  ready: () => ipcRenderer.send('don:ready'),
  hidden: () => ipcRenderer.send('don:hidden'),
  setInteractive: (v: boolean) => ipcRenderer.send('don:interactive', !!v),
  onPlaceTarget: on('don:place-target'),
  setHome: (edge: 'left' | 'right', bottom: number) => ipcRenderer.send('don:home', { edge, bottom }),
  targetDone: (t: { x: number; y: number } | null) => ipcRenderer.send('don:target-done', t),
  resolveTarget: () => ipcRenderer.invoke('don:resolve-target'),
  openSettings: () => ipcRenderer.send('don:open-settings'),
});
