import { z } from 'zod';

/**
 * Case definition schema.
 *
 * A case is pure data: it never contains functions or executable strings, so a
 * case file can be reviewed and validated before it runs. The engine only
 * applies the bounded operations described here (numeric deltas, id lookups).
 */

export const idSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'ids must be lower-kebab-case');

export const localizedTextSchema = z.object({
  ja: z.string().min(1),
  en: z.string().min(1),
});
export type LocalizedText = z.infer<typeof localizedTextSchema>;

export const categorySchema = z.enum([
  'database',
  'deployment',
  'network',
  'resource',
  'data-loss',
]);
export type Category = z.infer<typeof categorySchema>;

export const difficultySchema = z.union([z.literal(1), z.literal(2), z.literal(3)]);
export type Difficulty = z.infer<typeof difficultySchema>;

export const sourceTypeSchema = z.enum(['fictional', 'real']);
export type SourceType = z.infer<typeof sourceTypeSchema>;

const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'dates must be YYYY-MM-DD');

export const sourceSchema = z.object({
  label: localizedTextSchema,
  url: z.string().url().optional(),
  kind: z.enum(['postmortem', 'status', 'article']),
  /** Publication date of the source document. */
  publishedAt: isoDateSchema.optional(),
  /** Date the real incident happened. */
  incidentAt: isoDateSchema.optional(),
  /** Date the source and the facts drawn from it were last verified. */
  confirmedAt: isoDateSchema.optional(),
  /** What was kept as fact and what was changed for teaching. */
  note: localizedTextSchema.optional(),
});
export type Source = z.infer<typeof sourceSchema>;

export const nodeSchema = z.object({
  id: idSchema,
  label: localizedTextSchema,
  kind: z.enum(['client', 'edge', 'app', 'cache', 'database', 'external', 'dns', 'queue']),
  note: localizedTextSchema.optional(),
});
export type TopologyNode = z.infer<typeof nodeSchema>;

export const edgeSchema = z.object({
  from: idSchema,
  to: idSchema,
  kind: z.enum(['request', 'data', 'dependency']).default('request'),
});
export type TopologyEdge = z.infer<typeof edgeSchema>;

export const unitSchema = z.enum(['ms', 'percent', 'rps', 'count', 'bytes']);
export type MetricUnit = z.infer<typeof unitSchema>;

export const metricSchema = z.object({
  id: idSchema,
  label: localizedTextSchema,
  unit: unitSchema,
  min: z.number(),
  max: z.number(),
  higherIsBetter: z.boolean().default(false),
});
export type MetricDefinition = z.infer<typeof metricSchema>;

/** A bounded numeric change. `target` is a metric id or the reserved `health`. */
export const effectSchema = z
  .object({
    target: z.string().min(1),
    delta: z.number().optional(),
    deltaPerSecond: z.number().optional(),
  })
  .refine((effect) => effect.delta !== undefined || effect.deltaPerSecond !== undefined, {
    message: 'an effect needs delta or deltaPerSecond',
  });
export type Effect = z.infer<typeof effectSchema>;

export const faultSchema = z.object({
  id: idSchema,
  label: localizedTextSchema,
  description: localizedTextSchema,
  targetNode: idSchema,
  severity: z.enum(['low', 'medium', 'high']),
  /** Only one fault in a case is the root cause the player must identify. */
  rootCause: z.boolean().default(false),
  /** Faults active when the case starts; otherwise started by an action. */
  initial: z.boolean().default(false),
  effects: z.array(effectSchema).min(1),
});
export type Fault = z.infer<typeof faultSchema>;

export const evidenceSchema = z.object({
  id: idSchema,
  label: localizedTextSchema,
  detail: localizedTextSchema,
  kind: z.enum(['log', 'metric', 'config', 'status', 'report']),
  /** Counts toward the evidence score when true. */
  required: z.boolean().default(false),
  weight: z.number().int().min(1).max(100).default(10),
});
export type Evidence = z.infer<typeof evidenceSchema>;

export const actionKindSchema = z.enum(['investigate', 'mitigate', 'prevent']);
export type ActionKind = z.infer<typeof actionKindSchema>;

