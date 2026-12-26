import { useState } from 'react';
import type { FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { errorText, fieldErrors } from '../api/http';
import { loadSamples } from '../api/samples';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { BookOpenIcon, InfoIcon, LogOutIcon } from '../components/ui/Icon';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { StatusBanner } from '../components/ui/StatusBanner';
import { toast } from '../components/ui/Toast';
import { useAuth, useLogout, useUpdateMe } from '../hooks/useAuth';
import { en } from '../i18n/en';
import type { GradingMode, Language } from '../types';

const GRADING_MODES: readonly { value: GradingMode; label: string }[] = [
  { value: 'lenient', label: en.settings.modeLenient },
  { value: 'balanced', label: en.settings.modeBalanced },
  { value: 'strict', label: en.settings.modeStrict },
];

/** /settings — preferences form, sample loader, privacy disclosure, and Log out. */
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
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight text-text sm:text-3xl">{en.settings.title}</h1>

      <Card>
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
          <h2 className="text-lg font-semibold text-text">{en.settings.profileSection}</h2>
          <Input
            label={en.settings.name}
            name="name"
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            error={nameError}
            maxLength={80}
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
              <option value="gu-IN">{en.languages['gu-IN']}</option>
              <option value="kn-IN">{en.languages['kn-IN']}</option>
              <option value="ml-IN">{en.languages['ml-IN']}</option>
              <option value="mr-IN">{en.languages['mr-IN']}</option>
              <option value="od-IN">{en.languages['od-IN']}</option>
              <option value="pa-IN">{en.languages['pa-IN']}</option>
              <option value="ta-IN">{en.languages['ta-IN']}</option>
              <option value="te-IN">{en.languages['te-IN']}</option>
              <option value="as-IN">{en.languages['as-IN']}</option>
              <option value="ur-IN">{en.languages['ur-IN']}</option>
              <option value="ne-IN">{en.languages['ne-IN']}</option>
              <option value="kok-IN">{en.languages['kok-IN']}</option>
              <option value="ks-IN">{en.languages['ks-IN']}</option>
              <option value="sd-IN">{en.languages['sd-IN']}</option>
              <option value="sa-IN">{en.languages['sa-IN']}</option>
              <option value="sat-IN">{en.languages['sat-IN']}</option>
              <option value="mni-IN">{en.languages['mni-IN']}</option>
              <option value="brx-IN">{en.languages['brx-IN']}</option>
              <option value="mai-IN">{en.languages['mai-IN']}</option>
              <option value="doi-IN">{en.languages['doi-IN']}</option>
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
          <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-control border border-line bg-surface-2/60 px-4 py-2.5 text-base text-text">
            <input
              type="checkbox"
              checked={autoRead}
              onChange={(event) => setAutoRead(event.target.checked)}
              className="h-5 w-5 accent-primary"
            />
            <span>{en.settings.autoRead}</span>
          </label>
          {formError ? <StatusBanner tone="danger" title={formError} /> : null}
          <div>
            <Button type="submit" loading={updateMe.isPending} className="w-full sm:w-auto">
              {updateMe.isPending ? en.common.saving : en.settings.save}
            </Button>
          </div>
        </form>
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-text">{en.settings.samplesSection}</h2>
        <div>
          <Button
            variant="secondary"
            loading={samples.isPending}
            onClick={() => samples.mutate()}
            className="w-full sm:w-auto"
          >
            {!samples.isPending ? <BookOpenIcon className="h-5 w-5 text-primary" /> : null}
            <span>{en.settings.loadSamples}</span>
          </Button>
        </div>
        {samplesError ? <StatusBanner tone="danger" title={samplesError} /> : null}
      </Card>

      <StatusBanner
        tone="neutral"
        title={en.settings.privacyTitle}
        text={en.settings.privacy}
        action={undefined}
      />

      <div className="flex items-center justify-between border-t border-line pt-4">
        <span className="inline-flex items-center gap-2 text-sm text-muted">
          <InfoIcon className="h-4 w-4" />
          <span>{user?.email}</span>
        </span>
        <Button variant="danger" loading={logout.isPending} onClick={handleLogout}>
          <LogOutIcon className="h-5 w-5" />
          <span>{en.settings.logout}</span>
        </Button>
      </div>
    </div>
  );
}
