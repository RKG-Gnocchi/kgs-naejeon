# Claude 작업 메모
- 사용자: 현수. 항상 한국어로 간결하게.
- `index.html` 은 50만 자짜리 한 파일. 통째로 읽지 말고 Grep 으로 위치를 찾아 Edit 로 고칠 것.
- 앱 코드는 `window.claude.use('db'|'user'|'mcp')` 를 부른다 → `shim.js` 가 Firebase 로 대신함. 앱 코드 안의 "Google Sheets"·"fire_trigger" 호출은 shim 이 inbox/sglog/pub/snap 으로 바꿔 처리.
- 고친 뒤 확인: 공개 화면(로그인 안 함), 주인 로그인 화면 둘 다 콘솔 오류 없는지.
- 칭호 카탈로그 `TTD` 인덱스=ID, 순서 바꾸지 말 것. 토토 계산 `totoCalc()` 는 매번 처음부터 다시 계산(결정적).
- DB 직접 수정은 현수가 요청할 때만.
