"""로컬 Postgres 에서 MOOT 권한·흐름 검증. 사용: python3 run_db_tests.py <dbname>"""
import subprocess, sys, uuid
DB = sys.argv[1] if len(sys.argv) > 1 else 'moot'
fails = 0

def q(sql, user=None, role=None):
    pre = ''
    if role:
        pre = f"set role {role}; "
        if user: pre += f"set request.jwt.claim.sub = '{user}'; "
    r = subprocess.run(['su', 'postgres', '-c', f'psql -X -q -t -A -v ON_ERROR_STOP=1 -d {DB}'],
                       input=pre + sql, capture_output=True, text=True)
    return r.returncode == 0, (r.stdout.strip() + '\n' + r.stderr.strip()).strip()

def ok(name, sql, user=None, role='authenticated', expect=None):
    global fails
    good, out = q(sql, user, role)
    passed = good and (expect is None or out.splitlines()[-1:] == [str(expect)])
    out = out.splitlines()[-1] if out else out
    if not passed: fails += 1
    print(('PASS ' if passed else 'FAIL ') + name + ('' if passed else f'  -> {out[:300]}'))
    return out

def err(name, sql, code, user=None, role='authenticated'):
    global fails
    good, out = q(sql, user, role)
    passed = (not good) and code in out
    if not passed: fails += 1
    print(('PASS ' if passed else 'FAIL ') + name + ('' if passed else f'  -> {out[:300]}'))

A, B, C, ADM = (str(uuid.uuid4()) for _ in range(4))
for u in (A, B, C, ADM):
    q(f"insert into auth.users(id) values ('{u}')")
q(f"update profiles set role='admin' where id='{ADM}'")
# B, C 는 가입 7일이 지난 계정으로 (신고 가중치 검증)
q(f"update profiles set created_at = now() - interval '30 days' where id in ('{B}','{C}','{ADM}')")
school = q("select id from schools where name='다온중학교'")[1]
school2 = q("select id from schools where name='가람고등학교'")[1]

print('— 가입·온보딩')
ok('트리거로 profile 생성', f"select count(*) from profiles where id='{A}'", role=None, expect=1)
err('온보딩 전 글쓰기 차단', f"select create_post('제목입니다','본문입니다 내용','admit','question',null,'mi','{{}}',null)", 'ONBOARDING_REQUIRED', A)
err('동의 없이 온보딩 불가', "select complete_onboarding(false,true)", 'CONSENT_REQUIRED', A)
for u in (A, B, C, ADM):
    ok('온보딩 완료', "select complete_onboarding(true,true)", u)
err('비회원 글쓰기 불가', f"select create_post('제목','본문입니다','admit','question',null,null,'{{}}',null)", 'permission denied', role='anon')

print('— 직접 테이블 접근 차단')
err('posts 직접 읽기 불가', "select * from posts", 'permission denied', A)
err('posts 직접 쓰기 불가', f"insert into posts(plaza_id,category,kind,author_id,title,body) values (1,'free','info','{A}','제목','본문입니다')", 'permission denied', A)
err('profiles 읽기 불가', "select * from profiles", 'permission denied', A)
err('운영 함수 일반 회원 불가', "select * from admin_handle_report(1,true)", 'FORBIDDEN', A)
err('비공개 내부 함수 호출 불가', "select set_content_status('post','1','visible')", 'permission denied', A)

