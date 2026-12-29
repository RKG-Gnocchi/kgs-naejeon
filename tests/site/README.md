# 사이트 테스트 도구

| 파일 | 하는 일 |
|---|---|
| `run.js` | 테스트 실행기. 가짜 Firebase로 `index.html`을 띄우고 끝나면 콘솔 오류를 출력해요. |
| `check.js` | 기본 확인. 공개 화면과 주인 로그인 화면에 콘솔 오류가 없는지 봐요. **고친 뒤 매번 실행하세요.** |
| `live.py` | 실제 공개 저장본(pub/snap)을 받아 `out/index-live.html`을 만들어요. |
| `example-live.js` | 실제 데이터로 내 점수 카드를 여는 예시예요. 새 테스트를 만들 때 복사해서 쓰세요. |
| `bd.js` | 팀짜기 보드 확인(사람 넣기·후보·자리 바꾸기·공유 링크). `--live` 로 실행해요. |
| `info.js` | 안내실(내전 규칙·사용 설명서·패치 노트) 안쪽 탭과 옛 링크 확인. `--live` 로 실행해요. |
| `ibx.js` | 접수함 정리: 지울 줄 고르기·검산, 지우는 사이 들어온 신청, 백업 되돌리기. |
| `pubver.js` | 옛 버전 주인 화면이 공개 저장본을 덮어쓰지 않는지, 같은 버전을 다른 주소로 열 때 옛 버전으로 잘못 보지 않는지(https 주소로). |
| `pubhx.js` | 활약·최근 폼 보정만 바뀌어도 공개 화면이 자동 갱신되는지, 바뀐 게 없으면 다시 저장하지 않는지. |
| `cache.js` | 운영진 기기 저장(새로고침 때 읽기 줄이기): 낡은 값을 넘기거나 저장하지 않는지, 못 보낸 저장 표시, 저장하지 않는 사람, 저장소가 안 열릴 때. |
| `me.js` | 내 정보(이름·태그 한 번 저장) 자동 채우기·옮겨 오기·지우기 확인. `--live` 로 실행해요. |
| `room.js` | 이번 내전(팀·라인 / 내전 토토) 안쪽 탭, 토토 표시·버튼·마감, 옛 링크 확인. `--live` 로 실행해요. |
| `year.js` | 기록실 기간의 연도 구분(PC 버튼 / 폰 고르기 상자, 가짜 2027년 데이터). `--live` 로 실행해요. |
| `nav.js` | 폰 왼쪽 메뉴(☰): 탭 목록·고르기·닫기·머리글·빨간 점·가로 넘침, PC 탭 줄 그대로인지. 그냥 실행하면 운영진, `--live` 로 실행하면 공개 화면. |
| `relbar.js` | 기록실 모든 탭에 안쪽 스크롤바·잘림이 없는지 여러 너비로 확인. `--live --bars`(스크롤바 보이게) 로 실행해요. |
| `vb.js` | 모의 밴픽 확인(순서·피어리스·공유 링크). `--live` 로 실행해요. |
| `staff.js` | 운영진 화면 틀: 묶은 탭·안쪽 탭·옛 주소·도움말·규칙 접기·너비별 넘침. |
| `vb-staff.js` | 운영진 화면 모의 밴픽 탭 확인. |
| `build.js` | 최종 빌드·룬: 리플 통계가 든 가짜 경기 → 저장본 → 기록실 타임라인·챔피언, 내 점수, 운영진 세부 내역. 라인 퀘스트 칸, 너비별 겹침·넘침까지 봐요. |
| `fakefb.js` | 가짜 Firebase. 데이터는 `localStorage 'fakefs'`(문서 경로 → 객체)에 넣어요. 로그인은 `window.__FAKEUSER`로 해요. |
| `ddmock.js` | 가짜 Data Dragon. 챔피언·아이템·룬 그림은 주황 네모로 나와요. 아이템·룬 이름은 `dditem.json`·`ddrune.json`(줄인 목록)에서 읽어요. |

```bash
node tests/site/run.js tests/site/check.js          # 기본 확인
python3 tests/site/live.py                           # 실제 공개 데이터 받기
node tests/site/run.js tests/site/example-live.js --live
```

- 테스트 파일은 `module.exports=async({page,errs,tab,out})=>{…}` 모양이에요. 탭은 `await tab('me')`로 고르세요(PC는 탭 줄, 폰은 ☰ 메뉴). 결과물은 `out/`에 저장되고 커밋되지 않아요.
- 운영진 화면을 띄우려면 `fakefs`에 `'cfg/roles':{owner:['o@x.com'],editors:[]}`를 넣고, `page.addInitScript`로 `window.__FAKEUSER={uid:'u1',email:'o@x.com'}`를 먼저 넣어요.
