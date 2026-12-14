<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch, watchEffect } from 'vue';

import ActionConsole, { type ActionItem } from '@/components/play/ActionConsole.vue';
import DiagnosisPanel from '@/components/play/DiagnosisPanel.vue';
import EvidencePanel from '@/components/play/EvidencePanel.vue';
import HealthBar from '@/components/play/HealthBar.vue';
import MetricsPanel from '@/components/play/MetricsPanel.vue';
import ResultReview from '@/components/play/ResultReview.vue';
import TerminalLog, { type LogEntry } from '@/components/play/TerminalLog.vue';
import TopologyMap from '@/components/play/TopologyMap.vue';
import TutorialDialog from '@/components/play/TutorialDialog.vue';
import { resolveCase } from '@/cases';
import {
  activeFaults,
  actionAvailability,
  advanceTime,
  applyAction,
  buildReview,
  createSimulation,
  diagnose,
  requestHint,
  startInvestigation,
  type SimEvent,
  type SimState,
} from '@/engine';
import { formatNumber, t } from '@/i18n';
import { localized } from '@/i18n/labels';
import { useProgress } from '@/progress/useProgress';

const props = defineProps<{ caseId: string }>();

const definition = resolveCase(props.caseId);
const state = ref<SimState | null>(definition ? createSimulation(definition) : null);
const isRandom = definition?.id.startsWith('random-') ?? false;

const logs = ref<LogEntry[]>([]);
let logSequence = 0;
let tickHandle: number | undefined;
let recorded = false;
const { record } = useProgress();

const selectedNode = ref<string | null>(null);
const diagnosisCandidate = ref<string | null>(null);
const tutorialOpen = ref(false);
const resetConfirmOpen = ref(false);

function log(kind: LogEntry['kind'], text: string): void {
  logSequence += 1;
  logs.value = [...logs.value, { id: logSequence, kind, text }].slice(-200);
}

function localizedFault(faultId: string): string {
  const fault = definition?.faults.find((candidate) => candidate.id === faultId);
  return fault ? localized(fault.label) : faultId;
}

function localizedEvidence(evidenceId: string): string {
  const evidence = definition?.evidence.find((candidate) => candidate.id === evidenceId);
  return evidence ? localized(evidence.label) : evidenceId;
}

function localizedObjective(objectiveId: string): string {
  const objective = definition?.objectives.find((candidate) => candidate.id === objectiveId);
  return objective ? localized(objective.label) : objectiveId;
}

function handleEvents(events: readonly SimEvent[]): void {
  for (const event of events) {
    switch (event.type) {
      case 'evidence':
        log('result', t('play.log.evidence', { evidence: localizedEvidence(event.evidenceId) }));
        break;
      case 'fault-stopped':
        log('fault', t('play.log.faultStopped', { fault: localizedFault(event.faultId) }));
        break;
      case 'fault-started':
        log('alert', t('play.log.faultStarted', { fault: localizedFault(event.faultId) }));
        break;
      case 'objective':
        log('system', t('play.log.objective', { objective: localizedObjective(event.objectiveId) }));
        break;
      case 'diagnosis': {
        const candidate = definition?.diagnosis.candidates.find((item) => item.id === event.candidateId);
        if (candidate) log('result', t('play.log.diagnosis', { cause: localized(candidate.label) }));
        break;
      }
      case 'recovered':
        log('system', t('play.log.recovered'));
        break;
      case 'failed':
        log('alert', t('play.log.failed'));
        break;
      default:
        break;
    }
  }
}

function start(): void {
  if (!definition || !state.value) return;
  const result = startInvestigation(state.value);
  state.value = result.state;
  log('system', t('play.log.start'));
  handleEvents(result.events);
}

function runAction(actionId: string): void {
  if (!definition || !state.value) return;
  const action = definition.actions.find((candidate) => candidate.id === actionId);
  if (!action) return;
  const result = applyAction(state.value, definition, actionId);
  if (result.error) {
    log('alert', t('play.log.locked'));
    return;
  }
  log('command', localized(action.label));
  log('result', localized(action.outcome));
  state.value = result.state;
  handleEvents(result.events);
}

function wait(seconds = 10): void {
  if (!definition || !state.value) return;
  const result = advanceTime(state.value, definition, seconds);
  state.value = result.state;
  log('command', t('play.log.wait', { seconds: formatNumber(seconds) }));
  handleEvents(result.events);
}

function submitDiagnosis(candidateId: string): void {
  if (!definition || !state.value) return;
  const result = diagnose(state.value, definition, candidateId);
  if (result.error) return;
  state.value = result.state;
  handleEvents(result.events);
}

