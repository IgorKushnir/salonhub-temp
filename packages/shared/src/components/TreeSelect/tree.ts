export interface TreeNode {
  /** Unique across the whole tree. Leaf values are what `TreeSelect` stores. */
  value: string;
  label: string;
  children?: TreeNode[];
}

export const isLeaf = (node: TreeNode) => !node.children?.length;

/** Values of all leaves under `node` (the node itself when it is a leaf). */
export function leafValues(node: TreeNode): string[] {
  return isLeaf(node) ? [node.value] : node.children!.flatMap(leafValues);
}

export function collectLeaves(nodes: TreeNode[]): TreeNode[] {
  return nodes.flatMap((n) => (isLeaf(n) ? [n] : collectLeaves(n.children!)));
}

/**
 * Keeps nodes whose label matches, together with their whole subtree, and
 * ancestors of matching descendants (showing only the matching branches).
 */
export function filterTree(nodes: TreeNode[], query: string): TreeNode[] {
  const q = query.trim().toLowerCase();
  if (!q) return nodes;
  const walk = (list: TreeNode[]): TreeNode[] =>
    list.flatMap((node) => {
      if (node.label.toLowerCase().includes(q)) return [node];
      if (isLeaf(node)) return [];
      const children = walk(node.children!);
      return children.length ? [{ ...node, children }] : [];
    });
  return walk(nodes);
}

export interface FlatRow {
  node: TreeNode;
  depth: number;
}

export function flatten(nodes: TreeNode[], depth = 0): FlatRow[] {
  return nodes.flatMap((node) => [
    { node, depth },
    ...(isLeaf(node) ? [] : flatten(node.children!, depth + 1)),
  ]);
}

/** Toggle every leaf under `node`: deselect them if all are selected, otherwise select them all. */
export function toggleNode(node: TreeNode, selected: string[]): string[] {
  const leaves = leafValues(node);
  const set = new Set(selected);
  if (leaves.every((v) => set.has(v))) return selected.filter((v) => !leaves.includes(v));
  return [...selected, ...leaves.filter((v) => !set.has(v))];
}
