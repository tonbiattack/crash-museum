<script setup lang="ts">
import type { CaseDefinition, CaseReview } from '@/engine';
import { formatNumber, t } from '@/i18n';
import { localized } from '@/i18n/labels';

const props = defineProps<{ definition: CaseDefinition; review: CaseReview }>();
defineEmits<{ retry: [] }>();

function actionLabel(actionId: string): string {
  const action = props.definition.actions.find((candidate) => candidate.id === actionId);
  return action ? localized(action.label) : actionId;
}

function candidateLabel(candidateId: string): string {
  const candidate = props.definition.diagnosis.candidates.find(
    (item) => item.id === candidateId,
  );
  return candidate ? localized(candidate.label) : candidateId;
}

function lineLabel(key: string): string {
  return t(`play.review.line.${key}` as 'play.review.line.diagnosis');
}

function percent(points: number, max: number): number {
  return max === 0 ? 0 : Math.round((points / max) * 100);
}

function failureReason(): string {
  return props.review.failureReason === 'timeout'
    ? t('play.review.failure.timeout')
    : t('play.review.failure.fatal');
}

function faultNames(): string {
  return props.review.activeFaults.map((fault) => localized(fault.label)).join('、');
}

function objectiveNames(): string {
  return props.review.pendingObjectives.map((objective) => localized(objective.label)).join('、');
}
</script>

<template>
  <section
    class="panel result"
    :class="`result--${review.score.passed ? 'resolved' : 'failed'}`"
    data-testid="play-result"
    aria-labelledby="review-title"
  >
    <div class="panel__header">
      <h2 id="review-title">{{ t('play.review.title') }}</h2>
      <span
        class="badge"
        :class="review.score.passed ? 'badge--success' : 'badge--danger'"
        data-testid="review-verdict"
      >
        {{ review.score.passed ? t('play.review.passed') : t('play.review.failed') }}
      </span>
    </div>

    <div class="panel__body stack">
      <p class="result__score mono" data-testid="play-result-score">
        {{ t('play.review.score', { score: formatNumber(review.score.total) }) }}
      </p>
      <p class="small muted">{{ t('play.review.time', { elapsed: formatNumber(review.score.elapsedSeconds), par: formatNumber(review.score.parSeconds) }) }}</p>
      <p v-if="!review.score.passed" class="small">{{ t('play.failed.subtitle') }}</p>

      <section>
        <h3>{{ t('play.review.breakdown') }}</h3>
        <ul class="score-lines">
          <li
            v-for="line in review.score.lines"
            :key="line.key"
            :data-testid="`review-line-${line.key}`"
          >
            <span class="score-lines__label">{{ lineLabel(line.key) }}</span>
            <span class="score-lines__bar" aria-hidden="true">
              <span class="score-lines__fill" :style="{ width: `${percent(line.points, line.max)}%` }"></span>
            </span>
            <span class="score-lines__value mono">
              {{ t('play.review.points', { points: formatNumber(line.points), max: formatNumber(line.max) }) }}
            </span>
          </li>
        </ul>
        <p v-if="review.score.hintPenalty > 0" class="small" data-testid="review-hint-penalty">
          {{ t('play.review.hintPenalty', { points: formatNumber(review.score.hintPenalty) }) }}
        </p>
      </section>

      <section v-if="review.failureReason" data-testid="review-failure">
        <h3>{{ t('play.review.failure') }}</h3>
        <p class="small">{{ failureReason() }}</p>
        <p v-if="review.activeFaults.length > 0" class="small muted">
          {{ t('play.review.failure.faults', { faults: faultNames() }) }}
        </p>
        <p v-if="review.pendingObjectives.length > 0" class="small muted">
          {{ t('play.review.failure.pending', { objectives: objectiveNames() }) }}
        </p>
      </section>

      <section>
        <h3>{{ t('play.review.debrief') }}</h3>
        <dl class="debrief">
          <dt>{{ t('play.review.debrief.summary') }}</dt>
          <dd>{{ localized(review.explanations.summary) }}</dd>
          <dt>{{ t('play.review.debrief.rootCause') }}</dt>
          <dd>{{ localized(review.explanations.rootCause) }}</dd>
          <dt>{{ t('play.review.debrief.recovery') }}</dt>
          <dd>{{ localized(review.explanations.recovery) }}</dd>
          <dt>{{ t('play.review.debrief.prevention') }}</dt>
          <dd>{{ localized(review.explanations.prevention) }}</dd>
          <template v-if="review.explanations.mistakes">
            <dt>{{ t('play.review.debrief.mistakes') }}</dt>
            <dd>{{ localized(review.explanations.mistakes) }}</dd>
          </template>
        </dl>
      </section>

      <section data-testid="review-timeline">
        <h3>{{ t('play.review.timeline') }}</h3>
        <ol v-if="review.timeline.length > 0" class="timeline">
          <li v-for="entry in review.timeline" :key="`${entry.kind}-${entry.ref}-${entry.atSeconds}`">
            <template v-if="entry.kind === 'action'">
              {{ t('play.review.timeline.action', { time: formatNumber(entry.atSeconds), action: actionLabel(entry.ref) }) }}
            </template>
            <template v-else>
              {{ t('play.review.timeline.diagnosis', { time: formatNumber(entry.atSeconds), cause: candidateLabel(entry.ref) }) }}
            </template>
          </li>
        </ol>
        <p v-else class="small muted">{{ t('play.review.timeline.empty') }}</p>
      </section>

      <section data-testid="review-missed">
        <h3>{{ t('play.review.missed') }}</h3>
        <p v-if="review.missedEvidence.length === 0" class="small muted">
          {{ t('play.review.missed.none') }}
        </p>
        <ul v-else class="plain-list">
          <li v-for="evidence in review.missedEvidence" :key="evidence.id">
            {{
              t('play.review.missed.item', {
                evidence: localized(evidence.label),
                status: evidence.required
                  ? t('play.review.missed.required')
                  : t('play.review.missed.optional'),
              })
            }}
          </li>
        </ul>
      </section>

      <section data-testid="review-alternatives">
        <h3>{{ t('play.review.alternatives') }}</h3>
        <ul v-if="review.explanations.alternatives.length > 0" class="plain-list">
          <li v-for="(alternative, index) in review.explanations.alternatives" :key="index">
            {{ localized(alternative) }}
          </li>
        </ul>
        <p v-else class="small muted">{{ t('play.review.alternatives.none') }}</p>
      </section>

      <section data-testid="review-sources">
        <h3>{{ t('play.review.sources') }}</h3>
        <p v-if="definition.sources.length === 0" class="small muted">
          {{ t('play.review.sources.none') }}
        </p>
        <ul v-else class="plain-list">
          <li v-for="source in definition.sources" :key="source.label.ja">
            <a v-if="source.url" :href="source.url" rel="noreferrer noopener" target="_blank">
              {{ localized(source.label) }}
            </a>
            <template v-else>{{ localized(source.label) }}</template>
            <span class="badge">{{ source.kind }}</span>
            <p v-if="source.incidentAt || source.publishedAt || source.confirmedAt" class="small muted source-meta">
              <template v-if="source.incidentAt">{{ t('play.review.sources.incident') }}: {{ source.incidentAt }}</template>
              <template v-if="source.publishedAt">
                · {{ t('play.review.sources.published') }}: {{ source.publishedAt }}
              </template>
              <template v-if="source.confirmedAt">
                · {{ t('play.review.sources.confirmed') }}: {{ source.confirmedAt }}
              </template>
            </p>
            <p v-if="source.note" class="small muted">{{ localized(source.note) }}</p>
          </li>
        </ul>
      </section>

      <div class="cluster">
        <button type="button" class="btn btn--primary" data-testid="play-again" @click="$emit('retry')">
          {{ t('play.complete.again') }}
        </button>
        <RouterLink class="btn" :to="{ name: 'museum' }">{{ t('play.complete.more') }}</RouterLink>
      </div>
    </div>
  </section>
