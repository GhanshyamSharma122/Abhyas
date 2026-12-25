import { useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { BrowserRouter, useLocation, useNavigate } from 'react-router';
import { UNAUTHORIZED_EVENT } from './api/http';
import { ToastHost } from './components/ui/Toast';
import { ME_QUERY_KEY } from './hooks/useAuth';
import { stopAudio } from './hooks/useAudio';
import { AppRoutes } from './routes';

/**
 * Listens for the global 401 event from api/http.ts: clears cached data,
 * marks the user as logged out and sends them to /login (plan §18, §19).
 */
function UnauthorizedWatcher() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const onUnauthorized = () => {
      stopAudio();
      qc.removeQueries({ predicate: (query) => query.queryKey[0] !== 'me' });
      qc.setQueryData(ME_QUERY_KEY, null);
      navigate('/login', {
        replace: true,
        state: { from: location.pathname + location.search },
      });
    };
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, [qc, navigate, location.pathname, location.search]);

  return null;
}

export function App() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: false,
            refetchOnWindowFocus: false,
          },
          mutations: {
            retry: false,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <UnauthorizedWatcher />
        <AppRoutes />
        <ToastHost />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
