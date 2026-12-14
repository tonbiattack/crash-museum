import type {
  Action,
  CaseDefinition,
  Effect,
  Fault,
  Hint,
  MetricDefinition,
  RecoveryRule,
} from './types';

export const HEALTH = 'health';
export const HEALTH_MIN = 0;
export const HEALTH_MAX = 100;

export type Phase = 'briefing' | 'investigating' | 'mitigating' | 'resolved' | 'failed';

export interface ActionRecord {
  actionId: string;
  /** Virtual time when the action was applied, in seconds. */
  atSeconds: number;
  costSeconds: number;
}

export interface SimState {
  caseId: string;
  caseVersion: number;
  seed: number;
  phase: Phase;
  virtualTime: number;
  metrics: Record<string, number>;
  health: number;
  activeFaults: string[];
  discoveredEvidence: string[];
  actionHistory: ActionRecord[];
  completedObjectives: string[];
  hintsUsed: string[];
  suspectedCause: string | null;
  /** Virtual time of the latest diagnosis, for the review timeline. */
  diagnosedAtSeconds: number | null;
  costs: { actions: number; hints: number };
  /** Seconds the recovery condition has held so far. */
  recoveryHold: number;
  failureReason: string | null;
}

export type SimEvent =
  | { type: 'action'; actionId: string; atSeconds: number }
  | { type: 'evidence'; evidenceId: string }
  | { type: 'fault-stopped'; faultId: string }
  | { type: 'fault-started'; faultId: string }
  | { type: 'objective'; objectiveId: string }
  | { type: 'phase'; phase: Phase }
  | { type: 'recovered' }
  | { type: 'failed'; reason: 'timeout' | 'fatal-metric' }
  | { type: 'diagnosis'; candidateId: string }
  | { type: 'hint'; hintId: string };

export type SimError =
  | 'not-active'
  | 'unknown-action'
  | 'action-exhausted'
  | 'locked'
  | 'unknown-hint'
  | 'hints-exhausted';

