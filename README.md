# li-manshin.github.io

게임 탐색 및 추천 웹서비스 **GAMAC**과 개인 포트폴리오를 개발하는 저장소입니다. GAMAC을 먼저 개발하고, 이후 개인 포트폴리오를 개발하여 연결합니다.

[GAMAC 발표용 데모](https://li-manshin.github.io/projects/game-recommend/)에서는 저장된 IGDB 데이터로 홈 화면과 판매처·기기·장르 탐색을 체험할 수 있습니다.

[개인 포트폴리오](https://li-manshin.github.io/)에는 소개, 내장 GAMAC 데모, 프로젝트 안내 챗봇이 있습니다.

## GAMAC 주요 기능 계획

- 인기 게임 슬라이드 배너와 오늘의 추천 게임 카드 목록
- 여러 장르를 선택하는 OR 필터와 판매 플랫폼별·지원 기기별 탐색
- Steam 우선 지원, 인기 차트, 버튼을 통한 랜덤 추천
- 다크 모드와 모바일 반응형 화면

## 개발 환경

프런트엔드는 HTML5, CSS3, Vanilla JavaScript로 개발하고 GitHub Pages에 배포할 예정입니다. 백엔드는 Node.js와 Express를 사용해 Twitch OAuth 2.0 인증과 IGDB API v4 요청을 처리합니다. 백엔드 배포 환경은 추후 결정합니다.

## GAMAC 로컬 실행

저장소 루트에서 아래 명령을 실행합니다.

```sh
cd server
npm ci
npm run dev
```

로컬 서버에서 포트폴리오는 `http://127.0.0.1:3000/`, GAMAC 단독 화면은 `http://127.0.0.1:3000/projects/game-recommend/`입니다. `/api/health`는 서버 상태를 JSON으로 반환합니다. 파일 변경 감시 없이 실행하려면 `npm start`를 사용합니다.

로컬 환경변수를 설정하려면 `server/.env.example`을 참고해 `server/.env`를 작성합니다. 연결 상태 확인은 Twitch 인증 정보 없이 실행할 수 있습니다.

### 포트폴리오 챗봇

공개 GitHub Pages에서는 준비된 질문으로 챗봇을 체험할 수 있습니다. GPT 자유 질문을 로컬에서 사용하려면 `server/.env`에 `OPENAI_API_KEY`를 추가하고 서버를 재시작합니다. 기본 모델은 `gpt-5.4-mini`이며 `OPENAI_MODEL`로 지정할 수 있습니다. 키는 서버 환경변수에 보관합니다. 공개 사이트에서 GPT 자유 질문을 제공하려면 별도의 백엔드 배포와 연결이 필요합니다.

### 게임 조회 API

`GET /api/games`는 기본 20개의 인기순 게임을 조회합니다. 전체 게임 탐색은 `sort=id`를 사용하며, 장르를 선택하면 실제 IGDB에서 해당 ID 중 하나 이상에 속한 게임을 조회합니다.

| 파라미터 | 의미 |
| --- | --- |
| `genres` | 쉼표로 구분한 IGDB 장르 ID. 예를 들어 `genres=5,12`는 슈팅 또는 RPG를 조회합니다. |
| `store` | 판매처 조회. `steam`, `epic`, `gog`, `ubisoft` 중 하나를 사용합니다. |
| `device` | 지원 기기 조회. `pc`, `playstation`, `xbox`, `switch`, `mobile` 중 하나를 사용합니다. |
| `limit` | 한 번에 조회하는 게임 수. 기본 20개, 범위 1~50개입니다. |
| `sort` | `id`는 게임 ID 오름차순 탐색, `popular`는 합산 평가 건수 내림차순의 홈 목록입니다. 필터 또는 `after`를 지정하면 기본 정렬은 `id`입니다. |
| `after` | `id` 정렬에서 이어서 조회할 기준 게임 ID. 범위는 1~2,147,483,647이며, 다음 요청에는 응답의 `pagination.nextCursor`를 사용합니다. |

기존 `{ count, games }` 응답에 `pagination: { limit, hasMore, nextCursor }`를 추가했습니다. `popular`는 홈의 단일 목록으로 제공하며, 더 보기는 `id` 정렬에서 지원합니다. `GET /api/genres`는 `{ count, genres }`를 반환합니다. 각 장르는 실제 IGDB `id`와 `name`, 표시 이름 `label`을 포함합니다.

`store`와 `device`는 한 요청에서 하나만 사용할 수 있습니다. 예를 들어 `?store=steam&genres=5,12`는 Steam으로 분류되고 슈팅 또는 RPG에 해당하는 게임을 조회합니다. Steam, Epic Games Store, GOG는 IGDB의 판매처 전용 웹사이트 유형 또는 외부 출처를 사용합니다. Ubisoft는 `store.ubisoft.com`의 상품 ID가 있는 주소 중 상품 식별명이 게임의 IGDB 식별명과 일치할 때 포함합니다. 판매처 분류는 IGDB에 등록된 이력을 나타냅니다.

| 기기 그룹 | IGDB 플랫폼 |
| --- | --- |
| PC | Linux (3), Windows PC (6), DOS (13), Mac (14) |
| PlayStation | PS1·PS2·PS3·PS4·PS5 (7, 8, 9, 48, 167), PSP·Vita (38, 46), PS VR·VR2 (165, 390) |
| Xbox | Xbox·Xbox 360·Xbox One·Xbox Series X\|S (11, 12, 49, 169) |
| Nintendo Switch | Switch (130). Switch 2 (508)는 게임 카드에서 별도 표시합니다. |
| Mobile | Android (34), iOS (39), Legacy Mobile Device (55), BlackBerry OS (73), Windows Phone (74), Windows Mobile (405), Palm OS (417) |

게임 데이터에는 표지와 스크린샷 URL, 소개, 장르·테마·키워드, 지원 기기, 플레이 모드, 최초 출시일, 평점과 평가 수, 웹사이트, 외부 게임 식별 정보가 포함됩니다. 확인할 수 없는 단일 값은 `null`, 항목을 확보하지 못한 목록은 빈 배열로 표시합니다. IGDB에서 Steam을 확인한 게임은 `steam.appIds`와 `steam.storeUrls`를 제공하며, Steam 데이터가 확인되지 않으면 `steam`은 `null`입니다.

## 프로젝트 문서

- [프로젝트 요구사항](docs/REQUIREMENTS.md) — 확정 요구사항, 제외 기능, 추후 검토 사항
- [개발 지침](AGENTS.md) — 작업 범위, 역할 분리, API 인증 정보 관리, Git 작업 기준

현재 단계에서는 GAMAC의 로컬 개발 서버와 IGDB 게임 조회 API를 제공합니다.

