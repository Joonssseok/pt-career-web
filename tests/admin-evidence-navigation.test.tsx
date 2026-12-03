/** @jest-environment jsdom */
import "@testing-library/jest-dom";
import { act, fireEvent, render, screen } from "@testing-library/react";
import AdminDashboardPage from "@/app/admin/page";
import { createClient } from "@/lib/supabase/server";
import { decideProfileEvidence } from "@/app/actions/profile-evidence";

jest.mock("@/lib/supabase/server", () => ({ createClient: jest.fn() }));
jest.mock("next/headers", () => ({
  cookies: async () => ({ has: () => true }),
}));
jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: jest.fn() }),
  redirect: jest.fn(),
}));
jest.mock("@/app/actions/admin", () => ({
  getAdminDashboardStats: async () => ({ ok: false }),
  getAdminReviewKpis: async () => ({ ok: false }),
  getAdminUsersList: async () => ({ ok: false }),
}));
jest.mock("@/app/actions/profile-evidence", () => ({
  decideProfileEvidence: jest.fn(),
}));
jest.mock("@/app/admin/LiveControls", () => ({ BrowserExclusion: () => null }));
jest.mock("@/components/feedback/AdminFeedbackQueue", () => ({
  AdminFeedbackQueue: () => null,
}));
jest.mock("@/app/admin/AuditLog", () => ({ AuditLog: () => null }));

const pendingId = "1a8b4812-b9ee-4090-b826-59bb7f3753a1";
const olderId = "2a8b4812-b9ee-4090-b826-59bb7f3753a2";
const fileId = "3a8b4812-b9ee-4090-b826-59bb7f3753a3";
const ownerId = "4a8b4812-b9ee-4090-b826-59bb7f3753a4";
const requestedAt = "2026-12-02T06:20:00.000Z";

const pendingRow = {
  id: pendingId,
  title: "운동 지도 과정",
  category: "교육·연수",
  requested_at: requestedAt,
  owner_id: ownerId,
};

const selectedRow = {
  ...pendingRow,
  id: olderId,
  title: "스포츠건강학 학사",
  item_snapshot: { school_name: "예시 대학교" },
  version_id: "example-version",
  status: "pending",
  reason: "",
  file_ids: [fileId],
  public_file_ids: [],
  updated_at: requestedAt,
};

function mockAdminData(selected: typeof selectedRow | null) {
  const pending = {
    eq: jest.fn().mockReturnThis(),
    order: jest.fn().mockReturnThis(),
    range: jest
      .fn()
      .mockResolvedValue({ data: [pendingRow], error: null, count: 8 }),
  };
  const detail = {
    eq: jest.fn().mockReturnThis(),
    neq: jest.fn().mockReturnThis(),
    maybeSingle: jest.fn().mockResolvedValue({ data: selected, error: null }),
  };
  const evidence = {
    select: jest.fn((_fields, options?: { count?: string }) =>
      options?.count ? pending : detail,
    ),
  };
  (createClient as jest.Mock).mockResolvedValue({
    auth: { getUser: async () => ({ data: { user: { id: "admin" } } }) },
    rpc: async (name: string) => ({
      data: name === "is_admin" ? true : null,
      error: null,
    }),
    from: (table: string) =>
      table === "profile_item_reviews"
        ? evidence
        : {
            select: () => ({
              in: async () => ({
                data: [{ user_id: ownerId, display_name: "예시 제출자" }],
                error: null,
              }),
              gte: async () => ({ count: 0, error: null }),
              neq: async () => ({ count: 0, error: null }),
            }),
          },
  });
  return { pending, detail };
}

test("운영 요약에 실제 대기 요청과 해당 심사 링크를 표시한다", async () => {
  const { pending, detail } = mockAdminData(null);
  render(await AdminDashboardPage({ searchParams: Promise.resolve({}) }));

  expect(pending.eq).toHaveBeenCalledWith("status", "pending");
  expect(pending.order).toHaveBeenCalledWith("requested_at", {
    ascending: true,
    nullsFirst: false,
  });
  expect(
    screen.getByRole("link", { name: /운동 지도 과정.*예시 제출자/ }),
  ).toHaveAttribute("href", `/admin?view=reviews&review=${pendingId}`);
  expect(detail.maybeSingle).not.toHaveBeenCalled();
});

test("현재 목록 밖의 요청도 ID로 열고 기존 증빙 링크와 심사 동작을 사용한다", async () => {
  const { detail } = mockAdminData(selectedRow);
  (decideProfileEvidence as jest.Mock).mockResolvedValue({ ok: true });
  render(
    await AdminDashboardPage({
      searchParams: Promise.resolve({ view: "reviews", review: olderId }),
    }),
  );

  expect(detail.eq).toHaveBeenCalledWith("id", olderId);
  expect(detail.neq).toHaveBeenCalledWith("status", "draft");
  expect(
    screen.getByRole("heading", { name: selectedRow.title }),
  ).toBeVisible();
  expect(screen.getByRole("link", { name: /증빙자료 1/ })).toHaveAttribute(
    "href",
    `/api/profile-evidence/${olderId}/${fileId}`,
  );
  expect(
    screen.getByRole("img", { name: /스포츠건강학 학사 증빙자료/ }),
  ).toHaveAttribute("src", `/api/profile-evidence/${olderId}/${fileId}`);
  expect(screen.getByRole("link", { name: "운영 요약으로" })).toHaveAttribute(
    "href",
    "/admin",
  );
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "승인" }));
  });
  expect(decideProfileEvidence).toHaveBeenCalledWith(
    olderId,
    "verified",
    "",
    requestedAt,
  );
});

test("삭제되거나 잘못된 요청으로 들어오면 대기 목록에서 계속 진행할 수 있다", async () => {
  const { detail } = mockAdminData(null);
  const { rerender } = render(
    await AdminDashboardPage({
      searchParams: Promise.resolve({ view: "reviews", review: olderId }),
    }),
  );
  expect(screen.getByText(/해당 심사 요청을 찾을 수 없습니다/)).toBeVisible();
  expect(screen.getByRole("link", { name: /운동 지도 과정/ })).toBeVisible();
  detail.eq.mockClear();
  rerender(
    await AdminDashboardPage({
      searchParams: Promise.resolve({
        view: "reviews",
        review: ["잘못된 값", olderId],
      }),
    }),
  );
  expect(detail.eq).not.toHaveBeenCalled();
});
