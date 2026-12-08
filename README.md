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

## 내전 로봇 (관리자 화면을 안 켜도 자동 처리)
`.github/workflows/bot.yml` 이 5분마다 GitHub Actions 에서 사이트를 열고 로봇 계정으로 로그인해 몇 분 동안 주인 화면을 띄워 둔다.
그동안 공개 화면 신청·리플 등록 처리, 경기 자동 기록, 방 종료 후 새 모집, 자동 방 만들기, 공개 화면 갱신이 돈다. (예약 실행은 보통 5~15분씩 늦음)
1. Firebase → Authentication → 로그인 방법 → **이메일/비밀번호** 사용 → 사용자 탭에서 로봇 계정 추가(예: `내지메일+bot@gmail.com`).
2. Firestore `cfg/roles` 의 **owner** 배열에 로봇 이메일(소문자) 추가.
3. GitHub 저장소 → Settings → Secrets and variables → Actions → `BOT_EMAIL`, `BOT_PASSWORD` 등록.
4. Actions 탭 → “내전 로봇” → Run workflow 로 한 번 실행 → 로봇 이메일로 온 **인증 메일** 링크 누르기 → 다시 실행해서 “관리자 화면 열림” 확인.
