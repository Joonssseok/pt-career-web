import type { SupabaseClient } from "@supabase/supabase-js";
import type { ExpertListItem } from "@/app/experts/ExpertCard";
import {
  applyVersion,
  LIVE_PROFILE_PUBLISH_ENABLED,
  type Representative,
} from "./types";

export function representativeExpert(
  representative: Representative,
  current: Pick<Representative["expert"], "profile_image_path">,
): Representative["expert"] {
  // The portrait belongs to the account; the selected history stays published.
  return applyVersion(
    {
      ...representative.expert,
      profile_image_path: current.profile_image_path,
    },
    representative.content,
  );
}
export async function representativeCards(
  supabase: SupabaseClient,
  rows: ExpertListItem[],
): Promise<ExpertListItem[]> {
  if (!LIVE_PROFILE_PUBLISH_ENABLED || !rows.length) return rows;
  const { data, error } = await supabase.rpc("get_representative_profiles", {
    p_profile_ids: rows.map((r) => r.id),
  });
  if (error) throw new Error("대표 프로필을 불러오지 못했습니다.");
  const versions = (data || []) as Representative[];
  return rows.map((row) => {
    const v = versions.find((item) => item.profile_id === row.id);
    return v
      ? {
          ...row,
          display_name: v.expert.display_name,
          headline: v.content.headline,
          total_experience_years:
            v.content.totalExperiencePublic === true
              ? (v.expert.total_experience_years ?? null)
              : null,
          workplace_region: v.expert.workplace_region,
          // Use only the published, public contact DTO; legacy workplace selections may be stale.
          workplace_center_name:
            v.expert.contact_inquiry?.address?.name?.trim() || null,
        }
      : { ...row, workplace_center_name: null };
  });
}
