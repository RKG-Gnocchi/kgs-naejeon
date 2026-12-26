# Claude 작업 메모
- 사용자: 현수. 항상 한국어로 간결하게.
- `index.html` 은 약 98만 자짜리 한 파일. 통째로 읽지 말고 Grep 으로 위치를 찾아 고칠 것. 여러 곳·REL_T·패치 노트를 고칠 땐 `tools/kgs.py`(1번만 있는지 확인 후 바꾸기, 모두 성공해야 저장).
- 앱 코드는 `window.claude.use('db'|'user'|'mcp')` 를 부른다 → `shim.js` 가 Firebase 로 대신함. 앱 코드 안의 "Google Sheets"·"fire_trigger" 호출은 shim 이 inbox/sglog/pub/snap 으로 바꿔 처리.
- 고친 뒤 확인: 공개 화면(로그인 안 함), 주인 로그인 화면 둘 다 콘솔 오류 없는지 → `node tests/site/run.js tests/site/check.js`. 실제 공개 데이터로 볼 땐 `python3 tests/site/live.py` 후 `--live` (사용법 `tests/site/README.md`).
- 칭호 카탈로그 `TTD` 인덱스=ID, 순서 바꾸지 말 것. 토토 계산 `totoCalc()` 는 매번 처음부터 다시 계산(결정적).
- DB 직접 수정은 현수가 요청할 때만.
- 업데이트할 때마다 패치 노트도 같이 갱신: `index.html` 의 `const PATCH=[...]`(공개 '패치 노트' 탭, 최신 버전이 맨 앞)과 `패치노트.md` 둘 다. 같은 날 변경은 그날 버전 항목에 추가, 날짜가 바뀌면 새 버전(v1.9 → v1.10 …). 🆕 새 기능 · 🔧 변경 · 🐞 버그 수정, 운영진 전용(🛡️)은 `패치노트.md` 에만 적고 PATCH 에는 넣지 않음.
- 고치기 전에 `코드 정리.md`(파일 구성·데이터 위치·접수함 코드·핵심 함수·이름 충돌 주의)를 먼저 볼 것. 큰 기능을 더하면 거기에도 한 줄 추가.
