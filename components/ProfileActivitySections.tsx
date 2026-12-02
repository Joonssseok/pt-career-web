import type { ProfileActivity } from "@/lib/profile-versions/types";
import { formatActivityPeriod } from "@/lib/activity-period";
import { ProfileSectionCard } from "@/components/experts/ProfileSectionCard";
import styles from "./experts/ExpertProfileView.module.css";
import {
  ProfileEvidencePublic,
  type PublicItemReview,
} from "@/components/ProfileEvidencePublic";
import {
  publicActivity,
  hasPublicActivityContent,
} from "@/lib/profile-versions/presentation";
export function profileActivityCards({
  activities,
  renderItemActions,
  itemReviews,
}: {
  activities: ProfileActivity[];
  renderItemActions?: (id: string) => React.ReactNode;
  itemReviews?: ReadonlyMap<string, PublicItemReview>;
}) {
  activities = renderItemActions
    ? activities
    : activities.filter(hasPublicActivityContent);
  if (!activities.length) return null;
  const groups = [...new Set(activities.map((a) => a.category))];
  return (
    <>
      {groups.map((group) => (
        <ProfileSectionCard
          key={group}
          data-order-key={"activity:" + group}
          title={group}
          count={(() => {
            const rows = activities.filter((a) => a.category === group);
            const count = rows.filter((a) =>
              itemReviews?.has("damoa:" + a.id),
            ).length;
            return { total: rows.length, verified: count };
          })()}
        >
          <div>
            {activities
              .filter((a) => a.category === group)
              .map((a) => {
                const shown = publicActivity(a);
                const review = itemReviews?.get("damoa:" + a.id);
                const subtitle = a.presentation
                  ? [shown.organizer, formatActivityPeriod(shown.period)]
                      .filter(Boolean)
                      .join(" · ")
                  : a.organizer ||
                    (!/자격|면허|교육|연수/.test(a.category)
                      ? formatActivityPeriod(a.period)
                      : "");
                return (
                  <article
                    key={a.id}
                    data-profile-search-item={
                      hasPublicActivityContent(a) ? "" : undefined
                    }
                    data-profile-search-exclude={
                      !hasPublicActivityContent(a) || undefined
                    }
                    data-profile-search-title={shown.title || group}
                    data-order-key={a.id}
                    className="py-2 first:pt-0 last:pb-0"
                  >
                    {renderItemActions?.(a.id)}
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                      {shown.title && (
                        <h3 className="text-base font-semibold text-slate-900">
                          {shown.category === "경력" && shown.careerStatus && (
                            <span>{shown.careerStatus === "current" ? "(현) " : "(전) "}</span>
                          )}
                          <ProfileEvidencePublic
                            review={review}
                            title={shown.title}
                          />
                        </h3>
                      )}
                      {!shown.title && (
                        <ProfileEvidencePublic review={review} />
                      )}
                      {subtitle && (
                        <p className={`${styles.itemDetails} text-slate-500`}>
                          {subtitle}
                        </p>
                      )}
                    </div>
                    {shown.description &&
                      a.presentation?.description !== "expand" && (
                        <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-600 sm:text-base">
                          {shown.description}
                        </p>
                      )}
                    {shown.description &&
                      a.presentation?.description === "expand" && (
                        <details className="mt-1 text-sm text-slate-600">
                          <summary className="cursor-pointer text-primary">
                            설명 더보기
                          </summary>
                          <p className="mt-1 whitespace-pre-wrap leading-6 sm:text-base">
                            {shown.description}
                          </p>
                        </details>
                      )}
                    {shown.learning && (
                      <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-600 sm:text-base">
                        {shown.learning}
                      </p>
                    )}
                    {renderItemActions && !hasPublicActivityContent(a) && (
                      <p className="text-sm text-slate-400">
                        이 항목은 프로필에 표시되지 않습니다.
                      </p>
                    )}
                  </article>
                );
              })}
          </div>
        </ProfileSectionCard>
      ))}
    </>
  );
}
export function ProfileActivitySections(
  props: Parameters<typeof profileActivityCards>[0],
) {
  return (
    <div className="mt-4 space-y-3 sm:space-y-4">
      {profileActivityCards(props)}
    </div>
  );
}

export function profileActivityEvidenceTitles(activities: ProfileActivity[]) {
  return Object.fromEntries(
    activities
      .filter(hasPublicActivityContent)
      .map((activity) => [
        "damoa:" + activity.id,
        publicActivity(activity).title || activity.category,
      ]),
  );
}

// Same visible rows and approval marks used by the career tab, grouped only for display.
export function profileActivityReviewCounts(
  activities: ProfileActivity[],
  itemReviews?: ReadonlyMap<string, PublicItemReview>,
) {
  const groups = new Map<
    string,
    { label: string; count: number; titles: string[] }
  >();
  for (const activity of activities) {
    if (!hasPublicActivityContent(activity)) continue;
    const shown = publicActivity(activity);
    const group = groups.get(activity.category) ?? {
      label: activity.category,
      count: 0,
      titles: [],
    };
    if (itemReviews?.has("damoa:" + activity.id)) group.count++;
    if (shown.title) group.titles.push(shown.title);
    groups.set(activity.category, group);
  }
  return Array.from(groups.values());
}
