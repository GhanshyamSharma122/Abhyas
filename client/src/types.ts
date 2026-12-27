export type Language = 'en-IN' | 'hi-IN' | 'bn-IN' | 'gu-IN' | 'kn-IN' | 'ml-IN' | 'mr-IN' | 'od-IN' | 'pa-IN' | 'ta-IN' | 'te-IN' | 'as-IN' | 'ur-IN' | 'ne-IN' | 'kok-IN' | 'ks-IN' | 'sd-IN' | 'sa-IN' | 'sat-IN' | 'mni-IN' | 'brx-IN' | 'mai-IN' | 'doi-IN';
export type GradingMode = 'lenient' | 'balanced' | 'strict';
export type InputMode = 'typed' | 'voice' | 'photo';
export type SourceType = 'manual' | 'json' | 'text' | 'pdf' | 'topic';
export type JobStatus = 'queued' | 'running' | 'done' | 'failed';

export type UserSettings = {
  language: Language;
  gradingMode: GradingMode;
  autoRead: boolean;
};

export type User = {
  id: string;
  name: string;
  email: string;
  settings: UserSettings;
};

export type UserPatch = Partial<{ name: string } & UserSettings>;

export type ListMeta = { page: number; limit: number; total: number };
export type ListResult<T> = { data: T[]; meta: ListMeta };
export type ListParams = { page?: number; limit?: number; subject?: string; search?: string };

export type SetSummary = {
  id: string;
  title: string;
  subject: string;
  level: string;
  language: Language;
  sourceType: SourceType;
  questionCount: number;
  updatedAt: string;
};

export type QuizQuestion = {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
};

export type KeyPoint = {
  id: string;
  text: string;
  weight: number;
};

export type QnaQuestion = {
  id: string;
  question: string;
  answer: string;
  keywords: string[];
  keyPoints: KeyPoint[];
};

export type QuizSet = {
  id: string;
  title: string;
  subject: string;
  level: string;
  language: Language;
  sourceType: SourceType;
  hasSource: boolean;
  questions: QuizQuestion[];
  createdAt: string;
  updatedAt: string;
};

export type QnaSet = {
  id: string;
  title: string;
  subject: string;
  level: string;
  language: Language;
  sourceType: SourceType;
  hasSource: boolean;
  questions: QnaQuestion[];
  createdAt: string;
  updatedAt: string;
};

export type QuizQuestionInput = {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
};

export type QnaKeyPointInput = { text: string; weight: number };

export type QnaQuestionInput = {
  question: string;
  answer: string;
  keywords: string[];
  keyPoints: QnaKeyPointInput[];
};

export type QuizPatchQuestion = Partial<QuizQuestionInput> & { id?: string };
export type QnaPatchQuestion = Partial<QnaQuestionInput> & { id?: string };

export type TopicDifficulty = 'easy' | 'medium' | 'hard' | 'mixed';

export type QuizSourceInput =
  | { type: 'manual'; questions: QuizQuestionInput[] }
  | { type: 'json'; questions: QuizQuestionInput[] }
  | { type: 'text'; text: string }
  | { type: 'topic'; topic: string; difficulty?: TopicDifficulty };

export type QnaSourceInput =
  | { type: 'manual'; questions: QnaQuestionInput[] }
  | { type: 'json'; questions: QnaQuestionInput[] }
  | { type: 'text'; text: string }
  | { type: 'topic'; topic: string; difficulty?: TopicDifficulty };

export type CreateQuizPayload = {
  title: string;
  subject: string;
  level?: string;
  language: Language;
  count?: number;
  source: QuizSourceInput;
};

export type CreateQnaPayload = {
  title: string;
  subject: string;
  level?: string;
  language: Language;
  count?: number;
  source: QnaSourceInput;
};

export type PdfSetFields = {
  title: string;
  subject: string;
  level: string;
  language: Language;
  count: number;
  file: File;
};

export type QuizPatch = {
  title?: string;
  subject?: string;
  level?: string;
  questions?: QuizPatchQuestion[];
};

export type QnaPatch = {
  title?: string;
  subject?: string;
  level?: string;
  questions?: QnaPatchQuestion[];
};

export type CreateResult<T> = { status: 'created'; set: T } | { status: 'queued'; jobId: string };

export type QuizAttemptAnswerInput = { questionId: string; selectedIndex: number | null };

export type QuizAttemptAnswer = {
  questionId: string;
  selectedIndex: number | null;
  correctIndex: number;
  isCorrect: boolean;
};

export type QuizAttemptResult = {
  attemptId: string;
  score: number;
  total: number;
  answers: QuizAttemptAnswer[];
};

export type QnaAttemptInput = { questionId: string; userAnswer: string; inputMode: InputMode };

export type QnaAttemptResult = {
  attemptId: string | null;
  score: number | null;
  covered: string[];
  missing: string[];
  feedback: string;
};

