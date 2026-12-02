import EditForm from "@/app/expert/edit/EditForm";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AccountSidebar } from "@/components/AccountSidebar";
import type { ExpertProfileViewProps } from "@/components/experts/ExpertProfileView";
import {
  profileItemKey,
  type ProfileVersion,
} from "@/lib/profile-versions/types";
import { ProfileVersionManager } from "./ProfileVersionManager";
import { getOwnProfileDetailImages } from "@/app/actions/profile-detail-images";
import { publicReviewCount } from "@/lib/profile-evidence/public-review-count";
export default async function ProfileVersionsPage({
  searchParams,
}: {
  searchParams: Promise<{ profile?: string; new?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/my/profiles");
  const query = await searchParams;
  const [{ data: versions, error }, { data: base }] = await Promise.all([
    supabase
      .from("profile_versions")
      .select(
        "id,title,draft_content,published_content,is_representative,updated_at,published_at",
      )
      .eq("owner_id", user.id)
      .order("created_at"),
    supabase
      .from("profiles")
      .select(
        "id,display_name,headline,introduction,verification_status,is_public,suspended_at,deletion_requested_at,experience_period_visible",
      )
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);
  if (error)
    throw new Error(
      "프로필 목록을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.",
    );
  let expert: ExpertProfileViewProps["expert"] | null = null;
  // This authenticated, owner-scoped page is the only client receiving private legacy ranges.
  const { data: ownExperiences, error: experienceError } = base
    ? await supabase
        .from("experiences")
        .select(
          "organization_name,position,start_date,end_date,is_current,description,period_visible",
        )
        .eq("profile_id", base.id)
        .eq("owner_visible", true)
    : { data: [], error: null };
  if (experienceError)
    throw new Error(
      "경력 기간을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.",
    );
  const ownExperienceRanges = (ownExperiences ?? []).map(
    ({ period_visible, ...row }) => ({
      key: profileItemKey("experiences", {
        ...row,
        start_date:
          base?.experience_period_visible && period_visible
            ? row.start_date
            : null,
        end_date:
          base?.experience_period_visible && period_visible
            ? row.end_date
            : null,
      }),
      start_date: row.start_date,
      end_date: row.end_date,
      is_current: row.is_current,
    }),
  );
  if (base) {
    const { data } = await supabase
      .from("public_expert_detail")
      .select("*")
      .eq("id", base.id)
      .maybeSingle();
    expert = data as ExpertProfileViewProps["expert"] | null;
  }
  const { data: gallery } = base
    ? await supabase
        .from("profile_gallery_images")
        .select("id,image_path,caption")
        .eq("profile_id", base.id)
        .eq("owner_visible", true)
        .order("display_order")
    : { data: [] };
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <AccountSidebar />
      <main className="min-w-0 flex-1 px-4 py-8 sm:px-8">
        <ProfileVersionManager
          key={query.new === "1" ? "new" : query.profile || "list"}
          owner={user.id}
          versions={(versions || []) as ProfileVersion[]}
          selectedId={query.profile}
          startNew={query.new === "1"}
          base={base}
          expert={expert}
          ownExperienceRanges={ownExperienceRanges}
          publishedVerifiedCount={
            base ? await publicReviewCount(supabase, base.id) : 0
          }
          galleryImages={(gallery ?? []).map((row) => ({
            id: row.id,
            imagePath: row.image_path,
            caption: row.caption ?? "",
          }))}
          detailImagesState={
            query.profile
              ? await getOwnProfileDetailImages(query.profile)
              : undefined
          }
          commonEditor={<EditForm embedded commonOnly />}
        />
      </main>
    </div>
  );
}
