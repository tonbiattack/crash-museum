# Crash Museum

公開されている障害報告と架空の障害を題材に、SRE / バックエンドエンジニアとして
観測・仮説・切り分け・緩和・復旧・再発防止を体験する、無料のブラウザ学習ゲームです。
暗記型の四択ではなく、証拠を集めて意思決定する過程を扱います。1ケース5〜15分。

- 仕様: [docs/SPEC.md](docs/SPEC.md)
- ゲーム設計方針: [docs/GAME-DESIGN.md](docs/GAME-DESIGN.md)
- 公開URL: `https://tonbiattack.github.io/crash-museum/`（Issue #10 で有効化）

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
  components/   画面部品（ヘッダー、言語切替など）
  i18n/         UI 文言（ja / en）と翻訳ランタイム
  styles/       デザイントークンと基本スタイル
  views/        ルーティング先の画面
  router.ts     ルート定義（history モード）
tests/          Vitest
e2e/            Playwright
docs/           仕様・設計・ケース出典
```

ケースデータとシミュレーションエンジンは Issue #2 以降で `src/game/` に追加します。
UI・エンジン・ケースデータ・翻訳は分離し、ケースは宣言的データとして検証します。

## base path と公開

GitHub Pages では `VITE_BASE_PATH=/crash-museum/` を付けてビルドします。
ローカルと CI は `/` です。ルーターは history モードで、ビルド時に `dist/index.html` を
`dist/404.html` に複製して直リンク・再読み込みに対応します。

`.github/workflows/ci.yml` が型チェック、lint、unit、build、E2E を実行します。
`.github/workflows/deploy.yml` は現在手動実行のみで、Issue #10 で `main` push に接続します。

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

## ケースの追加

ケースは `src/game/cases/` に TypeScript の宣言データとして置き、スキーマ検証と
解決可能性テストを通します。具体的な手順と出典の記載方法は、ケース基盤の実装
（Issue #2 / #5）に合わせてこの README と `docs/CASES.md` を更新します。

## データと出典の方針

- ログ・メトリクス・構成図はすべて教材用の合成データです。画面上でもその旨を示します。
- 実在の障害は公式のポストモーテムまたは公式エンジニアリングブログを確認して採用します。
  発生日、出典 URL、確認日、教材用に脚色した範囲をケース内に明記します。
- 確認できない場合は架空ケースとして公開します。企業名・数値・原因を創作しません。
- 原文の転載は必要最小限にとどめ、ロゴや画像は使用しません。

## ライセンス

[MIT](LICENSE)
