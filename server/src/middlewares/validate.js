import Joi from 'joi';
import { AppError } from '../utils/AppError.js';

const id = Joi.string().hex().length(24);
const lang = Joi.string().valid('en-IN', 'hi-IN', 'bn-IN', 'gu-IN', 'kn-IN', 'ml-IN', 'mr-IN', 'od-IN', 'pa-IN', 'ta-IN', 'te-IN', 'as-IN', 'ur-IN', 'ne-IN', 'kok-IN', 'ks-IN', 'sd-IN', 'sa-IN', 'sat-IN', 'mni-IN', 'brx-IN', 'mai-IN', 'doi-IN');
const gradingMode = Joi.string().valid('lenient', 'balanced', 'strict');

export const registerSchema = Joi.object({
  name: Joi.string().trim().min(1).max(80).required(),
  email: Joi.string().trim().email().max(254).required(),
  password: Joi.string().min(8).max(72).required(),
});

export const loginSchema = Joi.object({
  email: Joi.string().trim().required(),
  password: Joi.string().required(),
});

export const settingsSchema = Joi.object({
  name: Joi.string().trim().min(1).max(80),
  language: lang,
  gradingMode,
  autoRead: Joi.boolean(),
}).min(1);

export const mcqSchema = Joi.object({
  question: Joi.string().trim().min(1).max(1000).required(),
  options: Joi.array()
    .items(Joi.string().trim().min(1).max(500).required())
    .length(4)
    .required()
    .custom((value, helpers) => {
      const lowered = value.map((o) => o.toLowerCase());
      if (new Set(lowered).size !== value.length) return helpers.message('options must be unique');
      return value;
    }),
  correctIndex: Joi.number().integer().min(0).max(3).required(),
  explanation: Joi.string().allow('').max(1000).default(''),
});

export const qaSchema = Joi.object({
  question: Joi.string().trim().min(1).max(1000).required(),
  answer: Joi.string().trim().min(1).max(4000).required(),
  keywords: Joi.array().items(Joi.string().trim().min(1).max(100).required()).max(10).default([]),
  keyPoints: Joi.array()
    .items(
      Joi.object({
        text: Joi.string().trim().min(1).max(500).required(),
        weight: Joi.number().integer().min(1).max(3).default(1),
      }),
    )
    .max(8)
    .default([]),
});

function createSetSchema(kind) {
  const max = kind === 'quiz' ? 100 : 50;
  const item = kind === 'quiz' ? mcqSchema : qaSchema;
  const source = Joi.alternatives().try(
    Joi.object({ type: Joi.string().valid('manual').required(), questions: Joi.array().items(item).min(1).max(100).required() }),
    Joi.object({ type: Joi.string().valid('json').required(), questions: Joi.array().items(item).min(1).max(100).required() }),
    Joi.object({ type: Joi.string().valid('text').required(), text: Joi.string().trim().min(100).max(100000).required() }),
    Joi.object({
      type: Joi.string().valid('topic').required(),
      topic: Joi.string().trim().min(3).max(300).required(),
      difficulty: Joi.string().valid('easy', 'medium', 'hard', 'mixed').default('mixed'),
    }),
    Joi.object({ type: Joi.string().valid('pdf').required() }),
  );
  return Joi.object({
    title: Joi.string().trim().min(1).max(120).required(),
    subject: Joi.string().trim().min(1).max(60).required(),
    level: Joi.string().trim().max(60).default('college'),
    language: lang.required(),
    count: Joi.number().integer().when('source.type', {
      is: Joi.valid('text', 'topic', 'pdf'),
      then: Joi.number().integer().min(1).max(max).required(),
      otherwise: Joi.optional(),
    }),
    source: source.required(),
  });
}

export const createQuizSchema = createSetSchema('quiz');
export const createQnaSchema = createSetSchema('qna');

export function createPdfSetSchema(max) {
  return Joi.object({
    title: Joi.string().trim().min(1).max(120).required(),
    subject: Joi.string().trim().min(1).max(60).required(),
    level: Joi.string().trim().max(60).default('college'),
    language: lang.required(),
    count: Joi.number().integer().min(1).max(max).required(),
    sourceType: Joi.string().valid('pdf').required(),
  });
}

export function patchSetSchema(kind) {
  const item = (kind === 'quiz' ? mcqSchema : qaSchema).keys({ id: id.optional() });
  return Joi.object({
    title: Joi.string().trim().min(1).max(120),
    subject: Joi.string().trim().min(1).max(60),
    level: Joi.string().trim().max(60),
    questions: Joi.array().items(item).min(1).max(100),
  }).min(1);
}

export function addQsSchema(kind) {
  const item = kind === 'quiz' ? mcqSchema : qaSchema;
  return Joi.alternatives().try(
    Joi.object({ questions: Joi.array().items(item).min(1).max(50).required() }),
    Joi.object({ count: Joi.number().integer().min(1).max(50).default(5) }),
  );
}