export const actionSchema = z.object({
  id: idSchema,
  label: localizedTextSchema,
  description: localizedTextSchema,
  kind: actionKindSchema,
  costSeconds: z.number().int().min(0).max(600),
  /** How many times the action may be used; 1 means one-shot. */
  repeats: z.number().int().min(1).max(20).default(1),
  reveals: z.array(idSchema).default([]),
  effects: z.array(effectSchema).default([]),
  stopsFaults: z.array(idSchema).default([]),
  startsFaults: z.array(idSchema).default([]),
  requiresEvidence: z.array(idSchema).default([]),
  /** Objectives completed by this action (used for prevention scoring). */
  completesObjectives: z.array(idSchema).default([]),
  risk: z.enum(['safe', 'risky']).default('safe'),
  outcome: localizedTextSchema,
});
export type Action = z.infer<typeof actionSchema>;

export const objectiveSchema = z.object({
  id: idSchema,
  label: localizedTextSchema,
  type: z.enum(['diagnose', 'recover', 'prevent']),
});
export type Objective = z.infer<typeof objectiveSchema>;

export const comparatorSchema = z.enum(['at-least', 'at-most']);
export type Comparator = z.infer<typeof comparatorSchema>;

export const recoveryRuleSchema = z.object({
  target: z.string().min(1),
  comparator: comparatorSchema,
  threshold: z.number(),
  /** Seconds the condition must hold before the case is recovered. */
  holdSeconds: z.number().int().min(0).max(600),
});
export type RecoveryRule = z.infer<typeof recoveryRuleSchema>;

export const limitsSchema = z.object({
  maxSeconds: z.number().int().min(60),
  /** Time that still earns full impact points. */
  parSeconds: z.number().int().min(30),
});
export type Limits = z.infer<typeof limitsSchema>;

export const diagnosisSchema = z.object({
  candidates: z
    .array(
      z.object({
        id: idSchema,
        label: localizedTextSchema,
      }),
    )
    .min(2),
});
export type Diagnosis = z.infer<typeof diagnosisSchema>;

export const hintSchema = z.object({
  id: idSchema,
  text: localizedTextSchema,
  penalty: z.number().int().min(0).max(10),
});
export type Hint = z.infer<typeof hintSchema>;

export const scoringSchema = z.object({
  passScore: z.number().int().min(1).max(100).default(70),
});
export type Scoring = z.infer<typeof scoringSchema>;

export const explanationsSchema = z.object({
  summary: localizedTextSchema,
  rootCause: localizedTextSchema,
  recovery: localizedTextSchema,
  prevention: localizedTextSchema,
  mistakes: localizedTextSchema.optional(),
  /** Alternative valid approaches shown in the review. */
  alternatives: z.array(localizedTextSchema).default([]),
});
export type Explanations = z.infer<typeof explanationsSchema>;

export const initialStateSchema = z.object({
  metrics: z.record(z.number()),
  health: z.number().min(0).max(100),
  activeFaults: z.array(idSchema).default([]),
});
export type InitialState = z.infer<typeof initialStateSchema>;

export const caseSchema = z.object({
  id: idSchema,
  version: z.number().int().min(1),
  title: localizedTextSchema,
  subtitle: localizedTextSchema,
  category: categorySchema,
  difficulty: difficultySchema,
  estimatedMinutes: z.number().int().min(2).max(60),
  sourceType: sourceTypeSchema,
  sources: z.array(sourceSchema).default([]),
  briefing: localizedTextSchema,
  seed: z.number().int(),
  topology: z.object({ nodes: z.array(nodeSchema).min(1), edges: z.array(edgeSchema) }),
  metrics: z.array(metricSchema).min(1),
  initialState: initialStateSchema,
  faults: z.array(faultSchema).min(1),
  evidence: z.array(evidenceSchema).min(1),
  actions: z.array(actionSchema).min(1),
  objectives: z.array(objectiveSchema).min(1),
  diagnosis: diagnosisSchema,
  recovery: recoveryRuleSchema,
  failure: recoveryRuleSchema.optional(),
  limits: limitsSchema,
  hints: z.array(hintSchema).default([]),
  scoring: scoringSchema,
  explanations: explanationsSchema,
});
export type CaseDefinition = z.infer<typeof caseSchema>;

export class CaseValidationError extends Error {
  readonly errors: string[];

  constructor(errors: string[]) {
    super(`Invalid case definition:\n- ${errors.join('\n- ')}`);
    this.name = 'CaseValidationError';
    this.errors = errors;
  }
}

export type CaseDefinitionInput = z.input<typeof caseSchema>;
