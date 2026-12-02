/** @jest-environment jsdom */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { careerStatusFromPeriod } from "@/lib/profile-versions/career-status";
import {
  publicActivity,
  hasPublicActivityContent,
} from "@/lib/profile-versions/presentation";
import { profileActivityCards } from "@/components/ProfileActivitySections";
import { ExpertProfileView } from "@/components/experts/ExpertProfileView";

afterEach(cleanup);
const now = new Date("2026-12-02T04:00:00Z");
test.each([
  ["2025. 10. ~ 현재", "current"],
  ["2025년 10월 ~ 2026년 10월", "previous"],
  ["2025-10 ~ 2027-10", "current"],
  ["2025년 ~ 2026년", "current"],
  ["2026-12-01 ~ 2026-12-02", "current"],
  ["2026-12-01 ~ 2026-12-01", "previous"],
  ["2027-01 ~ 현재", undefined],
  ["2026-10 ~ 2025-01", undefined],
  ["2026-02-30 ~ 현재", undefined],
  ["오래전", undefined],
  ["", undefined],
])(
  "career status respects valid dates and leaves unknown periods alone: %s",
  (period, expected) => {
    expect(careerStatusFromPeriod(period, now)).toBe(expected);
  },
);

const hidden = {
  title: true,
  organizer: true,
  period: false,
  description: "hidden" as const,
};
test("hidden dates stay hidden and current/previous survives the public projection", () => {
  const shown = publicActivity({
    id: "career",
    category: "경력",
    title: "현재 기관",
    period: "2020.01 ~ 현재",
    description: "",
    learning: "",
    presentation: hidden,
  });
  expect(shown.period).toBe("");
  expect(shown.careerStatus).toBe("current");
  expect(publicActivity(shown).careerStatus).toBe("current");
  render(
    <>
      {profileActivityCards({
        activities: [
          shown,
          { ...shown, id: "old", title: "이전 기관", careerStatus: "previous" },
        ],
      })}
    </>,
  );
  expect(screen.getByRole("heading", { name: "(현) 현재 기관" })).toBeTruthy();
  expect(screen.getByRole("heading", { name: "(전) 이전 기관" })).toBeTruthy();
  expect(screen.queryByText(/2020/)).toBeNull();
  expect(
    hasPublicActivityContent({
      ...shown,
      presentation: { ...hidden, title: false, organizer: false },
    }),
  ).toBe(false);
});

test("legacy experience status appears before names even with private dates", () => {
  render(
    <ExpertProfileView
      galleryImages={[]}
      expert={
        {
          id: "p",
          display_name: "전문가",
          professions: [],
          specialties: [],
          experiences: [
            {
              organization_name: "현재 기관",
              is_current: true,
              start_date: null,
              end_date: null,
            },
            {
              organization_name: "이전 기관",
              is_current: false,
              start_date: null,
              end_date: null,
            },
          ],
          academic_records: [],
          educations: [],
          licenses: [],
          extra_links: [],
          headline: null,
          introduction: null,
        } as any
      }
    />,
  );
  fireEvent.click(screen.getByRole("tab", { name: /^이력/ }));
  expect(screen.getByText("(현)")).toBeTruthy();
  expect(screen.getByText("(전)")).toBeTruthy();
});