export type QnaAttempt = {
  id: string;
  setId: string;
  questionId: string;
  question: string;
  userAnswer: string;
  inputMode: InputMode;
  gradingMode: GradingMode;
  score: number | null;
  covered: string[];
  missing: string[];
  feedback: string;
  createdAt: string;
  updatedAt: string;
};

export type FollowUpGradeResult = { covered: boolean; feedback: string };

export type Mistake = {
  id: string;
  quizId: string;
  questionId: string;
  question: string;
  options: string[];
  correctIndex: number;
  selectedIndex: number | null;
  wrongCount: number;
  mastered: boolean;
  lastWrongAt: string;
  createdAt: string;
  updatedAt: string;
};

export type MistakePatch = { mastered: boolean } | { wrongAnswer: number };

export type RecentActivity = {
  type: 'quiz' | 'qna';
  title: string;
  scoreLabel: string;
  createdAt: string;
};

export type Stats = {
  quizCount: number;
  qnaSetCount: number;
  openMistakes: number;
  streakDays: number;
  avgQuizPercent: number | null;
  avgQnaScore: number | null;
  recent: RecentActivity[];
  weakSubjects: { subject: string; percent: number }[];
};

export type JobError = { code: string; message: string } | null;

export type GenerationJob = {
  id: string;
  status: JobStatus;
  progress: number;
  result: { setId: string; added: number; requested: number } | null;
  error: JobError;
};

export type OcrJob = {
  id: string;
  status: JobStatus;
  progress: number;
  result: { text: string } | null;
  error: JobError;
};

export type PathLevel = 'new' | 'some' | 'advanced';
export type PathMode = 'standard' | 'listen_tap';

export type PathSummary = {
  id: string;
  topic: string;
  level: PathLevel;
  language: Language;
  mode: PathMode;
  fastChanging: boolean;
  stepCount: number;
  completedCount: number;
  nextStepIndex: number | null;
  nextStepTitle: string | null;
  updatedAt: string;
};

export type PathMcq = {
  id?: string;
  question: string;
  spokenText?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
};

export type PathStep = {
  id?: string;
  index: number;
  title: string;
  goal: string;
  mode: PathMode;
  generated: boolean;
  lesson: string;
  example: string;
  mcqs: PathMcq[];
  explainPrompt: string;
  benchmarkAnswer: string;
  keyPoints: { id?: string; text: string; weight: number }[];
  completed: boolean;
  completedAt: string | null;
  lastQuizScore: number | null;
  lastScore: number | null;
  lastCovered: string[];
  lastMissed: string[];
  lastFeedback: string;
};

export type LearningPath = {
  id: string;
  topic: string;
  level: PathLevel;
  language: Language;
  mode: PathMode;
  fastChanging: boolean;
  steps: PathStep[];
  createdAt: string;
  updatedAt: string;
};

export type PathQuizResult = {
  score: number;
  total: number;
  results: {
    selectedIndex: number;
    correctIndex: number;
    isCorrect: boolean;
    explanation: string;
  }[];
  completed: boolean;
  passed: boolean;
  step: PathStep;
};

export type PathExplainResult = {
  score: number | null;
  covered: string[];
  missing: string[];
  feedback: string;
  completed: boolean;
  passed: boolean;
  step: PathStep;
};

export type TutorPhase = 'diagnostic' | 'learning' | 'final_test' | 'complete';

export type TutorSkill = {
  name: string;
  level: number;
  checks?: number;
  unprompted?: number;
};

export type TutorTurn = {
  role: 'tutor' | 'student';
  content: string;
  command: string;
  phase: TutorPhase | '';
  createdAt: string;
};

export type TutorLevelUp = { name: string; from: number; to: number };

export type TutorSessionSummary = {
  id: string;
  topic: string;
  level: PathLevel;
  language: Language;
  phase: TutorPhase;
  focus: string;
  skillCount: number;
  overallPercent: number;
  completed: boolean;
  updatedAt: string;
};

export type TutorSession = {
  id: string;
  topic: string;
  level: PathLevel;
  language: Language;
  phase: TutorPhase;
  skills: TutorSkill[];
  focus: string;
  currentQuestion: string;
  diagnosticAnswers: number;
  finalTestAnswers: number;
  pendingPrompted: boolean;
  turns: TutorTurn[];
  overallPercent: number;
  completed: boolean;
  levelUps: TutorLevelUp[];
  weakAreas: { name: string; level: number }[];
  state: string;
  createdAt: string;
  updatedAt: string;
};

// Local draft shapes used by the manual editor (CreateSetForm manual tab and Edit mode).
export type QuizQuestionDraft = {
  key: string;
  id?: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
};

export type QnaKeyPointDraft = {
  key: string;
  text: string;
  weight: number;
};

export type QnaQuestionDraft = {
  key: string;
  id?: string;
  question: string;
  answer: string;
  keywordsText: string;
  keyPoints: QnaKeyPointDraft[];
};
