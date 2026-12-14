import type { CaseDefinitionInput } from '@/engine/types';

/**
 * Real incident: Cloudflare, 2 July 2019. A new WAF managed rule contained a
 * regex with catastrophic backtracking, exhausting CPU on every edge server.
 * A CPU protection mechanism had been accidentally removed weeks earlier, so
 * the rule was not stopped automatically. WAF was disabled globally and the
 * rule fixed, restoring service in about 27 minutes.
 * https://blog.cloudflare.com/details-of-the-cloudflare-outage-on-july-2-2019
 */
export const cloudflareWafRegexDefinition: CaseDefinitionInput = {
  id: 'cloudflare-waf-regex',
  version: 1,
  title: { ja: 'WAF の正規表現が全CPUを食い尽くす', en: 'A WAF regex eats every CPU' },
  subtitle: {
    ja: '壊滅的バックトラックでエッジが停止する',
    en: 'Catastrophic backtracking brings the edge to a halt',
  },
  category: 'resource',
  difficulty: 3,
  estimatedMinutes: 12,
  sourceType: 'real',
  sources: [
    {
      label: { ja: 'Cloudflare「Details of the Cloudflare outage on July 2, 2019」', en: 'Cloudflare, "Details of the Cloudflare outage on July 2, 2019"' },
      url: 'https://blog.cloudflare.com/details-of-the-cloudflare-outage-on-july-2-2019',
      kind: 'postmortem',
      incidentAt: '2019-07-02',
      publishedAt: '2019-07-02',
      confirmedAt: '2026-12-14',
      note: {
        ja: '原因・復旧手順・所要時間は公式記事に基づきます。監視値と採点用のタイミングは教材として調整しています。',
        en: 'The cause, recovery steps, and duration follow the official post. Monitoring values and scoring timings are tuned for teaching.',
      },
    },
  ],
  briefing: {
    ja: '火曜の午後、エッジのCPU使用率が全拠点で100%に張り付き、外部への応答が止まりました。直前のWAF設定の変更が疑われます。原因を特定し、影響を止めてください。',
    en: 'On Tuesday afternoon CPU usage hit 100% at every edge site and responses stopped. A recent WAF configuration change is suspected. Identify the cause and stop the impact.',
  },
  seed: 20190702,
  topology: {
    nodes: [
      { id: 'client', label: { ja: '利用者', en: 'User' }, kind: 'client' },
      { id: 'edge', label: { ja: 'エッジ / WAF', en: 'Edge / WAF' }, kind: 'edge' },
      { id: 'origin', label: { ja: 'オリジン', en: 'Origin' }, kind: 'app' },
    ],
    edges: [
      { from: 'client', to: 'edge', kind: 'request' },
      { from: 'edge', to: 'origin', kind: 'request' },
    ],
  },
  metrics: [
    {
      id: 'edge-cpu',
      label: { ja: 'エッジ CPU 使用率', en: 'Edge CPU usage' },
      unit: 'percent',
      min: 0,
      max: 100,
      higherIsBetter: false,
    },
    {
      id: 'served',
      label: { ja: '応答できた割合', en: 'Requests served' },
      unit: 'percent',
      min: 0,
      max: 100,
      higherIsBetter: true,
    },
    {
      id: 'error-rate',
      label: { ja: 'エラー率', en: 'Error rate' },
      unit: 'percent',
      min: 0,
      max: 100,
      higherIsBetter: false,
    },
  ],
  initialState: {
    metrics: { 'edge-cpu': 100, served: 35, 'error-rate': 22 },
    health: 45,
    activeFaults: ['waf-regex'],
  },
  faults: [
    {
      id: 'waf-regex',
      label: { ja: '壊滅的バックトラック', en: 'Catastrophic backtracking' },
      description: {
        ja: 'WAF の新ルールの正規表現が、特定の入力で指数的にバックトラックして全CPUを占有しています。CPU保護は数週間前のリファクタで外れていました。',
        en: 'A regex in the new WAF rule backtracks exponentially on some inputs and occupies every CPU. CPU protection was removed in a refactor weeks earlier.',
      },
      targetNode: 'edge',
      severity: 'high',
      rootCause: true,
      initial: true,
      effects: [
        { target: 'health', deltaPerSecond: -0.08 },
        { target: 'error-rate', deltaPerSecond: 0.15 },
        { target: 'served', deltaPerSecond: -0.2 },
      ],
    },
    {
      id: 'waf-thrash',
      label: { ja: '設定の再適用', en: 'Config reapplication' },
      description: {
        ja: '壊れたルールを有効にしたまま設定を再適用すると、また全CPUを食い尽くします。',
        en: 'Reapplying configuration with the broken rule enabled again consumes every CPU.',
      },
      targetNode: 'edge',
      severity: 'high',
      initial: false,
      effects: [
        { target: 'health', deltaPerSecond: -0.8 },
        { target: 'served', deltaPerSecond: -0.5 },
      ],
    },
  ],
  evidence: [
    {
      id: 'ev-cpu',
      label: { ja: 'エッジのCPU飽和', en: 'Edge CPU saturation' },
      detail: {
        ja: '全拠点のエッジでCPUが100%に張り付いています。リクエストは処理待ちのまま返りません。',
        en: 'CPU is pinned at 100% at every edge site. Requests wait and never return.',
      },
      kind: 'metric',
      required: true,
      weight: 15,
    },
    {
      id: 'ev-deploy',
      label: { ja: 'WAF ルールのデプロイ', en: 'WAF rule deployment' },
      detail: {
        ja: 'CPU飽和の数分前に、WAFのマネージドルールが全拠点へ配信されていました。',
        en: 'A new managed WAF rule was rolled out to every site minutes before the CPU spike.',
      },
      kind: 'log',
      required: true,
      weight: 15,
    },
    {
      id: 'ev-regex',
      label: { ja: '正規表現のバックトラック', en: 'Regex backtracking' },
      detail: {
        ja: '新ルールの正規表現は入れ子の量指定子を含み、特定の入力で指数時間かかります。CPU保護はリファクタで無効化されていました。',
        en: 'The new rule contains nested quantifiers and takes exponential time on some inputs. CPU protection had been disabled in a refactor.',
      },
      kind: 'config',
      required: true,
      weight: 15,
    },
    {
      id: 'ev-origin',
      label: { ja: 'オリジンの状態', en: 'Origin health' },
      detail: {
        ja: 'オリジンは正常で、エラーも遅延も増えていません。',
        en: 'The origin is healthy with no increase in errors or latency.',
      },
      kind: 'status',
      required: false,
      weight: 5,
    },
  ],
  actions: [
    {
      id: 'check-edge-cpu',
      label: { ja: 'エッジのCPUを確認する', en: 'Check edge CPU' },
      description: {
        ja: '全拠点のCPU使用率とリクエスト処理の状態を確認します。',
        en: 'Check CPU usage and request handling across sites.',
      },
      kind: 'investigate',
      costSeconds: 20,
      reveals: ['ev-cpu'],
      outcome: {
        ja: '全拠点がCPU飽和していることを確認しました。',
        en: 'Confirmed CPU saturation at every site.',
      },
    },
    {
      id: 'check-waf-deploy',
      label: { ja: 'WAF の変更履歴を見る', en: 'Review the WAF change history' },
      description: {
        ja: '直近のルール変更と配信時刻を確認します。',
        en: 'Review recent rule changes and when they were rolled out.',
      },
      kind: 'investigate',
      costSeconds: 25,
      reveals: ['ev-deploy'],
      outcome: {
        ja: 'CPU飽和の直前に新ルールが配信されていたことを確認しました。',
        en: 'Confirmed that the new rule went out just before the CPU spike.',
      },
    },
    {
      id: 'review-rule',
      label: { ja: '新ルールの正規表現を読む', en: 'Read the new rule regex' },
      description: {
        ja: '新ルールの正規表現と、CPU保護の設定を確認します。',
        en: 'Inspect the new regex and the CPU protection settings.',
      },
      kind: 'investigate',
      costSeconds: 30,
      requiresEvidence: ['ev-deploy'],
      reveals: ['ev-regex'],
      outcome: {
        ja: '入れ子の量指定子と、CPU保護が無効化されていることを確認しました。',
        en: 'Confirmed nested quantifiers and that CPU protection is disabled.',
      },
    },
    {
      id: 'check-origin',
      label: { ja: 'オリジンを確認する', en: 'Check the origin' },
      description: {
        ja: 'オリジン側の劣化が原因かを確認します。',
        en: 'Rule the origin in or out as the cause.',
      },
      kind: 'investigate',
      costSeconds: 15,
      reveals: ['ev-origin'],
      outcome: {
        ja: 'オリジンは正常でした。原因ではなさそうです。',
        en: 'The origin is healthy, so it is not the cause.',
      },
    },
    {
      id: 'bypass-waf',
      label: { ja: 'WAF を全拠点で停止する', en: 'Disable WAF globally' },
      description: {
        ja: '影響を止めるためWAFを一時的に全拠点で停止します。',
        en: 'Temporarily disable WAF at every site to stop the impact.',
      },
      kind: 'mitigate',
      costSeconds: 35,
      requiresEvidence: ['ev-cpu'],
      stopsFaults: ['waf-regex'],
      effects: [
        { target: 'health', delta: 40 },
        { target: 'edge-cpu', delta: -90 },
        { target: 'served', delta: 85 },
        { target: 'error-rate', delta: -20 },
      ],
      outcome: {
        ja: 'WAFを停止してCPUが下がり、応答が戻りました。',
        en: 'Disabled WAF, CPU dropped, and responses returned.',
      },
    },
    {
      id: 'rollback-waf',
      label: { ja: 'WAF のルールを戻す', en: 'Roll back the WAF rule' },
      description: {
        ja: '問題のルールを取り下げて、以前の状態に戻します。',
        en: 'Withdraw the problematic rule and return to the previous state.',
      },
      kind: 'mitigate',
      costSeconds: 60,
      requiresEvidence: ['ev-regex'],
      stopsFaults: ['waf-regex'],
      effects: [
        { target: 'health', delta: 38 },
        { target: 'edge-cpu', delta: -85 },
        { target: 'served', delta: 55 },
        { target: 'error-rate', delta: -18 },
      ],
      outcome: {
        ja: 'ルールを戻し、CPUと応答が回復しました。',
        en: 'Rolled the rule back and CPU and responses recovered.',
      },
    },
    {
      id: 'scale-edge',
      label: { ja: 'エッジを増設する', en: 'Add edge capacity' },
      description: {
        ja: '処理能力を増やして影響を減らします。',
        en: 'Add capacity to reduce the impact.',
      },
      kind: 'mitigate',
      costSeconds: 30,
      effects: [
        { target: 'health', delta: 4 },
        { target: 'edge-cpu', delta: -5 },
      ],
      outcome: {
        ja: '容量を増やしましたが、CPUは高いままです。',
        en: 'Added capacity, but CPU stays high.',
      },
    },
    {
      id: 'reapply-rules',
      label: { ja: 'WAF 設定を再適用する', en: 'Reapply the WAF configuration' },
      description: {
        ja: '設定を配り直して、反映漏れを直そうとします。',
        en: 'Push the configuration again to fix a partial rollout.',
      },
      kind: 'mitigate',
      costSeconds: 20,
      risk: 'risky',
      startsFaults: ['waf-thrash'],
      outcome: {
        ja: '壊れたルールを再適用してしまい、CPU飽和がぶり返しました。',
        en: 'Reapplied the broken rule and CPU saturation returned.',
      },
    },
    {
      id: 'add-regex-timeout',
      label: { ja: '正規表現の実行時間に上限を設ける', en: 'Bound regex execution time' },
      description: {
        ja: '正規表現の評価に時間上限を設け、CPU保護を戻します。',
        en: 'Add a time limit to regex evaluation and restore CPU protection.',
      },
      kind: 'prevent',
      costSeconds: 25,
      requiresEvidence: ['ev-regex'],
      completesObjectives: ['obj-prevent'],
      outcome: {
        ja: '正規表現の時間上限とCPU保護を戻しました。',
        en: 'Restored the regex time limit and CPU protection.',
      },
    },
  ],
  objectives: [
    { id: 'obj-diagnose', type: 'diagnose', label: { ja: '原因を特定する', en: 'Identify the cause' } },
    { id: 'obj-recover', type: 'recover', label: { ja: 'サービスを復旧する', en: 'Restore the service' } },
    { id: 'obj-prevent', type: 'prevent', label: { ja: '再発防止策を入れる', en: 'Add a preventive measure' } },
  ],
  diagnosis: {
    candidates: [
      { id: 'waf-regex', label: { ja: 'WAF 正規表現の暴走', en: 'Runaway WAF regex' } },
      { id: 'waf-thrash', label: { ja: 'WAF 設定の再適用', en: 'WAF config reapplication' } },
      { id: 'other', label: { ja: 'その他', en: 'Something else' } },
    ],
  },
  recovery: { target: 'served', comparator: 'at-least', threshold: 90, holdSeconds: 5 },
  failure: { target: 'health', comparator: 'at-most', threshold: 0, holdSeconds: 0 },
  limits: { maxSeconds: 600, parSeconds: 240 },
  hints: [
    {
      id: 'hint-1',
      text: {
        ja: 'CPU飽和の開始時刻と、WAFの変更時刻を並べてください。',
        en: 'Line up when CPU saturation started with when WAF changed.',
      },
      penalty: 3,
    },
    {
      id: 'hint-2',
      text: {
        ja: 'CPU保護が効いていない理由も確認してください。',
        en: 'Check why CPU protection did not kick in.',
      },
      penalty: 4,
    },
    {
      id: 'hint-3',
      text: {
        ja: '壊れたルールを有効にしたまま設定を再適用すると、また同じ症状になります。',
        en: 'Reapplying configuration with the broken rule enabled repeats the failure.',
      },
      penalty: 4,
    },
  ],
  scoring: { passScore: 70 },
  explanations: {
    summary: {
      ja: 'WAFの新ルールに壊滅的バックトラックを起こす正規表現が入り、全エッジのCPUを占有しました。CPU保護がリファクタで外れていたため自動停止できず、WAFを全拠点で止めて復旧しました。',
      en: 'A new WAF rule contained a regex with catastrophic backtracking and occupied every edge CPU. CPU protection had been removed in a refactor, so it was not contained automatically; WAF was disabled globally to recover.',
    },
    rootCause: {
      ja: 'WAF ルールの正規表現が指数時間のバックトラックを起こし、CPU保護も無効だったことです。',
      en: 'A regex in the WAF rule backtracked exponentially, and CPU protection was disabled.',
    },
    recovery: {
      ja: 'WAFを全拠点で止めるか、問題のルールを戻してCPUを解放します。',
      en: 'Disable WAF globally or roll the rule back to free the CPUs.',
    },
    prevention: {
      ja: '正規表現の評価時間に上限を設け、CPU保護を戻します。',
      en: 'Bound regex evaluation time and restore CPU protection.',
    },
    mistakes: {
      ja: '壊れたルールを有効にしたまま設定を再適用すると、症状が再発します。',
      en: 'Reapplying configuration with the broken rule enabled repeats the failure.',
    },
    alternatives: [
      {
        ja: '影響を止めるためWAFを全拠点で停止し、修正したルールを後から配信する。',
        en: 'Disable WAF globally to stop the impact, then ship a fixed rule.',
      },
      {
        ja: '問題のルールだけをロールバックして、WAFの他の機能は維持する。',
        en: 'Roll back only the problematic rule and keep the rest of WAF running.',
      },
    ],
  },
};
