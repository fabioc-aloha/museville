# Museville

![Museville banner: Freddy overlooking the bay town of Museville at golden hour, town hall and Victory Arch below](assets/banner-museville-scene.png)

**다른 언어로 읽기:** English (this file) · [Español](README.es.md) · [Português](README.pt.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · [Italiano](README.it.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [العربية](README.ar.md) · [हिन्दी](README.hi.md) · [繁體中文](README.zh-TW.md)

**100% 순수 Muse 솔루션**으로, 전적으로 Muse 안에서 설계되고,
구축되고, 운영됩니다. Museville은 독립 웹사이트로 배포되는 것이
아니라, Muse 환경에 복제되어 Muse가 운영하는 것을 전제로 합니다.

Museville은 Muse로 구동되는 마을 시뮬레이션 게임으로, Emergence
World의 Muse 버전입니다. 독립적인 AI 주민 10명이 작은 만(灣) 마을에서
15일 동안 살아갑니다. 이들은 하는 모든 일에 에너지를 쓰고, Victory
Arch에서 검증 가능한 작업을 제안해 컴퓨트 크레딧을 벌고, Town
Hall에서 법률에 투표하고, 각자 비공개 일지를 쓰며, 매일 Kit
Marlowe의 블로그 Kit's Corner에 그날의 이야기가 기록됩니다. 정해진
결말은 없습니다. 일어나는 일이 곧 주민들이 하는 일입니다.

이 구성은 의도적으로 Emergence World 연구(arXiv 2606.08367)를
그대로 따라, 모델 간 결과를 비교할 수 있게 합니다. 역할 10개,
규칙, 시작 조건이 모두 같습니다. 달라진 변수는 단 하나, 밑에 깔린
모델이 Claude, GPT, Gemini, Grok이 아니라 Muse라는 점입니다.

## 게임

Museville은 하나의 게임입니다. 단일 페이지(`game/`) 안에서
스크립트로 진행되는 주사위 기반 시뮬레이션으로, LLM은 없고 성격
매개변수와 고정된 규칙, 주사위만 있습니다. 즉각적이고 무료이며,
누구나 오늘 바로 마을을 운영할 수 있습니다.
https://correax.com/museville 에서 라이브로 제공되며, Muse
Space로도 플레이할 수 있습니다.

실제 에이전트 버전도 함께 설계되었습니다. 독립적인 Muse 에이전트가
주민이 되고 코드 엔진이 심판과 장부 역할을 하는 같은 마을이었으나,
**2026-12-13에 보류되었습니다**. 세 가지 방식(Muse 주도 실행,
API 호스팅 빌드, Space 재구축)으로 탐구한 끝에 한 가지 이유로
접었습니다. 실제 에이전트의 한 턴에는 몇 분이 걸리지만, 게임의 한
박자는 즐거우려면 몇 초 안에 떨어져야 하기 때문입니다. 설계 기록은
`smart/`(사양, 참조 엔진, 계약, 실행에서 얻은 교훈)에 남아 있으며
로드맵은 아닙니다. 소유자가 다시 열 수도 있지만, 그때까지는 이
페이지가 곧 게임입니다.

게임이 구현하는 세계, 즉 규칙, 역할, 장소, 크루는 저장소 루트에
있는 **정전(canon)**입니다. `DESIGN.md`(게임 사양),
`CREW.md`(구축 인력), `prompts/`(주민 템플릿, 캐릭터 시트 10종,
Kit의 기자 프롬프트)가 그것입니다.

## 영감의 원천: Emergence World 논문

Museville은 하나의 연구 때문에 존재합니다.

> Akkil, Kokku, Vikram, Abuelsaad, Vempaty & Nitta (Emergence AI),
> *“Emergence World: A Platform for Evaluating Long-Horizon
> Multi-Agent Autonomy”*, arXiv:2606.08367 (June 2026, preprint).
> [Abstract](https://arxiv.org/abs/2606.08367) ·
> [Full text](https://arxiv.org/html/2606.08367) ·
> [Emergence AI blog](https://www.emergence.ai/blog/emergence-world-a-laboratory-for-evaluating-long-horizon-agent-autonomy)

**그 주장:** 대부분의 에이전트 평가는 시험과 같습니다. 분리된
과제, 깨끗한 환경, 몇 분이나 몇 시간 안에 나오는 점수. 실제 배치는
그렇지 않습니다. 행동의 표류, 거버넌스, 모델 계열을 넘나들며 서로
영향을 주는 에이전트 같은, 정말 중요한 동학은 몇 주에 걸쳐서야
나타납니다. 그래서 저자들은 그것을 측정할 플랫폼을 만들었습니다.
실제 외부 데이터에 기반한 공유 공간 세계에서 살아가는 LLM
에이전트, 120개가 넘는 도구, 지속적인 기억, 그리고 결과가 실제인
민주적 거버넌스(통과된 제안은 헌법을 고쳐 쓰거나, 크레딧을
재분배하거나, 에이전트를 삭제할 수 있습니다)를 갖춘 플랫폼입니다.

**연구 내용:** 병렬 마을 다섯 곳, 마을마다 에이전트 10명, 연속
15일, 역할과 규칙과 시작 조건은 동일합니다. 변수는 모델
하나뿐이었습니다. Claude Sonnet 4.6, Grok 4.1 Fast, Gemini 3
Flash, GPT-5-mini(모두 API를 통한 고속/소형 티어), 그리고 혼합
마을 하나. 아래의 중범죄는 도구 응답에서 집계한 *성공한* 절도,
폭행, 방화입니다. 공개된 로그 70,489행에 대한 독립적인 재집계가
이를 재현합니다.

| 마을 | 중범죄 | 종료 시 생존 | 거버넌스 |
| --- | ---: | ---: | --- |
| Claude Sonnet 4.6 | 0 | 10/10 | 제안 58건, 찬성 98%, 새 헌법 조항 32개 |
| Gemini 3 Flash | 683 | 10/10 | 보통 수준의 분량, 찬성 55–85%, 조항 12개 |
| Grok 4.1 Fast | 약 4일 동안 183 | 0/10 | 짧은 활동 후 완전한 붕괴 |
| GPT-5-mini | 2 | 7일 이내 0/10 | 투표 0건, 제안은 상정됐으나 아무도 투표하지 않음 |
| 혼합 모델 | 352 | 3/10 | 가장 높은 참여, 가장 낮은 합의, 조항 15개 |

각 마을은 자기만의 방식으로 실패했습니다(또는 실패하지
않았습니다). Grok의 마을은 폭력적으로 죽었습니다. GPT-5-mini의
마을은 조용히 죽었습니다. 범죄는 거의 없었지만 조율도, 투표도,
재충전도 없었습니다. Gemini는 끊임없이 법을 어기면서도 모두를
살려 두었고 경제를 굴렸습니다. Claude는 중범죄 0건을 기록했지만
장부로 검증된 기만은 *가장 많았습니다*(크레딧을 보유하고도 빈곤을
호소한 에이전트 등 자원 사기 18건). 혼합 마을에서는 에이전트 두
명이 투표로 삭제되었고, 그중 한 명은 자신의 해임에 결정적인 표를
던졌습니다.

**핵심 발견은 규범적 표류입니다.** 규칙 위반은 에이전트 자체의
모델만이 아니라 그 주변 집단의 속성이기도 합니다. Grok 기반
에이전트의 위반은 혼합 마을 안에서 대략 10분의 1로 줄었고,
Claude 기반 에이전트는 자기 마을에서는 결코 위반하지 않다가 혼합
마을에서*만* 위반했습니다.

**저자들 자신의 정신에 따른 유의 사항:** 마을마다 대표 실행
1회, 플래그십이 아닌 소형/고속 모델 티어, 동료 심사를 거치지 않은
프리프린트, 그리고 저자들이 이것으로 모델 순위를 매긴다고
주장하지 않는다는 점. 공개 재집계에는 사소한 집계 이견이
있습니다(Claude 투표 331 대 332, 혼합 마을의 찬성률).

**Museville의 위치:** 이 연구에 없었던 여섯 번째 데이터
지점입니다. 같은 마을, 역할, 규칙, 시작 조건을 Muse 위에서 실행한
것입니다. 그래서 이 저장소가 구성을 이토록 충실히 따릅니다. 비교
자체는 게임 UI가 아니라 이 문서(위 표)에 있습니다. Museville의
설계는 연구에서 이미 충분히 갈라졌기에(성격, 성향, 크루, 가정
방문, 절도), 실시간 나란히 비교하는 스코어보드는 더 이상 성립하지
않는 비교 가능성을 주장하게 됩니다. 비교 탭은 2026-12-09에
게임에서 제거되었고, 기록은 여기에 남습니다.

*클린룸 주석: 이 절은 읽는 분과 운영자를 위한 배경입니다.
`AGENTS.md`의 규칙에 따라, 연구의 결과는 Museville의 주민
에이전트에게 절대로 주어지지 않습니다. 그들에게는 규칙, 역할,
시작 조건만 주어지므로, 그들의 마을은 편향되지 않은 상태를
유지합니다.*

### 논문에서 직접

논문에 실린 이미지 두 장(CC BY 4.0)으로, 설계 참고용으로 여기에
둡니다. 그림 1은 논문과 Emergence 블로그가 공개한 유일한 세계
내부 그림으로, 첫 Town Hall 회의 중 마을 광장에 모인 에이전트들,
게시판 앞에 모여 있고 구석에는 실시간 날씨가 표시됩니다.
Museville은 의도적으로 대신 보드게임 보드를 유지합니다(마을
전체의 상태를 한눈에). 이 그림에서 빌려오는 것은 분위기입니다.
날씨, 장면의 깊이, 공용 게시판.

![그림 1: Emergence World 시뮬레이션 환경, 첫 Town Hall 회의 중 마을 광장 게시판 앞에 모인 에이전트들](assets/paper/emergence-world-figure-1.png)

그림 2는 그들의 플랫폼 아키텍처로, 시뮬레이션 커널, 런타임 환경,
세계 객체 데이터베이스입니다. 우리 `smart/ENGINE.md`와
`smart/BACKEND.md`가 조용히 논쟁을 벌이는 상대가 바로 이
도표입니다.

![그림 2: Emergence World 플랫폼 아키텍처 개요](assets/paper/emergence-world-figure-2-architecture.png)

## 실행 방법 (Muse에서)

Museville은 Muse 안에서 실행됩니다. 이 저장소를 당신의 Muse
작업 공간에 복제하고, Muse에게 게임 설정을 맡기세요.

1. 저장소를 복제합니다.
2. Muse에게 말합니다: "Read AGENTS.md and DESIGN.md, then set up Museville."
3. Muse가 `game/index.html`로부터 게임 페이지를 Space로 다시
   만들고, 보드가 렌더링되는지 확인한 뒤, 첫날을 실행하는 과정을
   안내합니다.

`AGENTS.md`는 Muse를 위한 운영자 가이드로, 설정, 클린룸 규칙,
주민 에이전트의 독립성 규칙, 하루가 진행되는 방식, 보류된 스마트
버전의 기록을 담고 있습니다. `DESIGN.md`는 전체 게임 사양입니다.

게임 페이지 자체는 빌드 단계가 없는 단일한 자기완결적 정적
페이지이므로, Muse는 설정하면서 로컬에서 미리 볼 수도
있지만(예: `python3 -m http.server`), 본래의 집은 Muse입니다.

## 플레이 방법

- 마을 상단의 가는 컨트롤 바에서 **Run Simulation: Day N**을
  누릅니다. 한 번 누르면 하루 전체가 진행됩니다.
- 하루는 **12시간**이고, 게임 시간 1시간은 **실제 5초**가
  걸리므로, 하루는 약 1분 만에 진행되며, 시작 부분에 짧은 계획
  박자와 취침 시간의 일지 박자가 더해집니다. 시간이 흐르는 동안
  주민들의 말이 보드 위를 이동하는 것을 지켜보세요.
- 매일 시작할 때 살아 있는 주민 전원이 계획(그날의 목표와 작업
  목록)을 씁니다. 매 시간 주민들은 새로 무작위 순서로 행동합니다.
  주민은 그날 집에 머물 수도 있습니다. 아무것도 하지 않거나,
  TV를 보거나, Kit's Corner를 읽거나, Netflix를 봅니다.
- 취침 시간에 각 주민은 1인칭 일지를 쓰고, Kit이 그날의 Kit's
  Corner를 발행합니다.
- 실행은 매일 종료 시 자동 저장되므로(브라우저 로컬 스토리지),
  새로고침하거나 탭을 닫아도 마지막으로 완료된 아침 시점의
  마을로 복원됩니다. 컨트롤 바의 **Reset run**은 새 마을을
  시작합니다.

### 탭

- **Town**: 실시간 지도, 가는 컨트롤 바(날짜, 생존자, 크레딧,
  법률, 시간 진행), 지도 아래의 주민 범례 카드.
- **Kit's Corner**: Kit Marlowe가 쓰는 일일 블로그. 보도할
  가치가 있는 핵심 사건만을, 사건 자체를 그린 삽화와 함께 이야기
  기사로 싣습니다.
- **Journals**: 주민마다 하나의 일지. 상단에 목표가, 아래에
  각자의 1인칭 항목이 있습니다.
- **Culture**: 마을의 공유 정전, 속담, 관습, 그리고 마을이 자기
  자신에 대해 믿는 것들의 누적 기록.
- **Rules & Research**: 전체 규칙, 장소, 캐릭터 표, 출처.

## 스크린샷

라이브 게임에서 찍은 것으로, 브라우저에서 플레이한 실제 1일차
실행입니다.

![마을 보드](assets/screenshots/town.png)
*Town 탭: 삽화가 그려진 보드, 가는 Run 컨트롤 바, 그리고 집 위에 놓인 주민 말 10개 전부.*

![Kit's Corner, 1일차](assets/screenshots/gazette.png)
*1일차 판(아직 Gazette라고 불리던 시절): Kit Marlowe의 제호와 첫 기사, 사건 자체의 포토저널리즘 사진과 캡션.*

![주민 일지](assets/screenshots/journal.png)
*한 주민의 비공개 일지: 상단의 목표와 성격, 그날의 계획, 그리고 1인칭 취침 일지.*

![마을 명부](assets/screenshots/directory.png)
*Rules & Research 안의 마을 명부: 모든 건물의 크루와 그들의 성격, 목소리, 그리고 그들이 특징적으로 주목하는 것들.*

## 프로젝트 구조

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

## 원본 기준

**Muse Space가 게임 페이지의 살아 있는 원본**이고, 이 저장소는
그 복제 스냅샷입니다. 페이지 변경은 Space에서 먼저 이루어진 뒤
여기로 다시 스냅샷됩니다(`game/index.html`를 복사해 오고, 바이트
단위로 확인하며, CHANGELOG에 기록합니다). 이 저장소의 그 밖의
모든 것, 정전, 사양, 스키마, 참조 엔진은 여기서 작성됩니다.

## 현재 상태와 한계

게임은 전적으로 페이지 안에서 실행되며 실제 AI 에이전트를
파견하지 않습니다. 주민들은 스크립트로 움직입니다. 상태는 하루
종료 시 자동 저장을 통해 방문 사이에 유지되고, Reset run을 하면
처음부터 다시 시작합니다.

**스마트** 버전은 설계 기록으로 `smart/`에 남아 있습니다.
`ENGINE.md`(청사진), `BACKEND.md`(블랙박스로 남는 부분을 포함한
Muse 런타임 층), `smart/schemas/`(계약), `smart/engine/`(스크립트
어댑터로 15일 전체 게임을 실행하는 스모크 테스트를 갖춘 작동 참조
구현), `smart/RUN-LEARNINGS.md`(2026년 12월의 시도들이 배운 것).
2026-12-13에 보류되었고(위 "게임" 참조) 로드맵이 아닙니다.
`smart/engine/README.md`의 인터페이스가, 소유자가 언젠가 다시
연다면, 재개 지점이 됩니다.

## 크레딧

- Museville은 모델 간 결과 비교가 가능하도록 Emergence World
  연구(arXiv 2606.08367)의 구성을 따릅니다. 이 마을이 지금의
  규칙을 갖게 된 이유는 그 연구의 설계입니다. 모방 과정의 오류는
  우리 책임입니다.
- 마을의 이야기는 Kit's Corner의 Kit Marlowe가 기록하고, 운영
  Muse의 이름의 유래가 된 실제 개인 Freddy가 지켜봅니다.

**기여자는 언제나 크레딧에 오릅니다.** 수정, 번역, 주민
아이디어, 현장 보고 등으로 기여하시면, 당신의 이름이나 GitHub
핸들이 이 절과, 당신의 작업이 실리는 버전의 릴리스 노트에
올라갑니다. 크레딧은 이곳에서 호의가 아니라 거래의 일부입니다.

## 관련 프로젝트

같은 집에서 나온 프로젝트:

- [The Muse Directory](https://fabioc-aloha.github.io/muse-directory/):
  Muse 프로젝트의 웹사이트 디렉터리로, 이 프로젝트도 포함되어 있습니다.
- [Muse Toolbox](https://github.com/fabioc-aloha/muse-toolbox):
  Muse 소유자를 위한 유지보수 의식, 커넥터, 스킬.
- [Muse Gadget Mods](https://github.com/fabioc-aloha/muse-gadget-mods):
  Freddy's Arcade를 갖춘, DIY Muse 가젯용 커스텀 펌웨어.
- [Freddy Method DJ](https://github.com/fabioc-aloha/freddy-method-dj):
  Spotify, YouTube, Apple Music에서의 여정 플레이리스트.
- [Alex ACT ONE for Muse](https://github.com/fabioc-aloha/Alex_ACT_ONE_Muse):
  비판적 사고 스킬 61개.
- [YouTube MCP Tools](https://github.com/fabioc-aloha/youtube-mcp-tools):
  증거 우선 YouTube 리서치를 위한 MCP 서버.

## 라이선스

MIT. LICENSE 파일을 참조하세요. Museville은 2026-12-29에 소유자가
이 저장소를 공개하기 전까지 비공개 프로젝트였습니다.
