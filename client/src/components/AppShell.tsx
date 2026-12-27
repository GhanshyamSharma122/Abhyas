import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { en } from '../i18n/en';
import { cx } from '../lib/format';
import { Button } from './ui/Button';
import {
  AlertCircleIcon,
  ArrowRightIcon,
  BookOpenIcon,
  BrandMark,
  FileTextIcon,
  HomeIcon,
  ListChecksIcon,
  PlusIcon,
  SettingsIcon,
} from './ui/Icon';
import { Modal } from './ui/Modal';

function desktopLinkClass({ isActive }: { isActive: boolean }): string {
  return cx(
    'inline-flex min-h-12 items-center gap-2 rounded-control px-3.5 text-base font-medium transition-colors',
    isActive
      ? 'bg-primary-soft font-semibold text-primary'
      : 'text-muted hover:bg-surface-2 hover:text-text',
  );
}

function tabLinkClass({ isActive }: { isActive: boolean }): string {
  return cx(
    'flex min-h-16 flex-col items-center justify-center gap-1 rounded-control px-1 py-1.5 text-sm leading-tight transition-colors',
    isActive ? 'bg-primary-soft font-semibold text-primary' : 'font-medium text-muted hover:text-text',
  );
}

/**
 * App frame: clean top bar from 640px up, bottom tab bar below 640px with
 * icon + text label on every item (Home, Learn, Create, Mistakes, Settings).
 */
export function AppShell() {
  const [createOpen, setCreateOpen] = useState(false);
  const { pathname } = useLocation();
  const isHome = pathname === '/';
  const closeCreate = () => setCreateOpen(false);

  return (
    <div className="flex min-h-dvh flex-col bg-bg text-text">
      <header className="sticky top-0 z-30 border-b border-line bg-surface">
        <div className="mx-auto flex h-16 w-full max-w-[960px] items-center justify-between gap-4 px-4 sm:px-6">
          <Link
            to="/"
            className="inline-flex min-h-12 items-center gap-2.5 rounded-control text-lg font-bold tracking-tight text-text"
          >
            <BrandMark className="h-8 w-8" />
            <span>{en.app.name}</span>
          </Link>
          <nav aria-label={en.nav.mainLabel} className="hidden items-center gap-1 sm:flex">
            <NavLink to="/" end className={desktopLinkClass}>
              <HomeIcon className="h-5 w-5" />
              <span>{en.common.home}</span>
            </NavLink>
            <NavLink to="/learn" className={desktopLinkClass}>
              <BookOpenIcon className="h-5 w-5" />
              <span>{en.common.learn}</span>
            </NavLink>
            <NavLink to="/mistakes" className={desktopLinkClass}>
              <AlertCircleIcon className="h-5 w-5" />
              <span>{en.common.mistakes}</span>
            </NavLink>
            <NavLink to="/settings" className={desktopLinkClass}>
              <SettingsIcon className="h-5 w-5" />
              <span>{en.common.settings}</span>
            </NavLink>
            {!isHome ? (
              <Button
                className="ml-2"
                onClick={() => setCreateOpen(true)}
                aria-haspopup="dialog"
                aria-expanded={createOpen}
              >
                <PlusIcon className="h-5 w-5" />
                <span>{en.common.create}</span>
              </Button>
            ) : null}
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[960px] flex-1 px-4 pb-28 pt-6 sm:px-6 sm:pb-14 sm:pt-8">
        <Outlet />
      </main>

      <nav
        aria-label={en.nav.mainLabel}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] sm:hidden"
      >
        <div className="grid grid-cols-5 gap-1">
          <NavLink to="/" end className={tabLinkClass}>
            <HomeIcon className="h-5 w-5" />
            <span>{en.common.home}</span>
          </NavLink>
          <NavLink to="/learn" className={tabLinkClass}>
            <BookOpenIcon className="h-5 w-5" />
            <span>{en.common.learn}</span>
          </NavLink>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={createOpen}
            className="flex min-h-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-control px-1 py-1.5 text-sm font-medium leading-tight text-primary transition-colors hover:bg-primary-soft"
          >
            <PlusIcon className="h-5 w-5" />
            <span>{en.common.create}</span>
          </button>
          <NavLink to="/mistakes" className={tabLinkClass}>
            <AlertCircleIcon className="h-5 w-5" />
            <span>{en.common.mistakes}</span>
          </NavLink>
          <NavLink to="/settings" className={tabLinkClass}>
            <SettingsIcon className="h-5 w-5" />
            <span>{en.common.settings}</span>
          </NavLink>
        </div>
      </nav>

      <Modal open={createOpen} onClose={closeCreate} title={en.nav.createTitle}>
        <div className="overflow-hidden rounded-card border border-line bg-surface divide-y divide-line">
          <Link
            to="/quizzes/new"
            onClick={closeCreate}
            className="flex min-h-16 items-center justify-between gap-4 px-4 py-4 text-text transition-colors hover:bg-surface-2"
          >
            <span className="flex min-w-0 items-start gap-3">
              <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-primary-soft text-primary">
                <ListChecksIcon className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-base font-semibold text-text">{en.nav.newQuiz}</span>
                <span className="block text-sm text-muted">{en.nav.newQuizHint}</span>
              </span>
            </span>
            <ArrowRightIcon className="h-5 w-5 shrink-0 text-muted" />
          </Link>
          <Link
            to="/qna/new"
            onClick={closeCreate}
            className="flex min-h-16 items-center justify-between gap-4 px-4 py-4 text-text transition-colors hover:bg-surface-2"
          >
            <span className="flex min-w-0 items-start gap-3">
              <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-accent-soft text-accent">
                <FileTextIcon className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-base font-semibold text-text">{en.nav.newQnaSet}</span>
                <span className="block text-sm text-muted">{en.nav.newQnaSetHint}</span>
              </span>
            </span>
            <ArrowRightIcon className="h-5 w-5 shrink-0 text-muted" />
          </Link>
        </div>
      </Modal>
    </div>
  );
}
