import { describe, expect, it } from 'vitest';
import { filterTree, flatten, leafValues, toggleNode, type TreeNode } from './tree';

const tree: TreeNode[] = [
  {
    value: 'nails',
    label: 'Nail service',
    children: [
      { value: 'manicure', label: 'Manicure', children: [{ value: 'french', label: 'French manicure' }, { value: 'gel', label: 'Gel polish' }] },
      { value: 'pedicure', label: 'Pedicure', children: [{ value: 'classic', label: 'Classic pedicure' }] },
    ],
  },
  { value: 'hair', label: 'Hair', children: [{ value: 'cut', label: 'Haircut' }] },
];

describe('tree helpers', () => {
  it('collects leaf values', () => {
    expect(leafValues(tree[0]!)).toEqual(['french', 'gel', 'classic']);
    expect(leafValues({ value: 'x', label: 'X' })).toEqual(['x']);
  });

  it('flattens with depth', () => {
    expect(flatten(tree).map((r) => [r.node.value, r.depth])).toEqual([
      ['nails', 0], ['manicure', 1], ['french', 2], ['gel', 2], ['pedicure', 1], ['classic', 2], ['hair', 0], ['cut', 1],
    ]);
  });

  it('filters keeping the matching branch only', () => {
    const result = filterTree(tree, 'french');
    expect(flatten(result).map((r) => r.node.value)).toEqual(['nails', 'manicure', 'french']);
  });

  it('keeps the whole subtree when a group label matches', () => {
    const result = filterTree(tree, 'pedicure');
    expect(flatten(result).map((r) => r.node.value)).toEqual(['nails', 'pedicure', 'classic']);
    expect(flatten(filterTree(tree, 'hair')).map((r) => r.node.value)).toEqual(['hair', 'cut']);
  });

  it('returns the tree for an empty query and nothing for no match', () => {
    expect(filterTree(tree, '  ')).toBe(tree);
    expect(filterTree(tree, 'zzz')).toEqual([]);
  });

  it('toggles all leaves of a group on, then off', () => {
    const on = toggleNode(tree[0]!, ['cut']);
    expect(on).toEqual(['cut', 'french', 'gel', 'classic']);
    expect(toggleNode(tree[0]!, on)).toEqual(['cut']);
  });

  it('selects the rest when a group is partially selected', () => {
    expect(toggleNode(tree[0]!.children![0]!, ['french'])).toEqual(['french', 'gel']);
  });
});
