const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const { sign } = require('./gateway.js');
const BASE = 'http://localhost:3100';
const sql = (q) => execSync(`su postgres -c "psql -X -q -t -A -d moot"`, { input: q }).toString().trim();
const U1 = 'aaaaaaaa-0000-4000-8000-000000000001', U2 = 'aaaaaaaa-0000-4000-8000-000000000002', ADM = 'aaaaaaaa-0000-4000-8000-000000000003';
sql(`insert into auth.users(id,email) values ('${U1}','a@x.kr'),('${U2}','b@x.kr'),('${ADM}','c@x.kr') on conflict do nothing;
 update profiles set terms_agreed_at=now(), age_confirmed_at=now(), age_policy_version=1, created_at=now()-interval '30 days' where id in ('${U2}','${ADM}');
 update profiles set role='admin' where id='${ADM}';`);
const garam = sql(`select id from schools where name='가람고등학교'`), daon = sql(`select id from schools where name='다온중학교'`);

function cookieFor(uid, email) {
  const exp = Math.floor(Date.now() / 1000) + 86400;
  const access_token = sign({ sub: uid, role: 'authenticated', aud: 'authenticated', email, exp, iat: exp - 86400, session_id: 's' + uid.slice(-1) });
  const session = { access_token, refresh_token: 'local', expires_in: 86400, expires_at: exp, token_type: 'bearer', user: { id: uid, email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() } };
  return { name: 'sb-localhost-auth-token', value: 'base64-' + Buffer.from(JSON.stringify(session)).toString('base64url'), url: BASE };
}
const errs = []; let fails = 0;
const check = (name, cond, extra = '') => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : '  ' + extra)); };