function useHint(): void {
  if (!definition || !state.value) return;
  const result = requestHint(state.value, definition);
  if (result.error || !result.hint) return;
  state.value = result.state;
  log('alert', t('play.log.hint', { text: localized(result.hint.text) }));
}

function reset(): void {
  if (!definition) return;
  state.value = createSimulation(definition);
  logs.value = [];
  logSequence = 0;
  recorded = false;
  selectedNode.value = null;
  diagnosisCandidate.value = null;
  resetConfirmOpen.value = false;
}

async function share(): Promise<void> {
  const url = window.location.href;
  try {
    if (!navigator.clipboard) throw new Error('clipboard unavailable');
    await navigator.clipboard.writeText(url);
    log('system', t('play.share.done'));
  } catch {
    log('alert', t('play.share.failed'));
  }
}

const items = computed<ActionItem[]>(() => {
  if (!definition || !state.value) return [];
  return definition.actions.map((action) => ({
    action,
    availability: actionAvailability(state.value as SimState, definition, action.id),
  }));
});

const faultyNodes = computed(() => {
  if (!definition || !state.value) return [];
  return [...new Set(activeFaults(state.value, definition).map((fault) => fault.targetNode))];
});

const review = computed(() => {
  if (!definition || !state.value) return null;
  if (state.value.phase !== 'resolved' && state.value.phase !== 'failed') return null;
  return buildReview(state.value, definition);
});

watch(review, (value) => {
  if (!value || recorded || !definition) return;
  recorded = true;
  // Editor previews are throwaway attempts; keep them out of learning history.
  if (definition.id === 'editor-preview') return;
  record(definition.id, value.score.total, value.score.passed);
});

const selectedNodeInfo = computed(() => {
  if (!definition || !selectedNode.value) return null;
  const node = definition.topology.nodes.find((candidate) => candidate.id === selectedNode.value);
  if (!node) return null;
  return {
    node,
    faulty: faultyNodes.value.includes(node.id),
  };
});

const remainingSeconds = computed(() => {
  if (!definition || !state.value) return 0;
  return Math.max(0, definition.limits.maxSeconds - state.value.virtualTime);
});

function clockText(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  return `${minutes}:${rest.toString().padStart(2, '0')}`;
}

const phaseLabel = computed(() => {
  if (!state.value) return '';
  return t(`play.phase.${state.value.phase}` as 'play.phase.briefing');
});

const diagnosisModel = computed({
  get: () => diagnosisCandidate.value,
  set: (value: string | null) => {
    diagnosisCandidate.value = value;
  },
});

watchEffect(() => {
  if (!definition) return;
  document.title = `${localized(definition.title)} · ${t('app.name')}`;
});

onMounted(() => {
  tickHandle = window.setInterval(() => {
    if (!definition || !state.value) return;
    if (state.value.phase !== 'investigating' && state.value.phase !== 'mitigating') return;
    const result = advanceTime(state.value, definition, 1);
    state.value = result.state;
    handleEvents(result.events);
  }, 1000);
});

onBeforeUnmount(() => {
  if (tickHandle !== undefined) window.clearInterval(tickHandle);
});
</script>

