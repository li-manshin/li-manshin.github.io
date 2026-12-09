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

## GitHub Pages 빌드

저장소 루트에서 `node scripts/build-pages.mjs`를 실행하면 `dist/pages/`에 발행용 정적 파일이 생성됩니다. 별도의 패키지 설치는 필요 없습니다. 빌드는 파일 목록에 등록된 포트폴리오와 GAMAC의 HTML, CSS, JavaScript, 공개 JSON 데이터만 상대 경로 그대로 복사합니다. 새 프런트엔드 리소스를 추가할 때는 빌드 목록에도 등록합니다. 서버, 환경변수, 챗봇 전용 자료, 테스트 및 개발 문서는 빌드 경로 밖에 둡니다.

`main`에 푸시하면 워크플로가 `dist/pages/`를 Pages 아티팩트로 빌드합니다. 발행하려면 GitHub의 **Settings → Pages → Source**를 **GitHub Actions**로 설정한 후, **Build and deploy Pages** 워크플로를 `main`에서 `deploy` 옵션을 선택하고 수동 실행합니다.

GitHub 저장소의 **Settings → Secrets and variables → Actions → Variables**에서 `API_ORIGIN`에 Render에서 발급된 공개 HTTPS 오리진을 입력하면 Pages 빌드가 그 주소를 사용합니다. 경로, 쿼리, 인증 정보 없이 오리진만 입력합니다. 이 변수는 브라우저에 공개되는 주소입니다. 로컬에서도 같은 이름의 프로세스 환경변수를 지정해 운영 연결용 빌드를 만들 수 있습니다.

`API_ORIGIN`이 없는 Pages 빌드는 IGDB 스냅숏과 챗봇 예시 질문을 사용합니다. Express의 로컬 개발 화면은 기존 상대 API 경로로 요청합니다. 포트폴리오 iframe과 `?preview=static`을 지정한 GAMAC은 항상 정적 미리보기입니다.

## Render 백엔드 배포 준비

배포 승인 후 Render에서 Free **Web Service**와 **Node** 런타임을 선택합니다. 챗봇이 `portfolio/`의 모듈과 GAMAC 정보를 읽으므로 Root Directory는 저장소 루트로 두고, npm 명령은 `server` 패키지를 대상으로 실행합니다. `.node-version`으로 Node.js `24.22.1`을 고정합니다. Render의 `NODE_VERSION`을 별도로 지정할 경우 같은 버전을 사용합니다.

| 항목 | 설정 |
| --- | --- |
| Build Command | `npm --prefix server ci --omit=dev` |
| Start Command | `npm --prefix server start` |
| Health Check Path | `/api/health` |
| `NODE_ENV` | `production` |
| `PORT` | Render가 제공하는 값 사용. 운영 서버는 `0.0.0.0`에 바인딩 |
| `FRONTEND_ORIGIN` | `https://li-manshin.github.io` |
| `TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET` | Render 환경변수에 IGDB 인증 정보 입력 |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Render 환경변수에 키와 사용 모델 설정. 기본 모델은 `gemini-3.1-flash-lite` |
| `CHAT_PROFILE_PATH` | 선택 사항. 기본 경로는 `/etc/secrets/chat-profile.md` |

