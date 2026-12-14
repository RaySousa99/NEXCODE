(() => {
  const group = (groupId) => ({ type: 'group', groupId });
  const split = (id, axis, ratio, first, second) => ({ type: 'split', id, axis, ratio, first, second });

  function groupIds(node, out = []) {
    if (!node) return out;
    if (node.type === 'group') out.push(node.groupId);
    else { groupIds(node.first, out); groupIds(node.second, out); }
    return out;
  }

  function findSplit(node, id) {
    if (!node || node.type === 'group') return null;
    if (node.id === id) return node;
    return findSplit(node.first, id) || findSplit(node.second, id);
  }

  function replaceGroup(node, groupId, replacement) {
    if (!node) return null;
    if (node.type === 'group') return node.groupId === groupId ? replacement : node;
    return split(node.id, node.axis, node.ratio, replaceGroup(node.first, groupId, replacement), replaceGroup(node.second, groupId, replacement));
  }

  function splitGroup(root, groupId, newGroupId, axis = 'horizontal', before = false, id, ratio = 0.5) {
    if (!['horizontal', 'vertical'].includes(axis)) throw new Error('Direção de divisão inválida.');
    if (!groupIds(root).includes(groupId)) throw new Error('Grupo de edição não encontrado.');
    if (groupIds(root).includes(newGroupId)) throw new Error('O novo grupo já existe.');
    if (!Number.isFinite(ratio) || ratio <= 0 || ratio >= 1) throw new Error('Proporção de divisão inválida.');
    const current = group(groupId), added = group(newGroupId);
    const replacement = split(id, axis, ratio, before ? added : current, before ? current : added);
    return replaceGroup(root, groupId, replacement);
  }

  function removeGroup(root, groupId) {
    if (!groupIds(root).includes(groupId)) return root;
    if (!root || root.type === 'group') return null;
    if (root.first.type === 'group' && root.first.groupId === groupId) return root.second;
    if (root.second.type === 'group' && root.second.groupId === groupId) return root.first;
    const first = removeGroup(root.first, groupId), second = removeGroup(root.second, groupId);
    if (!first) return second;
    if (!second) return first;
    return split(root.id, root.axis, root.ratio, first, second);
  }

  function serialize(node) {
    if (!node) return null;
    return node.type === 'group'
      ? { type: 'group', groupId: node.groupId }
      : { type: 'split', id: node.id, axis: node.axis, ratio: node.ratio, first: serialize(node.first), second: serialize(node.second) };
  }

  const api = { group, groupIds, findSplit, splitGroup, removeGroup, serialize };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.NEX_EDITOR_LAYOUT = api;
})();
