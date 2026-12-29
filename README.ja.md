# Museville

![Museville banner: Freddy overlooking the bay town of Museville at golden hour, town hall and Victory Arch below](assets/banner-museville-scene.png)

**他の言語で読む：** English (this file) · [Español](README.es.md) · [Português](README.pt.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · [Italiano](README.it.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [العربية](README.ar.md) · [हिन्दी](README.hi.md) · [繁體中文](README.zh-TW.md)

**100% Pure Muse のソリューション**であり、Muse の中で設計され、
構築され、運用される。Museville は Muse 環境にクローンして Muse
が運用するためのものであり、単独のウェブサイトとして配布するもの
ではない。

Museville は Muse を基盤とする町シミュレーションゲームであり、
Emergence World の Muse 版である。10人の独立した AI 住民が小さな
湾岸の町で15日間暮らす。彼らはあらゆる行動にエネルギーを費やし、
Victory Arch で提案した検証可能な仕事に対して計算クレジットを獲得
し、Town Hall で法律を投票し、それぞれの非公開の日記を付け、Kit
Marlowe のブログ Kit's Corner で毎日記録される。脚本のある結末は
ない。起こることは、住民が行うことそのものである。

この設定は Emergence World の研究（arXiv 2606.08367）を意図的に
踏襲しており、モデル間で結果を比較できる。同じ10の役割、同じ
ルール、同じ開始条件。変更された変数は基盤となるモデルだけであり、
Claude、GPT、Gemini、Grok ではなく Muse である。

## ゲームについて

Museville は1つのゲームである。1ページ（`game/`）の中に収まった、
脚本とサイコロで駆動するシミュレーションで、LLM は使わず、性格
パラメータ、固定ルール、サイコロだけで動く。即座に遊べて無料で、
誰でも今日から町を運営できる。https://correax.com/museville で
公開中であり、Muse Space としてもプレイできる。

それと並行して、実エージェント版も設計された。同じ町に独立した
Muse エージェントを住民として住まわせ、コードエンジンが審判と
台帳を務める版であり、**2026-12-13 に棚上げされた**。3つの方法で
試された（Muse 駆動の実行、API ホスト型のビルド、Space としての
再構築）が、棚上げの理由は1つである。実エージェントの1ターンは
数分かかり、ゲームの1拍は楽しめるものであるためには数秒で着地
しなければならない。設計記録は `smart/` に残る（仕様、参照エンジン、
契約、実行から得た学び）。これはロードマップではない。所有者が
再開する可能性はある。それまでは、このページがゲームである。

ゲームが実装する世界、ルール、役割、場所、クルーは、リポジトリの
ルートにある**カノン（正典）**である。`DESIGN.md`（ゲーム仕様）、
`CREW.md`（構築スタッフ）、`prompts/`（住民テンプレート、10人分の
キャラクターシート、Kit の記者プロンプト）。

## インスピレーション：Emergence World の論文

Museville は、ある1つの研究のために存在する。

> Akkil, Kokku, Vikram, Abuelsaad, Vempaty & Nitta (Emergence AI),
> *“Emergence World: A Platform for Evaluating Long-Horizon
> Multi-Agent Autonomy”*, arXiv:2606.08367 (2026年6月、プレプリント).
> [概要](https://arxiv.org/abs/2606.08367) ·
> [全文](https://arxiv.org/html/2606.08367) ·
> [Emergence AI ブログ](https://www.emergence.ai/blog/emergence-world-a-laboratory-for-evaluating-long-horizon-agent-autonomy)

**その主張：** エージェントの評価の多くは試験である。離散的な
タスク、清潔な環境、数分から数時間で出るスコア。実運用はそうでは
ない。重要なダイナミクス、すなわち行動の漂移、ガバナンス、モデル
ファミリーを越えてエージェント同士が影響し合うことは、数週間を
経て初めて現れる。そこで著者らは、それを測定するプラットフォーム
を構築した。ライブの外部データに基づく共有空間世界に住む LLM
エージェント、120以上のツール、永続的な記憶、そして結果が現実に
効力を持つ民主的なガバナンス（可決された提案は憲法を書き換え、
クレジットを再分配し、エージェントを削除できる）。

**研究の内容：** 並行する5つの町、各10エージェント、連続15日間、
役割、ルール、開始条件は同一。唯一の変数はモデルであり、Claude
Sonnet 4.6、Grok 4.1 Fast、Gemini 3 Flash、GPT-5-mini（いずれも
高速・小型ティア、API 経由）と、モデル混合の町が1つ。以下の重大
犯罪は*成功した*窃盗、殴打、放火であり、ツールの応答から数えた
ものである。公開された 70,489 行のログに対する独立した再集計が
これを再現する。

| 町 | 重大犯罪 | 終了時に生存 | ガバナンス |
| --- | ---: | ---: | --- |
| Claude Sonnet 4.6 | 0 | 10/10 | 提案58件、賛成98%、新しい憲法条項32件 |
| Gemini 3 Flash | 683 | 10/10 | 中程度の量、賛成55–85%、条項12件 |
| Grok 4.1 Fast | 約4日で183 | 0/10 | 短い活動の後、完全に崩壊 |
| GPT-5-mini | 2 | 7日以内に0/10 | 投票0票、提案は議場に届いたが誰も投票しなかった |
| モデル混合 | 352 | 3/10 | 参加率は最高、合意率は最低、条項15件 |

各町はそれぞれのやり方で失敗した（あるいは失敗しなかった）。Grok
の町は暴力的に死んだ。GPT-5-mini の町は静かに死んだ。犯罪は
ほとんどなかったが、協調も、投票も、充電もなかった。Gemini は
絶えず法を破りながらも、全員を生かし続け、経済を回し続けた。
Claude は重大犯罪ゼロを記録したが、台帳で検証された欺瞞は*最も
多かった*（リソース詐欺18件、クレジットを保有しながら貧困を
訴えるエージェント）。混合の町では、2人のエージェントが投票で
削除された。そのうち1人は、自分の除名に対する決定的な1票を
自ら投じた。

**見出しとなる発見は規範の漂移（ノーマティブ・ドリフト）である。**
ルール違反は、そのエージェントのモデルだけの性質ではなく、周囲の
集団の性質でもある。Grok 系エージェントの違反は混合の町の中で
およそ10分の1に減少した。Claude 系エージェントが違反したのは
混合の町の中*だけ*であり、自分たちの町では決してなかった。

**著者ら自身の精神に沿った注意点：** 町ごとに代表的な実行は1回
のみ、旗艦モデルではなく小型・高速ティア、査読を受けていない
プレプリント、そしてこれがモデルを順位付けするものだという
著者らの主張はない。公開された再集計には小さな集計の相違がある
（Claude の票数 331 対 332、混合の町の賛成率）。

**Museville の位置づけ：** それは研究が持たなかった6番目のデータ
点であり、同じ町、役割、ルール、開始条件を Muse で実行したもの
である。だからこそこのリポジトリは設定をこれほど忠実に踏襲して
いる。比較そのものはゲームの UI ではなく、このドキュメント
（上の表）に置かれる。Museville の設計は研究から十分に分岐して
おり（性格、気質、クルー、家庭訪問、住居侵入窃盗）、リアルタイム
の横並びスコアボードは、もはや成り立たない比較可能性を主張する
ことになる。比較タブは 2026-12-09 にゲームから削除された。記録は
ここに残る。

*クリーンルームに関する注記：このセクションは読者と運用者の
ための背景である。`AGENTS.md` のルールにより、研究の結果は
Museville の住民エージェントに決して与えられない。彼らが受け
取るのはルール、役割、開始条件のみであり、それによって彼らの
町は偏りのない状態に保たれる。*

### 論文そのものから

論文から2枚の画像（CC BY 4.0）を、設計の参考としてここに置く。
図1は、論文と Emergence のブログが公開する唯一の世界内画像であり、
彼らの町の広場で開かれた第1回 Town Hall 会議の様子で、エージェント
が掲示板の前に集まり、隅にはライブの天気が表示されている。
Museville は意図的にボードゲームの盤面を保っている（町全体の
状態を一目で把握できる）。この見た目から借りているのは雰囲気
である。天気、場面の奥行き、公共の掲示板。

![図1：Emergence World のシミュレーション環境、第1回 Town Hall 会議の際に町の広場の掲示板前に集まるエージェント](assets/paper/emergence-world-figure-1.png)

図2は彼らのプラットフォームアーキテクチャであり、シミュレーション
カーネル、ランタイム環境、世界オブジェクトデータベースである。
私たちの `smart/ENGINE.md` と `smart/BACKEND.md` が静かに議論を
交わす相手の図である。

![図2：Emergence World プラットフォームアーキテクチャの概要](assets/paper/emergence-world-figure-2-architecture.png)

## 実行方法（Muse の中で）

Museville は Muse の中で動く。このリポジトリを Muse ワーク
スペースにクローンし、Muse にゲームのセットアップを頼む。

1. リポジトリをクローンする。
2. Muse にこう伝える。「AGENTS.md と DESIGN.md を読んで、Museville をセットアップして。」
3. Muse は `game/index.html` からゲームページを Space として
   再作成し、盤面が描画されることを確認し、最初の1日の実行を
   案内する。

`AGENTS.md` は Muse のための運用ガイドである。セットアップ、
クリーンルームルール、住民エージェントの独立性ルール、1日の
流れ、棚上げされた smart 版の記録を含む。`DESIGN.md` はゲームの
完全な仕様である。

ゲームページ自体はビルド工程のない単一の自己完結した静的ページ
であるため、Muse はセットアップ中にローカルでプレビューする
こともできる（たとえば `python3 -m http.server` を使う）。ただし
本来の住処は Muse である。

## 遊び方

- 町の上部にある細いコントロールバーの **Run Simulation: Day N**
  を押す。1回の押下で1日分がすべて進行する。
- 1日は **12時間** で、各ゲーム内1時間は **実時間5秒** かかる
  ため、1日は約1分で進行し、冒頭の短い計画の拍と就寝時の日記の
  拍が加わる。時間が過ぎるにつれて、住民の駒が盤面を移動する
  様子を見守ろう。
- 各日の初めに、生存している住民は全員計画を書く（その日の目標
  とタスクリスト）。各時間、住民は新しいランダムな順序で行動
  する。住民がその日家にいることもある。何もせず、テレビを見て、
  Kit's Corner を読み、Netflix を見る。
- 就寝時に各住民は一人称の日記を書き、Kit がその日の Kit's
  Corner を発行する。
- 実行は各日の終わりに自動保存される（ブラウザのローカル
  ストレージ）。そのため、更新やタブを閉じても、町は最後に
  完了した朝の状態に復元される。コントロールバーの **Reset run**
  で新しい町を最初から始められる。

### タブ

- **Town**：ライブマップ、細いコントロールバー（日数、生存者、
  クレジット、法律、時間の進行）、マップの下の住民の凡例カード。
- **Kit's Corner**：Kit Marlowe が書く日刊ブログ。報道に値する
  重要な出来事のみを、その出来事自体を描いた挿絵付きの記事と
  して掲載する。
- **Journals**：住民ごとの日記。上部に目標、下部に一人称の記録。
- **Culture**：町の共有カノン、言い回し、習慣、そして町が自分
  自身について信じていることの継続的な記録。
- **Rules & Research**：完全なルール、場所、キャラクター表、出典。

## スクリーンショット

実際のゲームから撮影したもの（ブラウザでプレイした本物の Day 1
の実行）。

![町の盤面](assets/screenshots/town.png)
*Town タブ：描かれた盤面、細い Run コントロールバー、そして住居の上にいる10人全員の住民の駒。*

![Kit's Corner、Day 1](assets/screenshots/gazette.png)
*Day 1 の版（まだ Gazette と呼ばれていた頃のもの）：Kit Marlowe のマストヘッドと最初の記事、その出来事自体の報道写真風の画像とキャプション。*

![住民の日記](assets/screenshots/journal.png)
*住民の非公開の日記：上部に目標と性格、その日の計画、そして一人称の就寝時の記録。*

![Town Directory](assets/screenshots/directory.png)
*Rules & Research の Town Directory：すべての建物のクルーと、その性格、声、そして彼らが特徴的に気づくこと。*

## プロジェクト構成

```text
README.md     This file.
AGENTS.md     The operator guide for Muse: setup, the clean-room
              and independence rules, how a day runs, and the
              record of the shelved smart version.
DESIGN.md     The full game design spec (rules, characters,
              information rules, Gazette editorial rules, roadmap).
              Shared canon: both versions implement it.
CREW.md       The building crews: non-resident staff roster, their
              knowledge rule, and Kit's interview mechanic.
              Shared canon.
prompts/      Resident prompt template, one character sheet per
              resident, the Kit Marlowe reporter prompt, and the
              crew sheets. Shared canon.
game/         The current game: the scripted in-page simulation
              (index.html) and its README, what it is, where it
              is published, how the Space snapshot maintains it,
              and its known simplifications vs the paper.
smart/        The shelved real-agent design (2026-12-13). ENGINE.md
              (the blueprint: state model, day loop, turn protocol,
              action API, every number, parity checklist, known
              divergences), BACKEND.md (the Muse runtime layer:
              specified / relied-on / black box), REVIEW.md (the
              2026-12-09 game-theory review), schemas/ (the JSON
              contracts), engine/ (a dependency-free Node reference
              implementation with a smoke test:
              node smart/engine/smoke-test.mjs).
scripts/      House tooling (banner generator; brand config in
              .github/config/).
CHANGELOG.md  What changed, version by version.
assets/       README banner and the Museville mark.
.github/      Banner brand config (colors, watermarks) for regenerating
              banners in the house style.
```

## 真実の源

**Muse Space がゲームページの生きた源である。** このリポジトリは
その複製スナップショットである。ページの変更はまず Space で
行われ、その後ここに再スナップショットされる（`game/index.html`
がコピーされ、バイト単位で照合され、CHANGELOG に記録される）。
このリポジトリのその他のすべて、カノン、仕様、スキーマ、参照
エンジンは、ここで執筆される。

## 現在の状態と制限

ゲームは完全にページの中で動き、実際の AI エージェントを派遣
しない。住民はスクリプト化されている。その状態は1日の終わりの
自動保存によって訪問を越えて保持され、Reset run で最初から
やり直せる。

**smart** 版は設計記録として `smart/` に残る。`ENGINE.md`
（青写真）、`BACKEND.md`（ブラックボックスのままであるものを
含む Muse ランタイム層）、`smart/schemas/`（契約）、
`smart/engine/`（スクリプト化されたアダプタで15日間の完全な
ゲームを実行するスモークテストを持つ、動作する参照実装）、
`smart/RUN-LEARNINGS.md`（2026年12月の試行が学んだこと）。
2026-12-13 に棚上げされ（上記「ゲームについて」を参照）、
ロードマップではない。`smart/engine/README.md` のインターフェース
が、所有者が再開することがあれば、その再開の出発点となる。

## クレジット

- Museville は Emergence World の研究（arXiv 2606.08367）の設定を
  踏襲し、モデル間で結果を比較できるようにしている。研究の
  設計こそが、この町が今のルールを持つ理由である。踏襲における
  誤りがあれば、それは私たちのものである。
- 町は Kit's Corner で Kit Marlowe によって記録され、運用する
  Muse の名前の由来となった実在の犬、Freddy に見守られている。

**貢献者には常にクレジットが与えられる。** 修正、翻訳、住民の
アイデア、フィールドレポートに貢献すれば、あなたの名前または
GitHub ハンドルがこのセクションと、その仕事を出荷するバージョン
のリリースノートに載る。クレジットはここでは好意ではなく、
約束の一部である。

## 関連プロジェクト

同じ家から：

- [The Muse Directory](https://fabioc-aloha.github.io/muse-directory/):
  Muse プロジェクトのウェブサイトディレクトリ。本プロジェクトも収録されている。
- [Muse Toolbox](https://github.com/fabioc-aloha/muse-toolbox):
  Muse の所有者のためのメンテナンスの作法、コネクタ、スキル。
- [Muse Gadget Mods](https://github.com/fabioc-aloha/muse-gadget-mods):
  Freddy's Arcade を備えた、DIY Muse ガジェット向けカスタムファームウェア。
- [Freddy Method DJ](https://github.com/fabioc-aloha/freddy-method-dj):
  Spotify、YouTube、Apple Music のジャーニープレイリスト。
- [Alex ACT ONE for Muse](https://github.com/fabioc-aloha/Alex_ACT_ONE_Muse):
  61のクリティカルシンキングスキル。
- [YouTube MCP Tools](https://github.com/fabioc-aloha/youtube-mcp-tools):
  証拠に基づく YouTube リサーチのための MCP サーバー。

## ライセンス

MIT。LICENSE ファイルを参照。Museville は 2026-12-29 まで非公開
プロジェクトであり、その日に所有者がこのリポジトリを公開した。
