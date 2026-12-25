import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router';
import { en } from '../i18n/en';
import { cx } from '../lib/format';
import { Button } from './ui/Button';
import { Modal } from './ui/Modal';

function desktopLinkClass({ isActive }: { isActive: boolean }): string {
  return cx(
    'inline-flex min-h-11 items-center rounded-control px-3 text-sm font-medium transition-colors',
    isActive ? 'bg-primary/10 text-primary' : 'text-muted hover:text-text',
  );
}

function tabLinkClass({ isActive }: { isActive: boolean }): string {
  return cx(
    'flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 text-sm transition-colors',
    isActive ? 'font-semibold text-primary' : 'text-muted',
  );
}

/**
 * App frame (plan §18): a top bar from 640px up, a bottom tab bar below 640px
 * with Home, Create, Mistakes and Settings. Create opens a Modal with the two
 * new-set routes.
 */
export function AppShell() {
  const [createOpen, setCreateOpen] = useState(false);
  const closeCreate = () => setCreateOpen(false);

  return (
    <div className="flex min-h-dvh flex-col bg-bg text-text">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 w-full max-w-[960px] items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/" className="rounded-control text-lg font-bold text-primary">
            {en.app.name}
          </Link>
          <nav aria-label={en.nav.mainLabel} className="hidden items-center gap-1 sm:flex">
            <NavLink to="/" end className={desktopLinkClass}>
              {en.common.home}
            </NavLink>
            <NavLink to="/mistakes" className={desktopLinkClass}>
              {en.common.mistakes}
            </NavLink>
            <NavLink to="/settings" className={desktopLinkClass}>
              {en.common.settings}
            </NavLink>
            <Button
              className="ml-2"
              onClick={() => setCreateOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={createOpen}
            >
              {en.common.create}
            </Button>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[960px] flex-1 px-4 pb-28 pt-6 sm:px-6 sm:pb-12">
        <Outlet />
      </main>

      <nav
        aria-label={en.nav.mainLabel}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] sm:hidden"
      >
        <div className="grid grid-cols-4">
          <NavLink to="/" end className={tabLinkClass}>
            {en.common.home}
          </NavLink>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={createOpen}
            className="flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 text-sm text-muted transition-colors"
          >
            {en.common.create}
          </button>
          <NavLink to="/mistakes" className={tabLinkClass}>
            {en.common.mistakes}
          </NavLink>
          <NavLink to="/settings" className={tabLinkClass}>
            {en.common.settings}
          </NavLink>
        </div>
      </nav>

      <Modal open={createOpen} onClose={closeCreate} title={en.nav.createTitle}>
        <div className="flex flex-col gap-3">
          <Link
            to="/quizzes/new"
            onClick={closeCreate}
            className="flex min-h-14 items-center justify-between gap-3 rounded-control border border-line bg-bg px-4 py-3 font-semibold text-text transition-colors hover:border-primary"
          >
            {en.nav.newQuiz}
            <span aria-hidden="true">→</span>
          </Link>
          <Link
            to="/qna/new"
            onClick={closeCreate}
            className="flex min-h-14 items-center justify-between gap-3 rounded-control border border-line bg-bg px-4 py-3 font-semibold text-text transition-colors hover:border-primary"
          >
            {en.nav.newQnaSet}
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </Modal>
    </div>
  );
}
