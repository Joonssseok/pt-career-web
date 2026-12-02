import type { ExpertProfileViewProps } from "@/components/experts/ExpertProfileView";
import { profileExperienceYears } from "./experience-years";
import { hasPublicActivityContent } from "./presentation";
import { profileItemKey, type VersionContent } from "./types";

// Authenticated editor only; these ranges must never reach public profile props.
export type OwnExperienceRange = {
  key: string;
  start_date: string | null;
  end_date: string | null;
  is_current: boolean;
};

export function editorExperienceYears(
  expert: Pick<ExpertProfileViewProps["expert"], "experiences">,
  content: VersionContent,
  ownRanges?: readonly OwnExperienceRange[],
) {
  const selected = content.sections.includes("experiences")
    ? expert.experiences.filter(
        (row) =>
          !content.excluded?.includes(profileItemKey("experiences", row)),
      )
    : [];
  const keys = new Set(
    selected.map((row) => profileItemKey("experiences", row)),
  );
  const dates = ownRanges
    ? ownRanges.filter((row) => keys.has(row.key))
    : selected;
  const activities = content.activities.filter(
    (row) =>
      !content.excluded?.includes("damoa:" + row.id) &&
      hasPublicActivityContent(row),
  );
  return profileExperienceYears(dates, activities, null, true);
}
