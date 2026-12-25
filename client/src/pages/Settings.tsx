import { useState } from 'react';
import type { FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { errorText, fieldErrors } from '../api/http';
import { loadSamples } from '../api/samples';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { toast } from '../components/ui/Toast';
import { useAuth, useLogout, useUpdateMe } from '../hooks/useAuth';
import { en } from '../i18n/en';
import type { GradingMode, Language } from '../types';

const GRADING_MODES: readonly { value: GradingMode; label: string }[] = [
  { value: 'lenient', label: en.settings.modeLenient },
  { value: 'balanced', label: en.settings.modeBalanced },
  { value: 'strict', label: en.settings.modeStrict },
];

/** Plan §19: /settings — preferences form, Log out, Load sample sets and the privacy text. */
export function Settings() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const updateMe = useUpdateMe();
  const logout = useLogout();

  const [name, setName] = useState(user?.name ?? '');
  const [language, setLanguage] = useState<Language>(user?.settings.language ?? 'en-IN');
  const [gradingMode, setGradingMode] = useState<GradingMode>(user?.settings.gradingMode ?? 'balanced');
  const [autoRead, setAutoRead] = useState(user?.settings.autoRead ?? false);
  const [nameError, setNameError] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState<string | null>(null);
  const [samplesError, setSamplesError] = useState<string | null>(null);

  const samples = useMutation({
    mutationFn: loadSamples,
    onSuccess: (out) => {
      setSamplesError(null);
      toast(out.created > 0 ? en.settings.samplesAdded : en.settings.samplesAlready);
      void qc.invalidateQueries({ queryKey: ['quizzes'] });
      void qc.invalidateQueries({ queryKey: ['qnaSets'] });
      void qc.invalidateQueries({ queryKey: ['stats'] });
    },
    onError: (err) => {
      setSamplesError(errorText(err));
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (updateMe.isPending) return;

    const trimmedName = name.trim();
    if (!trimmedName) {
      setNameError(en.common.requiredField);
      return;
    }
    setNameError(undefined);
    setFormError(null);
    updateMe.mutate(
      { name: trimmedName, language, gradingMode, autoRead },
      {
        onSuccess: () => toast(en.settings.saved),
        onError: (err) => {
          const fields = fieldErrors(err);
          if (fields.name) setNameError(fields.name);
          if (!fields.name) setFormError(errorText(err));
        },
      },
    );
  }

  function handleLogout() {
    if (logout.isPending) return;
    logout.mutate(undefined, {
      onSettled: () => navigate('/login', { replace: true }),
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold text-text">{en.settings.title}</h1>

      <Card>
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold text-text">{en.settings.profileSection}</h2>
          <Input
            label={en.settings.name}
            name="name"
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            error={nameError}
            maxLength={80}
            containerClassName="sm:max-w-md"
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label={en.settings.language}
              value={language}
              onChange={(event) => setLanguage(event.target.value as Language)}
            >
              <option value="en-IN">{en.languages['en-IN']}</option>
              <option value="hi-IN">{en.languages['hi-IN']}</option>
            <option value="bn-IN">{en.languages['bn-IN']}</option>
            <option value="mr-IN">{en.languages['mr-IN']}</option>
            <option value="ta-IN">{en.languages['ta-IN']}</option>
            <option value="te-IN">{en.languages['te-IN']}</option>
            </Select>
            <Select
              label={en.settings.gradingMode}
              value={gradingMode}
              onChange={(event) => setGradingMode(event.target.value as GradingMode)}
            >
              {GRADING_MODES.map((mode) => (
                <option key={mode.value} value={mode.value}>
                  {mode.label}
                </option>
              ))}
            </Select>
          </div>
          <label className="flex min-h-11 items-center gap-3 text-base text-text">
            <input
              type="checkbox"
              checked={autoRead}
              onChange={(event) => setAutoRead(event.target.checked)}
              className="h-5 w-5 accent-primary"
            />
            {en.settings.autoRead}
          </label>
          {formError ? (
            <p role="alert" className="text-sm text-danger">
              {formError}
            </p>
          ) : null}
          <div>
            <Button type="submit" loading={updateMe.isPending}>
              {en.settings.save}
            </Button>
          </div>
        </form>
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-text">{en.settings.samplesSection}</h2>
        <div>
          <Button variant="secondary" loading={samples.isPending} onClick={() => samples.mutate()}>
            {en.settings.loadSamples}
          </Button>
        </div>
        {samplesError ? (
          <p role="alert" className="text-sm text-danger">
            {samplesError}
          </p>
        ) : null}
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-text">{en.settings.privacyTitle}</h2>
        <p className="text-sm text-muted">{en.settings.privacy}</p>
      </Card>

      <div>
        <Button variant="danger" loading={logout.isPending} onClick={handleLogout}>
          {en.settings.logout}
        </Button>
      </div>
    </div>
  );
}