export const quizAttemptSchema = Joi.object({
  answers: Joi.array()
    .items(
      Joi.object({
        questionId: id.required(),
        selectedIndex: Joi.number().integer().min(0).max(3).allow(null).required(),
      }),
    )
    .min(1)
    .max(100)
    .required(),
});

export const qnaAttemptSchema = Joi.object({
  questionId: id.required(),
  userAnswer: Joi.string().allow('').max(5000).required(),
  inputMode: Joi.string().valid('typed', 'voice', 'photo').required(),
});

export const followUpSchema = Joi.object({
  questionId: id.required(),
  missedPoint: Joi.string().trim().min(1).max(500).required(),
});

export const followUpGradeSchema = Joi.object({
  followUp: Joi.string().trim().min(1).max(1000).required(),
  missedPoint: Joi.string().trim().min(1).max(500).required(),
  userAnswer: Joi.string().allow('').max(5000).required(),
});

export const mistakePatchSchema = Joi.alternatives().try(
  Joi.object({ mastered: Joi.boolean().required() }),
  Joi.object({ wrongAnswer: Joi.number().integer().min(0).max(3).required() }),
);

export const speechSchema = Joi.object({
  text: Joi.string().min(1).max(1000).required(),
  language: lang.required(),
});

export const translateSchema = Joi.object({
  text: Joi.string().trim().min(1).max(2000).required(),
  sourceLanguage: lang.required(),
  targetLanguage: lang.required(),
});

export const listQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(20),
  subject: Joi.string().trim().max(60),
  search: Joi.string().max(100),
});

export const multipartLanguageSchema = Joi.object({
  language: lang.required(),
});

export const createPathSchema = Joi.object({
  topic: Joi.string().trim().min(2).max(200).required(),
  level: Joi.string().valid('new', 'some', 'advanced').default('new'),
  language: lang.required(),
});

export const stepQuizSchema = Joi.object({
  answers: Joi.array().items(Joi.number().integer().min(0).max(3).required()).length(3).required(),
});

export const stepExplainSchema = Joi.object({
  userAnswer: Joi.string().allow('').max(5000).required(),
  inputMode: Joi.string().valid('typed', 'voice', 'photo').required(),
});

export const todayReviewSchema = Joi.object({
  id: id.required(),
  kind: Joi.string().valid('mistake', 'missed_point').required(),
  remembered: Joi.boolean().required(),
});

export const createTutorSchema = Joi.object({
  topic: Joi.string().trim().min(2).max(200).required(),
  level: Joi.string().valid('new', 'some', 'advanced').default('new'),
  language: lang.required(),
});

export const tutorAnswerSchema = Joi.object({
  answer: Joi.string().trim().min(1).max(5000).required(),
  inputMode: Joi.string().valid('typed', 'voice', 'photo').required(),
});

export const tutorCommandSchema = Joi.object({
  command: Joi.string().valid('harder', 'easier', 'just_tell_me').required(),
});

export const tutorResumeSchema = Joi.object({
  state: Joi.string().trim().min(2).max(20000).required(),
});

export const validate = { id, lang };

export function validateItem(schema, item) {
  return schema.validate(item, { abortEarly: false, stripUnknown: false, convert: true });
}

export function validateBody(schema) {
  return (req, _res, next) => {
    const { error, value } = schema.validate(req.body ?? {}, {
      abortEarly: false,
      stripUnknown: false,
      convert: true,
    });
    if (error) {
      const details = error.details.map((d) => ({ field: d.path.join('.') || 'body', message: d.message }));
      return next(new AppError(422, 'VALIDATION_ERROR', details[0]?.message ?? 'Invalid request body', details));
    }
    req.valid = { ...(req.valid ?? {}), body: value };
    return next();
  };
}

export function validateQuery(schema) {
  return (req, _res, next) => {
    const { error, value } = schema.validate(req.query ?? {}, {
      abortEarly: false,
      stripUnknown: false,
      convert: true,
    });
    if (error) {
      const details = error.details.map((d) => ({ field: d.path.join('.') || 'query', message: d.message }));
      return next(new AppError(422, 'VALIDATION_ERROR', details[0]?.message ?? 'Invalid query', details));
    }
    req.valid = { ...(req.valid ?? {}), query: value };
    return next();
  };
}

export function validateRequest({ body, query } = {}) {
  return (req, _res, next) => {
    const valid = { body: req.body, params: req.params, query: req.query };
    const details = [];
    for (const [where, schema] of Object.entries({ body, query })) {
      if (!schema) continue;
      const { error, value } = schema.validate(req[where] ?? {}, {
        abortEarly: false,
        stripUnknown: false,
        convert: true,
      });
      if (error) {
        for (const d of error.details) {
          details.push({ field: d.path.join('.') || where, message: d.message });
        }
      } else {
        valid[where] = value;
      }
    }
    if (details.length) {
      return next(new AppError(422, 'VALIDATION_ERROR', details[0].message, details));
    }
    req.valid = valid;
    return next();
  };
}
