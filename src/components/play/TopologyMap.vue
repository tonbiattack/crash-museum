<script setup lang="ts">
import { computed } from 'vue';

import type { TopologyEdge, TopologyNode } from '@/engine/types';
import { t } from '@/i18n';
import { localized } from '@/i18n/labels';

const props = defineProps<{
  nodes: readonly TopologyNode[];
  edges: readonly TopologyEdge[];
  faultyNodes: readonly string[];
  selected: string | null;
}>();

const emit = defineEmits<{ select: [nodeId: string] }>();

const WIDTH = 660;
const HEIGHT = 220;
const BOX_W = 108;
const BOX_H = 46;

// A fixed two-row layout keeps the sample case readable and is easy to extend
// as more cases arrive; unknown nodes fall back to an evenly spaced row.
const LAYOUT: Record<string, { x: number; y: number }> = {
  client: { x: 54, y: 60 },
  edge: { x: 182, y: 60 },
  app: { x: 310, y: 60 },
  cache: { x: 438, y: 20 },
  database: { x: 574, y: 60 },
  db: { x: 574, y: 60 },
  batch: { x: 310, y: 158 },
  queue: { x: 438, y: 158 },
  external: { x: 574, y: 158 },
  dns: { x: 54, y: 158 },
};

function boxOf(nodeId: string, index: number): { x: number; y: number } {
  return LAYOUT[nodeId] ?? { x: 60 + (index % 5) * 128, y: index >= 5 ? 158 : 60 };
}

const boxes = computed(() =>
  props.nodes.map((node, index) => {
    const box = boxOf(node.id, index);
    return {
      node,
      left: box.x - BOX_W / 2,
      top: box.y - BOX_H / 2,
      centerX: box.x,
      centerY: box.y,
      faulty: props.faultyNodes.includes(node.id),
      selected: props.selected === node.id,
    };
  }),
);

function centerOf(nodeId: string): { x: number; y: number } {
  const index = props.nodes.findIndex((node) => node.id === nodeId);
  const box = boxOf(nodeId, Math.max(index, 0));
  return { x: box.x, y: box.y };
}

const lines = computed(() =>
  props.edges
    .map((edge) => {
      const from = centerOf(edge.from);
      const to = centerOf(edge.to);
      return { edge, from, to };
    })
    .filter((line) => line.from && line.to),
);
</script>

<template>
  <div class="topology">
    <svg
      class="topology__svg"
      :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
      role="img"
      :aria-label="t('play.topology.title')"
    >
      <defs>
        <marker id="topology-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
          <path d="M0,0 L8,4 L0,8 z" fill="var(--line-strong)" />
        </marker>
      </defs>
      <g>
        <line
          v-for="line in lines"
          :key="`${line.edge.from}-${line.edge.to}`"
          :x1="line.from.x"
          :y1="line.from.y"
          :x2="line.to.x"
          :y2="line.to.y"
          stroke="var(--line-strong)"
          stroke-width="1.5"
          marker-end="url(#topology-arrow)"
        />
      </g>
      <g v-for="box in boxes" :key="box.node.id">
        <rect
          :x="box.left"
          :y="box.top"
          :width="BOX_W"
          :height="BOX_H"
          :rx="3"
          :fill="box.faulty ? 'var(--danger-soft)' : 'var(--surface)'"
          :stroke="box.selected ? 'var(--accent)' : box.faulty ? 'var(--danger)' : 'var(--line-strong)'"
          :stroke-width="box.selected ? 2.5 : 1.5"
        />
        <text
          :x="box.centerX"
          :y="box.centerY + 4"
          text-anchor="middle"
          font-size="11"
          fill="var(--ink)"
        >
          {{ localized(box.node.label) }}
        </text>
        <text
          v-if="box.faulty"
          :x="box.centerX"
          :y="box.top + 12"
          text-anchor="middle"
          font-size="9"
          fill="var(--danger)"
        >
          !
        </text>
      </g>
    </svg>

    <ul class="topology__list" :aria-label="t('play.topology.nodes')">
      <li v-for="box in boxes" :key="box.node.id">
        <button
          type="button"
          class="node-chip"
          :class="{ 'node-chip--faulty': box.faulty, 'node-chip--selected': box.selected }"
          :data-testid="`node-${box.node.id}`"
          :aria-pressed="box.selected"
          :aria-label="
            box.faulty
              ? t('play.topology.faulty', { name: localized(box.node.label) })
              : t('play.topology.normal', { name: localized(box.node.label) })
          "
          @click="emit('select', box.node.id)"
        >
          {{ localized(box.node.label) }}
        </button>
      </li>
    </ul>

    <ul class="topology__legend small muted">
      <li><span class="legend-swatch legend-swatch--fault"></span>{{ t('play.topology.legend.fault') }}</li>
      <li><span class="legend-swatch legend-swatch--normal"></span>{{ t('play.topology.legend.normal') }}</li>
      <li><span class="legend-swatch legend-swatch--selected"></span>{{ t('play.topology.legend.selected') }}</li>
    </ul>
  </div>
</template>

<style scoped>
.topology__svg {
  display: block;
  width: 100%;
  height: auto;
}

.topology__list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin: 0.5rem 0 0;
  padding: 0;
  list-style: none;
}

.node-chip {
  border: 1px solid var(--line-strong);
  border-radius: 999px;
  background: var(--surface);
  padding: 0.15rem 0.6rem;
  font-size: 0.8rem;
  cursor: pointer;
}

.node-chip--faulty {
  border-color: var(--danger);
  color: var(--danger);
  background: var(--danger-soft);
}

.node-chip--selected {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}

.topology__legend {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem 0.9rem;
  margin: 0.5rem 0 0;
  padding: 0;
  list-style: none;
}

.topology__legend li {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}

.legend-swatch {
  display: inline-block;
  width: 0.8rem;
  height: 0.55rem;
  border: 1px solid var(--line-strong);
  border-radius: 1px;
}

.legend-swatch--fault {
  border-color: var(--danger);
  background: var(--danger-soft);
}

.legend-swatch--normal {
  background: var(--surface);
}

.legend-swatch--selected {
  border-color: var(--accent);
  border-width: 2px;
}
</style>
