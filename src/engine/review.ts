import type { CaseDefinition, Evidence, Explanations, Fault, Objective } from './types';
import type { SimState } from './simulation';
import { scoreCase, type ScoreResult } from './scoring';

export type ReviewEventKind = 'action' | 'diagnosis';

export interface ReviewTimelineEntry {
  kind: ReviewEventKind;
  /** Action id or diagnosis candidate id. */
  ref: string;
  atSeconds: number;
}

export interface CaseReview {
  score: ScoreResult;
  timeline: ReviewTimelineEntry[];
  missedEvidence: Evidence[];
  pendingObjectives: Objective[];
  activeFaults: Fault[];
  failureReason: SimState['failureReason'];
  explanations: Explanations;
}

/**
 * Build the end-of-run review. Everything here is derived from the case and the
 * final state, so the result screen can be reopened deterministically.
 */
export function buildReview(state: SimState, def: CaseDefinition): CaseReview {
  const timeline: ReviewTimelineEntry[] = state.actionHistory.map((record) => ({
    kind: 'action',
    ref: record.actionId,
    atSeconds: record.atSeconds,
  }));

  if (state.diagnosedAtSeconds !== null && state.suspectedCause !== null) {
    timeline.push({
      kind: 'diagnosis',
      ref: state.suspectedCause,
      atSeconds: state.diagnosedAtSeconds,
    });
  }

  timeline.sort((a, b) => a.atSeconds - b.atSeconds);

  return {
    score: scoreCase(state, def),
    timeline,
    missedEvidence: def.evidence.filter(
      (evidence) => !state.discoveredEvidence.includes(evidence.id),
    ),
    pendingObjectives: def.objectives.filter(
      (objective) => !state.completedObjectives.includes(objective.id),
    ),
    activeFaults: def.faults.filter((fault) => state.activeFaults.includes(fault.id)),
    failureReason: state.failureReason,
    explanations: def.explanations,
  };
}
