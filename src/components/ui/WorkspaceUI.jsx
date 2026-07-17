import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { XMarkIcon } from '@heroicons/react/24/solid';
import { FilledIcon } from './FilledIcon';
import { Skeleton } from './Skeleton';

const focusableSelector = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

function useOverlayFocus(open, containerRef, onClose, closeDisabled) {
  const openerRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return undefined;
    openerRef.current = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const frame = window.requestAnimationFrame(() => {
      const target = containerRef.current?.querySelector('[data-autofocus], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled])');
      (target || containerRef.current)?.focus();
    });

    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !closeDisabled) {
        event.preventDefault();
        onCloseRef.current?.();
        return;
      }
      if (event.key !== 'Tab' || !containerRef.current) return;
      const items = [...containerRef.current.querySelectorAll(focusableSelector)];
      if (!items.length) {
        event.preventDefault();
        containerRef.current.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      openerRef.current?.focus?.();
    };
  }, [open, containerRef, closeDisabled]);
}

export function PageHeader({ eyebrow, title, description, actions, bordered = false, className = '' }) {
  return (
    <header className={`flex flex-col gap-4 md:flex-row md:items-end md:justify-between ${bordered ? 'border-b border-slate-200 pb-6' : ''} ${className}`}>
      <div className="min-w-0">
        {eyebrow && <div className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-primary-500">{eyebrow}</div>}
        <h1 className="font-serif text-3xl font-bold text-slate-900 sm:text-4xl">{title}</h1>
        {description && <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500 sm:text-base">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2 sm:gap-3">{actions}</div>}
    </header>
  );
}

export function Toolbar({ children, label = 'Page controls', className = '' }) {
  return (
    <div role="region" aria-label={label} className={`flex flex-col gap-3 rounded-2xl border border-white/60 ring-1 ring-slate-200/50 bg-white/70 backdrop-blur-md shadow-glass p-3 sm:flex-row sm:items-center sm:justify-between ${className}`}>
      {children}
    </div>
  );
}

const STATUS_TONES = {
  success: 'border-mint-100 bg-mint-50/80 text-mint-700',
  warning: 'border-amber-200 bg-amber-50/80 text-amber-800',
  danger: 'border-rose-200 bg-rose-50/80 text-rose-800',
  info: 'border-primary-200 bg-primary-50/80 text-primary-700',
  neutral: 'border-slate-200 bg-slate-100/80 text-slate-700',
};

export function StatusPill({ children, tone = 'neutral', className = '' }) {
  return <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${STATUS_TONES[tone] || STATUS_TONES.neutral} ${className}`}>{children}</span>;
}

export function EmptyState({ icon = 'box', title, description, action, className = '' }) {
  return (
    <div className={`rounded-3xl border border-dashed border-primary-200 bg-white/60 backdrop-blur-sm p-8 text-center sm:p-10 ${className}`}>
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary-500 ring-1 ring-primary-200/60">
        <FilledIcon name={icon} className="h-6 w-6" />
      </span>
      <h3 className="mt-4 text-base font-bold text-slate-900">{title}</h3>
      {description && <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-slate-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function LoadingState({ label = 'Loading', rows = 3, className = '' }) {
  return (
    <div role="status" aria-live="polite" aria-label={label} className={`space-y-3 rounded-2xl border border-white/60 ring-1 ring-slate-200/50 bg-white/70 backdrop-blur-sm shadow-glass p-4 ${className}`}>
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex items-center gap-3 rounded-xl border border-slate-100 p-3">
          <Skeleton className="h-10 w-10 shrink-0" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-3 w-2/5" />
            <Skeleton className="h-3 w-4/5" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function Modal({ open, onClose, title, description, children, footer, closeDisabled = false, maxWidth = 'max-w-2xl' }) {
  const panelRef = useRef(null);
  const titleId = useId();
  const descriptionId = useId();
  useOverlayFocus(open, panelRef, onClose, closeDisabled);
  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[rgba(11,18,38,0.55)] p-4 backdrop-blur-sm sm:p-6" onMouseDown={(event) => event.target === event.currentTarget && !closeDisabled && onClose?.()}>
      <section
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        className={`flex max-h-[calc(100dvh-2rem)] w-full flex-col overflow-hidden rounded-3xl border border-white/70 bg-white/90 backdrop-blur-2xl shadow-glass-lg sm:max-h-[calc(100dvh-3rem)] ${maxWidth}`}
      >
        <header className="sticky top-0 z-10 flex shrink-0 items-start justify-between gap-4 border-b border-slate-200/70 bg-white/80 backdrop-blur-md px-5 py-4 sm:px-6">
          <div>
            <h2 id={titleId} className="font-serif text-xl font-bold text-slate-900">{title}</h2>
            {description && <p id={descriptionId} className="mt-1 text-sm text-slate-500">{description}</p>}
          </div>
          <button type="button" onClick={onClose} disabled={closeDisabled} aria-label="Close dialog" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50">
            <XMarkIcon className="h-5 w-5" />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">{children}</div>
        {footer && <footer className="sticky bottom-0 z-10 flex shrink-0 flex-wrap items-center justify-end gap-3 border-t border-slate-200/70 bg-white/80 backdrop-blur-md px-5 py-4 sm:px-6">{footer}</footer>}
      </section>
    </div>,
    document.body,
  );
}

export function Drawer({ open, onClose, title, description, children, footer, width = 'max-w-3xl', closeDisabled = false }) {
  const panelRef = useRef(null);
  const titleId = useId();
  const descriptionId = useId();
  useOverlayFocus(open, panelRef, onClose, closeDisabled);
  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[60] flex justify-end bg-[rgba(11,18,38,0.55)] backdrop-blur-[2px]" onMouseDown={(event) => event.target === event.currentTarget && !closeDisabled && onClose?.()}>
      <aside ref={panelRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={description ? descriptionId : undefined} className={`flex h-full w-full flex-col border-l border-white/60 bg-white/90 backdrop-blur-2xl shadow-glass-lg ${width}`}>
        <header className="sticky top-0 z-20 flex shrink-0 items-start justify-between gap-4 border-b border-slate-200/70 bg-white/80 backdrop-blur-md px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 id={titleId} className="truncate font-serif text-2xl font-bold text-slate-900">{title}</h2>
            {description && <p id={descriptionId} className="mt-1 text-sm text-slate-500">{description}</p>}
          </div>
          <button type="button" onClick={onClose} disabled={closeDisabled} aria-label="Close drawer" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50">
            <XMarkIcon className="h-5 w-5" />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
        {footer && <footer className="sticky bottom-0 z-20 flex shrink-0 flex-wrap items-center justify-end gap-3 border-t border-slate-200/70 bg-white/80 backdrop-blur-md px-5 py-4 sm:px-6">{footer}</footer>}
      </aside>
    </div>,
    document.body,
  );
}
