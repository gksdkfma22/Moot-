const MSG: Record<string, string> = {
  LOGIN_REQUIRED: "로그인이 필요해요.",
  ONBOARDING_REQUIRED: "가입 동의를 먼저 마쳐 주세요.",
  CONSENT_REQUIRED: "필수 항목에 모두 동의해 주세요.",
  ACCOUNT_RESTRICTED: "지금은 이 계정으로 글이나 댓글을 쓸 수 없어요. MY에서 알림을 확인해 주세요.",
  RATE_LIMIT: "오늘 쓸 수 있는 개수를 넘었어요. 내일 다시 써 주세요.",
  PII_PHONE: "전화번호가 들어 있어요. 지우고 다시 올려 주세요.",
  PII_EMAIL: "이메일 주소가 들어 있어요. 지우고 다시 올려 주세요.",
  PII_RRN: "주민등록번호 형식이 들어 있어요. 지우고 다시 올려 주세요.",
  PII_GRADE_CLASS: "학년·반 정보가 들어 있어요. 아이가 특정될 수 있어 올릴 수 없어요.",
  NAMEISH_WARNING: "선생님이나 학생 이름처럼 보이는 표현이 있어요.",
  TOO_MANY_SCHOOLS: "학교는 3개까지 태그할 수 있어요.",
  TOO_MANY_TAGS: "키워드는 5개까지 고를 수 있어요.",
  TOO_MANY_INTERESTS: "관심 학교는 20개까지 등록할 수 있어요.",
  FORBIDDEN: "권한이 없어요.",
  NOT_FOUND: "글이 없거나 삭제됐어요.",
  OWN_CONTENT: "내가 쓴 글에는 할 수 없어요.",
  ALREADY_REPORTED: "이미 신고한 글이에요.",
  CANNOT_BLOCK_STAFF: "운영팀은 차단할 수 없어요.",
  VERIFY_REQUIRED: "이 학교 인증을 받은 학부모만 리뷰를 쓸 수 있어요.",
  ALUMNI_TOO_OLD: "졸업 후 3년 이내 학부모만 리뷰를 쓸 수 있어요.",
  REVIEW_EXISTS: "올해 이 학교 리뷰를 이미 썼어요.",
  REQUEST_PENDING: "검토 중인 인증 신청이 있어요.",
  ALREADY_VERIFIED: "이미 인증한 학교예요.",
  SOURCE_REQUIRED: "출처 URL과 확인일을 넣어 주세요.",
  PLAZA_CLOSED: "아직 열리지 않은 광장이에요.",
  BAD_INPUT: "입력한 내용을 다시 확인해 주세요.",
};

export function errorCode(e: unknown): string | null {
  const m = String((e as { message?: string })?.message ?? e ?? "");
  const hit = m.match(/MOOT:([A-Z_]+)/);
  return hit ? hit[1] : null;
}
export function errorMessage(e: unknown): string {
  const code = errorCode(e);
  if (code && MSG[code]) return MSG[code];
  return "잠시 후 다시 시도해 주세요.";
}
