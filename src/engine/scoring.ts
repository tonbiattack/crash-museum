import type { CaseDefinition } from './types';
import type { SimState } from './simulation';

export const SCORE_WEIGHTS = {
  diagnosis: 30,
  evidence: 20,
  recovery: 30,
  impact: 15,
  prevention: 5,
} as const;

export type ScoreLineKey = keyof typeof SCORE_WEIGHTS;

export interface ScoreLine {
  key: ScoreLineKey;
  points: number;
  max: number;
}

export interface ScoreResult {
  total: number;
  max: number;
  passed: boolean;
  lines: ScoreLine[];
  diagnosisCorrect: boolean;
  elapsedSeconds: number;
  parSeconds: number;
  hintPenalty: number;
  riskyActions: string[];
  unusedHints: number;
}

export function rootCauseId(def: CaseDefinition): string | undefined {
  return def.faults.find((fault) => fault.rootCause)?.id;
}

export function isDiagnosisCorrect(state: SimState, def: CaseDefinition): boolean {
  const cause = rootCauseId(def);
  return cause !== undefined && state.suspectedCause === cause;
}

function evidencePoints(state: SimState, def: CaseDefinition): number {
  const required = def.evidence.filter((evidence) => evidence.required);
  if (required.length === 0) return 0;
  const totalWeight = required.reduce((sum, evidence) => sum + evidence.weight, 0);
  if (totalWeight === 0) return 0;
  const foundWeight = required
    .filter((evidence) => state.discoveredEvidence.includes(evidence.id))
    .reduce((sum, evidence) => sum + evidence.weight, 0);
  return Math.round((foundWeight / totalWeight) * SCORE_WEIGHTS.evidence);
}

function impactPoints(state: SimState, def: CaseDefinition): number {
  if (state.phase !== 'resolved') return 0;
  const { parSeconds, maxSeconds } = def.limits;
  if (state.virtualTime <= parSeconds) return SCORE_WEIGHTS.impact;
  if (state.virtualTime >= maxSeconds) return Math.round(SCORE_WEIGHTS.impact / 3);
  const overrun = (state.virtualTime - parSeconds) / (maxSeconds - parSeconds);
  const floor = SCORE_WEIGHTS.impact / 3;
  return Math.round(SCORE_WEIGHTS.impact - (SCORE_WEIGHTS.impact - floor) * overrun);
}

/**
 * Score a finished (or abandoned) run. Every component is deterministic from
 * the case and the state; hints only ever reduce the evidence component, and
 * the total reduction is capped at 10 points.
 */
export function scoreCase(state: SimState, def: CaseDefinition): ScoreResult {
  const diagnosisCorrect = isDiagnosisCorrect(state, def);
  const hintPenalty = Math.min(10, state.costs.hints);
  const evidence = Math.max(0, evidencePoints(state, def) - hintPenalty);
  const preventionDone = def.objectives.some(
    (objective) =>
      objective.type === 'prevent' && state.completedObjectives.includes(objective.id),
  );

  const lines: ScoreLine[] = [
    {
      key: 'diagnosis',
      points: diagnosisCorrect ? SCORE_WEIGHTS.diagnosis : 0,
      max: SCORE_WEIGHTS.diagnosis,
    },
    { key: 'evidence', points: evidence, max: SCORE_WEIGHTS.evidence },
    {
      key: 'recovery',
      points: state.phase === 'resolved' ? SCORE_WEIGHTS.recovery : 0,
      max: SCORE_WEIGHTS.recovery,
    },
    { key: 'impact', points: impactPoints(state, def), max: SCORE_WEIGHTS.impact },
    {
      key: 'prevention',
      points: preventionDone ? SCORE_WEIGHTS.prevention : 0,
      max: SCORE_WEIGHTS.prevention,
    },
  ];

  const total = lines.reduce((sum, line) => sum + line.points, 0);
  const riskyActions = def.actions
    .filter((action) => action.risk === 'risky')
    .filter((action) => state.actionHistory.some((record) => record.actionId === action.id))
    .map((action) => action.id);

  return {
    total,
    max: 100,
    passed: total >= def.scoring.passScore,
    lines,
    diagnosisCorrect,
    elapsedSeconds: state.virtualTime,
    parSeconds: def.limits.parSeconds,
    hintPenalty,
    riskyActions,
    unusedHints: def.hints.length - state.hintsUsed.length,
  };
}
