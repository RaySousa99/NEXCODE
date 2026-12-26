// Ponte das janelas de post-it flutuante: só o necessário para ler e salvar notas
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('nexNotes', {
  get: (scope) => ipcRenderer.invoke('notes:get', scope),
  save: (scope, data, from) => ipcRenderer.invoke('notes:save', scope, data, from),
  onChange: (fn) => ipcRenderer.on('notes:changed', (_e, p) => fn(p)),
  close: () => ipcRenderer.invoke('notes:floatSelfClose'),
  focusMain: (scope, id, task) => ipcRenderer.invoke('notes:focusMain', scope, id, task),
  setTop: (on) => ipcRenderer.invoke('notes:floatTop', on)
});
