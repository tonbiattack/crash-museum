import type { CaseDefinitionInput } from '@/engine/types';

/**
 * Fictional deployment incident: a release drops a required environment
 * variable, the health check fails, and the rollout keeps half the fleet on a
 * broken build. Solvable by reading the deploy diff, the pod errors, and the
 * health check, then rolling back and adding config validation.
 */
export const deployConfig5xxDefinition: CaseDefinitionInput = {
  id: 'deploy-config-5xx',
  version: 1,
  title: { ja: 'デプロイ直後の5xx急増', en: '5xx surge after a deploy' },
  subtitle: {
    ja: '環境変数の欠落でヘルスチェックが失敗する',
    en: 'A missing environment variable breaks the health check',
  },
  category: 'deployment',
  difficulty: 2,
  estimatedMinutes: 12,
  sourceType: 'fictional',
  sources: [],
  briefing: {
    ja: '金曜の午後、API の新しいバージョンを半分のインスタンスにデプロイしました。直後から5xxが急増し、ヘルスチェックに失敗するインスタンスが出ています。顧客影響を抑えながら原因を特定し、復旧してください。',
    en: 'On Friday afternoon you deployed a new API version to half the instances. 5xx responses surged immediately and some instances fail their health check. Limit customer impact, find the cause, and restore service.',
  },
  seed: 20251017,
  topology: {
    nodes: [
      { id: 'client', label: { ja: 'ブラウザ', en: 'Browser' }, kind: 'client' },
      { id: 'edge', label: { ja: 'ロードバランサ', en: 'Load balancer' }, kind: 'edge' },
      { id: 'app-old', label: { ja: '旧バージョン', en: 'Old version' }, kind: 'app' },
      { id: 'app-new', label: { ja: '新バージョン', en: 'New version' }, kind: 'app' },
      { id: 'db', label: { ja: 'データベース', en: 'Database' }, kind: 'database' },
    ],
    edges: [
      { from: 'client', to: 'edge', kind: 'request' },
      { from: 'edge', to: 'app-old', kind: 'request' },
      { from: 'edge', to: 'app-new', kind: 'request' },
      { from: 'app-old', to: 'db', kind: 'data' },
      { from: 'app-new', to: 'db', kind: 'data' },
    ],
  },
  metrics: [
    {
      id: 'error-rate',
      label: { ja: '5xx エラー率', en: '5xx error rate' },
      unit: 'percent',
      min: 0,
      max: 100,
      higherIsBetter: false,
    },
    {
      id: 'latency',
      label: { ja: 'API 応答時間 (p95)', en: 'API latency (p95)' },
      unit: 'ms',
      min: 20,
      max: 5000,
      higherIsBetter: false,
    },
    {
      id: 'healthy',
      label: { ja: '正常インスタンス数', en: 'Healthy instances' },
      unit: 'count',
      min: 0,
      max: 20,
      higherIsBetter: true,
    },
  ],
  initialState: {
    metrics: { 'error-rate': 18, latency: 950, healthy: 12 },
    health: 70,
    activeFaults: ['bad-config'],
  },
  faults: [
    {
      id: 'bad-config',
      label: { ja: '設定の欠落', en: 'Missing configuration' },
      description: {
        ja: '新バージョンは必須の環境変数を読めず、起動時の設定検証で落ちています。',
        en: 'The new version cannot read a required environment variable and fails startup validation.',
      },
      targetNode: 'app-new',
      severity: 'high',
      rootCause: true,
      initial: true,
      effects: [
        { target: 'error-rate', deltaPerSecond: 0.3 },
        { target: 'healthy', deltaPerSecond: -0.15 },
        { target: 'health', deltaPerSecond: -0.1 },
      ],
    },
    {
      id: 'crash-loop',
      label: { ja: '再起動ループ', en: 'Crash loop' },
      description: {
        ja: '設定が欠けたまま再起動すると、コンテナが起動と停止を繰り返して健全性が崩れます。',
        en: 'Restarting with the missing config makes containers restart repeatedly and health collapses.',
      },
      targetNode: 'app-new',
      severity: 'high',
      initial: false,
      effects: [
        { target: 'health', deltaPerSecond: -1.5 },
        { target: 'error-rate', deltaPerSecond: 0.5 },
      ],
    },
  ],
  evidence: [
    {
      id: 'ev-deploy-diff',
      label: { ja: 'デプロイ差分と起動ログ', en: 'Deploy diff and startup logs' },
      detail: {
        ja: '新しいリリースで Redis の接続先を環境変数から読む変更が入り、参照する変数名が旧名のままです。起動ログに「PAYMENT_TIMEOUT_MS is not defined」が繰り返し出ています。',
        en: 'The release moved the Redis endpoint to an environment variable but still references the old name. Startup logs repeat "PAYMENT_TIMEOUT_MS is not defined".',
      },
      kind: 'log',
      required: true,
      weight: 15,
    },
    {
      id: 'ev-version-errors',
      label: { ja: 'バージョン別のエラー率', en: 'Error rate by version' },
      detail: {
        ja: 'エラーは新バージョンのインスタンスだけに集中しています。旧バージョンは正常です。',
        en: 'Errors are concentrated on the new-version instances only. The old version is healthy.',
      },
      kind: 'metric',
      required: true,
      weight: 15,
    },
    {
      id: 'ev-health-check',
      label: { ja: 'ヘルスチェックの設定', en: 'Health check configuration' },
      detail: {
        ja: 'ヘルスチェックは /ready の設定検証を呼びます。新バージョンは必須変数が無いため 500 を返し、ロードバランサから外れています。',
        en: 'The health check calls the /ready config validation. The new version returns 500 because of the missing variable, so the load balancer removes it.',
      },
      kind: 'config',
      required: true,
      weight: 15,
    },
    {
      id: 'ev-db-latency',
      label: { ja: 'DB の応答時間', en: 'Database latency' },
      detail: {
        ja: 'DB の応答時間は平常どおりで、スロークエリも出ていません。',
        en: 'Database latency is normal and there are no slow queries.',
      },
      kind: 'metric',
      required: false,
      weight: 5,
    },
  ],
  actions: [
    {
      id: 'read-deploy-diff',
      label: { ja: 'デプロイ差分と起動ログを読む', en: 'Read the deploy diff and startup logs' },
      description: {
        ja: '直前のリリース差分と、新バージョンの起動ログを確認します。',
        en: 'Review the release diff and the startup logs of the new version.',
      },
      kind: 'investigate',
      costSeconds: 25,
      reveals: ['ev-deploy-diff'],
      outcome: {
        ja: '必須の環境変数が欠けており、起動時の設定検証で落ちていることを確認しました。',
        en: 'Confirmed that a required environment variable is missing and startup validation fails.',
      },
    },
    {
      id: 'inspect-pods',
      label: { ja: 'バージョン別のエラーを見る', en: 'Compare error rates by version' },
      description: {
        ja: '旧バージョンと新バージョンのエラー率を分けて確認します。',
        en: 'Break down the error rate between the old and new versions.',
      },
      kind: 'investigate',
      costSeconds: 20,
      reveals: ['ev-version-errors'],
      outcome: {
        ja: 'エラーが新バージョンだけに集中していることを確認しました。',
        en: 'Confirmed that errors are concentrated on the new version only.',
      },
    },
    {
      id: 'inspect-healthchecks',
      label: { ja: 'ヘルスチェックを確認する', en: 'Inspect the health checks' },
      description: {
        ja: 'ロードバランサが外している理由と、ヘルスチェックの応答を確認します。',
        en: 'Check why the load balancer removes instances and what the health check returns.',
      },
      kind: 'investigate',
      costSeconds: 20,
      reveals: ['ev-health-check'],
      outcome: {
        ja: '設定検証の失敗でヘルスチェックが500を返していることを確認しました。',
        en: 'Confirmed that failed config validation makes the health check return 500.',
      },
    },
    {
      id: 'check-db',
      label: { ja: 'DB の応答時間を確認する', en: 'Check the database latency' },
      description: {
        ja: 'データベース側の劣化が原因かを確認します。',
        en: 'Rule the database in or out as the cause.',
      },
      kind: 'investigate',
      costSeconds: 15,
      reveals: ['ev-db-latency'],
      outcome: {
        ja: 'DB は正常でした。原因ではなさそうです。',
        en: 'The database is healthy, so it is not the cause.',
      },
    },
    {
      id: 'rollback-release',
      label: { ja: '新バージョンを取り下げる', en: 'Roll back the new version' },
      description: {
        ja: '問題のあるリリースを取り下げ、旧バージョンへ戻します。',
        en: 'Withdraw the broken release and return to the old version.',
      },
      kind: 'mitigate',
      costSeconds: 50,
      requiresEvidence: ['ev-deploy-diff'],
      stopsFaults: ['bad-config'],
      effects: [
        { target: 'health', delta: 35 },
        { target: 'error-rate', delta: -15 },
        { target: 'healthy', delta: 6 },
        { target: 'latency', delta: -600 },
      ],
      outcome: {
        ja: '新バージョンを取り下げ、旧バージョンで応答が戻りました。',
        en: 'Rolled the new version back and the old version is serving again.',
      },
    },
    {
      id: 'restart-pods',
      label: { ja: '新バージョンの Pod を再起動する', en: 'Restart the new-version pods' },
      description: {
        ja: '設定を読み直させるために Pod を再起動します。',
        en: 'Restart the pods so they reload their configuration.',
      },
      kind: 'mitigate',
      costSeconds: 30,
      risk: 'risky',
      startsFaults: ['crash-loop'],
      effects: [{ target: 'health', delta: 2 }],
      outcome: {
        ja: '再起動しましたが設定は欠けたままで、コンテナが起動と停止を繰り返しています。',
        en: 'Restarted, but the config is still missing and the containers keep restarting.',
      },
    },
    {
      id: 'scale-up',
      label: { ja: '旧バージョンを増やす', en: 'Scale up the old version' },
      description: {
        ja: '旧バージョンの台数を増やして影響を分散させます。',
        en: 'Add old-version instances to spread the impact.',
      },
      kind: 'mitigate',
      costSeconds: 40,
      effects: [{ target: 'health', delta: 4 }],
      outcome: {
        ja: '旧バージョンを増やして影響を少し抑えました。新バージョンは壊れたままです。',
        en: 'Added old-version capacity to reduce impact. The new version is still broken.',
      },
    },
    {
      id: 'add-config-check',
      label: { ja: '起動時の設定検証を追加する', en: 'Add startup config validation' },
      description: {
        ja: '必須の環境変数が無ければデプロイを失敗させる検証を追加します。',
        en: 'Fail the deploy when a required environment variable is missing.',
      },
      kind: 'prevent',
      costSeconds: 25,
      requiresEvidence: ['ev-health-check'],
      completesObjectives: ['obj-prevent'],
      outcome: {
        ja: '起動時の設定検証を追加し、次回はデプロイ段階で気付けます。',
        en: 'Added startup validation so the next deploy fails early.',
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
      { id: 'bad-config', label: { ja: 'リリースの設定欠落', en: 'Missing config in the release' } },
      { id: 'crash-loop', label: { ja: 'コンテナの再起動ループ', en: 'Container crash loop' } },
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
        ja: 'エラーが出ているインスタンスと、出ていないインスタンスの違いを比べてください。',
        en: 'Compare the instances with errors and the ones without.',
      },
      penalty: 3,
    },
    {
      id: 'hint-2',
      text: {
        ja: '起動ログの最初の行と、リリース差分の環境変数を確認してください。',
        en: 'Check the first startup log lines against the environment variables in the release diff.',
      },
      penalty: 3,
    },
    {
      id: 'hint-3',
      text: {
        ja: '設定を直さずに再起動すると、起動ループでさらに悪化します。',
        en: 'Restarting without fixing the config makes it worse through a crash loop.',
      },
      penalty: 4,
    },
  ],
  scoring: { passScore: 70 },
  explanations: {
    summary: {
      ja: '新しいリリースが必須の環境変数を参照できず、起動時の設定検証に失敗してヘルスチェックが500を返していました。新バージョンを取り下げて旧バージョンに戻し、起動時検証を追加しました。',
      en: 'The new release could not read a required environment variable, failed startup validation, and returned 500 from the health check. Rolling back to the old version restored service, and startup validation was added.',
    },
    rootCause: {
      ja: 'リリースで環境変数の名前が変わり、古い名前を参照したままデプロイされたことです。',
      en: 'The release renamed an environment variable but kept referencing the old name when deployed.',
    },
    recovery: {
      ja: '壊れたリリースを取り下げて旧バージョンに戻すのが最短です。',
      en: 'Withdrawing the broken release and returning to the old version is the fastest route.',
    },
    prevention: {
      ja: '起動時に必須の設定を検証し、欠けていればデプロイを失敗させます。',
      en: 'Validate required settings at startup and fail the deploy when one is missing.',
    },
    mistakes: {
      ja: '設定を直さずに Pod を再起動すると、起動ループで健全性がさらに落ちます。',
      en: 'Restarting pods without fixing the config makes health collapse through a crash loop.',
    },
    alternatives: [
      {
        ja: '新バージョンを取り下げて旧バージョンに戻し、修正版を別途デプロイする。',
        en: 'Withdraw the new version, return to the old one, and deploy a fixed build separately.',
      },
      {
        ja: '旧バージョンの台数を増やして影響を抑え、その間に設定を修正する。',
        en: 'Scale up the old version to reduce impact while fixing the configuration.',
      },
    ],
  },
};
