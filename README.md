# Crash Museum

公開されている障害報告と架空の障害を題材に、SRE / バックエンドエンジニアとして
観測・仮説・切り分け・緩和・復旧・再発防止を体験する、無料のブラウザ学習ゲームです。
暗記型の四択ではなく、証拠を集めて意思決定する過程を扱います。1ケース5〜20分。

- 公開URL: <https://tonbiattack.github.io/crash-museum/>
- 仕様: [docs/SPEC.md](docs/SPEC.md)
- ゲーム設計方針: [docs/GAME-DESIGN.md](docs/GAME-DESIGN.md)
- ケースの追加方法: [docs/CASES.md](docs/CASES.md)

## 収録ケース

| ケース | カテゴリ | 題材 |
| --- | --- | --- |
| 接続プールの枯渇 | データベース | 架空 |
| デプロイ直後の5xx急増 | デプロイ | 架空 |
| 全サービスが消えた日 | ネットワーク | Meta（2021-10-04） |
| WAF の正規表現が全CPUを食い尽くす | リソース | Cloudflare（2019-07-02） |
| データベースを消してしまった日 | データ損失 | GitLab（2017-01-31） |

## 必要条件

- Node.js 22.12 以上
- npm 10 以上

## 起動

```powershell
npm ci
npm run dev          # http://localhost:5173
```

## スクリプト

| コマンド | 内容 |
| --- | --- |
| `npm run dev` | 開発サーバー |
| `npm run build` | 型チェック、本番ビルド、SPA 用 `404.html` の生成 |
| `npm run preview` | ビルド結果をローカル配信 |
| `npm run typecheck` | `vue-tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm test` | Vitest（unit / component） |
| `npm run test:e2e` | Playwright（build + preview を自動起動） |
| `npm run check` | typecheck → lint → unit → build |

## 構成

```text
src/
  cases/        5ケースの宣言データと fixture、registry
  engine/       シミュレーション、採点、スキーマ、fixture 実行
  components/   共通部品と play/ の画面部品
  i18n/         UI 文言（ja / en）と翻訳ランタイム
  styles/       デザイントークンと基本スタイル
  views/        博物館・プレイ・About・エディタ・履歴の画面
  editor/       JSON の取り込み・検証・エクスポート
  progress/     進捗の保存と履歴エクスポート
  lib/          小さなユーティリティ（ダウンロード等）
  router.ts     ルート定義（history モード）
tests/          Vitest（スキーマ、シミュレーション、採点、i18n、進捗、fixture、seed生成、入出力）
e2e/            Playwright（smoke、play、progress、locale、random、editor）
docs/           仕様・設計・ケース追加ガイド
```

UI・エンジン・ケースデータ・翻訳は分離しています。ケースは宣言的データとして
`parseCase` で検証し、同じデータからシミュレーションと採点を行います。

## ケースの追加

1. `src/cases/<case-id>.ts` に `CaseDefinitionInput` を書く（既存ケースをコピーするのが最短）。
2. `src/cases/index.ts` の `caseRegistry` に `parseCase(...)` を追加する。
3. `src/cases/fixtures.ts` に「意図した解き方・別解・典型的な失敗」の3本を追加する。
4. `npx vitest run tests/engine.schema.test.ts tests/repo.fixtures.test.ts` を通す。

診断候補の id は `faults` の id か `other` でなければならない、効果のクランプとドリフトの
挙動など、実装上の注意は [docs/CASES.md](docs/CASES.md) にまとめています。

## チャレンジ（seed から生成するケース）

固定5ケースに加えて、seed から決定的に生成するケースがあります。

- 博物館の「チャレンジ」から、デイリー（今日の日付が seed）、ランダム、seed 指定で開始できます。
- 同じ seed は常に同じケース（名前・数値・コスト・難易度を含む）になります。
- `random-<seed>` という id をそのまま URL に使うため、共有 URL を開けば同じケースを再現できます。
- 生成テンプレートは接続プール枯渇の1種類で、意図した解き方（証拠3件 → 診断 → プール上限 → バッチ停止）が
  常に成立することを 120 seed のプロパティテストで検証しています。

