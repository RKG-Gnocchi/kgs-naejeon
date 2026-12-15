# 기사단 내전 (GitHub Pages + Firebase)

한 페이지(`index.html`)가 공개 화면과 관리자 화면을 같이 합니다.
- 로그인 안 한 방문자 → 공개 화면(`pub/snap` 저장본을 읽음). 신청·결과·토토·건의는 Firestore `inbox` 에 바로 저장.
- `cfg/roles` 에 등록된 구글 계정으로 로그인 → 관리자 화면(주인/편집자).
- 관리자 화면이 `inbox` 를 읽어 반영하고, 바뀐 내용을 모아 `pub/snap` 을 갱신.

## 파일
| 파일 | 설명 |
|---|---|
| `index.html` | 앱 전체(예전 artifact 코드). 수정은 이 파일에 직접 |
| `shim.js` | 예전 `window.claude` 런타임을 Firebase 로 대신하는 연결 코드 |
| `firestore.rules` | Firestore 보안 규칙(콘솔 → Firestore → 규칙 에 붙여 넣기) |
| `ico/*.svg` | 예전 라인 아이콘(새로 올린 아이콘은 Firestore `meta/icons` 에 그림째 저장) |

## 처음 설정 (한 번만)
1. Firebase 콘솔 → Firestore → **규칙**: `firestore.rules` 내용을 붙여 넣고 게시.
2. Firestore → **데이터** → 컬렉션 `cfg` → 문서 ID `roles` → 필드
   - `owner` (array): 주인 구글 이메일(소문자)
   - `editors` (array): 편집자 구글 이메일(소문자, 없으면 빈 배열)
3. Authentication → 설정 → **승인된 도메인**에 `<아이디>.github.io` 추가.
4. GitHub 저장소 → Settings → Pages → Branch `main` / `/ (root)` 저장.
5. 사이트에서 주인 계정으로 로그인 → 왼쪽 아래 **가져오기**로 예전 데이터 넣기
   (예전 관리자 artifact 오른쪽 아래 "Firebase 이전용 내보내기" 버튼으로 받은 내용).

## DB 구조
- 문서는 `{j: "JSON 문자열", u: 저장시각}` 로 저장(Firestore 가 배열 안 배열을 못 넣어서). 읽고 쓸 때 `shim.js` 가 풀어 줌.
- 예외(평문): `cfg/roles`, `pub/snap {j, at}`, `inbox/* {c, t[, ts]}`, `sglog/* {c, t, ts}`.
- `pubsu/c-<해시> {j, t}`: 공개 화면에서 보낸 신청을 바로 보여 주는 임시 목록(누구나 읽기). 운영진 화면이 신청을 등록하고 공개 화면을 갱신하면 지움. **규칙을 바꿨으니 `firestore.rules` 를 콘솔에 다시 게시할 것.**
- 컬렉션: `games`, `pool`, `pooladd`, `signup`, `rooms`, `rsub`, `rskip`, `meta`(base, pcm, rep, ttc, kal, icons, toto, rarc), `sgmeta`(info, pub, gf, auto), `users`.

## 비용
Firebase 무료(Spark) 한도 안: 하루 읽기 5만·쓰기 2만. 관리자 화면은 실시간 구독이라 처음 열 때만 문서 수만큼 읽음.

## 리그전
- 공개 리그 사이트: `league/index.html` + `league/app.js` → `https://rkg-gnocchi.github.io/kgs-naejeon/league/`
- 대진·순위 계산: `league/engine.js` (공개 사이트와 운영진 화면이 같이 씀). 대진은 저장하지 않고 설정(`o`)과 팀 순서(=시드)로 매번 다시 만든다(결정적). 결과는 그 경기의 두 팀이 지금 대진과 같을 때만 반영.
- 운영진 화면 "리그전" 탭: `league-admin.js` (설정·규칙 / 참가자 / 팀 구성(자동 밸런스·직접 배치·팀장 드래프트) / 일정 / 결과 입력(세트·리플레이) / 전력 분석).
- DB: `league/cur` (운영진만, 리그 하나) · `league/arc-<id>` (지난 리그 보관) · `pub/league` (공개 저장본, 주인 화면이 바뀐 뒤 5초 안에 자동 갱신). **규칙 변경 없음.**
  - `league/cur` = `{id,name,o:{fmt,bo,pbo,fbo,grp,adv,swr,lad,gf2,pts,tb},rules,open,ps:[{n,g,t,r1,r2,memo,src}],rm,teams:[{id,name,cap,m}],lot,res:{경기ID:{a,b,s:[{w,pc,kda}]}},sch:{경기ID:ms},cm:{팀ID:코멘트},dr,tm}`
