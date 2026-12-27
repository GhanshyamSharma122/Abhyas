import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { errorText, fieldErrors } from '../api/http';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { BrandMark } from '../components/ui/Icon';
import { Input } from '../components/ui/Input';
import { Spinner } from '../components/ui/Spinner';
import { StatusBanner } from '../components/ui/StatusBanner';
import { useAuth, useLogin } from '../hooks/useAuth';
import { en } from '../i18n/en';

type FieldErrors = Partial<Record<'email' | 'password', string>>;

function safeFrom(state: unknown): string {
  const from = (state as { from?: unknown } | null)?.from;
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : '/';
}

/** /login — Warm Study Folio sign-in sheet. */
export function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const from = safeFrom(location.state);
  const { user, isLoading } = useAuth();
  const login = useLogin();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  if (isLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-bg">
        <Spinner label={en.common.loading} className="h-8 w-8 text-primary" />
      </div>
    );
  }

  if (user) {
    return <Navigate to={from} replace />;
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (login.isPending) return;

    const nextErrors: FieldErrors = {};
    if (!email.trim()) nextErrors.email = en.common.requiredField;
    if (!password) nextErrors.password = en.common.requiredField;
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setFormError(null);
      return;
    }

    setErrors({});
    setFormError(null);
    login.mutate(
      { email: email.trim(), password },
      {
        onSuccess: () => {
          navigate(from, { replace: true });
        },
        onError: (err) => {
          const fields = fieldErrors(err);
          const next: FieldErrors = {};
          if (fields.email) next.email = fields.email;
          if (fields.password) next.password = fields.password;
          if (Object.keys(next).length > 0) setErrors(next);
          else setFormError(errorText(err));
        },
      },
    );
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-bg px-4 py-10 text-text">
      <div className="w-full max-w-md">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <BrandMark className="h-10 w-10" />
          <p className="max-w-[44ch] text-2xl font-bold tracking-tight text-text sm:text-3xl">{en.app.name}</p>
          <p className="max-w-[48ch] text-base leading-relaxed text-muted">{en.app.tagline}</p>
        </div>
        <Card className="flex flex-col gap-5 p-6 sm:p-7">
          <h1 className="text-2xl font-bold text-text">{en.auth.loginTitle}</h1>
          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
            <Input
              label={en.auth.email}
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              error={errors.email}
            />
            <Input
              label={en.auth.password}
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              error={errors.password}
            />
            {formError ? <StatusBanner tone="danger" title={formError} /> : null}
            <Button type="submit" loading={login.isPending} className="mt-1 w-full">
              {en.auth.login}
            </Button>
          </form>
          <p className="border-t border-line pt-4 text-center text-base">
            <Link to="/register" className="inline-flex min-h-12 items-center font-semibold text-primary hover:underline">
              {en.auth.createAccountLink}
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
