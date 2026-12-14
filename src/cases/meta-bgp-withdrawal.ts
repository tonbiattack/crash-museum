import type { CaseDefinitionInput } from '@/engine/types';

/**
 * Real incident: Meta, 4 October 2021. A backbone capacity audit command
 * withdrew every backbone link. The DNS servers had been designed to withdraw
 * their BGP advertisements when they lost contact with the data centres, so
 * authoritative DNS became unreachable. Normal network access and the internal
 * tools were both gone, and recovery required physical access on site.
 * https://engineering.fb.com/2021/10/05/networking-traffic/outage-details/
 */
export const metaBgpWithdrawalDefinition: CaseDefinitionInput = {
  id: 'meta-bgp-withdrawal',
  version: 1,
  title: { ja: '全サービスが消えた日', en: 'The day every service disappeared' },
  subtitle: {
    ja: 'バックボーンの経路撤回でDNSまで落ちる',
    en: 'A backbone withdrawal takes DNS down with it',
  },
  category: 'network',
  difficulty: 3,
  estimatedMinutes: 15,
  sourceType: 'real',
  sources: [
    {
      label: { ja: 'Meta Engineering「More details about the October 4 outage」', en: 'Meta Engineering, "More details about the October 4 outage"' },
      url: 'https://engineering.fb.com/2021/10/05/networking-traffic/outage-details/',
      kind: 'postmortem',
      incidentAt: '2021-10-04',
      publishedAt: '2021-10-05',
      confirmedAt: '2026-12-14',
      note: {
        ja: 'インシデントの経過・原因・復旧手段は公式記事に基づきます。校内用に、監視ツール・作業時間・採点用の数値は教材として作り直しています。',
        en: 'The timeline, cause, and recovery approach follow the official post. Monitoring tools, timings, and scoring numbers are rebuilt for teaching.',
      },
    },
  ],
  briefing: {
    ja: '月曜の昼、外部から全サービスに到達できなくなりました。監視も内部ツールも応答せず、エンジニアは通常の手段で状況を確認できません。限られた情報から原因を特定し、サービスを復旧させてください。',
    en: 'On Monday afternoon every service became unreachable from outside. Monitoring and internal tools are also down, so engineers cannot inspect the incident through normal means. Work from limited evidence, find the cause, and restore service.',
  },
  seed: 20211004,
  topology: {
    nodes: [
      { id: 'client', label: { ja: '利用者', en: 'User' }, kind: 'client' },
      { id: 'dns', label: { ja: '権威DNS', en: 'Authoritative DNS' }, kind: 'dns' },
      { id: 'backbone', label: { ja: 'バックボーン', en: 'Backbone' }, kind: 'edge' },
      { id: 'dc', label: { ja: 'データセンター', en: 'Data centre' }, kind: 'app' },
      { id: 'tools', label: { ja: '内部監視ツール', en: 'Internal tools' }, kind: 'app' },
    ],
    edges: [
      { from: 'client', to: 'dns', kind: 'request' },
      { from: 'dns', to: 'dc', kind: 'data' },
      { from: 'backbone', to: 'dc', kind: 'data' },
      { from: 'tools', to: 'dns', kind: 'dependency' },
    ],
  },
  metrics: [
    {
      id: 'dns-success',
      label: { ja: 'DNS 解決成功率', en: 'DNS resolution success' },
      unit: 'percent',
      min: 0,
      max: 100,
      higherIsBetter: true,
    },
    {
      id: 'error-rate',
      label: { ja: '全サービス エラー率', en: 'All-service error rate' },
      unit: 'percent',
      min: 0,
      max: 100,
      higherIsBetter: false,
    },
    {
      id: 'routes',
      label: { ja: '広告中の経路数', en: 'Advertised routes' },
      unit: 'count',
      min: 0,
      max: 1000,
      higherIsBetter: true,
    },
  ],
  initialState: {
    metrics: { 'dns-success': 3, 'error-rate': 98, routes: 0 },
    health: 40,
    activeFaults: ['bgp-withdrawal'],
  },
  faults: [
    {
      id: 'bgp-withdrawal',
      label: { ja: 'バックボーン経路の撤回', en: 'Backbone routes withdrawn' },
      description: {
        ja: '容量監査コマンドが全バックボーン接続を停止しました。監査ツールの不具合で自動復旧も効かず、DNS はデータセンターと通信できないため広告を撤回しています。',
        en: 'A capacity audit command disabled every backbone link. A bug in the audit tool blocked the automatic restore, and DNS withdrew its advertisements because it cannot reach the data centres.',
      },
      targetNode: 'backbone',
      severity: 'high',
      rootCause: true,
      initial: true,
      effects: [
        { target: 'health', deltaPerSecond: -0.08 },
        { target: 'error-rate', deltaPerSecond: 0.05 },
      ],
    },
    {
      id: 'dns-thrash',
      label: { ja: 'DNS の再起動連鎖', en: 'DNS restart cascade' },
      description: {
        ja: '経路が無いまま DNS を再起動すると、名前解決の失敗が増えて復旧が遠のきます。',
        en: 'Restarting DNS without routes makes name resolution fail more and delays recovery.',
      },
      targetNode: 'dns',
      severity: 'high',
      initial: false,
      effects: [
        { target: 'health', deltaPerSecond: -0.4 },
        { target: 'dns-success', deltaPerSecond: -0.3 },
      ],
    },
  ],
  evidence: [
    {
      id: 'ev-bgp',
      label: { ja: '外部のルート監視', en: 'External route monitor' },
      detail: {
        ja: '社外のルート監視から、Meta の全プレフィックスが同時に撤回されたことが見えます。経路数は0です。',
        en: 'An external route monitor shows every Meta prefix withdrawn at once. The route count is zero.',
      },
      kind: 'status',
      required: true,
      weight: 15,
    },
    {
      id: 'ev-dns',
      label: { ja: 'DNS の稼働状態', en: 'DNS health' },
      detail: {
        ja: '権威DNSのプロセスは動いていますが、データセンターへ到達できず、名前解決に失敗しています。',
        en: 'The authoritative DNS processes are running but cannot reach the data centres, so resolution fails.',
      },
      kind: 'metric',
      required: true,
      weight: 15,
    },
    {
      id: 'ev-oob',
      label: { ja: '現地作業の必要', en: 'On-site access required' },
      detail: {
        ja: '通常のネットワークも内部ツールも使えません。データセンターへの物理アクセスと、帯域外の連絡手段が必要です。',
        en: 'Neither normal networking nor internal tools work. Physical access to the data centres and out-of-band communication are required.',
      },
      kind: 'report',
      required: true,
      weight: 15,
    },
    {
      id: 'ev-traffic',
      label: { ja: '外部トラフィック', en: 'External traffic' },
      detail: {
        ja: '外部からのトラフィックは平常時の水準で、急増や攻撃の兆候はありません。',
        en: 'Inbound traffic is at normal levels with no sign of a spike or attack.',
      },
      kind: 'metric',
      required: false,
      weight: 5,
    },
  ],
  actions: [
    {
      id: 'check-looking-glass',
      label: { ja: '外部のルート監視を見る', en: 'Check an external looking glass' },
      description: {
        ja: '社外の監視点から、経路が広告されているかを確認します。',
        en: 'Check from outside whether the prefixes are still advertised.',
      },
      kind: 'investigate',
      costSeconds: 30,
      reveals: ['ev-bgp'],
      outcome: {
        ja: '全プレフィックスが同時に撤回されていることを確認しました。',
        en: 'Confirmed that every prefix was withdrawn at once.',
      },
    },
    {
      id: 'query-dns',
      label: { ja: 'DNS の状態を調べる', en: 'Inspect DNS health' },
      description: {
        ja: '権威DNSが動いているか、データセンターへ到達できるかを確認します。',
        en: 'Check whether authoritative DNS is running and can reach the data centres.',
      },
      kind: 'investigate',
      costSeconds: 25,
      requiresEvidence: ['ev-bgp'],
      reveals: ['ev-dns'],
      outcome: {
        ja: 'DNS プロセスは生きていますが、データセンターへ到達できていません。',
        en: 'DNS processes are alive but cannot reach the data centres.',
      },
    },
    {
      id: 'use-oob',
      label: { ja: '帯域外の連絡手段を確保する', en: 'Set up out-of-band access' },
      description: {
        ja: '通常のネットワークに依存しない連絡手段と、現地作業の体制を確認します。',
        en: 'Establish communication and on-site access that do not depend on the normal network.',
      },
      kind: 'investigate',
      costSeconds: 35,
      reveals: ['ev-oob'],
      outcome: {
        ja: '現地に入れる人員と、帯域外の連絡手段を確保しました。',
        en: 'Secured staff who can reach the site and out-of-band communication.',
      },
    },
    {
      id: 'check-traffic',
      label: { ja: '外部トラフィックを見る', en: 'Check external traffic' },
      description: {
        ja: '急増や攻撃が原因かを確認します。',
        en: 'Rule out a traffic spike or attack as the cause.',
      },
      kind: 'investigate',
      costSeconds: 15,
      reveals: ['ev-traffic'],
      outcome: {
        ja: 'トラフィックは平常どおりでした。原因ではなさそうです。',
        en: 'Traffic is normal, so it is not the cause.',
      },
    },
    {
      id: 'restore-routes',
      label: { ja: 'バックボーン経路を復旧する', en: 'Restore the backbone routes' },
      description: {
        ja: '撤回された経路を戻し、DNS がデータセンターへ到達できるようにします。',
        en: 'Restore the withdrawn routes so DNS can reach the data centres.',
      },
      kind: 'mitigate',
      costSeconds: 90,
      requiresEvidence: ['ev-bgp'],
      stopsFaults: ['bgp-withdrawal'],
      effects: [
        { target: 'health', delta: 45 },
        { target: 'dns-success', delta: 95 },
        { target: 'error-rate', delta: -90 },
        { target: 'routes', delta: 950 },
      ],
      outcome: {
        ja: '経路を戻し、DNS 解決と外部からの到達性が回復しました。',
        en: 'Restored the routes, and DNS resolution and external reachability recovered.',
      },
    },
    {
      id: 'onsite-restore',
      label: { ja: '現地で経路を復旧する', en: 'Restore routes on site' },
      description: {
        ja: '現地に入り、帯域外の手順で経路を戻します。時間はかかりますが確実です。',
        en: 'Send engineers on site and restore routes through the out-of-band procedure. Slower but reliable.',
      },
      kind: 'mitigate',
      costSeconds: 150,
      requiresEvidence: ['ev-oob'],
      stopsFaults: ['bgp-withdrawal'],
      effects: [
        { target: 'health', delta: 40 },
        { target: 'dns-success', delta: 92 },
        { target: 'error-rate', delta: -88 },
        { target: 'routes', delta: 900 },
      ],
      outcome: {
        ja: '現地作業で経路を戻し、サービスが回復しました。',
        en: 'Restored the routes on site and the service recovered.',
      },
    },
    {
      id: 'restart-dns',
      label: { ja: 'DNS を再起動する', en: 'Restart DNS' },
      description: {
        ja: '名前解決を取り戻すために DNS を再起動します。',
        en: 'Restart DNS to restore name resolution.',
      },
      kind: 'mitigate',
      costSeconds: 40,
      risk: 'risky',
      startsFaults: ['dns-thrash'],
      outcome: {
        ja: '再起動しましたが経路が無いため、名前解決の失敗が増えました。',
        en: 'Restarted, but without routes name resolution fails even more.',
      },
    },
    {
      id: 'drill',
      label: { ja: '帯域外手順の訓練を予定する', en: 'Schedule an out-of-band drill' },
      description: {
        ja: 'ネットワークに依存しない復旧手順を定期的に訓練します。',
        en: 'Practise the network-independent recovery procedure regularly.',
      },
      kind: 'prevent',
      costSeconds: 30,
      requiresEvidence: ['ev-oob'],
      completesObjectives: ['obj-prevent'],
      outcome: {
        ja: '帯域外手順の訓練を予定しました。次回はより早く動けます。',
        en: 'Scheduled an out-of-band drill so the next response is faster.',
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
      { id: 'bgp-withdrawal', label: { ja: 'バックボーン経路の撤回', en: 'Backbone route withdrawal' } },
      { id: 'dns-thrash', label: { ja: 'DNS の再起動連鎖', en: 'DNS restart cascade' } },
      { id: 'other', label: { ja: 'その他', en: 'Something else' } },
    ],
  },
  recovery: { target: 'dns-success', comparator: 'at-least', threshold: 95, holdSeconds: 10 },
  failure: { target: 'health', comparator: 'at-most', threshold: 0, holdSeconds: 0 },
  limits: { maxSeconds: 900, parSeconds: 480 },
  hints: [
    {
      id: 'hint-1',
      text: {
        ja: '通常の監視が使えないとき、外部から何が見えるかを確認してください。',
        en: 'When normal monitoring is unavailable, check what is visible from outside.',
      },
      penalty: 3,
    },
    {
      id: 'hint-2',
      text: {
        ja: 'DNS のプロセスが生きているのに解決できないなら、到達性を疑ってください。',
        en: 'If DNS processes are alive but resolution fails, suspect reachability.',
      },
      penalty: 4,
    },
    {
      id: 'hint-3',
      text: {
        ja: '経路が戻るまで DNS を再起動しても改善しません。',
        en: 'Restarting DNS before the routes return will not help.',
      },
      penalty: 4,
    },
  ],
  scoring: { passScore: 70 },
  explanations: {
    summary: {
      ja: '容量監査コマンドがバックボーン接続を停止し、DNS がデータセンターへ到達できなくなって広告を撤回しました。外部のルート監視で経路の消失を確認し、現地作業を含む手順で経路を戻して復旧しました。',
      en: 'A capacity audit command disabled the backbone links, and DNS withdrew its advertisements because it could not reach the data centres. An external route monitor showed the withdrawal, and routes were restored, including on-site work.',
    },
    rootCause: {
      ja: '監査コマンドが全バックボーン接続を停止し、監査ツールの不具合で自動復旧が効かなかったことです。',
      en: 'The audit command disabled every backbone link, and a bug in the audit tool blocked the automatic restore.',
    },
    recovery: {
      ja: '経路を戻して DNS の到達性を回復させます。内部ツールが使えないため、現地作業と帯域外の連絡手段が必要です。',
      en: 'Restore the routes so DNS can reach the data centres. With internal tools down, on-site work and out-of-band communication are required.',
    },
    prevention: {
      ja: 'ネットワークに依存しない復旧手順を整備し、定期的に訓練します。',
      en: 'Maintain and regularly drill a recovery procedure that does not depend on the network.',
    },
    mistakes: {
      ja: '経路が無いまま DNS を再起動すると、名前解決の失敗が増えて復旧が遅れます。',
      en: 'Restarting DNS without routes increases resolution failures and delays recovery.',
    },
    alternatives: [
      {
        ja: '外部のルート監視で経路消失を確認し、現地作業で経路を戻す。',
        en: 'Confirm the withdrawal from an external route monitor and restore routes on site.',
      },
      {
        ja: '帯域外の連絡手段を先に確保し、現地の担当者に経路復旧を依頼する。',
        en: 'Secure out-of-band communication first and ask on-site staff to restore the routes.',
      },
    ],
  },
};