print('— 글 작성 검사')
pid = ok('질문 작성(학교 태그)', f"select create_post('다온중 분위기 어떤가요','이사를 앞두고 궁금해요.\n둘째 줄\n셋째 줄\n넷째 줄 비회원에겐 안 보임','mood','question','cheonan_seobuk',null,'{{{school}}}','pre')", A)
ok('학교급 자동 지정', f"select school_level from posts_public where id={pid}", A, expect='mi')
err('전화번호 차단', f"select create_post('연락주세요','010-1234-5678 로 연락','free','info',null,null,'{{}}',null)", 'PII_PHONE', A)
err('학년반 차단', f"select create_post('질문','2학년 3반 이야기예요','free','info',null,null,'{{}}',null)", 'PII_GRADE_CLASS', A)
err('학교 태그 글 실명 의심 경고', f"select create_post('담임 문제','담임 김철수 선생 너무해요','mood','info',null,null,'{{{school}}}',null)", 'NAMEISH_WARNING', A)
ok('경고 확인 후 등록', f"select create_post('담임 문제','담임 김철수 선생 너무해요','mood','info',null,null,'{{{school}}}',null,true) > 0", A, expect='t')
err('학교 태그 4개 불가', f"select create_post('제목입니다','본문입니다','free','info',null,null,array(select id from schools limit 4),null)", 'TOO_MANY_SCHOOLS', A)
err('일반 회원 가이드 불가', "select create_post('가이드','본문입니다','admit','guide',null,null,'{}',null)", 'FORBIDDEN', A)
ok('운영팀 가이드 작성', "select create_post('배정 절차 안내','본문입니다 안내','admit','guide',null,'mi','{}',null) > 0", ADM, expect='t')
ok('가이드 배지 operator', "select author_badge from posts_public where kind='guide'", A, expect='operator')
err('신규 계정 하루 글 3개 한도', "select create_post('세번째','본문입니다','free','info',null,null,'{}',null); select create_post('네번째','본문입니다','free','info',null,null,'{}',null)", 'RATE_LIMIT', A)

print('— 공개 뷰와 익명성')
ok('비회원은 본문 3줄만', f"select body_truncated from posts_public where id={pid}", role='anon', expect='t')
ok('회원은 전체 본문', f"select body like '%넷째 줄%' from posts_public where id={pid}", B, expect='t')
err('뷰에 author_id 없음', "select author_id from posts_public", 'does not exist', A)
ok('is_mine 본인만 참', f"select is_mine from posts_public where id={pid}", B, expect='f')
ok('비회원 댓글 안 보임', "select count(*) from comments_public", role='anon', expect=0)

print('— 댓글 익명 번호와 알림')
ok('B 댓글', f"select create_comment({pid},'저희 아이 다니는데 괜찮아요') > 0", B, expect='t')
ok('C 댓글', f"select create_comment({pid},'저도 궁금해요') > 0", C, expect='t')
ok('B 두번째 댓글', f"select create_comment({pid},'추가로 셔틀도 있어요') > 0", B, expect='t')
ok('글쓴이 댓글', f"select create_comment({pid},'답변 고마워요') > 0", A, expect='t')
ok('익명 번호 순서', f"select string_agg(alias_no::text, ',' order by id) from comments_public where post_id={pid}", A, expect='1,2,1,0')
ok('댓글 수 집계', f"select comment_count from posts_public where id={pid}", A, expect=4)
ok('작성자에게 알림 (본인 댓글 제외)', "select count(*) from my_notifications where kind='comment'", A, expect=3)
ok('남의 알림 안 보임', "select count(*) from my_notifications", C, expect=0)

print('— 도움돼요 · 해결됨 · 공감')
cid = q(f"set role authenticated; set request.jwt.claim.sub='{A}'; select id from comments_public where post_id={pid} order by id limit 1")[1]
ok('도움돼요 켜기', f"select toggle_reaction('comment_helpful','{cid}')", A, expect='t')
ok('도움돼요 집계', f"select helpful_count from comments_public where id={cid}", A, expect=1)
ok('도움돼요 끄기', f"select toggle_reaction('comment_helpful','{cid}')", A, expect='f')
err('본인 댓글 도움돼요 불가', f"select toggle_reaction('comment_helpful','{cid}')", 'OWN_CONTENT', B)
ok('해결됨 표시', f"select set_resolved({pid}, true); select is_resolved from posts_public where id={pid}", A, expect='t')
err('남의 글 해결됨 불가', f"select set_resolved({pid}, false)", 'FORBIDDEN', B)

