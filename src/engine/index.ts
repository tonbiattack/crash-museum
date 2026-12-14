export { SCORE_WEIGHTS, scoreCase, isDiagnosisCorrect, rootCauseId } from './scoring';
export type { ScoreLine, ScoreLineKey, ScoreResult } from './scoring';
export { HEALTH, HEALTH_MAX, HEALTH_MIN } from './simulation';
export { findCaseErrors, parseCase, validateCase } from './schema';
export { CaseValidationError } from './types';
export type {
  Action,
  ActionKind,
  CaseDefinition,
  Category,
  Comparator,
  Difficulty,
  Effect,
  Evidence,
  Explanations,
  Fault,
  Hint,
  Limits,
  LocalizedText,
  MetricDefinition,
  Objective,
  RecoveryRule,
  Source,
  SourceType,
  TopologyEdge,
  TopologyNode,
} from './types';
export {
  actionAvailability,
  activeFaults,
  advanceTime,
  applyAction,
  availableActions,
  clamp,
  createSimulation,
  diagnose,
  elapsedRatio,
  requestHint,
  ruleSatisfied,
  startInvestigation,
} from './simulation';
export type {
  ActionAvailability,
  ActionRecord,
  Phase,
  SimError,
  SimEvent,
  SimState,
  StepResult,
} from './simulation';
export { createRng, randomInt } from './rng';
export type { Rng } from './rng';
export { runFixture } from './fixtures';
export type { CaseFixture, FixtureResult } from './fixtures';
export { buildReview } from './review';
export type { CaseReview, ReviewEventKind, ReviewTimelineEntry } from './review';
