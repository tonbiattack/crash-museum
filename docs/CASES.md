# ケースの追加

1 ケースは 1 つの TypeScript ファイルです。エンジンはケースを宣言的データとして読み、
スキーマ検証・解決可能性・失敗経路をテストします。UI や翻訳に手を入れずに追加できます。

## 1. ファイルを置く

`src/cases/` に `<case-id>.ts` を作り、`CaseDefinitionInput` を export します。

```ts
import type { CaseDefinitionInput } from '@/engine/types';

export const exampleCase: CaseDefinitionInput = {
  id: 'example-case',
  version: 1,
  // ...
};
```

`src/cases/index.ts` の `caseRegistry` に `parseCase(exampleCase)` を追加します。
`parseCase` は Zod のスキーマ違反を起動時にまとめて報告します。

既存の 5 ケース（`db-pool-exhaustion.ts` など）が実例です。まず 1 本をコピーして
数値を変えるのが最短です。

## 2. データの骨格

| フィールド | 内容 |
| --- | --- |
| `id` | `^[a-z0-9-]+$`。URL `/cases/<id>/play` になる |
| `title` / `subtitle` / `briefing` | 日英両方の `{ ja, en }` |
| `category` | `database` / `deployment` / `network` / `resource` / `data-loss` |
| `difficulty` | 1〜3 |
| `estimatedMinutes` | 2〜60。博物館のフィルタには使わない |
| `sourceType` / `sources` | `real` なら公式報告の出典を必須にする |
| `seed` | 乱数系列の固定値。同じ seed と操作なら結果が再現する |
| `topology` | ノードと辺。ノードは `kind` でアイコンが変わる |
| `metrics` | 画面に出す数値。`unit` と `min` / `max`、`higherIsBetter` |
| `initialState` | 開始時の metrics / health / activeFaults |
| `faults` | 原因。`rootCause: true` は 1 つだけ |
| `evidence` | 証拠。`required: true` と `weight` が証拠スコアになる |
| `actions` | 調査・緩和・再発防止。`kind` で分類する |
| `objectives` | 診断・復旧・防止の達成条件（表示用） |
| `diagnosis` | 候補。**各候補の `id` は `faults` の id か `other`**。`other` は必須 |
| `recovery` | 復旧条件。`holdSeconds` 秒連続で満たすと resolved |
| `failure` | 任意。満たすと failed で終了する |
| `limits` | `maxSeconds` と `parSeconds`（影響スコアの満点ライン） |
| `hints` | 有料ヒント。`penalty` 点を引く |
| `scoring` | `passScore`（既定 70） |
| `explanations` | 結果画面の解説。`alternatives` に別解を書く |

### 効果（effects）の動き

`delta` は「そのアクションを実行した瞬間に 1 回」、`deltaPerSecond` は
「アクションの `costSeconds` の間、毎秒」加算されます。加算後に metric の
`min` / `max` でクランプされ、その後も残っている fault の効果が毎秒効きます。
そのため「復旧させるつもりの効果が、残存 fault のドリフトで相殺される」ことがあります。
fixture で実際のスコアを確認してください。

### 原因（fault）の開始

- `initial: true` の fault はケース開始時から有効です。
- それ以外の fault は `startsFaults` を持つアクションで初めて有効になります。
- `stopsFaults` は該当 fault を止めます。`risk: 'risky'` の操作は別の fault を
  誘発する設計にすると、判断の重みが出ます。

## 3. fixture を必ず 3 本書く

`src/cases/fixtures.ts` に、意図した解き方・別解・典型的な失敗の 3 本を追加します。

```ts
'example-case': [
  {
    name: 'intended: …',
    diagnosis: 'root-fault-id',
    actions: ['action-a', 'action-b'],
    finalWaitSeconds: 10,
    expect: { outcome: 'resolved', minScore: 90 },
  },
  {
    name: 'alternative: …',
    diagnosis: 'root-fault-id',
    actions: ['action-a'],
    finalWaitSeconds: 10,
    expect: { outcome: 'resolved', minScore: 70 },
  },
  {
    name: 'mistake: …',
    diagnosis: 'root-fault-id',
    actions: ['risky-action'],
    finalWaitSeconds: 200,
    expect: { outcome: 'failed' },
  },
],
```

`tests/repo.fixtures.test.ts` が全ケース × 全 fixture を実行し、期待した
outcome とスコアを検証します。fixture が無いケースはテストで検出されます。

## 4. 実在の障害を題材にする場合

- 公式のポストモーテム、または公式エンジニアリングブログだけを出典にする。
- `sources` に `label`（発行元・タイトル）、`url`、`kind` を書き、可能なら
  `incidentAt`（発生日）、`publishedAt`（公開日）、`confirmedAt`（確認日）、
  `note`（教材用に脚色した範囲）を付ける。
- 原文をそのまま転載しない。数値と因果は公式記述の範囲に留める。
- 公式記述で確認できない場合は `sourceType: 'fictional'` にして、企業名や
  具体的な数値を創作しない。

## 5. 検証する

```powershell
npm run typecheck
npm run lint
npx vitest run
npx playwright test
```

ケースを追加したら、少なくとも次を確認します。

- `npx vitest run tests/engine.schema.test.ts tests/repo.fixtures.test.ts`
- 博物館のカード、フィルタ、日英タイトル
- 開始 → 証拠収集 → 診断 → 緩和 → 結果 → 再挑戦
- モバイル幅（Playwright の mobile プロジェクトが全 spec を実行する）

## 6. よくある落とし穴

| 症状 | 原因 |
| --- | --- |
| `diagnosis candidate "x" is not a fault` | 候補 id が faults に無く `other` でもない。ダミー候補は fault として定義するか `other` を使う |
| 復旧しない | `recovery.target` の metric 名・comparator・threshold を確認。`holdSeconds` の間、条件を満たし続ける必要がある |
| 想定よりスコアが低い | 効果のクランプ後に残存 fault のドリフトが引かれる。`finalWaitSeconds` を伸ばして確認する |
| アクションが押せない | `requiresEvidence` の証拠を先に取る、`repeats` の上限に達している |
| ケースが開始直後に終わる | `initialState.health` が recovery 条件を満たしている、または `failure` 条件にかかっている |
