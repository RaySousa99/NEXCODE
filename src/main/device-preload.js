/* ponte da janela do celular/tablet: recebe o endereço e os comandos, avisa o NEXCODE (inspecionar, trocar, fechar) */
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('device', {
  onInit: (fn) => ipcRenderer.on('device:init', (_e, init) => fn(init)),
  onCommand: (fn) => ipcRenderer.on('device:command', (_e, cmd) => fn(cmd)),
  send: (event) => ipcRenderer.send('device:event', event)
});
