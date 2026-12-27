'use client';

import { useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import { Checkbox } from '../Checkbox';
import { SelectEmpty, SelectPanel, SelectSearch, SelectTrigger } from './SelectParts';
import { useDropdown } from './useDropdown';

export interface SelectOption<V extends string = string> {
  value: V;
  label: string;
  /** Second line, for example what tells equal labels apart. */
  description?: string;
  disabled?: boolean;
}

interface SelectBaseProps<V extends string> {
  options: SelectOption<V>[];
  /** Shown in the trigger when nothing is selected. */
  placeholder?: string;
  icon?: ReactNode;
  /** `l` is for the search of a page. */
  controlSize?: 'm' | 'l';
  /** Adds a search field that filters options by label. */
  searchable?: boolean;
  searchPlaceholder?: string;
  /**
   * Called with the text of the search field when the options come from outside. The select then
   * shows them as they are, without its own filter.
   */
  onSearchChange?: (text: string) => void;
  /** The options are being loaded: `loadingLabel` is shown instead of them. */
  loading?: boolean;
  loadingLabel?: string;
  /** The option at which the list opens, when the interesting ones are not the first. */
  openAt?: V;
  /** Shown when the search matches nothing. */
  emptyLabel?: string;
  /** Custom trigger content. Defaults to the selected labels joined by ", ". */
  renderValue?: (selected: SelectOption<V>[]) => ReactNode;
  disabled?: boolean;
  'aria-label'?: string;
  className?: string;
}

export interface SingleSelectProps<V extends string> extends SelectBaseProps<V> {
  multiple?: false;
  value: V | null;
  onChange: (value: V) => void;
}

export interface MultiSelectProps<V extends string> extends SelectBaseProps<V> {
  multiple: true;
  value: V[];
  onChange: (value: V[]) => void;
}

export type SelectProps<V extends string = string> = SingleSelectProps<V> | MultiSelectProps<V>;

export function Select<V extends string = string>(props: SelectProps<V>) {
  const {
    options,
    placeholder = '',
    icon,
    controlSize,
    searchable = false,
    searchPlaceholder,
    onSearchChange,
    loading = false,
    loadingLabel = '',
    openAt,
    emptyLabel = '',
    renderValue,
    disabled,
    className = '',
  } = props;
  const { open, setOpen, rootRef, triggerRef, panelRef, close, onKeyDown } = useDropdown();
  const [query, setQueryState] = useState('');
  const setQuery = (text: string) => {
    if (text === query) return;
    setQueryState(text);
    onSearchChange?.(text);
  };
  const listId = useId();

  useEffect(() => {
    const option = open && panelRef.current?.querySelector<HTMLElement>('[data-initial]');
    const list = option && option.closest<HTMLElement>('[role="listbox"]');
    if (list) list.scrollTop = option.offsetTop - list.offsetTop;
  }, [open, panelRef]);

  const selectedValues: V[] = props.multiple
    ? props.value
    : props.value === null
      ? []
      : [props.value];
  const selected = options.filter((o) => selectedValues.includes(o.value));

  const external = onSearchChange !== undefined;
  const visible = useMemo(() => {
    const q = external ? '' : query.trim().toLowerCase();
    return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
  }, [options, query, external]);

  const toggle = (value: V) => {
    if (props.multiple) {
      props.onChange(
        props.value.includes(value)
          ? props.value.filter((v) => v !== value)
          : [...props.value, value],
      );
    } else {
      props.onChange(value);
      close();
    }
  };

  const toggleOpen = () => {
    if (open) setQuery('');
    setOpen(!open);
  };

  const triggerText =
    renderValue?.(selected) ??
    (selected.length ? selected.map((o) => o.label).join(', ') : placeholder);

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
        controlSize={controlSize}
        disabled={disabled}
        controls={listId}
        ariaLabel={props['aria-label']}
        onClick={toggleOpen}
      >
        {triggerText}
      </SelectTrigger>
      {open ? (
        <SelectPanel
          id={listId}
          panelRef={panelRef}
          multiselectable={props.multiple}
          label={props['aria-label']}
          search={
            searchable ? (
              <SelectSearch value={query} onChange={setQuery} placeholder={searchPlaceholder} />
            ) : null
          }
        >
          {loading || visible.length === 0 ? (
            <SelectEmpty>{loading ? loadingLabel : emptyLabel}</SelectEmpty>
          ) : null}
          {(loading ? [] : visible).map((option) => {
            const isSelected = selectedValues.includes(option.value);
            return props.multiple ? (
              <div key={option.value} role="option" aria-selected={isSelected}>
                <Checkbox
                  data-option
                  checked={isSelected}
                  disabled={option.disabled}
                  onChange={() => toggle(option.value)}
                  className="min-h-12 px-4 py-3 text-base transition-colors duration-200 hover:bg-primary-50"
                >
                  <OptionText option={option} />
                </Checkbox>
              </div>
            ) : (
              <button
                key={option.value}
                type="button"
                role="option"
                data-option
                data-initial={option.value === openAt || undefined}
                tabIndex={-1}
                aria-selected={isSelected}
                disabled={option.disabled}
                onClick={() => toggle(option.value)}
                className={`flex min-h-12 w-full cursor-pointer items-center px-4 py-3 text-left text-base transition-colors duration-200 hover:bg-primary-50 focus-visible:bg-primary-50 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 ${
                  isSelected ? 'bg-primary-50 text-primary' : 'text-text-primary'
                }`}
              >
                <OptionText option={option} />
              </button>
            );
          })}
        </SelectPanel>
      ) : null}
    </div>
  );
}

function OptionText({ option: { label, description } }: { option: SelectOption }) {
  if (!description) return label;
  return (
    <span className="min-w-0">
      {label} <span className="block text-sm text-text-secondary">{description}</span>
    </span>
  );
}