</template>

<style scoped>
.result__score {
  font-size: 1.5rem;
  font-weight: 700;
}

.score-lines {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  margin: 0.5rem 0 0;
  padding: 0;
  list-style: none;
}

.score-lines li {
  display: grid;
  grid-template-columns: 7.5rem minmax(0, 1fr) 6rem;
  align-items: center;
  gap: 0.6rem;
  font-size: 0.88rem;
}

.score-lines__bar {
  height: 0.45rem;
  border-radius: 999px;
  background: var(--line);
  overflow: hidden;
}

.score-lines__fill {
  display: block;
  height: 100%;
  background: var(--accent);
}

.score-lines__value {
  text-align: right;
  white-space: nowrap;
}

.debrief {
  display: grid;
  grid-template-columns: 8rem minmax(0, 1fr);
  gap: 0.4rem 0.8rem;
  margin: 0.4rem 0 0;
  font-size: 0.9rem;
}

.debrief dt {
  font-weight: 600;
}

.debrief dd {
  margin: 0;
}

.timeline {
  margin: 0.4rem 0 0;
  padding-left: 1.2rem;
  font-size: 0.88rem;
}

.plain-list {
  margin: 0.4rem 0 0;
  padding-left: 1.2rem;
  font-size: 0.88rem;
}

@media (max-width: 620px) {
  .score-lines li {
    grid-template-columns: 1fr;
    gap: 0.2rem;
  }

  .score-lines__value {
    text-align: left;
  }

  .debrief {
    grid-template-columns: 1fr;
  }
}
</style>
