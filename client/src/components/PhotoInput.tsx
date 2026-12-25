import { useEffect, useRef, useState } from 'react';
import { errorText } from '../api/http';
import { startOcr } from '../api/media';
import { useOcrJob } from '../hooks/useJob';
import { en } from '../i18n/en';
import { cx } from '../lib/format';
import type { Language } from '../types';
import { ImageCropper } from './ImageCropper';
import { Button } from './ui/Button';
import { Modal } from './ui/Modal';
import { Spinner } from './ui/Spinner';

export type PhotoInputProps = {
  language: Language;
  /** Called with the recognized text; append it to the answer and mark it as photo input. */
  onText: (text: string) => void;
  className?: string;
};

/**
 * Handwritten photo input (plan §20): pick or take a photo, crop it, upload,
 * poll the OCR job and put the text into the answer box with the hint
 * "Check the text before submitting."
 */
export function PhotoInput({ language, onText, className }: PhotoInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const onTextRef = useRef(onText);
  const aliveRef = useRef(true);
  const handledRef = useRef<string | null>(null);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [used, setUsed] = useState(false);

  const job = useOcrJob(jobId);

  useEffect(() => {
    onTextRef.current = onText;
  });

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  // Finish the OCR job: append the text once, or show the failure message.
  useEffect(() => {
    if (!jobId) return;
    if (job.isError) {
      setError(errorText(job.error));
      setJobId(null);
      return;
    }
    const data = job.data;
    if (!data) return;
    if (data.status === 'done') {
      setJobId(null);
      const text = (data.result?.text ?? '').trim();
      if (text) {
        if (handledRef.current !== data.id) {
          handledRef.current = data.id;
          setUsed(true);
          onTextRef.current(text);
        }
      } else {
        setError(en.photo.readFailed);
      }
    } else if (data.status === 'failed') {
      setError(data.error?.message || en.photo.readFailed);
      setJobId(null);
    }
  }, [jobId, job.data, job.error, job.isError]);

  async function handleCropped(blob: Blob) {
    setCropFile(null);
    setError(null);
    setStarting(true);
    try {
      const out = await startOcr(blob, language);
      if (!aliveRef.current) return;
      setJobId(out.jobId);
    } catch (err) {
      if (!aliveRef.current) return;
      setError(errorText(err));
    } finally {
      if (aliveRef.current) setStarting(false);
    }
  }

  const reading = starting || jobId !== null;

  return (
    <div className={cx('flex flex-col gap-2', className)}>
      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0] ?? null;
            event.target.value = '';
            if (file) {
              setError(null);
              setCropFile(file);
            }
          }}
        />
        <Button
          variant="secondary"
          onClick={() => inputRef.current?.click()}
          disabled={reading}
          loading={starting}
        >
          {en.photo.button}
        </Button>
        {reading ? (
          <span className="inline-flex items-center gap-2 text-sm text-muted">
            <Spinner className="h-4 w-4" />
            {en.photo.reading}
          </span>
        ) : null}
      </div>
      {used ? <p className="text-sm text-muted">{en.photo.hint}</p> : null}
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}

      <Modal open={cropFile !== null} onClose={() => setCropFile(null)} title={en.photo.cropTitle} size="xl">
        {cropFile ? (
          <ImageCropper
            file={cropFile}
            onCancel={() => setCropFile(null)}
            onCropped={(blob) => {
              void handleCropped(blob);
            }}
            onError={(message) => {
              setCropFile(null);
              setError(message);
            }}
          />
        ) : null}
      </Modal>
    </div>
  );
}
