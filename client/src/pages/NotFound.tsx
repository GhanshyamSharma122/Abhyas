import { Link } from 'react-router';
import { Card } from '../components/ui/Card';
import { BrandMark, HomeIcon } from '../components/ui/Icon';
import { en } from '../i18n/en';

/** * — "Page not found" with a clear way home. */
export function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-bg px-4 py-10 text-center text-text">
      <Card className="flex w-full max-w-md flex-col items-center gap-4 p-8">
        <BrandMark className="h-10 w-10" />
        <h1 className="text-2xl font-bold text-text">{en.notFound.title}</h1>
        <Link
          to="/"
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-control bg-primary px-5 py-2.5 text-base font-semibold text-on-primary shadow-sm transition-colors hover:bg-primary-hover"
        >
          <HomeIcon className="h-5 w-5" />
          <span>{en.notFound.home}</span>
        </Link>
      </Card>
    </div>
  );
}