print('— 리뷰 권한')
err('미인증 리뷰 불가', f"select create_review('{school}',4,'good','ok','good','good','ok','선생님들이 친절하고 좋아요','{{1,2}}',null,null,null,null)", 'VERIFY_REQUIRED', B)
err('남의 폴더 서류 불가', f"select request_verification('{school}','current',null,'notice','{A}/doc.jpg')", 'BAD_INPUT', B)
err('졸업 3년 초과 불가', f"select request_verification('{school}','alumni',2015,'notice','{B}/doc.jpg')", 'ALUMNI_TOO_OLD', B)
vid = ok('인증 신청', f"select request_verification('{school}','current',null,'notice','{B}/doc.jpg')", B)
err('중복 신청 불가', f"select request_verification('{school2}','current',null,'notice','{B}/d2.jpg')", 'REQUEST_PENDING', B)
ok('일반 회원은 인증 큐 안 보임', "select count(*) from admin_verification_queue", A, expect=0)
ok('운영자는 인증 큐 보임', "select count(*) from admin_verification_queue", ADM, expect=1)
ok('승인하면 서류 경로 반환', f"select admin_review_verification('{vid}', true)", ADM, expect=f'{B}/doc.jpg')
ok('승인 후 서류 경로 삭제', f"select count(*) from verification_requests where id='{vid}' and doc_path is null", role=None, expect=1)
ok('감사 로그 기록', "select count(*) from admin_audit_logs where action='approve'", role=None, expect=1)
rid = ok('인증 후 리뷰 작성', f"select create_review('{school}',4,'good','ok','good','good','unknown','선생님들이 친절하고 좋아요','{{1,3}}','','',null,null)", B)
err('같은 해 중복 리뷰 불가', f"select create_review('{school}',5,'good','ok','good','good','ok','두번째 리뷰는 안 돼요 정말로','{{}}',null,null,null,null)", 'REVIEW_EXISTS', B)
err('다른 학교 리뷰 불가', f"select create_review('{school2}',4,'good','ok','good','good','ok','다른 학교 리뷰입니다 정말','{{}}',null,null,null,null)", 'VERIFY_REQUIRED', B)
ok('리뷰 1개면 평균 숨김', f"select coalesce(overall_avg::text,'null') || '/' || review_count from school_review_summary where school_id='{school}'", role='anon', expect='null/1')
ok('인증 5명 미만 배지 합침', f"select badge from reviews_public where id='{rid}'", A, expect='verified')
ok('리뷰 월 단위 표시', f"select month ~ '^[0-9]{{4}}\\.[0-9]{{2}}$' from reviews_public where id='{rid}'", A, expect='t')
ok('인증 학교 태그 글에 배지', f"select create_post('다온중 셔틀 정보','셔틀 시간 공유해요','commute','info',null,null,'{{{school}}}',null,true); select author_badge from posts_public where title='다온중 셔틀 정보'", B, expect='verified')
nid = ok('무관한 글 작성', "select create_post('그냥 질문','학원 추천 부탁해요','study','question',null,'mi','{}',null)", B)
ok('무관한 글에는 배지 없음', f"select coalesce(author_badge,'none') from posts_public where id={nid}", B, expect='none')