Render의 **Environment → Secret Files**에 `chat-profile.md`를 추가합니다. 운영 API는 이 파일이 누락됐거나 읽을 수 없으면 자유 질문을 비활성화합니다. 키와 지식 자료는 Render에서만 설정합니다. 운영 Express는 API만 제공하고, Pages 워크플로에는 공개 `API_ORIGIN`만 전달합니다. 배포 승인 후 Render의 `/api/health`와 Pages 오리진 응답 헤더를 확인하고 실제 Render 주소를 `API_ORIGIN`에 설정해 Pages를 재빌드합니다. [Render Web Services](https://render.com/docs/web-services) · [Node 버전](https://render.com/docs/node-version) · [Render Secret Files](https://render.com/docs/configure-environment-variables#secret-files)

운영 CORS는 지정한 GitHub Pages 오리진에만 응답을 허용합니다. 오리진 헤더가 없는 헬스 체크와 직접 API 요청은 통과하므로 CORS는 인증이나 요청량 제한을 대신하지 않습니다. 무료 인스턴스는 유휴 상태에서 내려갈 수 있고 첫 요청이 지연될 수 있습니다. [Render 무료 서비스 제약](https://render.com/docs/free#free-web-services)

### 공개 포트폴리오 프로필

`portfolio/profile.json`에 공개하도록 확인된 소개, 관심 분야, 기술, GitHub와 프로젝트 정보를 기록합니다. 학력 배열에는 `school`, `major`, `status`, `period.from`, `period.to`를, 자격증 배열에는 `name`, `issuer`, `earnedOn`을 입력할 수 있습니다. 날짜와 기간은 확인한 범위의 문자열로 기록합니다.

포트폴리오 화면과 정적 데모의 예시 질문은 이 파일을 읽습니다. 비어 있는 값과 배열은 미제공 정보로 처리합니다.

### 포트폴리오 챗봇

예시 질문의 정적 안내는 공개 프로필을 사용합니다. 자유 질문은 백엔드 연결과 `GEMINI_API_KEY` 설정이 필요합니다. `GEMINI_MODEL`을 생략하면 `gemini-3.1-flash-lite`가 적용됩니다. 이 모델의 표준 텍스트 입력·출력은 무료 등급을 지원하며, 실제 할당량은 AI Studio에서 프로젝트별로 확인할 수 있습니다. 무료 등급의 입력은 Google의 제품 개선에 사용될 수 있으므로 개인 연락처 등 민감한 정보는 질문에 넣지 마세요. [Gemini 가격표](https://ai.google.dev/gemini-api/docs/pricing) · [프로젝트 한도](https://aistudio.google.com/rate-limit)

실시간 챗봇의 개인 소개 자료는 `server/data/chat-profile.md`입니다. `server/data/chat-profile.example.md`를 바탕으로 답변에 사용하도록 승인된 사실을 항목별로 입력합니다. UTF-8 Markdown에서 제목 아래 `- `로 시작하는 줄을 사실로 읽으며 최대 8KiB를 허용합니다. `챗봇 답변 지침` 제목 이후 내용은 참고용입니다. 서버 지침은 코드에서 관리합니다. GAMAC 정보는 `portfolio/profile.json`의 `gamac` 프로젝트 항목에서 가져옵니다.

로컬 자료는 Git 제외 규칙을 유지합니다. 배포 전 `git check-ignore server/data/chat-profile.md`와 HTTP 접근 차단을 확인합니다.

`GET /api/chat/status`의 `enabled`는 로컬 키·모델 이름·소개 자료 준비 상태입니다. `POST /api/chat`은 `{ messages: [{ role: "user", content: "..." }] }` 형태를 받고 `{ reply }`를 반환합니다. 최근 3문답과 현재 질문을 보낼 수 있으며 모델에는 사용자 질문만 문맥으로 전달합니다. Gemini는 서버의 답변 지침과 사실 자료를 바탕으로 자연어 답변과 근거 식별자를 생성합니다. 서버는 응답 형식, 최대 600자 길이와 근거 식별자를 확인합니다. 개별 문장의 사실성은 형식 검사만으로 확정할 수 없습니다. 자료가 없거나 읽기에 실패하면 자유 질문은 사용할 수 없고 예시 질문은 계속 이용할 수 있습니다.

HTTP 429는 앱 제한과 Gemini 제한을 구분하며, Google의 메타데이터에 따라 일일 한도와 무료 할당량 0도 표시합니다. 재시도 시간이 있는 응답에는 `Retry-After`를 제공합니다.

질문과 메시지는 각 1,000자, 대화 전체는 4,000자, JSON 본문은 16KB로 제한합니다. 다음 환경변수로 서버의 기본값을 조정할 수 있습니다.

| 환경변수 | 기본값 |
| --- | --- |
| `CHAT_IP_REQUESTS_PER_MINUTE` | 연결 IP당 분당 2회 |
| `CHAT_REQUESTS_PER_MINUTE` | 프로세스 전체 분당 3회 |
| `CHAT_REQUESTS_PER_DAY` | 프로세스 전체 UTC 일일 30회 |
| `CHAT_MAX_CONCURRENT` | 동시 1회 |
| `CHAT_MAX_OUTPUT_TOKENS` | 호출당 출력 토큰 상한 256 |
| `CHAT_TIMEOUT_MS` | Gemini 요청 개발 15초, 운영 30초 |

횟수는 Gemini 요청을 시작할 때 차감되며 제한 상태는 프로세스 메모리에 보관합니다. Render 절전, 재시작 또는 재배포 시 서버의 일일 카운터도 초기화됩니다. Google의 일일 한도는 태평양 시간 자정에 갱신됩니다. 연결 소켓 주소를 사용하므로 프록시 뒤에서는 프록시 주소 단위로 집계됩니다. 재시작이나 여러 인스턴스에서도 서비스 전체의 한도가 필요하면 공유 저장소가 필요합니다. Gemini 요청은 한 번만 시도하며, 사용자가 화면에서 오류 후 재시도할 수 있습니다. 모의 API 검증은 `node --test server/test/chat.test.js`로 실행할 수 있습니다.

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

