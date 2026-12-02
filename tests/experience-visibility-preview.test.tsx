/** @jest-environment jsdom */
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { ExperienceVisibilityPreview } from "../app/preview/experience-visibility/ExperienceVisibilityPreview";

jest.mock("../app/my/profiles/ProfileEditorShell", () => ({
  ProfileEditorShell: ({ identity, children }: { identity: React.ReactNode; children: React.ReactNode }) => <><aside aria-label="프로필 카드">{identity}</aside>{children}</>,
}));
afterEach(cleanup);

test("total experience starts private and toggles independently of private workplace periods", () => {
  render(<ExperienceVisibilityPreview />);
  const card = within(screen.getByRole("complementary", { name: "프로필 카드" }));
  const checkbox = screen.getByRole("checkbox", { name: "총 경력 공개" });
  expect(checkbox).toHaveProperty("checked", false);
  expect(card.queryByText("4년")).toBeNull();
  fireEvent.click(checkbox);
  expect(card.getByText("4년")).toBeTruthy();
  expect(screen.getAllByText("기간 비공개")).toHaveLength(3);
  fireEvent.click(checkbox);
  expect(card.queryByText("4년")).toBeNull();
  expect(screen.getAllByText("기간 비공개")).toHaveLength(3);
});