<template>
  <div v-if="!definition || !state" class="container page prose">
    <h1>{{ t('play.notFound.title') }}</h1>
    <p>{{ t('play.notFound.body') }}</p>
    <RouterLink class="btn" :to="{ name: 'museum' }">{{ t('play.back') }}</RouterLink>
  </div>

  <div v-else class="container page play">
    <header class="play__header">
      <div class="stack stack--tight">
        <RouterLink class="small play__back" :to="{ name: 'museum' }">{{
          t('play.back')
        }}</RouterLink>
        <h1>{{ localized(definition.title) }}</h1>
        <p class="muted">{{ localized(definition.subtitle) }}</p>
        <p class="cluster small">
          <span class="badge">{{ t(`category.${definition.category}` as 'category.database') }}</span>
          <span class="badge">{{ t(`difficulty.${definition.difficulty}` as 'difficulty.1') }}</span>
          <span class="badge">{{ t('museum.case.minutes', { minutes: definition.estimatedMinutes }) }}</span>
          <span v-if="isRandom" class="badge badge--info" data-testid="random-badge">{{
            t('play.random.badge')
          }}</span>
          <span
            class="badge"
            :class="definition.sourceType === 'real' ? 'badge--info' : 'badge--warning'"
            >{{ t(`play.source.${definition.sourceType}`) }}</span
          >
          <span class="muted">{{ t(`play.source.note.${definition.sourceType}`) }}</span>
        </p>
      </div>
      <div class="cluster play__header-tools">
        <button
          v-if="isRandom"
          type="button"
          class="btn btn--ghost"
          data-testid="play-share"
          @click="share"
        >
          {{ t('play.share') }}
        </button>
        <button
          type="button"
          class="btn btn--ghost"
          data-testid="tutorial-open"
          @click="tutorialOpen = true"
        >
          {{ t('play.briefing.tutorial') }}
        </button>
        <button type="button" class="btn btn--ghost" data-testid="play-reset" @click="resetConfirmOpen = true">
          {{ t('play.reset') }}
        </button>
      </div>
    </header>

    <section v-if="resetConfirmOpen" class="panel confirm" role="alertdialog" aria-labelledby="reset-title">
      <div class="panel__body stack stack--tight">
        <h2 id="reset-title">{{ t('play.reset') }}</h2>
        <p class="small">{{ t('play.reset.confirm') }}</p>
        <div class="cluster">
          <button type="button" class="btn btn--danger" data-testid="play-reset-confirm" @click="reset">
            {{ t('play.reset.action') }}
          </button>
          <button type="button" class="btn" @click="resetConfirmOpen = false">{{ t('play.cancel') }}</button>
        </div>
      </div>
    </section>

    <section v-if="state.phase === 'briefing'" class="panel briefing" data-testid="play-briefing">
      <div class="panel__header">
        <h2>{{ t('play.briefing.title') }}</h2>
      </div>
      <div class="panel__body stack">
        <p>{{ localized(definition.briefing) }}</p>
        <div class="briefing__goal">
          <h3>{{ t('play.briefing.goal') }}</h3>
          <p class="small">{{ t('play.briefing.goal.body') }}</p>
        </div>
        <div class="cluster">
          <button type="button" class="btn btn--primary" data-testid="play-start" @click="start">
            {{ t('play.briefing.start') }}
          </button>
          <button type="button" class="btn" data-testid="play-briefing-tutorial" @click="tutorialOpen = true">
            {{ t('play.briefing.tutorial') }}
          </button>
        </div>
      </div>
    </section>

    <ResultReview
      v-if="review"
      :definition="definition"
      :review="review"
      @retry="reset"
    />

    <template v-if="state.phase !== 'briefing'">
      <div class="play__statusbar">
        <p class="small" data-testid="play-clock">
          <strong class="mono">{{ t('play.clock', { time: clockText(state.virtualTime) }) }}</strong>
          <span class="muted">· {{ t('play.remaining', { time: clockText(remainingSeconds) }) }}</span>
        </p>
        <p class="small">
          <span class="badge" :class="`badge--${state.phase === 'failed' ? 'danger' : state.phase === 'resolved' ? 'success' : 'accent'}`" data-testid="play-phase">
            {{ phaseLabel }}
          </span>
        </p>
        <button
          type="button"
          class="btn btn--ghost small"
          data-testid="play-wait"
          :disabled="state.phase !== 'investigating' && state.phase !== 'mitigating'"
          @click="wait(10)"
        >
          {{ t('play.wait') }}
        </button>
      </div>

      <div class="play__layout">
        <div class="play__main stack">
          <HealthBar
            :health="state.health"
            :phase="state.phase"
            :recovery-hold="state.recoveryHold"
          />

          <section class="panel">
            <div class="panel__header">
              <h2>{{ t('play.metrics.title') }}</h2>
            </div>
            <div class="panel__body">
              <MetricsPanel
                :metrics="definition.metrics"
                :values="state.metrics"
                :initial="definition.initialState.metrics"
              />
            </div>
          </section>

          <section class="panel">
            <div class="panel__header">
              <h2>{{ t('play.topology.title') }}</h2>
              <span class="badge">{{ t('play.topology.legend') }}</span>
            </div>
            <div class="panel__body">
              <TopologyMap
                :nodes="definition.topology.nodes"
                :edges="definition.topology.edges"
                :faulty-nodes="faultyNodes"
                :selected="selectedNode"
                @select="selectedNode = $event"
              />
              <div class="node-detail" data-testid="node-detail">
                <h3 class="small">{{ t('play.nodes.detail') }}</h3>
                <template v-if="selectedNodeInfo">
                  <p class="small">
                    <strong>{{ localized(selectedNodeInfo.node.label) }}</strong>
                    <span class="badge" :class="selectedNodeInfo.faulty ? 'badge--danger' : 'badge--success'">
                      {{ selectedNodeInfo.faulty ? t('play.topology.legend.fault') : t('play.nodes.status.healthy') }}
                    </span>
                  </p>
                  <p class="small muted">
                    {{ selectedNodeInfo.faulty ? t('play.nodes.status.faulty') : t('play.nodes.status.healthy') }}
                  </p>
                  <p v-if="selectedNodeInfo.node.note" class="small muted">
                    {{ localized(selectedNodeInfo.node.note) }}
                  </p>
                </template>
                <p v-else class="small muted">{{ t('play.nodes.status.none') }}</p>
              </div>
            </div>
          </section>

          <section class="panel">
            <div class="panel__header">
              <h2>{{ t('play.terminal.title') }}</h2>
            </div>
            <div class="panel__body">
              <TerminalLog :entries="logs" />
            </div>
          </section>
        </div>

        <aside class="play__aside stack">
          <section class="panel">
            <div class="panel__header">
              <h2>{{ t('play.objectives.title') }}</h2>
            </div>
            <div class="panel__body">
              <ul class="objectives">
                <li
                  v-for="objective in definition.objectives"
                  :key="objective.id"
                  :data-testid="`objective-${objective.id}`"
                >
                  <span aria-hidden="true">{{ state.completedObjectives.includes(objective.id) ? '✓' : '○' }}</span>
                  {{ localized(objective.label) }}
                  <span class="badge" :class="state.completedObjectives.includes(objective.id) ? 'badge--success' : ''">
                    {{ state.completedObjectives.includes(objective.id) ? t('play.objectives.done') : t('play.objectives.pending') }}
                  </span>
                </li>
              </ul>
            </div>
          </section>

          <section class="panel">
            <div class="panel__header">
              <h2>{{ t('play.actions.title') }}</h2>
            </div>
            <div class="panel__body">
              <ActionConsole :items="items" @run="runAction" />
            </div>
          </section>

          <section class="panel">
            <div class="panel__header">
              <h2>{{ t('play.diagnosis.title') }}</h2>
            </div>
            <div class="panel__body">
              <DiagnosisPanel
                v-model:candidate="diagnosisModel"
                :diagnosis="definition.diagnosis"
                :selected="state.suspectedCause"
                :disabled="state.phase !== 'investigating' && state.phase !== 'mitigating'"
                @diagnose="submitDiagnosis"
              />
            </div>
          </section>

          <section class="panel">
            <div class="panel__header">
              <h2>{{ t('play.evidence.title') }}</h2>
            </div>
            <div class="panel__body">
              <EvidencePanel :evidence="definition.evidence" :discovered="state.discoveredEvidence" />
            </div>
          </section>

          <section class="panel">
            <div class="panel__header">
              <h2>{{ t('play.hint.button') }}</h2>
            </div>
            <div class="panel__body stack stack--tight">
              <button
                type="button"
                class="btn"
                data-testid="play-hint"
                :disabled="state.hintsUsed.length >= definition.hints.length || (state.phase !== 'investigating' && state.phase !== 'mitigating')"
                @click="useHint"
              >
                {{ state.hintsUsed.length >= definition.hints.length ? t('play.hint.none') : t('play.hint.button') }}
              </button>
              <p class="small muted">{{ t('play.hint.used') }}: {{ state.hintsUsed.length }} / {{ definition.hints.length }}</p>
            </div>
          </section>
        </aside>
      </div>
    </template>

    <TutorialDialog v-if="tutorialOpen" @close="tutorialOpen = false" />
  </div>
