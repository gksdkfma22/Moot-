"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { errorCode, errorMessage } from "@/lib/errors";

export type Result<T = null> = { ok: true; data: T } | { ok: false; error: string; code: string | null };

async function call<T>(fn: string, args: Record<string, unknown>, paths: string[] = []): Promise<Result<T>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(fn, args);
  if (error) {
    if (errorCode(error) === "ONBOARDING_REQUIRED") redirect("/onboarding");
    if (!errorCode(error)) console.error(`[rpc ${fn}]`, error.message);
    return { ok: false, error: errorMessage(error), code: errorCode(error) };
  }
  paths.forEach((p) => revalidatePath(p, p === "/" ? "layout" : undefined));
  return { ok: true, data: data as T };
}

// ── 가입
export async function completeOnboarding(age: boolean, terms: boolean) {
  return call("complete_onboarding", { p_age_ok: age, p_terms_ok: terms }, ["/"]);
}
export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/");
}
export async function withdraw() {
  const r = await call("withdraw", {});
  if (!r.ok) return r;
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/?withdrawn=1");
}

// ── 글
export type PostInput = {
  title: string; body: string; category: string; kind: string; region: string | null; level: string | null;
  schoolIds: string[]; selfTag: string | null; ack: boolean;
};
export async function createPost(i: PostInput) {
  return call<number>("create_post", {
    p_title: i.title, p_body: i.body, p_category: i.category, p_kind: i.kind, p_region: i.region, p_level: i.level,
    p_school_ids: i.schoolIds, p_self_tag: i.selfTag, p_ack_warning: i.ack,
  }, ["/", "/plaza"]);
}
export async function updatePost(id: number, title: string, body: string, ack: boolean) {
  return call("update_post", { p_id: id, p_title: title, p_body: body, p_ack_warning: ack }, [`/post/${id}`]);
}
export async function deletePost(id: number) { return call("delete_post", { p_id: id }, ["/", "/plaza"]); }
export async function setResolved(id: number, v: boolean) { return call("set_resolved", { p_id: id, p_resolved: v }, [`/post/${id}`, "/plaza"]); }
export async function recordView(id: number) { const s = await createClient(); await s.rpc("record_view", { p_id: id }); }

// ── 댓글
export async function createComment(postId: number, body: string) {
  return call<number>("create_comment", { p_post_id: postId, p_body: body }, [`/post/${postId}`]);
}
export async function deleteComment(id: number, postId: number) { return call("delete_comment", { p_id: id }, [`/post/${postId}`]); }

// ── 반응 · 저장 · 관심
export async function toggleReaction(type: string, target: string, path: string) {
  return call<boolean>("toggle_reaction", { p_type: type, p_target: target }, [path]);
}
export async function toggleBookmark(postId: number) { return call<boolean>("toggle_bookmark", { p_post_id: postId }, [`/post/${postId}`, "/me"]); }
export async function toggleInterest(schoolId: string) { return call<boolean>("toggle_interest", { p_school_id: schoolId }, ["/", "/find", `/school/${schoolId}`, "/me/interests"]); }
export async function markAllRead() { return call("mark_notifications_read", {}, ["/", "/alerts"]); }

// ── 신고 · 차단
export async function report(type: string, target: string, reason: string, detail: string) {
  return call("report_content", { p_type: type, p_target: target, p_reason: reason, p_detail: detail });
}
export async function blockAuthor(type: string, target: string) { return call("block_author", { p_type: type, p_target: target }, ["/", "/plaza"]); }
export async function unblock(key: string) { return call("unblock", { p_key: key }, ["/me"]); }

// ── 인증 · 리뷰
export async function requestVerification(schoolId: string, relation: string, gradYear: number | null, docKind: string, docPath: string) {
  return call<string>("request_verification", { p_school_id: schoolId, p_relation: relation, p_grad_year: gradYear, p_doc_kind: docKind, p_doc_path: docPath }, ["/me"]);
}
export type ReviewInput = {
  schoolId: string; overall: number; items: Record<string, string>; oneLiner: string; tagIds: number[];
  pros: string; cons: string; detail: string; tip: string;
};
export async function createReview(i: ReviewInput) {
  return call<string>("create_review", {
    p_school_id: i.schoolId, p_overall: i.overall,
    p_academics: i.items.academics, p_communication: i.items.communication, p_facilities: i.items.facilities,
    p_student_life: i.items.student_life, p_commute: i.items.commute,
    p_one_liner: i.oneLiner, p_tag_ids: i.tagIds, p_pros: i.pros, p_cons: i.cons, p_detail: i.detail, p_tip: i.tip,
  }, [`/school/${i.schoolId}`, `/school/${i.schoolId}/reviews`, "/"]);
}

// ── 운영
export async function adminOpenDoc(requestId: string) {
  const r = await call<string | null>("admin_open_doc", { p_request_id: requestId });
  if (!r.ok || !r.data) return r.ok ? { ok: false as const, error: "서류가 없어요.", code: null } : r;
  const supabase = await createClient();
  const { data, error } = await supabase.storage.from("verification-docs").createSignedUrl(r.data, 60);
  if (error || !data) return { ok: false as const, error: "서류를 열 수 없어요.", code: null };
  return { ok: true as const, data: data.signedUrl };
}
export async function adminReviewVerification(id: string, approve: boolean, reason: string) {
  const r = await call<string | null>("admin_review_verification", { p_id: id, p_approve: approve, p_reason: reason }, ["/admin"]);
  if (r.ok && r.data) {
    // 처리한 서류는 바로 삭제한다 (기획서 10장: 처리 후 7일 내 삭제 — 즉시 삭제로 운영)
    const supabase = await createClient();
    const { error } = await supabase.storage.from("verification-docs").remove([r.data]);
    if (error) console.error("[verification doc delete]", error.message);
  }
  return r;
}
export async function adminHandleReport(reportId: number, accept: boolean) { return call("admin_handle_report", { p_report_id: reportId, p_accept: accept }, ["/admin", "/", "/plaza"]); }
export async function adminSanction(type: string, target: string, kind: string, days: number, reason: string) {
  return call("admin_sanction", { p_type: type, p_target: target, p_kind: kind, p_days: days, p_reason: reason }, ["/admin"]);
}
export async function adminUpsertCommute(schoolId: string, hasBus: boolean | null, summary: string, url: string, checked: string) {
  return call("admin_upsert_commute", { p_school_id: schoolId, p_has_bus: hasBus, p_summary: summary, p_source_url: url, p_checked: checked }, [`/school/${schoolId}/commute`]);
}
export async function adminPin(id: number, pinned: boolean) { return call("admin_pin_post", { p_id: id, p_pinned: pinned }, ["/", "/plaza"]); }