実装は `src/cases/random.ts`、解決は `resolveCase`（`src/cases/index.ts`）です。

## ケースエディタと学習履歴

- `/editor`: ケース定義を JSON として貼り付け・読み込み・検証し、その場で試遊できます。
  外部コードは実行せず、100,000 バイトを超える入力やスキーマ違反はインラインで拒否します。
  試遊用ケースは `sessionStorage` にだけ置き、学習履歴には記録しません。
- `/history`: ケースごとの挑戦回数・最高点・最終点・クリア状況を一覧し、CSV / JSON で書き出せます。
  エクスポートは localStorage の進捗だけを対象にし、個人情報を含みません。

## 品質保証

CI（`.github/workflows/ci.yml`）が次を実行します。

- `vue-tsc` による型チェックと ESLint
- ケース定義のスキーマ検証（`tests/engine.schema.test.ts`）
- 全ケース × 全 fixture の解決可能性・失敗経路・スコア検証（`tests/repo.fixtures.test.ts`）
- シミュレーションの再現性（seed）、採点、進捗保存、日英キー整合のテスト
- seed 生成ケースの再現性・解決可能性（120 seed）、ケース JSON の取り込み拒否・往復変換、履歴 CSV/JSON
- Playwright による開始 → 調査 → 診断 → 緩和 → 結果 → 再挑戦、
  日英それぞれの全5ケース完走、モバイル幅、直リンク、seed/デイリー、エディタ試遊、履歴エクスポート

## 公開

`main` への push で `.github/workflows/deploy.yml` が GitHub Pages へ配信します。
Pages は「GitHub Actions」をソースにして有効化済みです。

GitHub Pages では `VITE_BASE_PATH=/crash-museum/` を付けてビルドします。
ローカルと CI は `/` です。ルーターは history モードで、ビルド時に `dist/index.html` を
`dist/404.html` に複製して直リンク・再読み込みに対応します。

## 制約

- サーバー、ログイン、課金、LLM 呼び出しはありません。静的ファイルだけで動きます。
- 実行時に外部通信しません。ログ・メトリクス・構成図はすべて教材用の合成データです。
- 進捗と言語設定は `localStorage` にだけ保存します。アカウント間で同期しません。
- エディタが扱うのは JSON のみで、任意コードの実行・外部送信は行いません。
- 実在の障害は公式のポストモーテム / エンジニアリングブログの範囲で再構成し、
  出典・発生日・確認日・脚色した範囲をケース内に明記します。
- キーボード操作、フォーカス表示、色だけに依存しない表示、`prefers-reduced-motion`、
  モバイル幅に対応します。

## データと出典の方針

- 実在の障害は公式のポストモーテムまたは公式エンジニアリングブログを確認して採用します。
  発生日、出典 URL、確認日、教材用に脚色した範囲をケース内に明記します。
- 確認できない場合は架空ケースとして公開します。企業名・数値・原因を創作しません。
- 原文の転載は必要最小限にとどめ、ロゴや画像は使用しません。

## 依存関係と選定理由

| 依存 | 用途 | 理由 |
| --- | --- | --- |
| vue / vue-router | UI と画面遷移 | 仕様で指定。静的配信で完結する |
| zod | ケース定義のスキーマ検証 | 型と実行時検証を同じ定義から得る。外部入力の取り込みにも使う |
| vite / @vitejs/plugin-vue | 開発・ビルド | 仕様で指定。base path と静的出力が容易 |
| vitest / @vue/test-utils / jsdom | unit・component テスト | Vite と設定を共有できる |
| @playwright/test | E2E | 実ブラウザで開始→調査→復旧→結果→再挑戦を検証する |
| eslint / typescript-eslint / eslint-plugin-vue | 静的検査 | 型では拾えない Vue 固有の誤りを検出する |

状態管理ライブラリ、CSS フレームワーク、チャートライブラリ、i18n ライブラリは
MVP では導入していません。状態は Vue の reactivity と純粋 reducer で足り、
グラフは SVG、翻訳は型付き辞書で十分な規模です。

## ライセンス

[MIT](LICENSE)
