import { LearnAnythingCard } from '../components/LearnAnythingCard';

/**
 * Learn (/learn): saved 5–7 step learning paths live in their own tab so the
 * Home screen stays focused on stats, practice sets and review.
 */
export function Learn() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <LearnAnythingCard />
    </div>
  );
}
