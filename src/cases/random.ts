import type { CaseDefinition, CaseDefinitionInput } from '@/engine/types';
import { parseCase } from '@/engine/schema';

import { dbPoolExhaustionDefinition } from './db-pool-exhaustion';

/**
 * Deterministic random cases. A seed maps to one fully formed definition: the
 * template (connection pool exhaustion) keeps its intended, tested solution
 * path, while names, numbers, costs, and difficulty vary with the seed. The
 * same seed always produces byte-identical JSON, which is what makes share
 * links and the daily challenge reproducible.
 */
export const RANDOM_CASE_PREFIX = 'random-';
export const SEED_PATTERN = /^[A-Za-z0-9_-]{1,32}$/;

const SERVICES = ['billing-api', 'checkout-api', 'search-api', 'catalog-api'] as const;
const BATCHES = ['nightly-batch', 'invoice-sync', 'report-rollup', 'analytics-summary'] as const;
const TITLES = [
  { ja: '接続プールが尽きた夜', en: 'The night the connection pool ran dry' },
  { ja: 'プールを掴んだままのバッチ', en: 'The batch that would not let go' },
  { ja: '静かに増え続ける接続数', en: 'Connections that kept climbing' },
] as const;

function hashSeed(seed: string): number {
  let hash = 1779033703 ^ seed.length;
  for (let index = 0; index < seed.length; index += 1) {
    hash = Math.imul(hash ^ seed.charCodeAt(index), 3432918353);
    hash = (hash << 13) | (hash >>> 19);
  }
  return (hash ^ (hash >>> 16)) >>> 0;
}

function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function isValidSeed(seed: string): boolean {
  return SEED_PATTERN.test(seed);
}

export function seedFromCaseId(caseId: string): string | undefined {
  if (!caseId.startsWith(RANDOM_CASE_PREFIX)) return undefined;
  const seed = caseId.slice(RANDOM_CASE_PREFIX.length);
  return isValidSeed(seed) ? seed : undefined;
}

/** Today's challenge seed, in the player's local calendar. */
export function dailySeed(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function newSeed(): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }
  return [...bytes].map((byte) => alphabet[byte % alphabet.length]).join('');
}

export function generateRandomCase(seed: string): CaseDefinition {
  if (!isValidSeed(seed)) {
    throw new Error(`invalid seed: ${seed}`);
  }
  return parseCase(buildRandomCaseInput(seed));
}

function buildRandomCaseInput(seed: string): CaseDefinitionInput {
  const random = mulberry32(hashSeed(seed));
  const pick = <T>(values: readonly T[]): T => values[Math.floor(random() * values.length)] as T;
  const between = (min: number, max: number): number => min + Math.floor(random() * (max - min + 1));
  const round1 = (value: number): number => Math.round(value * 10) / 10;

  const difficulty = between(1, 3) as 1 | 2 | 3;
  const service = pick(SERVICES);
  const batch = pick(BATCHES);
  const title = pick(TITLES);
  const poolLimit = between(40, 100);
  const workers = poolLimit + between(16, 48);
  const startConnections = between(30, 50);
  const leakRate = round1(0.4 + random() * 0.8);
  const estimatedMinutes = 10 + difficulty * 2 + between(0, 2);
  const costFactor = difficulty === 1 ? 0.85 : difficulty === 3 ? 1.15 : 1;

  const base = structuredClone(dbPoolExhaustionDefinition) as CaseDefinitionInput;
  const actions = base.actions.map((action) => ({
    ...action,
    costSeconds: Math.max(5, Math.round(action.costSeconds * costFactor)),
  }));

  return {
    ...base,
    id: `${RANDOM_CASE_PREFIX}${seed}`,
    seed: hashSeed(seed),
    difficulty,
    estimatedMinutes,
    title: { ...title },
    subtitle: {
      ja: `${batch} が ${service} の接続を握ったまま解放しない`,
      en: `${batch} keeps holding ${service} connections without releasing them`,
    },
    briefing: {
      ja: `${service} でタイムアウトが急増しています。${batch} の実行中で、データベースの接続数は毎秒 ${leakRate} 本ずつ増えています。プール上限は ${poolLimit} 本、バッチのワーカーは ${workers} 本を同時に開きます。原因を特定し、サービスを復旧させてください。`,
      en: `${service} is timing out. While ${batch} runs, database connections climb by ${leakRate} per second. The pool limit is ${poolLimit} and the batch workers open ${workers} connections at once. Find the cause and restore the service.`,
    },
    initialState: {
      ...base.initialState,
      metrics: {
        ...base.initialState.metrics,
        'db-connections': startConnections,
      },
    },
    topology: {
      ...base.topology,
      nodes: base.topology.nodes.map((node) => {
        if (node.id === 'batch') return { ...node, label: { ja: batch, en: batch } };
        if (node.id === 'app') return { ...node, label: { ja: service, en: service } };
        return node;
      }),
    },
    faults: base.faults.map((fault) =>
      fault.rootCause
        ? {
            ...fault,
            description: {
              ja: `${batch} の各ワーカーが処理後に接続を返さず、プールを占有し続けています。`,
              en: `Each ${batch} worker keeps its connection after the work is done, holding the pool.`,
            },
            effects: fault.effects.map((effect) =>
              effect.target === 'db-connections' ? { ...effect, deltaPerSecond: leakRate } : effect,
            ),
          }
        : fault,
    ),
    evidence: base.evidence.map((evidence) => {
      if (evidence.id === 'ev-pool-warnings') {
        return {
          ...evidence,
          detail: {
            ja: `${service} のログに「接続プールを取得できません」という警告が17:58から毎分出ています。タイムアウトは30秒です。`,
            en: `${service} logs show "could not acquire a pool connection" every minute since 17:58. The timeout is 30 seconds.`,
          },
        };
      }
      if (evidence.id === 'ev-connection-trend') {
        return {
          ...evidence,
          detail: {
            ja: `DB 接続数は${startConnections}から開始し、毎秒${leakRate}ずつ増えています。バッチ開始時刻と一致します。`,
            en: `DB connections started at ${startConnections} and grow by ${leakRate} every second, matching the batch start time.`,
          },
        };
      }
      if (evidence.id === 'ev-batch-config') {
        return {
          ...evidence,
          detail: {
            ja: `バッチのワーカーは同時${workers}本の接続を開き、try/finally で close していません。プール上限は${poolLimit}です。`,
            en: `The batch workers open ${workers} connections at once and never close them in a finally block. The pool limit is ${poolLimit}.`,
          },
        };
      }
      return evidence;
    }),
    actions,
    limits: {
      maxSeconds: 600,
      parSeconds: 150 + difficulty * 20 + between(0, 30),
    },
    explanations: {
      ...base.explanations,
      summary: {
        ja: `${batch} が接続を解放せずプールを占有し、${service} の接続取得がタイムアウトしていました。バッチを止めて接続を解放しました。`,
        en: `${batch} held connections without releasing them, so ${service} requests timed out waiting for the pool. Stopping the batch released the connections.`,
      },
      rootCause: {
        ja: `${batch} のワーカーが処理後に接続を close していなかったことです。`,
        en: `The ${batch} workers never closed their connections after processing.`,
      },
    },
  };
}