- 경매 팀장 입찰: 공개 사이트 [경매] 탭에서 팀장이 PIN 으로 `[리그 경매] …\n#A1:<base64 {lg,t,pin,k(매물 번호),p}>` 를 inbox 에 넣음 → 주인 화면이 inbox 를 실시간 구독해 처리(PIN·매물 번호·최대가 확인), 자동 진행이면 마감 시각에 낙찰/유찰. 실시간 경매판은 `pub/lgauc`(PIN 없음).
- 공개 후원: `[리그 후원] …\n#D1:<base64 JSON {lg,n,c,b,at}>` → 운영진 리그전 탭 "후원"에서 승인하면 후원 목록으로(`L.sp[].st` 'q'→'ok', 거절·삭제는 `L.sprm` 에 남겨 다시 안 들어옴).
- 공개 신청: `[리그 신청] …\n#L1:<base64 JSON {lg,n,g,t,r1,r2,memo,dy,hr,at}>` (dy 가능 요일 0=일…6=토, hr 가능 시작 시각 18~23, 비면 상관없음` 를 inbox 에 넣음 → `gfPull()` 이 `lgForm()` 을 불러 참가자로 넣음(같은 라이엇 ID는 한 명, 운영진이 뺀 신청은 다시 안 들어옴).
- 스크립트를 고치면 `index.html`·`league/index.html` 의 `?v=` 값을 바꿀 것(GitHub Pages 가 JS 를 10분쯤 캐시해서, 안 바꾸면 예전 화면이 보일 수 있음).
- 테스트: `node tests/engine.test.js` (대진·순위), `node tests/league.e2e.js` (Playwright + 가짜 Firebase `tests/fake-firebase.js`), `node tests/draft.e2e.js` (공개 팀짜기 보드 팀장 뽑기), `node tests/drlive.e2e.js` (실시간 팀장 뽑기).

## 팀장 뽑기 (공개 화면 팀짜기 보드)
- 10명을 넣고 팀장 2명·먼저 뽑는 팀을 고르면 시작. 순서: 먼저 뽑는 팀 1 → 상대 2 → 2 → 2 → 마지막 1 (`bdDrSeq`).
- 상태 `BD.dr={ca,cb,f,p:[뽑은 순서]}` 는 보드와 같이 `localStorage` `lol-board-v1` 에만 저장(DB·공식 팀 구성 안 바뀜).

## 실시간 팀장 뽑기 (`drlive.js`, 리그 경매와 같은 방식)
- 운영진 화면 → 방 → **실시간 팀장 뽑기**: 참가자 10명에서 A·B팀 팀장과 먼저 뽑는 팀을 고르고 시작 → 팀장마다 PIN(“팀장 안내 복사”로 전달).
- 팀장은 각자 폰의 공개 화면 **[팀장 뽑기]** 탭(진행 중일 때만 보임)에서 내 팀·PIN을 넣고 차례에 한 명 고름 → `inbox` 에 `[팀장 뽑기] …\n#K1:<base64 {v,id,t,pin,k,n,at}>`.
- **뽑기를 시작한 운영진 화면**이 inbox 를 실시간으로 보고 PIN·차례·순번(k)을 확인해 반영(그 화면을 닫았으면 다른 운영진 화면에서 “이 화면에서 처리하기”). 운영진이 대신 뽑기·되돌리기도 가능.
- 끝나면 “직접 팀 짜기에 넣기”: A팀→블루, B팀→레드, 뽑힌 순서대로 주라인 → 부라인 → 빈 칸. 라인 확인 뒤 “이 구성으로 만들기”.
- DB: `meta/drl` (운영진만, PIN 포함) · `pub/drlive` (공개판, PIN 없음, 끝난 뒤 3시간 보임). **규칙 변경 없음.**
- `drlive.js` 를 고치면 `index.html` 의 `drlive.js?v=` 값을 바꿀 것.
