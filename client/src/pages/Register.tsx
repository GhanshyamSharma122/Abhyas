import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { ApiError, errorText, fieldErrors } from '../api/http';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { BrandMark } from '../components/ui/Icon';
import { Input } from '../components/ui/Input';
import { Spinner } from '../components/ui/Spinner';
import { StatusBanner } from '../components/ui/StatusBanner';
import { useAuth, useRegister } from '../hooks/useAuth';
import { en } from '../i18n/en';

type FieldErrors = Partial<Record<'name' | 'email' | 'password', string>>;

/** /register — Warm Study Folio registration sheet. */
export function Register() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isLoading } = useAuth();
  const register = useRegister();
  const [name, setName] = useState('');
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
    return <Navigate to="/" replace />;
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (register.isPending) return;

    const nextErrors: FieldErrors = {};
    if (!name.trim()) nextErrors.name = en.common.requiredField;
    if (!email.trim()) nextErrors.email = en.common.requiredField;
    if (!password) nextErrors.password = en.common.requiredField;
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setFormError(null);
      return;
    }

    setErrors({});
    setFormError(null);
    register.mutate(
      { name: name.trim(), email: email.trim(), password },
      {
        onSuccess: () => {
          const from = (location.state as { from?: string } | null)?.from;
          navigate(from && from.startsWith('/') && !from.startsWith('//') ? from : '/', { replace: true });
        },
        onError: (err) => {
          if (err instanceof ApiError && err.code === 'EMAIL_TAKEN') {
            setErrors({ email: err.message });
            return;
          }
          const fields = fieldErrors(err);
          const next: FieldErrors = {};
          if (fields.name) next.name = fields.name;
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
          <h1 className="text-2xl font-bold text-text">{en.auth.registerTitle}</h1>
          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
            <Input
              label={en.auth.name}
              name="name"
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              error={errors.name}
              maxLength={80}
            />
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
              autoComplete="new-password"
              hint={en.auth.passwordHint}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              error={errors.password}
            />
            {formError ? <StatusBanner tone="danger" title={formError} /> : null}
            <Button type="submit" loading={register.isPending} className="mt-1 w-full">
              {en.auth.signUp}
            </Button>
          </form>
          <p className="border-t border-line pt-4 text-center text-base">
            <Link to="/login" className="inline-flex min-h-12 items-center font-semibold text-primary hover:underline">
              {en.auth.haveAccount}
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
