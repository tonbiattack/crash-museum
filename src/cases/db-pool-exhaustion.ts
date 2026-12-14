import type { CaseDefinitionInput } from '@/engine/types';

/**
 * The first playable case. It is a fictional incident: the numbers and log
 * lines are synthetic teaching data, so it is labelled as fictional and cites
 * no external source. It is built to be solvable with the intended path
 * (collect the three scored pieces of evidence, diagnose, raise the pool limit,
 * stop the leaking batch job, add the alarm) within the time limit.
 */
export const dbPoolExhaustionDefinition: CaseDefinitionInput = {
  id: 'db-pool-exhaustion',
  version: 1,
  title: {
    ja: '接続プールの枯渇',
    en: 'Connection pool exhaustion',
  },
  subtitle: {
    ja: '夜間バッチの解放漏れでAPIが応答しなくなる',
    en: 'An API stops responding after a nightly batch leaks connections',
  },
  category: 'database',
  difficulty: 2,
  estimatedMinutes: 15,
  sourceType: 'fictional',
  sources: [],
  briefing: {
    ja: '金曜の夜、オンラインショップのAPIでタイムアウトが急増しました。夜間バッチの実行中で、データベースの接続数が増え続けています。利用者への影響を抑えながら、原因を特定してサービスを復旧させてください。',
    en: 'On Friday night the online shop API started timing out. A nightly batch job is running and database connections keep climbing. Limit the customer impact, find the cause, and restore the service.',
  },
  seed: 20240614,
  topology: {
    nodes: [
      { id: 'client', label: { ja: 'ブラウザ', en: 'Browser' }, kind: 'client' },
      { id: 'edge', label: { ja: 'ロードバランサ', en: 'Load balancer' }, kind: 'edge' },
      { id: 'app', label: { ja: 'API サーバ', en: 'API server' }, kind: 'app' },
      { id: 'batch', label: { ja: '夜間バッチ', en: 'Nightly batch' }, kind: 'app' },
      { id: 'cache', label: { ja: 'キャッシュ', en: 'Cache' }, kind: 'cache' },
      { id: 'db', label: { ja: 'データベース', en: 'Database' }, kind: 'database' },
    ],
    edges: [
      { from: 'client', to: 'edge', kind: 'request' },
      { from: 'edge', to: 'app', kind: 'request' },
      { from: 'app', to: 'cache', kind: 'data' },
      { from: 'app', to: 'db', kind: 'data' },
      { from: 'batch', to: 'db', kind: 'data' },
    ],
  },
  metrics: [
    {
      id: 'latency',
      label: { ja: 'API 応答時間 (p95)', en: 'API latency (p95)' },
      unit: 'ms',
      min: 20,
      max: 3000,
      higherIsBetter: false,
    },
    {
      id: 'error-rate',
      label: { ja: '5xx エラー率', en: '5xx error rate' },
      unit: 'percent',
      min: 0,
      max: 100,
      higherIsBetter: false,
    },
    {
      id: 'db-connections',
      label: { ja: 'DB 接続数', en: 'DB connections' },
      unit: 'count',
      min: 0,
      max: 100,
      higherIsBetter: false,
    },
  ],
  initialState: {
    metrics: {
      latency: 180,
      'error-rate': 0.6,
      'db-connections': 42,
    },
    health: 86,
    activeFaults: ['connection-leak'],
  },
  faults: [
    {
      id: 'connection-leak',
      label: { ja: '接続の解放漏れ', en: 'Connection leak' },
      description: {
        ja: '夜間バッチの各ワーカーが処理後に接続を返さず、プールを占有し続けています。',
        en: 'Each nightly batch worker keeps its connection after the work is done, holding the pool.',
      },
      targetNode: 'batch',
      severity: 'high',
      rootCause: true,
      initial: true,
      effects: [
        { target: 'db-connections', deltaPerSecond: 0.6 },
        { target: 'latency', deltaPerSecond: 1.2 },
        { target: 'health', deltaPerSecond: -0.05 },
      ],
    },
    {
      id: 'retry-storm',
      label: { ja: 'リトライの増幅', en: 'Retry amplification' },
      description: {
        ja: 'API を再起動すると、接続待ちのリクエストが一斉にリトライして負荷が跳ね上がります。',
        en: 'Restarting the API makes queued requests retry at once and the load spikes.',
      },
      targetNode: 'app',
      severity: 'medium',
      initial: false,
      effects: [
        { target: 'error-rate', deltaPerSecond: 0.3 },
        { target: 'latency', deltaPerSecond: 5 },
        { target: 'health', deltaPerSecond: -0.5 },
      ],
    },
  ],
  evidence: [
    {
      id: 'ev-pool-warnings',
      label: { ja: 'プール枯渇の警告ログ', en: 'Pool exhaustion warnings' },
      detail: {
        ja: 'API のログに「接続プールを取得できません」という警告が17:58から毎分出ています。タイムアウトは30秒です。',
        en: 'API logs show "could not acquire a pool connection" every minute since 17:58. The timeout is 30 seconds.',
      },
      kind: 'log',
      required: true,
      weight: 20,
    },
    {
      id: 'ev-connection-trend',
      label: { ja: 'DB 接続数の推移', en: 'DB connection trend' },
      detail: {
        ja: 'DB 接続数は42から開始し、毎秒0.6ずつ増えています。バッチ開始時刻と一致します。',
        en: 'DB connections started at 42 and grow by 0.6 every second, matching the batch start time.',
      },
      kind: 'metric',
      required: true,
      weight: 20,
    },
    {
      id: 'ev-batch-config',
      label: { ja: 'バッチの接続設定', en: 'Batch connection settings' },
      detail: {
        ja: 'バッチのワーカーは同時64本の接続を開き、try/finally で close していません。プール上限は40です。',
        en: 'The batch workers open 64 connections at once and never close them in a finally block. The pool limit is 40.',
      },
      kind: 'config',
      required: true,
      weight: 30,
    },
    {
      id: 'ev-cache-metrics',
      label: { ja: 'キャッシュのヒット率', en: 'Cache hit rate' },
      detail: {
        ja: 'キャッシュのヒット率は平常どおりです。キャッシュの劣化を示す兆候はありません。',
        en: 'The cache hit rate is normal. There is no sign of cache degradation.',
      },
      kind: 'metric',
      required: false,
      weight: 5,
    },
  ],
  actions: [
    {
      id: 'read-app-logs',
      label: { ja: 'API ログを読む', en: 'Read the API logs' },
      description: {
        ja: '直近の API ログから、エラーの出方と時刻を確認します。',
        en: 'Review recent API logs for the error pattern and timing.',
      },
      kind: 'investigate',
      costSeconds: 20,
      reveals: ['ev-pool-warnings'],
      outcome: {
        ja: '接続プールの枯渇警告が17:58から続いていることを確認しました。',
        en: 'Confirmed that pool exhaustion warnings have continued since 17:58.',
      },
    },
    {
      id: 'inspect-pool',
      label: { ja: '接続プールのメトリクスを見る', en: 'Inspect the connection pool metrics' },
      description: {
        ja: 'DB 接続数の推移と、どの処理が接続を保持しているかを確認します。',
        en: 'Check the connection trend and which workload holds the connections.',
      },
      kind: 'investigate',
      costSeconds: 25,
      requiresEvidence: ['ev-pool-warnings'],
      reveals: ['ev-connection-trend'],
      outcome: {
        ja: '接続数がバッチ開始と同時に増え続けていることを確認しました。',
        en: 'Confirmed that connections grow steadily from the batch start.',
      },
    },
    {
      id: 'inspect-batch',
      label: { ja: 'バッチの設定を確認する', en: 'Inspect the batch configuration' },
      description: {
        ja: '夜間バッチの接続設定と後始末の実装を確認します。',
        en: 'Review the nightly batch connection settings and cleanup code.',
      },
      kind: 'investigate',
      costSeconds: 20,
      reveals: ['ev-batch-config'],
      outcome: {
        ja: 'バッチが接続を閉じておらず、同時接続数がプール上限を超えることを確認しました。',
        en: 'Confirmed that the batch never closes its connections and exceeds the pool limit.',
      },
    },
    {
      id: 'check-cache',
      label: { ja: 'キャッシュを確認する', en: 'Check the cache' },
      description: {
        ja: '応答遅延の原因がキャッシュにあるかを確認します。',
        en: 'Rule the cache in or out as the cause of the slowdown.',
      },
      kind: 'investigate',
      costSeconds: 15,
      reveals: ['ev-cache-metrics'],
      outcome: {
        ja: 'キャッシュは正常でした。原因ではなさそうです。',
        en: 'The cache is healthy, so it is not the cause.',
      },
    },
    {
      id: 'raise-pool',
      label: { ja: 'プール上限を一時的に上げる', en: 'Raise the pool limit temporarily' },
      description: {
        ja: '影響を抑えるためプール上限を上げます。根本原因は残ります。',
        en: 'Raise the pool limit to reduce impact. The root cause remains.',
      },
      kind: 'mitigate',
      costSeconds: 45,
      requiresEvidence: ['ev-connection-trend'],
      effects: [
        { target: 'health', delta: 8 },
        { target: 'db-connections', delta: -10 },
        { target: 'latency', delta: -40 },
      ],
      outcome: {
        ja: 'プール上限を上げて時間を稼ぎました。ただし接続は増え続けています。',
        en: 'Raised the limit to buy time, but connections keep growing.',
      },
    },
    {
      id: 'stop-batch',
      label: { ja: '漏れているバッチを停止する', en: 'Stop the leaking batch' },
      description: {
        ja: '解放漏れのあるバッチを止め、接続を返させます。',
        en: 'Stop the leaking batch and return the connections to the pool.',
      },
      kind: 'mitigate',
      costSeconds: 60,
      requiresEvidence: ['ev-batch-config'],
      stopsFaults: ['connection-leak'],
      effects: [
        { target: 'health', delta: 30 },
        { target: 'db-connections', delta: -12 },
        { target: 'latency', delta: -120 },
      ],
      outcome: {
        ja: 'バッチを停止し、接続が解放されました。',
        en: 'Stopped the batch and the connections were released.',
      },
    },
    {
      id: 'rollback-batch',
      label: {
        ja: 'バッチを直前のリリースに戻す',
        en: 'Roll the batch back to the previous release',
      },
      description: {
        ja: '解放漏れの入ったリリースを取り消し、以前のバージョンに戻します。',
        en: 'Revert the release that introduced the leak and return to the previous version.',
      },
      kind: 'mitigate',
      costSeconds: 45,
      requiresEvidence: ['ev-batch-config'],
      stopsFaults: ['connection-leak'],
      effects: [
        { target: 'health', delta: 25 },
        { target: 'db-connections', delta: -10 },
        { target: 'latency', delta: -100 },
      ],
      outcome: {
        ja: 'バッチをロールバックし、接続が解放されました。修正は別途必要です。',
        en: 'Rolled the batch back and connections were released. A fix is still needed.',
      },
    },
    {
      id: 'restart-api',
      label: { ja: 'API サーバを再起動する', en: 'Restart the API server' },
      description: {
        ja: '応答を取り戻すために API を再起動します。待機中のリクエストが一斉に再試行します。',
        en: 'Restart the API to restore responses. Queued requests retry at once.',
      },
      kind: 'mitigate',
      costSeconds: 40,
      risk: 'risky',
      effects: [{ target: 'health', delta: 3 }],
      startsFaults: ['retry-storm'],
      outcome: {
        ja: 'API は一時的に応答しましたが、リトライが集中して負荷が上がりました。',
        en: 'The API responded briefly, but concentrated retries raised the load.',
      },
    },
    {
      id: 'add-pool-alarm',
      label: { ja: 'プール使用率のアラートを追加する', en: 'Add a pool usage alarm' },
      description: {
        ja: 'プール使用率が80%を超えたら通知するようにします。',
        en: 'Alert when pool usage passes 80%.',
      },
      kind: 'prevent',
      costSeconds: 20,
      requiresEvidence: ['ev-batch-config'],
      completesObjectives: ['obj-prevent'],
      outcome: {
        ja: 'プール使用率のアラートを追加しました。次回は早く気付けます。',
        en: 'Added a pool usage alarm so the next occurrence is noticed sooner.',
      },
    },
  ],
  objectives: [
    { id: 'obj-diagnose', type: 'diagnose', label: { ja: '原因を特定する', en: 'Identify the cause' } },
    { id: 'obj-recover', type: 'recover', label: { ja: 'サービスを復旧する', en: 'Restore the service' } },
    {
      id: 'obj-prevent',
      type: 'prevent',
      label: { ja: '再発防止策を入れる', en: 'Add a preventive measure' },
    },
  ],
  diagnosis: {
    candidates: [
      { id: 'connection-leak', label: { ja: 'バッチの接続解放漏れ', en: 'Batch connection leak' } },
      { id: 'retry-storm', label: { ja: 'リトライの増幅', en: 'Retry amplification' } },
      { id: 'other', label: { ja: 'その他', en: 'Something else' } },
    ],
  },
  recovery: { target: 'health', comparator: 'at-least', threshold: 90, holdSeconds: 8 },
  failure: { target: 'health', comparator: 'at-most', threshold: 0, holdSeconds: 0 },
  limits: { maxSeconds: 600, parSeconds: 200 },
  hints: [
    {
      id: 'hint-1',
      text: {
        ja: '接続数が増え始めた時刻と、夜間バッチの開始時刻を比べてください。',
        en: 'Compare when connections started climbing with when the nightly batch starts.',
      },
      penalty: 3,
    },
    {
      id: 'hint-2',
      text: {
        ja: 'バッチのコードで、処理の後に接続を返しているか確認してください。',
        en: 'Check whether the batch code returns its connection after the work.',
      },
      penalty: 3,
    },
    {
      id: 'hint-3',
      text: {
        ja: 'プール上限を上げるだけでは、増え続ける接続には追いつきません。',
        en: 'Raising the limit alone will not keep up with connections that keep growing.',
      },
      penalty: 4,
    },
  ],
  scoring: { passScore: 70 },
  explanations: {
    summary: {
      ja: '夜間バッチが接続を解放せずプールを占有し、API の接続取得がタイムアウトしていました。バッチを止めて接続を解放し、プール上限のアラートを追加しました。',
      en: 'The nightly batch held connections without releasing them, so API requests timed out waiting for the pool. Stopping the batch released the connections and a pool alarm was added.',
    },
    rootCause: {
      ja: 'バッチのワーカーが処理後に接続を close していなかったことです。',
      en: 'The batch workers never closed their connections after processing.',
    },
    recovery: {
      ja: '漏れているバッチを停止して接続を返し、必要ならプール上限を一時的に上げて時間を稼ぎます。',
      en: 'Stop the leaking batch to return connections, and raise the pool limit temporarily if needed.',
    },
    prevention: {
      ja: 'バッチの finally で接続を返す修正と、プール使用率のアラートを追加します。',
      en: 'Return connections in a finally block and add a pool usage alarm.',
    },
    mistakes: {
      ja: 'API の再起動だけで済ませると、リトライの集中で負荷が上がります。',
      en: 'Restarting the API alone concentrates retries and raises the load.',
    },
    alternatives: [
      {
        ja: '漏れているバッチを停止して止血し、その後に解放処理を修正する。',
        en: 'Stop the leaking batch to contain the incident, then fix the cleanup code.',
      },
      {
        ja: '直前のリリースへロールバックして止血し、修正版を別途デプロイする。',
        en: 'Roll back to the previous release to contain the incident, then deploy a fixed version.',
      },
      {
        ja: 'プール上限を一時的に上げて時間を稼ぎ、その間に恒久対応を進める。',
        en: 'Raise the pool limit temporarily to buy time while working on the permanent fix.',
      },
    ],
  },
};