</template>

<style scoped>
.play__header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid var(--line);
}

.play__back {
  text-decoration: none;
}

.play__header-tools {
  align-self: flex-end;
}

.confirm {
  margin-top: 1rem;
  border-color: var(--danger);
}

.briefing {
  margin-top: 1rem;
}

.briefing__goal {
  border-left: 3px solid var(--accent);
  padding-left: 0.75rem;
}

.briefing__goal h3 {
  margin-bottom: 0.15rem;
}

.result {
  margin-top: 1rem;
}

.result--resolved {
  border-color: var(--success);
}

.result--failed {
  border-color: var(--danger);
}

.result__score {
  font-size: 1.4rem;
  font-weight: 700;
}

.play__statusbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 1.25rem;
  margin: 0.9rem 0;
  padding: 0.4rem 0.6rem;
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  background: var(--surface);
}

.play__layout {
  display: grid;
  grid-template-columns: minmax(0, 1.65fr) minmax(19rem, 1fr);
  gap: 1rem;
  align-items: start;
}

.play__main,
.play__aside {
  min-width: 0;
}

.play__aside {
  position: sticky;
  top: 0.75rem;
}

@media (max-width: 980px) {
  .play__layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .play__aside {
    position: static;
  }
}

.node-detail {
  margin-top: 0.6rem;
  border-top: 1px solid var(--line);
  padding-top: 0.5rem;
}

.objectives {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.objectives li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.88rem;
}
</style>