print('— 신고 · 차단')
err('본인 글 신고 불가', f"select report_content('post','{pid}','spam')", 'OWN_CONTENT', A)
ok('B 신고(인증 3점)', f"select report_content('post','{pid}','defamation')", B)
err('중복 신고 불가', f"select report_content('post','{pid}','spam')", 'ALREADY_REPORTED', B)
ok('아직 공개', f"select count(*) from posts_public where id={pid}", A, expect=1)
ok('C 신고(7일+ 2점) — 합계 5, 아직 공개', f"select report_content('post','{pid}','abuse'); select count(*) from posts_public where id={pid}", C, expect=1)
ok('운영자 신고 큐', f"select report_count from admin_report_queue where target_id='{pid}'", ADM, expect=2)
ok('신고 기각', f"select admin_handle_report((select report_id from admin_report_queue where target_id='{pid}'), false)", ADM)
ok('차단', f"select block_author('post','{pid}')", C)
ok('차단하면 글 안 보임', f"select count(*) from posts_public where id={pid}", C, expect=0)
ok('차단하면 댓글도 안 보임', f"select count(*) from comments_public where post_id={pid} and alias_no=0", C, expect=0)
key = ok('차단 목록은 해시 키만', "select block_key from my_blocks()", C)
ok('차단 해제', f"select unblock('{key}'); select count(*) from posts_public where id={pid}", C, expect=1)
err('운영자 차단 불가', "select block_author('post',(select id::text from posts_public where kind='guide' limit 1))", 'CANNOT_BLOCK_STAFF', C)

print('— 자동 숨김 · 제재')
q(f"update profiles set created_at = now() - interval '30 days' where id='{A}'")
p2 = q(f"set role authenticated; set request.jwt.claim.sub='{A}'; select create_post('신고 대상 글','문제 있는 내용','free','info',null,null,'{{}}',null)")[1]
ok('인증 3 + 일반 2', f"select report_content('post','{p2}','abuse')", B); ok('', f"select report_content('post','{p2}','abuse')", C)
D = str(uuid.uuid4()); q(f"insert into auth.users(id) values ('{D}')"); q(f"update profiles set created_at = now() - interval '30 days' where id='{D}'")
ok('온보딩 D', "select complete_onboarding(true,true)", D)
ok('합계 7 → 자동 숨김', f"select report_content('post','{p2}','abuse'); select count(*) from posts_public where id={p2}", D, expect=0)
ok('정지 제재', f"select admin_sanction('post','{p2}','suspend',3,'비방')", ADM)
err('정지되면 글쓰기 불가', "select create_post('다시','본문입니다','free','info',null,null,'{}',null)", 'ACCOUNT_RESTRICTED', A)
ok('제재 알림', "select count(*) from my_notifications where kind='sanction'", A, expect=1)

print('— 관심 학교 알림 · 공식 통학')
ok('관심 학교 등록', f"select toggle_interest('{school2}')", C, expect='t')
ok('관심 학교 새 글 알림', f"select create_post('가람고 질문','가람고 급식 어떤가요','life','question',null,null,'{{{school2}}}',null) > 0", B, expect='t')
ok('C 가 알림 받음', "select count(*) from my_notifications where kind='interest_post'", C, expect=1)
err('출처 없이 통학 정보 불가', f"select admin_upsert_commute('{school2}', true, '운영', '', current_date)", 'SOURCE_REQUIRED', ADM)
ok('통학 정보 입력', f"select admin_upsert_commute('{school2}', true, '천안역 방면 셔틀 2개 노선', 'https://example.org/notice', current_date); select has_school_bus from school_commute_official where school_id='{school2}'", ADM, expect='t')
err('일반 회원 통학 정보 불가', f"select admin_upsert_commute('{school2}', false, 'x', 'https://a.b', current_date)", 'FORBIDDEN', C)
ok('학교 목록 뷰', f"select story_count >= 1 from schools_public where id='{school2}'", role='anon', expect='t')

print('— 탈퇴')
ok('탈퇴', "select withdraw()", C)
err('탈퇴 후 활동 불가', f"select create_comment({pid},'안녕')", 'ACCOUNT_RESTRICTED', C)
ok('탈퇴 시 이메일 삭제', f"select email like 'withdrawn-%@deleted.invalid' and banned_until = 'infinity' from auth.users where id = '{C}'", None, role=None, expect='t')
ok('탈퇴 후에도 글·댓글은 남음', f"select (select count(*) from posts where author_id = '{C}') + (select count(*) from comments where author_id = '{C}') > 0", None, role=None, expect='t')

print(f'\n{"모두 통과" if not fails else f"실패 {fails}건"}')
sys.exit(1 if fails else 0)
