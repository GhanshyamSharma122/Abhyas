import { useEffect, useState } from 'react';

type ToastItem = { id: number; message: string };

const TOAST_MS = 4000;

let nextId = 0;
let items: ToastItem[] = [];
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

/** Show a short message at the bottom of the screen for 4 seconds. */
export function toast(message: string): void {
  const item: ToastItem = { id: (nextId += 1), message };
  items = [...items, item];
  emit();
  window.setTimeout(() => {
    items = items.filter((entry) => entry.id !== item.id);
    emit();
  }, TOAST_MS);
}

export function ToastHost() {
  const [list, setList] = useState<ToastItem[]>(items);

  useEffect(() => {
    const listener = () => setList(items);
    listeners.add(listener);
    listener();
    return () => {
      listeners.delete(listener);
    };
  }, []);

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex flex-col items-center gap-2 px-4 sm:bottom-6"
    >
      {list.map((item) => (
        <div
          key={item.id}
          role="status"
          className="dialog-shadow pointer-events-auto max-w-md rounded-control border border-line bg-text px-4 py-3 text-base font-medium text-bg"
        >
          {item.message}
        </div>
      ))}
    </div>
  );
}
