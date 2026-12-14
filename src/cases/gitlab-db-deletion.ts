import type { CaseDefinitionInput } from '@/engine/types';

/**
 * Real incident: GitLab, 31 January 2017. During a replication fix an engineer
 * removed the primary database directory by mistake. The pg_dump backups had
 * been failing silently because the dump was from PostgreSQL 9.2 and the
 * restore target was 9.6, and Azure disk snapshots were disabled. The replica
 * was wiped as part of the recovery attempt too, so about six hours of writes
 * were lost and had to be reconstructed from other sources.
 * https://about.gitlab.com/blog/postmortem-of-database-outage-of-january-31/
 */
export const gitlabDbDeletionDefinition: CaseDefinitionInput = {
  id: 'gitlab-db-deletion',
  version: 1,
  title: { ja: 'データベースを消してしまった日', en: 'The day the database was deleted' },
  subtitle: {
    ja: 'バックアップもレプリカも頼れない',
    en: 'Neither the backups nor the replica can be trusted',
  },
  category: 'data-loss',
  difficulty: 3,
  estimatedMinutes: 18,
  sourceType: 'real',
  sources: [
    {
      label: { ja: 'GitLab「Postmortem of database outage of January 31」', en: 'GitLab, "Postmortem of database outage of January 31"' },
      url: 'https://about.gitlab.com/blog/postmortem-of-database-outage-of-january-31/',
      kind: 'postmortem',
      incidentAt: '2017-01-31',
      publishedAt: '2017-02-10',
      confirmedAt: '2026-12-14',
      note: {
        ja: 'データ削除の経緯・バックアップ失敗の原因・復旧手段は公式記事に基づきます。作業時間や監視値は教材用に単純化しています。',
        en: 'The deletion, why the backups failed, and the recovery approach follow the official post. Timings and monitoring values are simplified for teaching.',
      },
    },
  ],
  briefing: {
    ja: '夜間のレプリケーション復旧作業中に、プライマリDBのデータディレクトリが消えました。バックアップからの復元を試みますが、直前のバックアップが取れていない可能性があります。影響を抑え、失ったデータをどこまで戻せるか判断してください。',
    en: 'During a replication fix the primary database data directory disappeared. You try to restore from backup, but the most recent backups may not be usable. Contain the impact and decide how much data can be recovered.',
  },
  seed: 20170131,
  topology: {
    nodes: [
      { id: 'user', label: { ja: '利用者', en: 'User' }, kind: 'client' },
      { id: 'app', label: { ja: 'GitLab', en: 'GitLab' }, kind: 'app' },
      { id: 'primary', label: { ja: 'プライマリDB', en: 'Primary DB' }, kind: 'database' },
      { id: 'replica', label: { ja: 'レプリカ', en: 'Replica' }, kind: 'database' },
      { id: 'backup', label: { ja: 'バックアップ', en: 'Backup store' }, kind: 'external' },
    ],
    edges: [
      { from: 'user', to: 'app', kind: 'request' },
      { from: 'app', to: 'primary', kind: 'data' },
      { from: 'primary', to: 'replica', kind: 'data' },
      { from: 'backup', to: 'primary', kind: 'dependency' },
    ],
  },
  metrics: [
    {
      id: 'db-available',
      label: { ja: 'DB 可用性', en: 'DB availability' },
      unit: 'percent',
      min: 0,
      max: 100,
      higherIsBetter: true,
    },
    {
      id: 'error-rate',
      label: { ja: 'リクエスト エラー率', en: 'Request error rate' },
      unit: 'percent',
      min: 0,
      max: 100,
      higherIsBetter: false,
    },
    {
      id: 'data-age',
      label: { ja: '最新バックアップの経過時間', en: 'Newest backup age' },
      unit: 'count',
      min: 0,
      max: 1000,
      higherIsBetter: false,
    },
  ],
  initialState: {
    metrics: { 'db-available': 0, 'error-rate': 99, 'data-age': 0 },
    health: 25,
    activeFaults: ['primary-deleted'],
  },
  faults: [
    {
      id: 'primary-deleted',
      label: { ja: 'プライマリDBの消失', en: 'Primary DB deleted' },
      description: {
        ja: 'プライマリDBのデータディレクトリが削除され、データベースが起動できません。',
        en: 'The primary database data directory was deleted and the database cannot start.',
      },
      targetNode: 'primary',
      severity: 'high',
      rootCause: true,
      initial: true,
      effects: [{ target: 'health', deltaPerSecond: -0.05 }],
    },
    {
      id: 'replica-data-loss',
      label: { ja: '空のレプリカの昇格', en: 'Promoting an empty replica' },
      description: {
        ja: 'レプリカは復旧作業で消去済みです。空のレプリカを昇格すると、さらにデータが失われます。',
        en: 'The replica was wiped during the recovery attempt. Promoting the empty replica loses even more data.',
      },
      targetNode: 'replica',
      severity: 'high',
      initial: false,
      effects: [
        { target: 'health', deltaPerSecond: -0.6 },
        { target: 'db-available', deltaPerSecond: -0.4 },
      ],
    },
  ],
  evidence: [
    {
      id: 'ev-primary',
      label: { ja: 'プライマリの状態', en: 'Primary status' },
      detail: {
        ja: 'プライマリのデータディレクトリが存在せず、PostgreSQLは起動できません。誤削除の時刻は夜間作業の直前です。',
        en: 'The primary data directory is gone and PostgreSQL cannot start. The deletion happened just before the night work.',
      },
      kind: 'status',
      required: true,
      weight: 15,
    },
    {
      id: 'ev-replica',
      label: { ja: 'レプリカの状態', en: 'Replica status' },
      detail: {
        ja: 'レプリカは復旧作業の一環で初期化され、データが残っていません。',
        en: 'The replica was reinitialised during the recovery attempt and holds no data.',
      },
      kind: 'status',
      required: true,
      weight: 15,
    },
    {
      id: 'ev-backup',
      label: { ja: 'バックアップの実態', en: 'Backup reality' },
      detail: {
        ja: 'pg_dump のバックアップは PostgreSQL 9.2 版で、復元先の9.6では読めません。失敗通知も届いておらず、ディスクスナップショットも無効でした。',
        en: 'The pg_dump backups are from PostgreSQL 9.2 and cannot be read by the 9.6 target. Failure alerts never arrived, and disk snapshots were disabled.',
      },
      kind: 'log',
      required: true,
      weight: 20,
    },
    {
      id: 'ev-writes',
      label: { ja: '失われた書き込み', en: 'Lost writes' },
      detail: {
        ja: 'バックアップ時点から約6時間分の書き込みが失われています。該当するプロジェクトとコメントを復元する必要があります。',
        en: 'About six hours of writes since the backup are lost. Affected projects and comments need to be reconstructed.',
      },
      kind: 'report',
      required: false,
      weight: 5,
    },
  ],
  actions: [
    {
      id: 'check-primary',
      label: { ja: 'プライマリの状態を確認する', en: 'Check the primary status' },
      description: {
        ja: 'プライマリDBの起動状態とデータディレクトリを確認します。',
        en: 'Check the primary database status and data directory.',
      },
      kind: 'investigate',
      costSeconds: 25,
      reveals: ['ev-primary'],
      outcome: {
        ja: 'データディレクトリが存在せず、起動できないことを確認しました。',
        en: 'Confirmed the data directory is missing and the database cannot start.',
      },
    },
    {
      id: 'check-replica',
      label: { ja: 'レプリカの状態を確認する', en: 'Check the replica status' },
      description: {
        ja: 'レプリカにデータが残っているかを確認します。',
        en: 'Check whether the replica still holds data.',
      },
      kind: 'investigate',
      costSeconds: 25,
      reveals: ['ev-replica'],
      outcome: {
        ja: 'レプリカは初期化済みで、データが残っていないことを確認しました。',
        en: 'Confirmed the replica was reinitialised and has no data.',
      },
    },
    {
      id: 'inspect-backups',
      label: { ja: 'バックアップを検証する', en: 'Verify the backups' },
      description: {
        ja: '最新バックアップの取得時刻と、復元できるかを確認します。',
        en: 'Check when the newest backup was taken and whether it can be restored.',
      },
      kind: 'investigate',
      costSeconds: 30,
      reveals: ['ev-backup', 'ev-writes'],
      outcome: {
        ja: 'バックアップが版不一致で復元できず、失敗通知も届いていないことを確認しました。',
        en: 'Confirmed the backups cannot be restored because of a version mismatch, and failures were never alerted.',
      },
    },
    {
      id: 'stop-writes',
      label: { ja: '書き込みを止める', en: 'Stop writes' },
      description: {
        ja: '復旧中に新しい書き込みが入らないよう、書き込みを止めます。',
        en: 'Stop writes so nothing new lands during recovery.',
      },
      kind: 'mitigate',
      costSeconds: 30,
      requiresEvidence: ['ev-primary'],
      effects: [
        { target: 'health', delta: 10 },
        { target: 'error-rate', delta: -20 },
      ],
      outcome: {
        ja: '書き込みを止めて影響の拡大を防ぎました。',
        en: 'Stopped writes and prevented further impact.',
      },
    },
    {
      id: 'restore-snapshot',
      label: { ja: '別環境のスナップショットから復元する', en: 'Restore from a staging snapshot' },
      description: {
        ja: 'ステージング環境に残っていたディスクスナップショットから、プライマリを復元します。',
        en: 'Restore the primary from a disk snapshot that survived in staging.',
      },
      kind: 'mitigate',
      costSeconds: 300,
      requiresEvidence: ['ev-backup'],
      stopsFaults: ['primary-deleted'],
      effects: [
        { target: 'health', delta: 60 },
        { target: 'db-available', delta: 95 },
        { target: 'error-rate', delta: -90 },
      ],
      outcome: {
        ja: 'スナップショットから復元し、DBが応答しました。失われた書き込みは別途復元が必要です。',
        en: 'Restored from the snapshot and the database is serving. Lost writes still need reconstruction.',
      },
    },
    {
      id: 'promote-replica',
      label: { ja: 'レプリカを昇格する', en: 'Promote the replica' },
      description: {
        ja: '空のレプリカをプライマリに昇格させます。',
        en: 'Promote the empty replica to primary.',
      },
      kind: 'mitigate',
      costSeconds: 60,
      risk: 'risky',
      startsFaults: ['replica-data-loss'],
      effects: [{ target: 'health', delta: 5 }],
      outcome: {
        ja: 'レプリカを昇格しましたが空だったため、さらにデータが失われました。',
        en: 'Promoted the replica, but it was empty, so even more data was lost.',
      },
    },
    {
      id: 'notify-users',
      label: { ja: '利用者へ状況を通知する', en: 'Notify users' },
      description: {
        ja: '復旧見込みと影響範囲を利用者へ知らせます。',
        en: 'Tell users the impact and expected recovery.',
      },
      kind: 'mitigate',
      costSeconds: 15,
      effects: [{ target: 'health', delta: 2 }],
      outcome: {
        ja: '状況を通知しました。根本的な復旧には至っていません。',
        en: 'Notified users, but this does not restore the service.',
      },
    },
    {
      id: 'add-backup-monitoring',
      label: { ja: 'バックアップの検証と通知を追加する', en: 'Add backup verification and alerting' },
      description: {
        ja: 'バックアップの成功を検証し、失敗を通知する仕組みを追加します。',
        en: 'Verify backups and alert when a backup fails.',
      },
      kind: 'prevent',
      costSeconds: 30,
      requiresEvidence: ['ev-backup'],
      completesObjectives: ['obj-prevent'],
      outcome: {
        ja: 'バックアップ検証と失敗通知を追加しました。次回は静かに失敗しません。',
        en: 'Added backup verification and failure alerts so the next failure is not silent.',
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
      { id: 'primary-deleted', label: { ja: 'プライマリDBの誤削除', en: 'Accidental primary DB deletion' } },
      { id: 'replica-data-loss', label: { ja: 'レプリカのデータ消失', en: 'Replica data loss' } },
      { id: 'other', label: { ja: 'その他', en: 'Something else' } },
    ],
  },
  recovery: { target: 'db-available', comparator: 'at-least', threshold: 95, holdSeconds: 10 },
  failure: { target: 'health', comparator: 'at-most', threshold: 0, holdSeconds: 0 },
  limits: { maxSeconds: 1200, parSeconds: 720 },
  hints: [
    {
      id: 'hint-1',
      text: {
        ja: 'プライマリが戻らないなら、レプリカとバックアップの使えるかを先に確かめてください。',
        en: 'If the primary cannot return, first establish whether the replica and backups are usable.',
      },
      penalty: 3,
    },
    {
      id: 'hint-2',
      text: {
        ja: 'バックアップの取得時刻だけでなく、復元できるかを確認してください。',
        en: 'Check not only when the backup was taken but whether it can be restored.',
      },
      penalty: 4,
    },
    {
      id: 'hint-3',
      text: {
        ja: '空のレプリカを昇格すると、さらにデータを失います。',
        en: 'Promoting an empty replica loses even more data.',
      },
      penalty: 4,
    },
  ],
  scoring: { passScore: 70 },
  explanations: {
    summary: {
      ja: 'レプリケーション復旧作業中にプライマリDBのデータディレクトリを誤って削除しました。バックアップは版不一致で復元できず、レプリカも消去済みでしたが、別環境のスナップショットから復元してサービスを戻しました。',
      en: 'The primary database data directory was deleted during replication recovery. Backups could not be restored because of a version mismatch and the replica was wiped, but a staging snapshot restored service.',
    },
    rootCause: {
      ja: 'プライマリDBのデータディレクトリを誤って削除したことです。',
      en: 'The primary database data directory was removed by mistake.',
    },
    recovery: {
      ja: '書き込みを止めて影響を限定し、使えるスナップショットから復元します。失われた書き込みは別途復元します。',
      en: 'Stop writes to limit the impact and restore from a usable snapshot. Reconstruct lost writes separately.',
    },
    prevention: {
      ja: 'バックアップの復元テストと失敗通知を整備し、削除操作の手順を二重確認にします。',
      en: 'Test restores, alert on backup failures, and require a second check for destructive operations.',
    },
    mistakes: {
      ja: '空のレプリカを昇格すると、さらにデータを失います。',
      en: 'Promoting an empty replica loses even more data.',
    },
    alternatives: [
      {
        ja: '書き込みを止めてスナップショットから復元し、失われた書き込みは他の情報源から再構築する。',
        en: 'Stop writes, restore from a snapshot, and rebuild lost writes from other sources.',
      },
      {
        ja: '復旧を急がず、リストア可能なバックアップを検証してから段階的に戻す。',
        en: 'Do not rush recovery; verify a restorable backup and restore in stages.',
      },
    ],
  },
};
