/** @jest-environment jsdom */
import { cleanup, render, screen } from "@testing-library/react";
import { ExpertCard, type ExpertListItem } from "@/app/experts/ExpertCard";
afterEach(cleanup);
const expert = {
  id: "p",
  display_name: "이름",
  professions: [],
  specialties: [],
  profile_image_path: null,
  headline: "소개",
  total_experience_years: null,
  workplace_center_name: null,
  workplace_region: "서울",
} as ExpertListItem;
test("a region remains visible without career consent or a public place", () => {
  render(<ExpertCard expert={expert} variant="explore" />);
  expect(screen.getByText("서울")).toBeTruthy();
  expect(screen.queryByText(/서울 ·/)).toBeNull();
});
test("public place and region share one line", () => {
  render(
    <ExpertCard
      expert={{ ...expert, workplace_center_name: "공개 업체" }}
      variant="explore"
    />,
  );
  expect(screen.getByText("서울 · 공개 업체")).toBeTruthy();
});
