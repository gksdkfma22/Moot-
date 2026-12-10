import "server-only";
import { cache } from "react";
import { createClient } from "./supabase/server";
import type { Me, Region } from "./types";

export const db = cache(createClient);

/** 로그인한 회원 정보. 로그인 전이면 null */
export const getMe = cache(async (): Promise<Me | null> => {
  const supabase = await db();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return null;
  const { data } = await supabase.rpc("me");
  return (data as Me) ?? null;
});

export const isStaff = (me: Me | null) => !!me && ["moderator", "operator", "admin"].includes(me.role);
export const isOperator = (me: Me | null) => !!me && ["operator", "admin"].includes(me.role);

export const getRegions = cache(async (): Promise<Region[]> => {
  const supabase = await db();
  const { data } = await supabase.from("regions").select("id, code, short_name").order("sort");
  return data ?? [];
});

export const POST_COLS = "*";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const getSchool = cache(async (id: string) => {
  if (!UUID.test(id)) return null;
  const supabase = await db();
  const { data } = await supabase.from("schools_public").select("*").eq("id", id).maybeSingle();
  return (data as import("./types").School) ?? null;
});
export const getReviewSummary = cache(async (id: string) => {
  const supabase = await db();
  const { data } = await supabase.from("school_review_summary").select("*").eq("school_id", id).maybeSingle();
  return (data as import("./types").ReviewSummary) ?? null;
});
