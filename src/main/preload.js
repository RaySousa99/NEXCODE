// Ponte segura entre a interface e o sistema
const { contextBridge, ipcRenderer, webUtils, clipboard, webFrame } = require('electron');

contextBridge.exposeInMainWorld('nex', {
  info: () => ipcRenderer.invoke('app:info'),
  store: { get: () => ipcRenderer.invoke('store:get'), set: (d) => ipcRenderer.invoke('store:set', d) },
  pickFolder: (o) => ipcRenderer.invoke('dialog:pickFolder', o),
  createProject: (o) => ipcRenderer.invoke('project:create', o),
  readProject: (root) => ipcRenderer.invoke('project:read', root),
  read: (root, rel) => ipcRenderer.invoke('fs:read', root, rel),
  write: (root, rel, content) => ipcRenderer.invoke('fs:write', root, rel, content),
  mkdir: (root, rel) => ipcRenderer.invoke('fs:mkdir', root, rel),
  copy: (root, src, destDir) => ipcRenderer.invoke('fs:copy', root, src, destDir),
  move: (root, src, destDir) => ipcRenderer.invoke('fs:move', root, src, destDir),
  rename: (root, rel, name) => ipcRenderer.invoke('fs:rename', root, rel, name),
  trash: (root, rel) => ipcRenderer.invoke('fs:trash', root, rel),
  importPaths: (root, paths, destDir) => ipcRenderer.invoke('fs:import', root, paths, destDir),
  dataUrl: (root, rel) => ipcRenderer.invoke('fs:dataUrl', root, rel),
  showInFolder: (root, rel) => ipcRenderer.invoke('fs:showInFolder', root, rel),
  openDefault: (root, rel) => ipcRenderer.invoke('fs:openDefault', root, rel),
  listDir: (root, rel) => ipcRenderer.invoke('fs:listDir', root, rel),
  encoding: (root, rel) => ipcRenderer.invoke('fs:encoding', root, rel),
  pathForFile: (file) => { try { return webUtils.getPathForFile(file); } catch { return ''; } },
  clipboard: { readText: () => clipboard.readText(), writeText: (text) => clipboard.writeText(String(text)) },
  scm: {
    commitContext: (root) => ipcRenderer.invoke('scm:commitContext', root),
    branches: (root) => ipcRenderer.invoke('scm:branches', root),
    checkout: (root, name, opts) => ipcRenderer.invoke('scm:checkout', root, name, opts),
    status: (root) => ipcRenderer.invoke('scm:status', root),
    stage: (root, rel, staged) => ipcRenderer.invoke('scm:stage', root, rel, staged),
    stageAll: (root) => ipcRenderer.invoke('scm:stageAll', root),
    commit: (root, message, opts) => ipcRenderer.invoke('scm:commit', root, message, opts),
    sync: (root, action) => ipcRenderer.invoke('scm:sync', root, action),
    log: (root, limit) => ipcRenderer.invoke('scm:log', root, limit),
    commitFiles: (root, hash) => ipcRenderer.invoke('scm:commitFiles', root, hash),
    fileAt: (root, ref, rel) => ipcRenderer.invoke('scm:fileAt', root, ref, rel)
  },
  win: {
    zoom: (d) => ipcRenderer.invoke('win:zoom', d),
    fullscreen: () => ipcRenderer.invoke('win:fullscreen'),
    theme: (colors) => ipcRenderer.invoke('win:theme', colors),
    devtools: () => ipcRenderer.invoke('win:devtools'),
    quit: () => ipcRenderer.invoke('win:quit')
  },
  editRole: (role) => ipcRenderer.invoke('edit:role', role),
  exists: (p) => ipcRenderer.invoke('fs:exists', p),
  reveal: (p) => ipcRenderer.invoke('fs:reveal', p),
  searchText: (root, q) => ipcRenderer.invoke('search:text', root, q),
  searchFind: (root, opts) => ipcRenderer.invoke('search:find', root, opts),
  checkRuntime: (cmd, pattern) => ipcRenderer.invoke('runtime:check', cmd, pattern),
  exec: (cmd, cwd, timeout) => ipcRenderer.invoke('runtime:exec', cmd, cwd, timeout),
  term: {
    create: (o) => ipcRenderer.invoke('term:create', o),
    write: (id, d) => ipcRenderer.send('term:write', id, d),
    resize: (id, c, r) => ipcRenderer.send('term:resize', id, c, r),
    kill: (id) => ipcRenderer.send('term:kill', id),
    onData: (fn) => ipcRenderer.on('term:data', (_e, id, d) => fn(id, d)),
    onExit: (fn) => ipcRenderer.on('term:exit', (_e, id) => fn(id)),
    onError: (fn) => ipcRenderer.on('term:error', (_e, id, message) => fn(id, message))
  },
  startServer: (root, port) => ipcRenderer.invoke('server:start', root, port),
  startProxy: (root, target, port) => ipcRenderer.invoke('server:proxy', root, target, port),
  stopServer: (kind) => ipcRenderer.invoke('server:stop', kind),
  isDir: (p) => ipcRenderer.invoke('fs:isDir', p),
  history: {
    add: (root, rel, text, reason) => ipcRenderer.invoke('history:add', root, rel, text, reason),
    list: (root, rel) => ipcRenderer.invoke('history:list', root, rel),
    read: (root, rel, id) => ipcRenderer.invoke('history:read', root, rel, id)
  },
  writeBytes: (root, rel, b64) => ipcRenderer.invoke('fs:writeBytes', root, rel, b64),
  fileSize: (root, rel) => ipcRenderer.invoke('fs:size', root, rel),
  loose: {
    reveal: (p) => ipcRenderer.invoke('loose:reveal', p),
    pick: () => ipcRenderer.invoke('loose:pick'),
    allow: (p) => ipcRenderer.invoke('loose:allow', p),
    read: (p) => ipcRenderer.invoke('loose:read', p),
    write: (p, text) => ipcRenderer.invoke('loose:write', p, text),
    dataUrl: (p) => ipcRenderer.invoke('loose:dataUrl', p),
    writeBytes: (p, b64) => ipcRenderer.invoke('loose:writeBytes', p, b64),
    remember: (list) => ipcRenderer.invoke('loose:remember', list)
  },
  models: {
    has: (name) => ipcRenderer.invoke('models:has', name),
    read: (name) => ipcRenderer.invoke('models:read', name),
    onProgress: (fn) => ipcRenderer.on('models:progress', (_e, p) => fn(p))
  },
  vsx: {
    search: (q, offset) => ipcRenderer.invoke('vsx:search', q, offset),
    details: (ns, name) => ipcRenderer.invoke('vsx:details', ns, name),
    install: (ns, name) => ipcRenderer.invoke('vsx:install', ns, name),
    list: () => ipcRenderer.invoke('vsx:list'),
    uninstall: (id) => ipcRenderer.invoke('vsx:uninstall', id),
    read: (id, rel) => ipcRenderer.invoke('vsx:read', id, rel),
    images: (id, rels) => ipcRenderer.invoke('vsx:images', id, rels),
    onProgress: (fn) => ipcRenderer.on('vsx:progress', (_e, p) => fn(p))
  },
  pyIntel: (root, req) => ipcRenderer.invoke('py:intel', root, req),
  onPyStatus: (fn) => ipcRenderer.on('py:status', (_e, st) => fn(st)),
  readExternal: (file) => ipcRenderer.invoke('fs:readExternal', file),
  device: {
    open: (opts) => ipcRenderer.invoke('device:open', opts),
    close: () => ipcRenderer.invoke('device:close'),
    command: (cmd) => ipcRenderer.invoke('device:command', cmd),
    onEvent: (fn) => ipcRenderer.on('device:event', (_e, ev) => fn(ev))
  },
  git: {
    clone: (url, parent) => ipcRenderer.invoke('git:clone', url, parent),
    publish: (root, opts) => ipcRenderer.invoke('git:publish', root, opts),
    pr: (root, opts) => ipcRenderer.invoke('git:pr', root, opts),
    identity: (root) => ipcRenderer.invoke('git:identity', root),
    setIdentity: (name, email) => ipcRenderer.invoke('git:setIdentity', name, email),
    onProgress: (fn) => ipcRenderer.on('git:progress', (_e, p) => fn(p))
  },
  gh: { account: (force) => ipcRenderer.invoke('gh:account', force), login: (token) => ipcRenderer.invoke('gh:login', token), logout: () => ipcRenderer.invoke('gh:logout'), useGh: () => ipcRenderer.invoke('gh:useGh'), repos: () => ipcRenderer.invoke('gh:repos'), localClones: (bases) => ipcRenderer.invoke('gh:localClones', bases) },
  cc: { save: (root) => ipcRenderer.invoke('cc:save', root), peek: (root) => ipcRenderer.invoke('cc:peek', root), restore: (root, opts) => ipcRenderer.invoke('cc:restore', root, opts), list: () => ipcRenderer.invoke('cc:list'), clear: (root) => ipcRenderer.invoke('cc:clear', root) },
  tun: { publish: (o) => ipcRenderer.invoke('tun:publish', o), unpublish: () => ipcRenderer.invoke('tun:unpublish'), list: () => ipcRenderer.invoke('tun:list'), machine: () => ipcRenderer.invoke('tun:machine') },
  notes: { get: (scope) => ipcRenderer.invoke('notes:get', scope), save: (scope, data, from) => ipcRenderer.invoke('notes:save', scope, data, from), reload: (scope) => ipcRenderer.invoke('notes:reload', scope), watch: (root) => ipcRenderer.invoke('notes:watch', root), unwatch: (root) => ipcRenderer.invoke('notes:unwatch', root), todos: (root) => ipcRenderer.invoke('notes:todos', root), float: (scope, id, lang) => ipcRenderer.invoke('notes:float', scope, id, lang), lang: (l, ac) => ipcRenderer.invoke('notes:lang', l, ac), floatClose: (scope, id) => ipcRenderer.invoke('notes:floatClose', scope, id), onChange: (fn) => ipcRenderer.on('notes:changed', (_e, p) => fn(p)), onOpen: (fn) => ipcRenderer.on('notes:open', (_e, p) => fn(p)), onReminder: (fn) => ipcRenderer.on('notes:reminder', (_e, p) => fn(p)) },
  sync: { enable: (content) => ipcRenderer.invoke('sync:enable', content), push: (id, content) => ipcRenderer.invoke('sync:push', id, content), pull: (id) => ipcRenderer.invoke('sync:pull', id) },
  live: { start: (o) => ipcRenderer.invoke('live:start', o), stop: () => ipcRenderer.invoke('live:stop'), info: () => ipcRenderer.invoke('live:info'), tunnel: () => ipcRenderer.invoke('live:tunnel'), kick: (id) => ipcRenderer.invoke('live:kick', id), hostSend: (to, msg) => ipcRenderer.invoke('live:hostSend', to, msg), join: (link, name) => ipcRenderer.invoke('live:join', link, name), guestSend: (msg) => ipcRenderer.invoke('live:guestSend', msg), leave: () => ipcRenderer.invoke('live:leave'), onMsg: (fn) => ipcRenderer.on('live:msg', (_e, m) => fn(m)), onEvent: (fn) => ipcRenderer.on('live:event', (_e, m) => fn(m)) },
  db: { list: () => ipcRenderer.invoke('db:list'), save: (c) => ipcRenderer.invoke('db:save', c), remove: (id) => ipcRenderer.invoke('db:remove', id), connect: (c) => ipcRenderer.invoke('db:connect', c), close: (id) => ipcRenderer.invoke('db:close', id), tables: (id) => ipcRenderer.invoke('db:tables', id), rows: (id, t, o) => ipcRenderer.invoke('db:rows', id, t, o), query: (id, sql) => ipcRenderer.invoke('db:query', id, sql), update: (id, t, k, c) => ipcRenderer.invoke('db:update', id, t, k, c), insert: (id, t, v) => ipcRenderer.invoke('db:insert', id, t, v), remove_row: (id, t, k) => ipcRenderer.invoke('db:delete', id, t, k) },
  tests: { run: (root, cmd) => ipcRenderer.invoke('tests:run', root, cmd), stop: () => ipcRenderer.invoke('tests:stop') },
  keys: { readVscode: () => ipcRenderer.invoke('keys:readVscode') },
  // corretor ortográfico embutido (o mesmo do sublinhado vermelho); sem dicionário carregado, nada conta como errado
  spell: {
    lang: (l) => ipcRenderer.invoke('spell:lang', l),
    check: (w) => { try { return webFrame.isWordMisspelled(String(w)); } catch { return false; } },
    suggest: (w) => { try { return webFrame.getWordSuggestions(String(w)); } catch { return []; } }
  },
  exportFile: { txt: (text, name) => ipcRenderer.invoke('export:txt', text, name), pdf: (html, name) => ipcRenderer.invoke('export:pdf', html, name), show: (file) => ipcRenderer.invoke('export:show', file) },
  recovery: {
    put: (entry) => ipcRenderer.invoke('recovery:put', entry),
    drop: (key) => ipcRenderer.invoke('recovery:drop', key),
    pending: (where) => ipcRenderer.invoke('recovery:pending', where),
    projects: () => ipcRenderer.invoke('recovery:projects')
  },
  report: {
    error: (msg) => ipcRenderer.invoke('report:error', msg),
    build: (extra) => ipcRenderer.invoke('report:build', extra)
  },
  ext: {
    run: (tool, args, opts) => ipcRenderer.invoke('ext:run', tool, args, opts),
    http: (req) => ipcRenderer.invoke('ext:http', req),
    liveCss: (on) => ipcRenderer.invoke('ext:liveCss', on),
    eslint: (text, rel) => ipcRenderer.invoke('ext:eslint', text, rel),
    eslintFix: (text, rel) => ipcRenderer.invoke('ext:eslintFix', text, rel),
    secretGet: (name) => ipcRenderer.invoke('ext:secretGet', name),
    secretSet: (name, value) => ipcRenderer.invoke('ext:secretSet', name, value)
  },
  ai: {
    status: () => ipcRenderer.invoke('ai:status'),
    setKey: (provider, key, url) => ipcRenderer.invoke('ai:setKey', provider, key, url),
    models: (provider) => ipcRenderer.invoke('ai:models', provider),
    clearKey: (provider) => ipcRenderer.invoke('ai:clearKey', provider),
    stream: (id, body, provider) => ipcRenderer.invoke('ai:stream', id, body, provider),
    complete: (req, provider, model) => ipcRenderer.invoke('ai:complete', req, provider, model),
    once: (opts) => ipcRenderer.invoke('ai:once', opts),
    abort: (id) => ipcRenderer.invoke('ai:abort', id),
    run: (root, command) => ipcRenderer.invoke('ai:run', root, command),
    onEvent: (fn) => ipcRenderer.on('ai:event', (_e, payload) => fn(payload))
  },
  watchProject: (root) => ipcRenderer.invoke('project:watch', root),
  unwatchProject: () => ipcRenderer.invoke('project:unwatch'),
  onProjectChanged: (fn) => ipcRenderer.on('project:changed', (_e, info) => fn(info)),
  onProjectGone: (fn) => ipcRenderer.on('project:gone', (_e, root) => fn(root)),
  settingsFile: { export: (json, name) => ipcRenderer.invoke('settings:export', json, name), import: () => ipcRenderer.invoke('settings:import') },
  django: {
    status: (root) => ipcRenderer.invoke('django:status', root),
    tables: (root) => ipcRenderer.invoke('django:tables', root),
    rows: (root, table, offset, limit) => ipcRenderer.invoke('django:rows', root, table, offset, limit),
    manage: (root, action, options) => ipcRenderer.invoke('django:manage', root, action, options),
    pip: (root, action, pkg) => ipcRenderer.invoke('django:pip', root, action, pkg)
  },
  onOpenPath: (fn) => ipcRenderer.on('app:openPath', (_e, p) => fn(p)),
  update: {
    state: () => ipcRenderer.invoke('update:state'),
    releases: () => ipcRenderer.invoke('update:releases'),
    check: () => ipcRenderer.invoke('update:check'),
    install: () => ipcRenderer.invoke('update:install'),
    onStatus: (fn) => ipcRenderer.on('update:status', (_e, status) => fn(status))
  },
  openWeb: (url) => ipcRenderer.invoke('shell:openWeb', url),
  openUrl: (url, browser) => ipcRenderer.invoke('shell:openUrl', url, browser),
  ports: { list: () => ipcRenderer.invoke('system:ports') },
  debug: {
    start: (options) => ipcRenderer.invoke('debug:start', options),
    control: (id, action) => ipcRenderer.invoke('debug:control', id, action),
    evaluate: (id, expression, frameId) => ipcRenderer.invoke('debug:evaluate', id, expression, frameId),
    stack: (id) => ipcRenderer.invoke('debug:stack', id),
    scopes: (id, frameId) => ipcRenderer.invoke('debug:scopes', id, frameId),
    variables: (id, ref) => ipcRenderer.invoke('debug:variables', id, ref),
    setBreakpoints: (id, root, rel, lines) => ipcRenderer.invoke('debug:breakpoints', id, root, rel, lines),
    stop: (id) => ipcRenderer.invoke('debug:stop', id),
    onEvent: (fn) => {
      const listener = (_event, id, data) => fn(id, data);
      ipcRenderer.on('debug:event', listener);
      return () => ipcRenderer.removeListener('debug:event', listener);
    }
  }
});
