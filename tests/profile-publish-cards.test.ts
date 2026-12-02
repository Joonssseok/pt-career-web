import { representativeCards } from "../lib/profile-versions/public";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ExpertListItem } from "../app/experts/ExpertCard";
test("search cards respect the published removal of career and workplace details", async () => {
  const base = {
    id: "one",
    display_name: "이름",
    headline: "기존 소개",
    total_experience_years: 10,
    workplace_region: "지역",
    workplace_center_name: "제외한 기관",
  } as ExpertListItem;
  const rpc = jest.fn(async () => ({
    data: [
      {
        profile_id: "one",
        content: { headline: "공개 소개" },
        expert: {
          display_name: "이름",
          total_experience_years: null,
          workplace_region: null,
          workplace_center_name: null,
        },
      },
    ],
    error: null,
  }));
  const [card] = await representativeCards(
    { rpc } as unknown as SupabaseClient,
    [base],
  );
  expect(card.headline).toBe("공개 소개");
  expect(card.total_experience_years).toBeNull();
  expect(card.workplace_center_name).toBeNull();
  expect(base.workplace_center_name).toBe("제외한 기관");
});

test.each([
  [undefined, null],
  [{}, null],
  [{ map: { latitude: 37.5, longitude: 127 } }, null],
  [{ address: { base: "공개 주소", detail: "" } }, null],
  [
    { address: { base: "공개 주소", detail: "", name: "공개한 업체" } },
    "공개한 업체",
  ],
])(
  "search cards use only the public contact place, without legacy fallback",
  async (contact, expected) => {
    const base = {
      id: "p",
      workplace_center_name: "전 직장",
      workplace_region: "서울",
    } as ExpertListItem;
    const rpc = jest.fn(async () => ({
      data: [
        {
          profile_id: "p",
          content: { headline: "소개" },
          expert: {
            workplace_region: "서울",
            workplace_center_name: "전 직장",
            contact_inquiry: contact,
          },
        },
      ],
      error: null,
    }));
    const [card] = await representativeCards(
      { rpc } as unknown as SupabaseClient,
      [base],
    );
    expect(card.workplace_center_name).toBe(expected);
    expect(card.workplace_region).toBe("서울");
    expect(base.workplace_center_name).toBe("전 직장");
  },
);

test("a card without a representative never falls back to the legacy employer", async () => {
  const rpc = jest.fn(async () => ({ data: [], error: null }));
  const [card] = await representativeCards(
    { rpc } as unknown as SupabaseClient,
    [
      {
        id: "p",
        workplace_region: "서울",
        workplace_center_name: "전 직장",
      } as ExpertListItem,
    ],
  );
  expect(card.workplace_center_name).toBeNull();
  expect(card.workplace_region).toBe("서울");
});
