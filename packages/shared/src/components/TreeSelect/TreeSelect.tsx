'use client';

import { useId, useMemo, useState, type ReactNode } from 'react';
import { Checkbox } from '../Checkbox';
import { SelectEmpty, SelectPanel, SelectSearch, SelectTrigger } from '../Select/SelectParts';
import { useDropdown } from '../Select/useDropdown';
import { collectLeaves, filterTree, flatten, leafValues, toggleNode, type TreeNode } from './tree';

export type { TreeNode } from './tree';

export interface TreeSelectProps {
  nodes: TreeNode[];
  /** Selected leaf values. Selecting a group selects every leaf under it. */
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  icon?: ReactNode;
  /** Defaults to true: filters by label, keeping matching branches. */
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyLabel?: string;
  /** Custom trigger content. Defaults to the selected leaf labels joined by ", ". */
  renderValue?: (selected: TreeNode[]) => ReactNode;
  disabled?: boolean;
  'aria-label'?: string;
  className?: string;
}

export function TreeSelect({
  nodes,
  value,
  onChange,
  placeholder = '',
  icon,
  searchable = true,
  searchPlaceholder,
  emptyLabel = '',
  renderValue,
  disabled,
  className = '',
  ...rest
}: TreeSelectProps) {
  const { open, setOpen, rootRef, triggerRef, panelRef, onKeyDown } = useDropdown();
  const [query, setQuery] = useState('');
  const listId = useId();

  const selected = useMemo(
    () => collectLeaves(nodes).filter((leaf) => value.includes(leaf.value)),
    [nodes, value],
  );
  const rows = useMemo(() => flatten(filterTree(nodes, query)), [nodes, query]);

  const triggerText =
    renderValue?.(selected) ?? (selected.length ? selected.map((n) => n.label).join(', ') : placeholder);

  return (
    <div
      ref={rootRef}
      className={`relative ${className}`}
      onKeyDown={(e) => {
        onKeyDown(e);
        if (e.key === 'Escape' || e.key === 'Tab') setQuery('');
      }}
    >
      <SelectTrigger
        triggerRef={triggerRef}
        open={open}
        icon={icon}
        disabled={disabled}
        controls={listId}
        ariaLabel={rest['aria-label']}
        onClick={() => {
          if (open) setQuery('');
          setOpen(!open);
        }}
      >
        {triggerText}
      </SelectTrigger>
      {open ? (
        <SelectPanel
          id={listId}
          panelRef={panelRef}
          multiselectable
          label={rest['aria-label']}
          search={
            searchable ? (
              <SelectSearch value={query} onChange={setQuery} placeholder={searchPlaceholder} />
            ) : null
          }
        >
          {rows.length === 0 ? <SelectEmpty>{emptyLabel}</SelectEmpty> : null}
          {rows.map(({ node, depth }) => {
            const leaves = leafValues(node);
            const count = leaves.filter((v) => value.includes(v)).length;
            const all = count === leaves.length;
            return (
              <div key={node.value} role="option" aria-selected={all} aria-level={depth + 1}>
                <Checkbox
                  data-option
                  checked={all}
                  indeterminate={count > 0 && !all}
                  onChange={() => onChange(toggleNode(node, value))}
                  className={`min-h-12 py-3 pr-4 text-base transition-colors duration-200 hover:bg-primary-50 ${
                    depth === 0 ? 'font-semibold' : ''
                  }`}
                  style={{ paddingLeft: `${16 + depth * 16}px` }}
                >
                  {node.label}
                </Checkbox>
              </div>
            );
          })}
        </SelectPanel>
      ) : null}
    </div>
  );
}
