// Ponte segura entre a interface e o sistema
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('nex', {
  info: () => ipcRenderer.invoke('app:info'),
  store: { get: () => ipcRenderer.invoke('store:get'), set: (d) => ipcRenderer.invoke('store:set', d) },
  pickFolder: (o) => ipcRenderer.invoke('dialog:pickFolder', o),
  createProject: (o) => ipcRenderer.invoke('project:create', o),
  readProject: (root) => ipcRenderer.invoke('project:read', root),
  read: (root, rel) => ipcRenderer.invoke('fs:read', root, rel),
  write: (root, rel, content) => ipcRenderer.invoke('fs:write', root, rel, content),
  mkdir: (root, rel) => ipcRenderer.invoke('fs:mkdir', root, rel),
  exists: (p) => ipcRenderer.invoke('fs:exists', p),
  reveal: (p) => ipcRenderer.invoke('fs:reveal', p),
  searchText: (root, q) => ipcRenderer.invoke('search:text', root, q),
  checkRuntime: (cmd, pattern) => ipcRenderer.invoke('runtime:check', cmd, pattern),
  exec: (cmd, cwd, timeout) => ipcRenderer.invoke('runtime:exec', cmd, cwd, timeout),
  term: {
    create: (o) => ipcRenderer.invoke('term:create', o),
    write: (id, d) => ipcRenderer.send('term:write', id, d),
    resize: (id, c, r) => ipcRenderer.send('term:resize', id, c, r),
    kill: (id) => ipcRenderer.send('term:kill', id),
    onData: (fn) => ipcRenderer.on('term:data', (_e, id, d) => fn(id, d)),
    onExit: (fn) => ipcRenderer.on('term:exit', (_e, id) => fn(id))
  },
  startServer: (root, port) => ipcRenderer.invoke('server:start', root, port),
  openWeb: (url) => ipcRenderer.invoke('shell:openWeb', url),
  openUrl: (url, browser) => ipcRenderer.invoke('shell:openUrl', url, browser)
});
