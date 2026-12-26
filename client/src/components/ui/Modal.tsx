import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';
import { en } from '../../i18n/en';
import { cx } from '../../lib/format';
import { XIcon } from './Icon';

export type ModalProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  /** Width of the dialog; md is the default. */
  size?: 'md' | 'lg' | 'xl';
  className?: string;
};

const sizes: Record<'md' | 'lg' | 'xl', string> = {
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-3xl',
};

/**
 * Native <dialog> modal (plan §18). Renders nothing while closed, so children
 * (and their queries) only mount when open. Esc cancels; focus returns to the
 * element that opened the dialog.
 */
export function Modal({ open, onClose, title, children, footer, size = 'md', className }: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const titleId = useId();

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!dialog.open) dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
      const target = returnFocusRef.current;
      if (target && target.isConnected) target.focus();
    };
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onCloseRef.current();
      }}
      className={cx(
        'dialog-shadow m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-hidden rounded-card border border-line bg-surface p-0 text-text backdrop:bg-black/50',
        sizes[size],
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
        <h2 id={titleId} className="text-lg font-semibold text-text">
          {title}
        </h2>
        <button
          type="button"
          onClick={() => onCloseRef.current()}
          className="-mr-2 inline-flex min-h-12 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-control px-3 text-sm font-semibold text-muted transition-colors hover:bg-surface-2 hover:text-text"
        >
          <XIcon className="h-4 w-4" />
          <span>{en.common.close}</span>
        </button>
      </div>
      <div className="max-h-[65vh] overflow-y-auto px-5 py-4">{children}</div>
      {footer ? (
        <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-4">{footer}</div>
      ) : null}
    </dialog>
  );
}
