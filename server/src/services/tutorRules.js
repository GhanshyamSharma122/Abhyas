export const TUTOR_TARGET_LEVEL = 4;
export const TUTOR_MIN_DIAGNOSTIC_ANSWERS = 3;
export const TUTOR_MIN_CHECKS = 2;
export const TUTOR_MIN_UNPROMPTED = 1;
export const TUTOR_RECENT_TURNS = 6;
export const TUTOR_MAX_TOKENS = 4096;
export const TUTOR_MAX_STORED_TURNS = 60;
export const TUTOR_PHASES = ['diagnostic', 'learning', 'final_test', 'complete'];

export function countQuestions(message) {
  const matches = String(message ?? '').match(/[?？؟]/g);
  return matches ? matches.length : 0;
}

/**
 * One question per turn: every non-complete tutor turn has exactly one question
 * mark; the final summary has none.
 */
export function messageRespectsOneQuestion(message, phase) {
  const count = countQuestions(message);
  return phase === 'complete' ? count === 0 : count === 1;
}

export function overallPercent(skills = []) {
  if (!skills.length) return 0;
  const sum = skills.reduce((total, skill) => total + Number(skill.level ?? 0), 0);
  return Math.round((100 * sum) / (5 * skills.length));
}

export function weakAreas(skills = [], phase) {
  if (phase !== 'complete') return [];
  return skills
    .slice()
    .sort((a, b) => a.level - b.level)
    .map((skill) => ({ name: skill.name, level: skill.level }));
}

export function resolveFocus(focus, skills, fallback = '') {
  const wanted = String(focus ?? '').trim().toLowerCase();
  const matched = skills.find((skill) => skill.name.toLowerCase() === wanted);
  if (matched) return matched.name;
  const previous = skills.find((skill) => skill.name.toLowerCase() === String(fallback ?? '').toLowerCase());
  return previous?.name ?? skills[0]?.name ?? '';
}

export function initTutorState(reply) {
  const skills = reply.skills.map((skill) => ({
    name: skill.name,
    level: 0,
    checks: 0,
    unprompted: 0,
  }));
  return {
    phase: 'diagnostic',
    skills,
    focus: resolveFocus(reply.focus, skills),
    diagnosticAnswers: 0,
    finalTestAnswers: 0,
    pendingPrompted: false,
  };
}

/**
 * Apply a validated model reply to the saved tutor state. Enforces the skill's
 * rules on the server:
 * - diagnostic first (>= 3 diagnostic answers before learning);
 * - final_test only when every subskill is at target level 4;
 * - complete only from final_test after at least one final-test answer;
 * - a level rises by at most 1 only after 2 separate successful checks, at
 *   least one of them unprompted;
 * - commands never count as checks or change levels.
 */
export function applyTutorReply(current, reply, { mode = 'answer', command = '' } = {}) {
  const previousPhase = current.phase;
  const isAnswer = mode === 'answer';
  const isCommand = mode === 'command';
  const unpromptedCheck = !current.pendingPrompted;

  const diagnosticAnswers =
    current.diagnosticAnswers + (previousPhase === 'diagnostic' && isAnswer ? 1 : 0);
  const finalTestAnswers =
    current.finalTestAnswers + (previousPhase === 'final_test' && isAnswer ? 1 : 0);

  const replyByName = new Map(reply.skills.map((skill) => [skill.name.toLowerCase(), skill]));
  const levelUps = [];

  const skills = current.skills.map((stored) => {
    const proposedRaw = replyByName.get(stored.name.toLowerCase())?.level ?? stored.level;
    const proposed = Math.min(5, Math.max(0, Number(proposedRaw) || 0));
    let level = stored.level;
    let checks = stored.checks;
    let unprompted = stored.unprompted;

    if (isAnswer) {
      if (proposed > level) {
        checks += 1;
        if (unpromptedCheck) unprompted += 1;
        if (checks >= TUTOR_MIN_CHECKS && unprompted >= TUTOR_MIN_UNPROMPTED && level < 5) {
          const from = level;
          level = Math.min(5, level + 1);
          checks = 0;
          unprompted = 0;
          levelUps.push({ name: stored.name, from, to: level });
        }
      } else if (proposed < level) {
        level = Math.max(0, level - 1);
        checks = 0;
        unprompted = 0;
      }
    }

    return { name: stored.name, level, checks, unprompted };
  });

  const targetReached = skills.every((skill) => skill.level >= TUTOR_TARGET_LEVEL);
  const proposedPhase = reply.phase;
  let phase = previousPhase;

  if (previousPhase === 'diagnostic') {
    if (diagnosticAnswers < TUTOR_MIN_DIAGNOSTIC_ANSWERS) {
      phase = 'diagnostic';
    } else if (proposedPhase === 'learning') {
      phase = 'learning';
    } else if (proposedPhase === 'final_test' && targetReached) {
      phase = 'final_test';
    } else if (proposedPhase === 'diagnostic') {
      phase = 'diagnostic';
    } else {
      phase = 'learning';
    }
  } else if (previousPhase === 'learning') {
    if (proposedPhase === 'final_test' && targetReached) phase = 'final_test';
    else phase = 'learning';
  } else if (previousPhase === 'final_test') {
    if (proposedPhase === 'learning') {
      phase = 'learning';
    } else if (proposedPhase === 'complete' && targetReached && finalTestAnswers >= 1) {
      phase = 'complete';
    } else if (!targetReached) {
      phase = 'learning';
    } else {
      phase = 'final_test';
    }
  } else if (previousPhase === 'complete') {
    phase = 'complete';
  }

  let pendingPrompted = current.pendingPrompted;
  if (isAnswer) pendingPrompted = false;
  if (isCommand && command === 'just_tell_me') pendingPrompted = true;

  return {
    state: {
      phase,
      skills,
      focus: resolveFocus(reply.focus, skills, current.focus),
      diagnosticAnswers,
      finalTestAnswers,
      pendingPrompted,
    },
    levelUps,
  };
}
