import { Link } from 'react-router';
import { en } from '../i18n/en';

/** Plan §19: * — "Page not found" with a link home. */
export function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-bg px-4 py-10 text-center text-text">
      <p className="text-2xl font-bold text-primary">{en.app.name}</p>
      <h1 className="text-2xl font-bold text-text">{en.notFound.title}</h1>
      <Link
        to="/"
        className="inline-flex min-h-11 items-center justify-center rounded-control bg-primary px-4 py-2 text-sm font-semibold text-on-primary transition hover:brightness-110"
      >
        {en.notFound.home}
      </Link>
    </div>
  );
}
