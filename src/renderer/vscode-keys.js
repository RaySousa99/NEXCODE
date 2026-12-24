// NEXCODE — importar atalhos do VS Code (keybindings.json) e achar atalhos repetidos
(() => {
/* comando do VS Code -> comando do NEXCODE */
const MAP = {
  'workbench.action.files.newUntitledFile': 'file.newFile', 'explorer.newFolder': 'file.newFolder', 'workbench.action.files.openFile': 'file.openFile', 'workbench.action.files.openFolder': 'file.openFolder',
  'workbench.action.files.save': 'file.save', 'workbench.action.files.saveAll': 'file.saveAll', 'workbench.action.closeActiveEditor': 'file.closeTab', 'workbench.action.closeAllEditors': 'file.closeAll',
  'workbench.action.reopenClosedEditor': 'file.reopenClosed', 'workbench.action.pinEditor': 'file.pinTab', 'workbench.action.unpinEditor': 'file.pinTab',
  'undo': 'edit.undo', 'redo': 'edit.redo', 'editor.action.clipboardCutAction': 'edit.cut', 'editor.action.clipboardCopyAction': 'edit.copy', 'editor.action.clipboardPasteAction': 'edit.paste',
  'actions.find': 'edit.find', 'editor.action.startFindReplaceAction': 'edit.replace', 'workbench.action.findInFiles': 'edit.findInFiles', 'workbench.action.replaceInFiles': 'edit.findInFiles',
  'editor.action.commentLine': 'edit.lineComment', 'editor.action.blockComment': 'edit.blockComment', 'editor.action.formatDocument': 'edit.format', 'editor.action.organizeImports': 'edit.organize',
  'editor.action.selectAll': 'sel.all', 'editor.action.smartSelect.expand': 'sel.expand', 'editor.action.smartSelect.shrink': 'sel.shrink',
  'editor.action.copyLinesUpAction': 'sel.copyLineUp', 'editor.action.copyLinesDownAction': 'sel.copyLineDown', 'editor.action.moveLinesUpAction': 'sel.moveLineUp', 'editor.action.moveLinesDownAction': 'sel.moveLineDown',
  'editor.action.insertCursorAbove': 'sel.cursorAbove', 'editor.action.insertCursorBelow': 'sel.cursorBelow', 'editor.action.addSelectionToNextFindMatch': 'sel.nextMatch', 'editor.action.selectHighlights': 'sel.allMatches',
  'editor.action.moveSelectionToNextFindMatch': 'sel.skipMatch', 'cursorUndo': 'sel.undoCursor',
  'workbench.action.showCommands': 'view.palette', 'workbench.view.explorer': 'view.explorer', 'workbench.view.search': 'view.search', 'workbench.view.scm': 'view.scm', 'workbench.view.debug': 'view.debug', 'workbench.view.extensions': 'view.extensions',
  'workbench.action.toggleSidebarVisibility': 'view.toggleSide', 'workbench.action.togglePanel': 'view.togglePanel', 'workbench.action.terminal.toggleTerminal': 'view.togglePanel', 'workbench.action.splitEditor': 'view.splitEditor',
  'editor.action.toggleMinimap': 'view.minimap', 'editor.action.toggleWordWrap': 'view.wrap', 'workbench.action.toggleZenMode': 'view.zen',
  'workbench.action.zoomIn': 'view.zoomIn', 'workbench.action.zoomOut': 'view.zoomOut', 'workbench.action.zoomReset': 'view.zoomReset', 'workbench.action.toggleFullScreen': 'view.fullscreen',
  'workbench.action.quickOpen': 'go.file', 'workbench.action.gotoLine': 'go.line', 'workbench.action.gotoSymbol': 'go.symbol', 'editor.action.revealDefinition': 'go.def', 'editor.action.peekDefinition': 'go.peekDef',
  'editor.action.goToReferences': 'go.refs', 'editor.action.referenceSearch.trigger': 'go.refs', 'editor.action.rename': 'go.rename', 'workbench.action.nextEditor': 'go.nextTab', 'workbench.action.previousEditor': 'go.prevTab',
  'workbench.action.debug.run': 'run.run', 'workbench.action.debug.start': 'run.debug', 'workbench.action.debug.stop': 'run.stop', 'editor.debug.action.toggleBreakpoint': 'run.toggleBp',
  'workbench.action.openSettings': 'pref.settings', 'workbench.action.openGlobalKeybindings': 'pref.keys', 'workbench.action.selectTheme': 'pref.theme',
  'workbench.action.toggleDevTools': 'help.devtools', 'workbench.action.reloadWindow': 'help.reload', 'workbench.action.terminal.new': 'term.new'
};
const KEYNAME = { up: 'Up', down: 'Down', left: 'Left', right: 'Right', enter: 'Enter', escape: 'Escape', tab: 'Tab', space: 'Space', backspace: 'Backspace', delete: 'Delete', insert: 'Insert', home: 'Home', end: 'End', pageup: 'PageUp', pagedown: 'PageDown', '`': "'", "'": '~' };
// tecla do VS Code ("ctrl+shift+k") -> formato do NEXCODE ("Ctrl+Shift+K"); null se não dá (cmd/win, acordes)
function convertKey(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (!s || /\s/.test(s)) return null; // acordes (ctrl+k ctrl+c) ficam de fora
  const parts = s.split('+').filter(Boolean);
  if (s.endsWith('++')) parts.push('+');
  const mods = new Set(); let key = '';
  for (const p of parts) {
    if (p === 'ctrl') mods.add('Ctrl'); else if (p === 'shift') mods.add('Shift'); else if (p === 'alt') mods.add('Alt');
    else if (p === 'cmd' || p === 'meta' || p === 'win') return null;
    else key = p;
  }
  if (!key) return null;
  if (/^f\d{1,2}$/.test(key)) key = key.toUpperCase();
  else if (KEYNAME[key]) key = KEYNAME[key];
  else if (/^numpad\d$/.test(key)) key = key.slice(6);
  else if (key.length === 1) key = key.toUpperCase();
  else return null;
  return [mods.has('Ctrl') && 'Ctrl', mods.has('Shift') && 'Shift', mods.has('Alt') && 'Alt', key].filter(Boolean).join('+');
}
// JSON com comentários e vírgula sobrando, como o VS Code aceita
function parseJsonc(text) {
  let out = '', i = 0, inStr = false;
  const src = String(text || '');
  while (i < src.length) {
    const c = src[i], n = src[i + 1];
    if (inStr) { out += c; if (c === '\\') { out += n || ''; i += 2; continue; } if (c === '"') inStr = false; i++; continue; }
    if (c === '"') { inStr = true; out += c; i++; continue; }
    if (c === '/' && n === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (c === '/' && n === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? src.length : e + 2; continue; }
    out += c; i++;
  }
  return JSON.parse(out.replace(/,(\s*[\]}])/g, '$1'));
}
// devolve { keys: {id: tecla ou ''}, applied: [...], skipped: [...] }. defaults: tecla padrão de cada comando do NEXCODE
function importKeybindings(text, { defaults = {}, known = null } = {}) {
  const list = parseJsonc(text);
  if (!Array.isArray(list)) throw new Error('NEX_BAD_KEYS');
  const keys = {}, applied = [], skipped = [];
  for (const it of list) {
    if (!it || typeof it.command !== 'string') continue;
    const remove = it.command.startsWith('-');
    const vs = remove ? it.command.slice(1) : it.command;
    const id = MAP[vs];
    if (!id || (known && !known.has(id))) { skipped.push({ command: vs, key: it.key, why: 'cmd' }); continue; }
    const key = convertKey(it.key);
    if (!key) { skipped.push({ command: vs, key: it.key, why: 'key' }); continue; }
    if (remove) { if ((keys[id] ?? defaults[id]) === key) { keys[id] = ''; applied.push({ id, key: '' }); } continue; }
    keys[id] = key; applied.push({ id, key });
  }
  return { keys, applied, skipped };
}
// teclas usadas por mais de um comando
function conflicts(entries) {
  const by = new Map();
  for (const { id, key } of entries) if (key) { const k = key.toLowerCase(); if (!by.has(k)) by.set(k, []); by.get(k).push(id); }
  const out = new Map();
  for (const ids of by.values()) if (ids.length > 1) for (const id of ids) out.set(id, ids.filter((x) => x !== id));
  return out;
}
const api = { convertKey, parseJsonc, importKeybindings, conflicts, MAP };
if (typeof window !== 'undefined') window.NexVsKeys = api;
if (typeof module !== 'undefined') module.exports = api;
})();
