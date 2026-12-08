/* 내전 로봇: 운영진(주인) 화면을 몇 분 동안 열어 두어, 사람이 관리자 화면을 안 켜도
   공개 화면 신청·리플 등록 처리, 경기 자동 기록, 방 종료·새 모집, 자동 방 만들기, 공개 화면 갱신이 돌게 한다.
   공개 저장소라 Actions 로그가 공개되므로 이름·이메일 같은 내용은 찍지 않는다. */
import { chromium } from 'playwright';

const EMAIL = process.env.BOT_EMAIL || '', PW = process.env.BOT_PASSWORD || '';
const [owner = '', repo = ''] = String(process.env.GITHUB_REPOSITORY || '').split('/');
const SITE = process.env.SITE || `https://${owner.toLowerCase()}.github.io/${repo}/`;
const STAY = (+process.env.STAY_SEC || 240) * 1000;
const sleep = ms => new Promise(r => setTimeout(r, ms));

if (!EMAIL || !PW) { console.log('BOT_EMAIL / BOT_PASSWORD 시크릿이 없어 건너뜁니다.'); process.exit(0); }

const browser = await chromium.launch();
const page = await (await browser.newContext()).newPage();
const errs = [];
page.on('pageerror', e => errs.push(String(e.message || e).slice(0, 200)));

try {
  await page.goto(SITE, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => window.firebase && firebase.auth, null, { timeout: 30000 });

  /* 로그인(이메일/비밀번호). 인증 안 된 이메일이면 인증 메일을 보내고 끝낸다 */
  const st = await page.evaluate(async ([e, p]) => {
    try {
      const a = firebase.auth(); const c = await a.signInWithEmailAndPassword(e, p); await c.user.reload();
      const u = a.currentUser;
      if (!u.emailVerified) {
        try { await u.sendEmailVerification(); return 'unverified-sent'; } catch (x) { return 'unverified:' + (x && x.code); }
      }
      return 'ok';
    } catch (x) { return 'login-fail:' + (x && x.code); }
  }, [EMAIL, PW]);
  if (st !== 'ok') {
    console.log(st.startsWith('unverified') ? '로봇 이메일이 아직 인증되지 않았습니다. 받은 인증 메일의 링크를 눌러 주세요. (' + st + ')' : '로그인 실패: ' + st);
    process.exitCode = st.startsWith('login-fail') ? 1 : 0;
  } else {
    await page.reload({ waitUntil: 'load', timeout: 60000 });
    const isOwner = await page.waitForFunction(() => typeof OWNER !== 'undefined' && OWNER === true && typeof DB !== 'undefined' && !!DB, null, { timeout: 45000 }).then(() => true, () => false);
    if (!isOwner) {
      console.log('관리자 화면이 열리지 않았습니다. Firestore cfg/roles 의 owner 목록에 로봇 이메일(소문자)이 있는지 확인해 주세요.');
      process.exitCode = 1;
    } else {
      console.log('관리자 화면 열림. ' + Math.round(STAY / 1000) + '초 동안 처리합니다.');
      await sleep(STAY);
      /* 마지막으로 공개 화면 갱신이 끝날 때까지 기다림(최대 60초) */
      await page.evaluate(() => { try { schedulePub(0); } catch (_) {} });
      for (let i = 0; i < 30; i++) {
        await sleep(2000);
        const busy = await page.evaluate(() => { try { return !!(pubBusy || AUTOPUB || rmEndBusy || autoBusy || gfBusy); } catch (_) { return false; } });
        if (!busy && i >= 3) break;
      }
      const s = await page.evaluate(() => { try {
        return { games: (games || []).length, rooms: (rooms || []).length, pend: (rPend || []).filter(R => R.err !== '기록 대기 중').length, pub: (document.getElementById('pubnow') || {}).textContent || '' };
      } catch (_) { return {}; } });
      console.log('끝. 경기 ' + s.games + ' · 방 ' + s.rooms + ' · 확인 필요한 결과 ' + s.pend + '건 · ' + String(s.pub).trim().slice(0, 40));
    }
  }
} catch (e) {
  console.log('오류: ' + String(e && e.message || e).slice(0, 300)); process.exitCode = 1;
} finally {
  if (errs.length) console.log('페이지 오류 ' + errs.length + '건:\n' + [...new Set(errs)].slice(0, 5).join('\n'));
  await browser.close();
}
