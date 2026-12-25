import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { errorText } from '../api/http';
import { useAuth } from '../hooks/useAuth';
import { en } from '../i18n/en';
import { ErrorState } from './ui/ErrorState';
import { Spinner } from './ui/Spinner';

/** Shows children only when logged in; a 401 routes to /login. */
export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, isLoading, isError, error, refetch } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-bg">
        <Spinner label={en.common.loading} className="h-8 w-8 text-primary" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-md items-center px-4">
        <ErrorState
          className="w-full"
          text={errorText(error)}
          onRetry={() => {
            void refetch();
          }}
        />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }

  return <>{children}</>;
}