export interface StepResult {
  state: SimState;
  events: SimEvent[];
  error?: SimError;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function metricById(def: CaseDefinition, id: string): MetricDefinition | undefined {
  return def.metrics.find((metric) => metric.id === id);
}

function isActivePhase(phase: Phase): boolean {
  return phase === 'investigating' || phase === 'mitigating';
}

function readTarget(state: SimState, target: string): number {
  return target === HEALTH ? state.health : (state.metrics[target] ?? 0);
}

function writeTarget(state: SimState, target: string, value: number, def: CaseDefinition): void {
  if (target === HEALTH) {
    state.health = clamp(value, HEALTH_MIN, HEALTH_MAX);
    return;
  }
  const metric = metricById(def, target);
  if (!metric) return;
  state.metrics[target] = clamp(value, metric.min, metric.max);
}

function applyEffect(state: SimState, effect: Effect, delta: number, def: CaseDefinition): void {
  if (delta === 0) return;
  const current = readTarget(state, effect.target);
  writeTarget(state, effect.target, current + delta, def);
}

/** Apply the per-second drift of fault(s) active for `seconds`. */
export function applyFaultDrift(
  state: SimState,
  def: CaseDefinition,
  seconds: number,
): void {
  if (seconds <= 0) return;
  for (const fault of def.faults) {
    if (!state.activeFaults.includes(fault.id)) continue;
    for (const effect of fault.effects) {
      applyEffect(state, effect, (effect.deltaPerSecond ?? 0) * seconds, def);
    }
  }
}

export function ruleSatisfied(state: SimState, rule: RecoveryRule): boolean {
  const value = readTarget(state, rule.target);
  return rule.comparator === 'at-least' ? value >= rule.threshold : value <= rule.threshold;
}

export function createSimulation(def: CaseDefinition): SimState {
  const metrics: Record<string, number> = {};
  for (const metric of def.metrics) {
    const initial = def.initialState.metrics[metric.id] ?? metric.min;
    metrics[metric.id] = clamp(initial, metric.min, metric.max);
  }
  return {
    caseId: def.id,
    caseVersion: def.version,
    seed: def.seed,
    phase: 'briefing',
    virtualTime: 0,
    metrics,
    health: clamp(def.initialState.health, HEALTH_MIN, HEALTH_MAX),
    activeFaults: [...def.initialState.activeFaults],
    discoveredEvidence: [],
    actionHistory: [],
    completedObjectives: [],
    hintsUsed: [],
    suspectedCause: null,
    diagnosedAtSeconds: null,
    costs: { actions: 0, hints: 0 },
    recoveryHold: 0,
    failureReason: null,
  };
}

export function startInvestigation(state: SimState): StepResult {
  if (state.phase !== 'briefing') return { state, events: [] };
  const next = cloneState(state);
  next.phase = 'investigating';
  return { state: next, events: [{ type: 'phase', phase: next.phase }] };
}

export function cloneState(state: SimState): SimState {
  return {
    ...state,
    metrics: { ...state.metrics },
    activeFaults: [...state.activeFaults],
    discoveredEvidence: [...state.discoveredEvidence],
    actionHistory: state.actionHistory.map((record) => ({ ...record })),
    completedObjectives: [...state.completedObjectives],
    hintsUsed: [...state.hintsUsed],
    costs: { ...state.costs },
  };
}

function addUnique(list: string[], value: string): boolean {
  if (list.includes(value)) return false;
  list.push(value);
  return true;
}

function objectiveIdOf(def: CaseDefinition, type: 'diagnose' | 'recover' | 'prevent'): string | undefined {
  return def.objectives.find((objective) => objective.type === type)?.id;
}

function completeObjective(
  state: SimState,
  def: CaseDefinition,
  type: 'diagnose' | 'recover' | 'prevent',
  events: SimEvent[],
): void {
  const id = objectiveIdOf(def, type);
  if (id && addUnique(state.completedObjectives, id)) {
    events.push({ type: 'objective', objectiveId: id });
  }
}

function setPhase(state: SimState, phase: Phase, events: SimEvent[]): void {
  if (state.phase === phase) return;
  state.phase = phase;
  events.push({ type: 'phase', phase });
}

/**
 * Resolve one simulation step: drift for the elapsed time, recovery hold, and
 * the terminal checks. Shared by action handling and free time advance.
 */
function settle(state: SimState, def: CaseDefinition, seconds: number, events: SimEvent[]): void {
  applyFaultDrift(state, def, seconds);
  state.virtualTime = Math.round((state.virtualTime + seconds) * 1000) / 1000;

  if (state.phase === 'resolved' || state.phase === 'failed') return;

  state.recoveryHold = ruleSatisfied(state, def.recovery)
    ? Math.round((state.recoveryHold + seconds) * 1000) / 1000
    : 0;

  if (state.virtualTime >= def.limits.maxSeconds) {
    state.failureReason = 'timeout';
    setPhase(state, 'failed', events);
    events.push({ type: 'failed', reason: 'timeout' });
    return;
  }

  if (state.recoveryHold >= def.recovery.holdSeconds) {
    completeObjective(state, def, 'recover', events);
    setPhase(state, 'resolved', events);
    events.push({ type: 'recovered' });
    return;
  }

  if (def.failure && ruleSatisfied(state, def.failure)) {
    state.failureReason = 'fatal-metric';
    setPhase(state, 'failed', events);
    events.push({ type: 'failed', reason: 'fatal-metric' });
  }
}

function usedActionCount(state: SimState, actionId: string): number {
  return state.actionHistory.filter((record) => record.actionId === actionId).length;
}

function actionLocked(state: SimState, action: Action): boolean {
  return action.requiresEvidence.some((id) => !state.discoveredEvidence.includes(id));
}

function applyActionEffects(
  state: SimState,
  def: CaseDefinition,
  action: Action,
  events: SimEvent[],
): void {
  for (const effect of action.effects) {
    applyEffect(state, effect, effect.delta ?? 0, def);
  }

  for (const faultId of action.stopsFaults) {
    const index = state.activeFaults.indexOf(faultId);
    if (index >= 0) {
      state.activeFaults.splice(index, 1);
      events.push({ type: 'fault-stopped', faultId });
    }
  }
  for (const faultId of action.startsFaults) {
    if (addUnique(state.activeFaults, faultId)) {
      events.push({ type: 'fault-started', faultId });
    }
  }

  for (const evidenceId of action.reveals) {
    if (addUnique(state.discoveredEvidence, evidenceId)) {
      events.push({ type: 'evidence', evidenceId });
    }
  }

  for (const objectiveId of action.completesObjectives) {
    if (addUnique(state.completedObjectives, objectiveId)) {
      events.push({ type: 'objective', objectiveId });
    }
  }

  if (action.kind === 'mitigate') setPhase(state, 'mitigating', events);
}

export function applyAction(state: SimState, def: CaseDefinition, actionId: string): StepResult {
  if (!isActivePhase(state.phase)) return { state, events: [], error: 'not-active' };
  const action = def.actions.find((candidate) => candidate.id === actionId);
  if (!action) return { state, events: [], error: 'unknown-action' };
  if (usedActionCount(state, actionId) >= action.repeats) {
    return { state, events: [], error: 'action-exhausted' };
  }
  if (actionLocked(state, action)) return { state, events: [], error: 'locked' };

  const next = cloneState(state);
  const events: SimEvent[] = [];

  // Was the recovery condition holding before this action? If so, the elapsed
  // time counts toward the hold; if the action is what fixes it, the hold
  // restarts so a rule with holdSeconds cannot resolve instantly.
  const heldBefore = ruleSatisfied(state, def.recovery);

  const seconds = action.costSeconds;
  // Time passes before the action lands, so a slow response still costs health.
  applyFaultDrift(next, def, seconds);
  next.virtualTime = Math.round((next.virtualTime + seconds) * 1000) / 1000;

  applyActionEffects(next, def, action, events);

  next.actionHistory.push({
    actionId,
    atSeconds: next.virtualTime,
    costSeconds: seconds,
  });
  next.costs.actions += 1;
  events.push({ type: 'action', actionId, atSeconds: next.virtualTime });

  next.recoveryHold = ruleSatisfied(next, def.recovery)
    ? heldBefore
      ? Math.round((state.recoveryHold + seconds) * 1000) / 1000
      : 0
    : 0;

  finishStep(next, def, events);
  return { state: next, events };
}

function finishStep(state: SimState, def: CaseDefinition, events: SimEvent[]): void {
  if (state.phase === 'resolved' || state.phase === 'failed') return;
  if (state.virtualTime >= def.limits.maxSeconds) {
    state.failureReason = 'timeout';
    setPhase(state, 'failed', events);
    events.push({ type: 'failed', reason: 'timeout' });
    return;
  }
  if (state.recoveryHold >= def.recovery.holdSeconds) {
    completeObjective(state, def, 'recover', events);
    setPhase(state, 'resolved', events);
    events.push({ type: 'recovered' });
    return;
  }
  if (def.failure && ruleSatisfied(state, def.failure)) {
    state.failureReason = 'fatal-metric';
    setPhase(state, 'failed', events);
    events.push({ type: 'failed', reason: 'fatal-metric' });
  }
}

/**
 * Let virtual time pass without an action. The dashboard uses this for the
 * live clock; tests call it directly to make the recovery hold deterministic.
 */
export function advanceTime(state: SimState, def: CaseDefinition, seconds: number): StepResult {
  if (!isActivePhase(state.phase) || seconds <= 0) return { state, events: [] };
  const next = cloneState(state);
  const events: SimEvent[] = [];
  settle(next, def, seconds, events);
  return { state: next, events };
}

export function diagnose(
  state: SimState,
  def: CaseDefinition,
  candidateId: string,
): StepResult {
  if (!isActivePhase(state.phase)) return { state, events: [], error: 'not-active' };
  if (!def.diagnosis.candidates.some((candidate) => candidate.id === candidateId)) {
    return { state, events: [], error: 'unknown-action' };
  }
  const next = cloneState(state);
  next.suspectedCause = candidateId;
  next.diagnosedAtSeconds = next.virtualTime;
  next.costs.actions += 1;
  const events: SimEvent[] = [{ type: 'diagnosis', candidateId }];
  completeObjective(next, def, 'diagnose', events);
  return { state: next, events };
}

export function requestHint(state: SimState, def: CaseDefinition): StepResult & { hint?: Hint } {
  if (!isActivePhase(state.phase)) return { state, events: [], error: 'not-active' };
  const hint = def.hints.find((candidate) => !state.hintsUsed.includes(candidate.id));
  if (!hint) return { state, events: [], error: 'hints-exhausted' };
  const next = cloneState(state);
  next.hintsUsed.push(hint.id);
  next.costs.hints += hint.penalty;
  return { state: next, events: [{ type: 'hint', hintId: hint.id }], hint };
}

export function activeFaults(state: SimState, def: CaseDefinition): Fault[] {
  return def.faults.filter((fault) => state.activeFaults.includes(fault.id));
}

export function availableActions(state: SimState, def: CaseDefinition): Action[] {
  if (!isActivePhase(state.phase)) return [];
  return def.actions.filter(
    (action) => usedActionCount(state, action.id) < action.repeats && !actionLocked(state, action),
  );
}

export type ActionAvailability = 'available' | 'exhausted' | 'locked' | 'inactive';

export function actionAvailability(
  state: SimState,
  def: CaseDefinition,
  actionId: string,
): ActionAvailability {
  if (!isActivePhase(state.phase)) return 'inactive';
  const action = def.actions.find((candidate) => candidate.id === actionId);
  if (!action) return 'inactive';
  if (usedActionCount(state, actionId) >= action.repeats) return 'exhausted';
  if (actionLocked(state, action)) return 'locked';
  return 'available';
}

export function elapsedRatio(state: SimState, def: CaseDefinition): number {
  return clamp(state.virtualTime / def.limits.maxSeconds, 0, 1);
}
