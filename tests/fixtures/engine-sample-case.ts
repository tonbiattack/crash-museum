import type { CaseFixture } from '@/engine/fixtures';
import type { CaseDefinition } from '@/engine/types';

/**
 * A compact fictional case used by engine tests. It is deliberately smaller
 * than a museum case but exercises every engine rule: locked actions, a
 * decoy fault, one-shot actions, a risky action that starts a new fault, a
 * recovery hold, a fatal threshold, and a time limit.
 */
export const sampleCaseInput = {
  id: 'sample-db-pool',
  version: 1,
  title: {
    ja: '接続プールの枯渇（サンプル）',
    en: 'Connection pool exhaustion (sample)',
  },
  subtitle: {
    ja: 'エンジンのテスト用ケース',
    en: 'Engine test case',
  },
  category: 'database',
  difficulty: 1,
  estimatedMinutes: 6,
  sourceType: 'fictional',
  sources: [],
  briefing: {
    ja: '決済APIの応答が遅くなり、エラーが増えています。原因を特定してサービスを戻してください。',
    en: 'The checkout API is slow and error rates are climbing. Find the cause and restore service.',
  },
  seed: 20261119,
  topology: {
    nodes: [
      { id: 'client', label: { ja: '利用者', en: 'Client' }, kind: 'client' },
      { id: 'api', label: { ja: '決済API', en: 'Checkout API' }, kind: 'app' },
      { id: 'db', label: { ja: '注文DB', en: 'Orders DB' }, kind: 'database' },
      { id: 'cache', label: { ja: 'セッションキャッシュ', en: 'Session cache' }, kind: 'cache' },
    ],
    edges: [
      { from: 'client', to: 'api', kind: 'request' },
      { from: 'api', to: 'db', kind: 'data' },
      { from: 'api', to: 'cache', kind: 'dependency' },
    ],
  },
  metrics: [
    {
      id: 'latency',
      label: { ja: '応答時間', en: 'Latency' },
      unit: 'ms',
      min: 20,
      max: 8000,
      higherIsBetter: false,
    },
    {
      id: 'error-rate',
      label: { ja: 'エラー率', en: 'Error rate' },
      unit: 'percent',
      min: 0,
      max: 100,
      higherIsBetter: false,
    },
    {
      id: 'db-connections',
      label: { ja: 'DB接続数', en: 'DB connections' },
      unit: 'count',
      min: 0,
      max: 220,
      higherIsBetter: false,
    },
  ],
  initialState: {
    metrics: { latency: 240, 'error-rate': 0.8, 'db-connections': 196 },
    health: 82,
    activeFaults: ['pool-leak', 'noisy-cache'],
  },
  faults: [
    {
      id: 'pool-leak',
      label: { ja: '接続プールの解放漏れ', en: 'Connection pool leak' },
      description: {
        ja: 'デプロイしたてのバッチ処理が接続を返さず、プールが埋まっています。',
        en: 'A recently deployed batch job never returns connections, filling the pool.',
      },
      targetNode: 'db',
      severity: 'high',
      rootCause: true,
      initial: true,
      effects: [
        { target: 'health', deltaPerSecond: -0.02 },
        { target: 'latency', deltaPerSecond: 40 },
        { target: 'db-connections', deltaPerSecond: 0.2 },
        { target: 'error-rate', deltaPerSecond: 0.02 },
      ],
    },
    {
      id: 'noisy-cache',
      label: { ja: 'キャッシュのヒット率低下', en: 'Low cache hit rate' },
      description: {
        ja: 'キャッシュのヒット率が落ちていますが、原因ではありません。',
        en: 'Cache hit rate is lower than usual, but it is not the cause.',
      },
      targetNode: 'cache',
      severity: 'low',
      rootCause: false,
      initial: true,
      effects: [{ target: 'latency', deltaPerSecond: 5 }],
    },
    {
      id: 'cache-stampede',
      label: { ja: 'キャッシュの一斉再取得', en: 'Cache stampede' },
      description: {
        ja: 'キャッシュを消したことで、全リクエストがDBへ流れました。',
        en: 'Clearing the cache sent every request straight to the database.',
      },
      targetNode: 'cache',
      severity: 'medium',
      rootCause: false,
      initial: false,
      effects: [
        { target: 'latency', deltaPerSecond: 80 },
        { target: 'health', deltaPerSecond: -0.2 },
      ],
    },
  ],
  evidence: [
    {
      id: 'app-logs',
      label: { ja: 'アプリログ', en: 'Application log' },
      detail: {
        ja: '「connection timeout: pool exhausted」が3分前から増加しています。',
        en: '"connection timeout: pool exhausted" has been increasing for three minutes.',
      },
      kind: 'log',
      required: true,
      weight: 20,
    },
    {
      id: 'pool-metrics',
      label: { ja: 'プール使用率', en: 'Pool usage' },
      detail: {
        ja: 'プールは196/200。解放されない接続が増え続けています。',
        en: 'The pool sits at 196/200. Unreleased connections keep growing.',
      },
      kind: 'metric',
      required: true,
      weight: 30,
    },
    {
      id: 'batch-config',
      label: { ja: 'バッチ設定', en: 'Batch configuration' },
      detail: {
        ja: '先ほどのデプロイでバッチの接続プールが別インスタンスを指しています。',
        en: 'The latest deploy points the batch job at a separate pool instance.',
      },
      kind: 'config',
      required: true,
      weight: 20,
    },
    {
      id: 'cache-stats',
      label: { ja: 'キャッシュ統計', en: 'Cache statistics' },
      detail: {
        ja: 'ヒット率は62%。低いものの、応答時間の主因ではありません。',
        en: 'Hit rate is 62%. Low, but not the main cause of the slowdown.',
      },
      kind: 'metric',
      required: false,
      weight: 10,
    },
  ],
  actions: [
    {
      id: 'read-logs',
      label: { ja: 'ログを確認する', en: 'Read the logs' },
      description: { ja: '直近のアプリログを確認します。', en: 'Check the recent application log.' },
      kind: 'investigate',
      costSeconds: 20,
      reveals: ['app-logs'],
      outcome: {
        ja: '接続タイムアウトの連続を確認しました。',
        en: 'A burst of connection timeouts confirmed.',
      },
    },
    {
      id: 'inspect-pool',
      label: { ja: 'プール使用率を見る', en: 'Inspect pool usage' },
      description: { ja: 'DB接続プールの使用状況を確認します。', en: 'Look at the database connection pool.' },
      kind: 'investigate',
      costSeconds: 25,
      reveals: ['pool-metrics'],
      requiresEvidence: ['app-logs'],
      outcome: { ja: 'プールがほぼ満杯です。', en: 'The pool is nearly full.' },
    },
    {
      id: 'inspect-batch-config',
      label: { ja: 'バッチ設定を確認する', en: 'Review batch configuration' },
      description: { ja: '直近のデプロイ差分を確認します。', en: 'Review the latest deploy diff.' },
      kind: 'investigate',
      costSeconds: 20,
      reveals: ['batch-config'],
      requiresEvidence: ['pool-metrics'],
      outcome: { ja: '設定のずれを見つけました。', en: 'Found the configuration mismatch.' },
    },
    {
      id: 'raise-pool-limit',
      label: { ja: 'プール上限を上げる', en: 'Raise the pool limit' },
      description: {
        ja: '一時的に上限を上げて余裕を作ります。',
        en: 'Temporarily raise the limit to buy headroom.',
      },
      kind: 'mitigate',
      costSeconds: 60,
      requiresEvidence: ['pool-metrics'],
      effects: [
        { target: 'db-connections', delta: -45 },
        { target: 'health', delta: 12 },
        { target: 'latency', delta: -120 },
      ],
      outcome: {
        ja: '接続に余裕ができ、応答が戻り始めました。',
        en: 'Headroom returned and latency started to fall.',
      },
    },
    {
      id: 'failover-db',
      label: { ja: 'DBを切り替える', en: 'Fail over the database' },
      description: {
        ja: '待機系へ切り替えて接続を解放します。',
        en: 'Fail over to the standby, which drops the leaked connections.',
      },
      kind: 'mitigate',
      costSeconds: 90,
      stopsFaults: ['pool-leak', 'noisy-cache'],
      effects: [
        { target: 'health', delta: 25 },
        { target: 'latency', delta: -150 },
        { target: 'error-rate', delta: -0.6 },
      ],
      outcome: {
        ja: '待機系へ切り替わり、プールが空きました。',
        en: 'The standby took over and the pool drained.',
      },
    },
    {
      id: 'restart-api',
      label: { ja: 'APIを再起動する', en: 'Restart the API' },
      description: {
        ja: 'APIを再起動して応答を戻します。原因は残ります。',
        en: 'Restart the API to clear the symptom. The cause remains.',
      },
      kind: 'mitigate',
      costSeconds: 40,
      effects: [
        { target: 'latency', delta: -80 },
        { target: 'health', delta: 3 },
      ],
      outcome: {
        ja: '応答は一時的に戻りましたが、また遅くなり始めました。',
        en: 'Latency recovered briefly, then started climbing again.',
      },
    },
    {
      id: 'flush-cache',
      label: { ja: 'キャッシュを消す', en: 'Flush the cache' },
      description: {
        ja: '怪しいキャッシュを消して様子を見ます。',
        en: 'Clear the suspicious cache and watch what happens.',
      },
      kind: 'mitigate',
      costSeconds: 20,
      risk: 'risky',
      startsFaults: ['cache-stampede'],
      outcome: {
        ja: '全リクエストがDBへ流れ、さらに遅くなりました。',
        en: 'Every request hit the database and latency got worse.',
      },
    },
    {
      id: 'enable-pool-alarm',
      label: { ja: 'プール監視を追加する', en: 'Add a pool alarm' },
      description: {
        ja: 'プール使用率が90%を超えたら通知するようにします。',
        en: 'Alert when pool usage crosses 90%.',
      },
      kind: 'prevent',
      costSeconds: 15,
      completesObjectives: ['prevent-recurrence'],
      outcome: {
        ja: '再発時に気づけるようになりました。',
        en: 'The next occurrence will page someone.',
      },
    },
  ],
  objectives: [
    {
      id: 'identify-cause',
      label: { ja: '原因を特定する', en: 'Identify the cause' },
      type: 'diagnose',
    },
    {
      id: 'restore-service',
      label: { ja: 'サービスを復旧する', en: 'Restore service' },
      type: 'recover',
    },
    {
      id: 'prevent-recurrence',
      label: { ja: '再発防止を入れる', en: 'Prevent recurrence' },
      type: 'prevent',
    },
  ],
  diagnosis: {
    candidates: [
      { id: 'pool-leak', label: { ja: '接続プールの解放漏れ', en: 'Connection pool leak' } },
      { id: 'noisy-cache', label: { ja: 'キャッシュのヒット率低下', en: 'Low cache hit rate' } },
      { id: 'cache-stampede', label: { ja: 'キャッシュの一斉再取得', en: 'Cache stampede' } },
      { id: 'other', label: { ja: 'その他', en: 'Something else' } },
    ],
  },
  recovery: { target: 'health', comparator: 'at-least', threshold: 90, holdSeconds: 10 },
  failure: { target: 'health', comparator: 'at-most', threshold: 0, holdSeconds: 0 },
  limits: { maxSeconds: 600, parSeconds: 240 },
  hints: [
    {
      id: 'hint-logs',
      text: {
        ja: 'まずはアプリログを見ましょう。接続に関するメッセージがあります。',
        en: 'Start with the application log. There is a message about connections.',
      },
      penalty: 5,
    },
    {
      id: 'hint-db',
      text: {
        ja: 'DB接続数が上限に近づいています。最近のデプロイを確認しましょう。',
        en: 'DB connections are near the limit. Check the recent deploy.',
      },
      penalty: 5,
    },
  ],
  scoring: { passScore: 70 },
  explanations: {
    summary: {
      ja: 'バッチ処理が接続を解放せず、プールが枯渇していました。',
      en: 'A batch job stopped releasing connections and drained the pool.',
    },
    rootCause: {
      ja: 'デプロイされたバッチ処理が接続を返していませんでした。',
      en: 'The deployed batch job never returned its connections.',
    },
    recovery: {
      ja: 'プール上限を上げるか、待機系へ切り替えることで復旧できます。',
      en: 'Raising the limit or failing over to the standby restores service.',
    },
    prevention: {
      ja: 'プール使用率の監視と、バッチの接続リーク検出を追加します。',
      en: 'Add pool-usage monitoring and leak detection for the batch job.',
    },
    mistakes: {
      ja: '静的な原因を消すだけでなく、証拠を確認してから操作しましょう。',
      en: 'Check the evidence before acting; clearing a symptom is not a fix.',
    },
  },
} satisfies Record<string, unknown>;

export const intendedFixture: CaseFixture = {
  name: 'intended',
  diagnosis: 'pool-leak',
  actions: ['read-logs', 'inspect-pool', 'raise-pool-limit'],
  finalWaitSeconds: 10,
  expect: { outcome: 'resolved', minScore: 70 },
};

export const alternativeFixture: CaseFixture = {
  name: 'alternative',
  diagnosis: 'pool-leak',
  actions: ['failover-db'],
  finalWaitSeconds: 10,
  expect: { outcome: 'resolved', minScore: 70 },
};

export const mistakeFixture: CaseFixture = {
  name: 'mistake',
  diagnosis: 'noisy-cache',
  actions: ['restart-api', 'flush-cache'],
  expect: { outcome: 'failed', maxScore: 69 },
};

export const sampleFixtures: CaseFixture[] = [
  intendedFixture,
  alternativeFixture,
  mistakeFixture,
];

/** Parsed lazily by tests so a schema change fails with a readable message. */
export type SampleCase = CaseDefinition;
