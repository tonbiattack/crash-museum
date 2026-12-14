import { CaseValidationError, caseSchema, type CaseDefinition } from './types';

const HEALTH = 'health';

function duplicates(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const value of values) {
    if (seen.has(value)) repeated.add(value);
    seen.add(value);
  }
  return [...repeated];
}

function isMetricTarget(target: string, metricIds: ReadonlySet<string>): boolean {
  return target === HEALTH || metricIds.has(target);
}

/**
 * Semantic checks that a shape validator cannot express: cross references and
 * the rules the engine relies on (one root cause, known targets, reachable
 * faults). Returns human-readable messages; empty means the case is valid.
 */
export function findCaseErrors(def: CaseDefinition): string[] {
  const errors: string[] = [];
  const metricIds = new Set(def.metrics.map((metric) => metric.id));
  const nodeIds = new Set(def.topology.nodes.map((node) => node.id));
  const faultIds = new Set(def.faults.map((fault) => fault.id));
  const evidenceIds = new Set(def.evidence.map((evidence) => evidence.id));
  const objectiveIds = new Set(def.objectives.map((objective) => objective.id));

  const addDuplicates = (label: string, ids: readonly string[]): void => {
    for (const id of duplicates(ids)) errors.push(`duplicate ${label} id "${id}"`);
  };

  addDuplicates(
    'metric',
    def.metrics.map((metric) => metric.id),
  );
  addDuplicates(
    'node',
    def.topology.nodes.map((node) => node.id),
  );
  addDuplicates(
    'fault',
    def.faults.map((fault) => fault.id),
  );
  addDuplicates(
    'evidence',
    def.evidence.map((evidence) => evidence.id),
  );
  addDuplicates(
    'action',
    def.actions.map((action) => action.id),
  );
  addDuplicates(
    'objective',
    def.objectives.map((objective) => objective.id),
  );
  addDuplicates(
    'edge',
    def.topology.edges.map((edge) => `${edge.from}->${edge.to}`),
  );
  addDuplicates(
    'hint',
    def.hints.map((hint) => hint.id),
  );

  for (const key of Object.keys(def.initialState.metrics)) {
    if (!metricIds.has(key)) {
      errors.push(`initialState.metrics has unknown metric "${key}"`);
    }
  }
  for (const metric of def.metrics) {
    if (def.initialState.metrics[metric.id] === undefined) {
      errors.push(`metric "${metric.id}" needs an initial value`);
    }
    if (metric.min >= metric.max) {
      errors.push(`metric "${metric.id}" needs min < max`);
    }
  }

  for (const edge of def.topology.edges) {
    if (!nodeIds.has(edge.from)) errors.push(`edge from unknown node "${edge.from}"`);
    if (!nodeIds.has(edge.to)) errors.push(`edge to unknown node "${edge.to}"`);
    if (edge.from === edge.to) errors.push(`edge "${edge.from}" points at itself`);
  }

  for (const fault of def.faults) {
    if (!nodeIds.has(fault.targetNode)) {
      errors.push(`fault "${fault.id}" targets unknown node "${fault.targetNode}"`);
    }
    for (const effect of fault.effects) {
      if (!isMetricTarget(effect.target, metricIds)) {
        errors.push(`fault "${fault.id}" affects unknown target "${effect.target}"`);
      }
      if (effect.delta !== undefined) {
        errors.push(`fault "${fault.id}" must use deltaPerSecond, not delta`);
      }
    }
  }

  const rootCauses = def.faults.filter((fault) => fault.rootCause);
  if (rootCauses.length !== 1) {
    errors.push(`expected exactly one root-cause fault, found ${rootCauses.length}`);
  }

  for (const [index, fault] of def.faults.entries()) {
    if (fault.initial) continue;
    const startedByAction = def.actions.some((action) => action.startsFaults.includes(fault.id));
    if (!startedByAction) {
      errors.push(`fault "${fault.id}" is neither initial nor started by an action (index ${index})`);
    }
  }

  for (const faultId of def.initialState.activeFaults) {
    if (!faultIds.has(faultId)) {
      errors.push(`initialState.activeFaults has unknown fault "${faultId}"`);
    }
  }
  for (const fault of def.faults) {
    if (fault.initial && !def.initialState.activeFaults.includes(fault.id)) {
      errors.push(`fault "${fault.id}" is initial but not in initialState.activeFaults`);
    }
  }

  if (!def.evidence.some((evidence) => evidence.required)) {
    errors.push('at least one evidence entry must be required');
  }

  for (const action of def.actions) {
    for (const evidenceId of action.reveals) {
      if (!evidenceIds.has(evidenceId)) {
        errors.push(`action "${action.id}" reveals unknown evidence "${evidenceId}"`);
      }
    }
    for (const evidenceId of action.requiresEvidence) {
      if (!evidenceIds.has(evidenceId)) {
        errors.push(`action "${action.id}" requires unknown evidence "${evidenceId}"`);
      }
    }
    for (const faultId of [...action.stopsFaults, ...action.startsFaults]) {
      if (!faultIds.has(faultId)) {
        errors.push(`action "${action.id}" references unknown fault "${faultId}"`);
      }
    }
    for (const objectiveId of action.completesObjectives) {
      if (!objectiveIds.has(objectiveId)) {
        errors.push(`action "${action.id}" completes unknown objective "${objectiveId}"`);
      }
    }
    for (const effect of action.effects) {
      if (!isMetricTarget(effect.target, metricIds)) {
        errors.push(`action "${action.id}" affects unknown target "${effect.target}"`);
      }
      if (effect.deltaPerSecond !== undefined) {
        errors.push(`action "${action.id}" must use delta, not deltaPerSecond`);
      }
    }
    if (action.kind === 'investigate' && action.reveals.length === 0) {
      errors.push(`investigate action "${action.id}" reveals no evidence`);
    }
  }

  for (const objective of def.objectives) {
    if (objective.type === 'prevent') {
      const completed = def.actions.some((action) =>
        action.completesObjectives.includes(objective.id),
      );
      if (!completed) {
        errors.push(`prevent objective "${objective.id}" is not completed by any action`);
      }
    }
  }

  for (const rule of [def.recovery, ...(def.failure ? [def.failure] : [])]) {
    if (!isMetricTarget(rule.target, metricIds)) {
      errors.push(`rule targets unknown metric "${rule.target}"`);
    }
  }
  if (def.limits.parSeconds > def.limits.maxSeconds) {
    errors.push('limits.parSeconds must not exceed limits.maxSeconds');
  }
  if (def.limits.maxSeconds > 30 * 60) {
    errors.push('limits.maxSeconds must be 30 minutes or less');
  }

  for (const candidate of def.diagnosis.candidates) {
    if (candidate.id !== 'other' && !faultIds.has(candidate.id)) {
      errors.push(`diagnosis candidate "${candidate.id}" is not a fault`);
    }
  }
  if (!def.diagnosis.candidates.some((candidate) => candidate.id === 'other')) {
    errors.push('diagnosis candidates need an "other" option');
  }
  const rootCause = rootCauses[0];
  if (rootCause && !def.diagnosis.candidates.some((candidate) => candidate.id === rootCause.id)) {
    errors.push('the root-cause fault must be a diagnosis candidate');
  }

  if (def.scoring.passScore > 100) {
    errors.push('scoring.passScore must be 100 or less');
  }

  return errors;
}

/** Validate an unknown value as a case; throws with all problems listed. */
export function parseCase(input: unknown): CaseDefinition {
  const parsed = caseSchema.safeParse(input);
  if (!parsed.success) {
    throw new CaseValidationError(
      parsed.error.issues.map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`),
    );
  }
  const errors = findCaseErrors(parsed.data);
  if (errors.length > 0) throw new CaseValidationError(errors);
  return parsed.data;
}

/** Non-throwing variant for the case loader and tests. */
export function validateCase(
  input: unknown,
):
  | { ok: true; value: CaseDefinition }
  | { ok: false; errors: string[] } {
  try {
    return { ok: true, value: parseCase(input) };
  } catch (error) {
    if (error instanceof CaseValidationError) return { ok: false, errors: error.errors };
    return { ok: false, errors: [error instanceof Error ? error.message : String(error)] };
  }
}
