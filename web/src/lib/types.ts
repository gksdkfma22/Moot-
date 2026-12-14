export type SchoolRef = { id: string; name: string; level: string };
export type Post = {
  id: number; plaza: string; region_tag: string | null; school_level: string | null; category: string;
  kind: "question" | "info" | "guide"; is_resolved: boolean; is_pinned: boolean; self_tag: string | null;
  author_badge: string | null; author_school?: string | null; title: string; body: string; body_truncated: boolean;
  like_count: number; comment_count: number; view_count: number; created_at: string; edited_at: string | null;
  is_mine: boolean; liked: boolean; bookmarked: boolean; schools: SchoolRef[]; school_ids: string[];
};
export type Comment = {
  id: number; post_id: number; alias_no: number; author_badge: string | null; author_school?: string | null; body: string;
  like_count: number; helpful_count: number; created_at: string; is_mine: boolean; liked: boolean; helped: boolean;
};
export type School = {
  id: string; name: string; level: string; founding: string | null; hs_type: string | null; coed: string | null;
  address: string | null; dong: string | null; homepage: string | null; is_sample: boolean; data_source: string; data_as_of: string;
  created_at: string; region_code: string; region_name: string; students: number | null; classes: number | null; teachers: number | null;
  stats_source: string | null; stats_as_of: string | null; review_count: number; overall_avg: number | null;
  story_count: number; new_story_count: number; is_interest: boolean;
  neis_code?: string | null; edu_office_code?: string | null;
};
export type Review = {
  id: string; school_id: string; badge: string; overall: number;
  academics: string; communication: string; facilities: string; student_life: string; commute: string;
  one_liner: string; pros: string | null; cons: string | null; detail: string | null; tip: string | null;
  helpful_count: number; month: string; tags: string[]; is_mine: boolean; helped: boolean;
};
export type ReviewSummary = {
  school_id: string; review_count: number; overall_avg: number | null;
  items: Record<string, Record<"good" | "ok" | "bad" | "unknown", number>> | null; top_tags: string[] | null;
};
export type Me = {
  role: "user" | "moderator" | "operator" | "admin"; status: string; suspended_until: string | null; onboarded: boolean;
  memberships: { school_id: string; school_name: string; relation: "current" | "alumni"; grad_year: number | null }[];
  request: { id: string; school_id: string; school_name: string; relation: string; status: string; reject_reason: string | null; created_at: string } | null;
  unread: number; blocks: number;
};
export type Region = { id: number; code: string; short_name: string };