(async () => {
  const b = await chromium.launch();
  async function ctx(uid, email, desktop = false) {
    const c = await b.newContext(desktop ? { viewport: { width: 1280, height: 900 } } : { ...devices['iPhone 13'] });
    if (uid) await c.addCookies([cookieFor(uid, email)]);
    const p = await c.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !/jsdelivr|pretendard|ERR_|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
    await p.route(/jsdelivr/, (r) => r.abort());
    p.on('dialog', (d) => d.accept());
    const go = p.goto.bind(p); p.goto = (u) => go(u, { waitUntil: 'networkidle' });
    return p;
  }
  const text = async (p) => (await p.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ');
  const sw = async (p, n) => { const w = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); check(`${n}: 가로 넘침 없음`, w[0] <= w[1], w.join('/')); };

  console.log('— 비회원');
  const g = await ctx();
  await g.goto(BASE); check('홈 열림', (await text(g)).includes('MOOT에서 함께 나눠요')); await sw(g, '홈'); await g.screenshot({ path: 'g-home.png' });
  await g.goto(BASE + '/find?q=다온'); check('학교 검색', (await text(g)).includes('다온중학교') && (await text(g)).includes('검색 결과 1개'));
  await g.goto(BASE + '/find?level=hi'); check('학교급 필터', (await g.$$('.scard')).length === 4, String((await g.$$('.scard')).length));
  await g.goto(BASE + '/school/' + daon); check('학교 개요', (await text(g)).includes('다온중학교') && (await text(g)).includes('학생 수')); await sw(g, '학교 개요'); await g.screenshot({ path: 'g-school.png' });
  await g.goto(BASE + '/write'); check('비회원 글쓰기 → 로그인', g.url().includes('/login'));
  await g.goto(BASE + '/school/' + daon + '/reviews'); check('비회원 리뷰 → 로그인 안내', (await text(g)).includes('로그인하고 리뷰 보기'));

  console.log('— 회원 U1 (가입 동의 전)');
  const a = await ctx(U1, 'a@x.kr');
  await a.goto(BASE + '/'); await a.waitForLoadState('networkidle'); check('동의 전 → 가입 동의 화면', a.url().includes('/onboarding'), a.url());
  await a.check('label.opt >> nth=0 >> input'); await a.check('label.opt >> nth=1 >> input');
  await a.click('button:has-text("시작하기")'); await a.waitForURL((u) => !u.pathname.includes('onboarding'));
  check('동의 후 홈', (await text(a)).includes('MOOT'));
  // 글쓰기: 개인정보 차단 → 정상 등록
  await a.goto(BASE + `/write?kind=question&school=${daon}`);
  await a.selectOption('#wc', 'mood'); await a.fill('#wt', '다온중 분위기 어떤가요');
  await a.fill('#wb', '연락은 010-1234-5678 로 주세요'); await a.click('button:has-text("올리기")');
  check('전화번호 차단', (await text(a)).includes('전화번호가 들어 있어요'));
  await a.fill('#wb', '이사 예정이라 궁금해요.\n둘째 줄\n셋째 줄\n넷째 줄은 비회원에게 안 보여요'); await a.selectOption('#ws', 'pre');
  await a.click('button:has-text("올리기")'); await a.waitForURL(/\/post\/\d+/);
  const postUrl = a.url(); const pid = postUrl.split('/').pop();
  const t1 = await text(a);
  check('질문 등록·학교 태그', t1.includes('다온중 분위기 어떤가요') && t1.includes('다온중학교') && t1.includes('예비 학부모 (본인 선택)'));
  check('작성자 배지 없음(미인증)', !t1.includes('학부모 인증'));
  await sw(a, '게시글'); await a.screenshot({ path: 'a-post.png' });

  console.log('— 비회원 본문 3줄');
  await g.goto(postUrl); const gt = await text(g);
  check('비회원은 앞 3줄만', gt.includes('셋째 줄') && !gt.includes('넷째 줄') && gt.includes('전체 글과 답변은 로그인하면'));

  console.log('— 회원 U2 댓글 · 알림 · 도움돼요');
  const c2 = await ctx(U2, 'b@x.kr');
  await c2.goto(postUrl); await c2.fill('input[aria-label="댓글"]', '저희 아이 다니는데 분위기 좋아요'); await c2.click('button[aria-label="보내기"]');
  await c2.waitForSelector('text=저희 아이 다니는데 분위기 좋아요');
  check('댓글 익명1', (await text(c2)).includes('익명1'));
  await a.goto(BASE + '/alerts'); check('작성자 알림', (await text(a)).includes('내 질문에 답변이 달렸어요'));
  await a.click('text=모두 읽음'); await a.waitForTimeout(500);
  check('모두 읽음', (await a.$$('.al.new')).length === 0);
  await a.goto(postUrl); await a.click('button:has-text("도움돼요")'); await a.waitForTimeout(600);
  await a.reload(); check('가장 도움된 답변', (await text(a)).includes('가장 도움된 답변'));
  await a.click('button:has-text("해결됐어요")'); await a.waitForTimeout(600); await a.reload();
  check('해결됨 표시', (await text(a)).includes('해결됨'));
  await a.click('button[aria-label="공감"]'); await a.waitForTimeout(400);
  await a.click('button[aria-label="저장"]'); await a.waitForTimeout(400);
  await a.goto(BASE + '/me'); { const n = ((await text(a)).match(/다온중 분위기 어떤가요/g) || []).length; check('MY 저장한 글·내가 쓴 글', n === 2, 'count=' + n); }

  console.log('— 신고 · 차단');
  await c2.goto(postUrl); await c2.click('.who button[aria-label="더보기"]'); await c2.click('dialog[open] >> text=신고하기');
  await c2.check('dialog[open] >> text=근거 없는 비방'); await c2.click('dialog[open] >> button:has-text("신고 접수")'); await c2.waitForTimeout(600);
  check('신고 접수', (await text(c2)).includes('신고가 접수됐어요'));
  await c2.click('.who button[aria-label="더보기"]'); await c2.click('dialog[open] >> text=작성자 차단하기'); await c2.waitForTimeout(800);
  await c2.goto(BASE + '/plaza'); check('차단하면 광장에서 안 보임', !(await text(c2)).includes('다온중 분위기 어떤가요'));
  await c2.goto(BASE + '/me'); check('차단 목록 1명', (await text(c2)).includes('차단한 작성자 1명'));
  await c2.click('.card button:has-text("해제")'); await c2.waitForTimeout(800);
  await c2.goto(BASE + '/plaza'); check('해제 후 다시 보임', (await text(c2)).includes('다온중 분위기 어떤가요'));

  console.log('— 인증 · 리뷰 (서류 업로드는 storage 없이 DB 로 대신)');
  sql(`set role authenticated; set request.jwt.claim.sub='${U2}'; select request_verification('${garam}','current',null,'notice','${U2}/doc.jpg');`);
  await c2.goto(BASE + `/school/${garam}/reviews`); check('미인증 → 인증 안내', (await text(c2)).includes('학교 인증하고 리뷰 쓰기'));
  const ad = await ctx(ADM, 'c@x.kr', true);
  await ad.goto(BASE + '/admin?tab=verify'); check('운영 도구 인증 큐', (await text(ad)).includes('가람고등학교'));
  await ad.click('button:has-text("승인")'); await ad.waitForTimeout(1000);
  check('승인 후 큐 비움', (await text(ad)).includes('검토할 인증 신청이 없어요'));
  await ad.goto(BASE + '/admin'); check('신고 큐', (await text(ad)).includes('다온중 분위기 어떤가요') && !(await text(ad)).includes(U1));
  await ad.screenshot({ path: 'd-admin.png' });
  await ad.click('button:has-text("기각")'); await ad.waitForTimeout(800);
  check('신고 기각', (await text(ad)).includes('처리할 신고가 없어요'));
  await c2.goto(BASE + '/alerts'); check('승인 알림', (await text(c2)).includes('학교 인증이 승인됐어요'));
  await c2.goto(BASE + `/school/${garam}/reviews`); await c2.click('text=리뷰 작성하기'); await c2.waitForURL(/\/review\//);
  await c2.click('button[aria-label="4점"]');
  for (const g2 of await c2.$$('.choice .seg')) await (await g2.$('button:has-text("좋아요")')).click();
  await c2.fill('#ro', '선생님들이 아이 이야기를 잘 들어주세요'); await c2.click('.tagpick button >> nth=0');
  await sw(c2, '리뷰 작성'); await c2.screenshot({ path: 'c-review-form.png', fullPage: true });
  await c2.click('button:has-text("리뷰 등록")'); await c2.waitForURL(/\/reviews$/);
  const rt = await text(c2);
  check('리뷰 등록·평균 숨김(1개)', rt.includes('선생님들이 아이 이야기를 잘 들어주세요') && rt.includes('3개 이상 모이면'));
  check('배지 합침(인증 5명 미만)', rt.includes('인증 학부모'));
  check('월 단위 날짜', /20\d\d\.\d\d/.test(rt) && !/20\d\d\.\d\d\.\d\d/.test(rt.split('선생님들이')[1] || ''));
  await c2.goto(BASE + `/school/${garam}/reviews`); check('올해 중복 리뷰 막힘', (await text(c2)).includes('올해 리뷰를 이미 남겼어요'));

  console.log('— 운영팀 가이드 · 통학');
  await ad.goto(BASE + '/write?kind=guide'); await ad.selectOption('#wc', 'admit');
  await ad.fill('#wt', '천안·아산 중학교 배정 절차'); await ad.fill('#wb', '교육청 공지를 기준으로 정리했어요.'); await ad.click('button:has-text("올리기")');
  await ad.waitForURL(/\/post\/\d+/); check('가이드 등록', (await text(ad)).includes('운영팀 가이드') && (await text(ad)).includes('MOOT 운영팀'));
  await ad.goto(BASE + `/school/${garam}/commute`); await ad.click('text=공식 통학 정보 입력');
  await ad.selectOption('#cb', 'y'); await ad.fill('#cs', '천안역 방면 2개 노선'); await ad.fill('#cu', 'https://example.org/notice'); await ad.click('form button:has-text("저장")'); await ad.waitForTimeout(1000);
  check('공식 통학 정보', (await text(ad)).includes('통학버스 운영') && (await text(ad)).includes('천안역 방면 2개 노선'));

  console.log('— 관심 학교 · 화면');
  await c2.goto(BASE + '/find'); await c2.click(`.scard:has-text("다온중학교") .heart`); await c2.waitForTimeout(600);
  await c2.goto(BASE + '/me/interests'); check('관심 학교 추가', (await text(c2)).includes('다온중학교'));
  const d = await ctx(U2, 'b@x.kr', true);
  for (const [n, path] of [['home', '/'], ['school', `/school/${daon}`], ['board', `/school/${daon}/board`], ['plaza', '/plaza'], ['find', '/find']]) {
    await d.goto(BASE + path); await d.screenshot({ path: `d-${n}.png` }); await sw(d, 'PC ' + n);
  }
  for (const [n, path] of [['home', '/'], ['board', `/school/${daon}/board`], ['reviews', `/school/${garam}/reviews`], ['plaza', '/plaza'], ['me', '/me'], ['find', '/find']]) {
    await c2.goto(BASE + path); await c2.screenshot({ path: `m-${n}.png` }); await sw(c2, '모바일 ' + n);
  }
  console.log('\n페이지 오류:', errs.length ? errs : '없음');
  console.log(fails ? `실패 ${fails}건` : '모두 통과');
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
