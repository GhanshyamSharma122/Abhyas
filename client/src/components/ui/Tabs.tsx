import { useId, useRef } from 'react';
import type { KeyboardEvent } from 'react';
import { cx } from '../../lib/format';

export type TabItem<T extends string = string> = {
  value: T;
  label: string;
};

export type TabsProps<T extends string = string> = {
  items: readonly TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Accessible name of the tab list. */
  label: string;
  /**
   * Prefix for tab and tab panel ids. A panel for value V uses id
   * `${idBase}-panel-${V}` and aria-labelledby `${idBase}-tab-${V}`.
   */
  idBase?: string;
  className?: string;
};

export function Tabs<T extends string>({ items, value, onChange, label, idBase, className }: TabsProps<T>) {
  const autoId = useId();
  const baseId = idBase ?? autoId;
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number | null = null;
    if (event.key === 'ArrowRight') next = (index + 1) % items.length;
    else if (event.key === 'ArrowLeft') next = (index - 1 + items.length) % items.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = items.length - 1;
    if (next === null) return;
    event.preventDefault();
    const item = items[next];
    if (!item) return;
    onChange(item.value);
    refs.current[next]?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      className={cx('flex flex-wrap gap-1 rounded-control border border-line bg-surface-2 p-1', className)}
    >
      {items.map((item, index) => {
        const selected = item.value === value;
        return (
          <button
            key={item.value}
            ref={(node) => {
              refs.current[index] = node;
            }}
            type="button"
            role="tab"
            id={`${baseId}-tab-${item.value}`}
            aria-selected={selected}
            aria-controls={`${baseId}-panel-${item.value}`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(item.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cx(
              'min-h-12 flex-1 cursor-pointer rounded-[9px] border px-3.5 py-2 text-base font-semibold transition-colors',
              selected
                ? 'border-line bg-surface text-primary shadow-sm'
                : 'border-transparent text-muted hover:text-text',
            )}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
