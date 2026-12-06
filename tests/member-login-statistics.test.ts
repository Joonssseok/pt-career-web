import type { SupabaseClient } from "@supabase/supabase-js";
import { after } from "next/server";
import { queueMemberLogin } from "@/lib/auth/member-login-statistics";

jest.mock("next/server", () => ({ after: jest.fn() }));

const rpc = jest.fn().mockResolvedValue({ error: null });
const client = { rpc } as unknown as SupabaseClient;
const previous = process.env.VERCEL_ENV;

beforeEach(() => {
  jest.clearAllMocks();
  process.env.VERCEL_ENV = "production";
});
afterEach(() => {
  if (previous === undefined) delete process.env.VERCEL_ENV;
  else process.env.VERCEL_ENV = previous;
});

test("queues the authenticated server call after the response without sending any identity fields", async () => {
  queueMemberLogin(client, new Headers());
  expect(rpc).not.toHaveBeenCalled();
  const callback = jest.mocked(after).mock.calls[0]?.[0] as () => Promise<void>;
  await callback();
  expect(rpc).toHaveBeenCalledWith("record_member_login");
});

test("skips non-production and analytics opt-out", () => {
  queueMemberLogin(client, new Headers({ dnt: "1" }));
  queueMemberLogin(client, new Headers({ "sec-gpc": "1" }));
  queueMemberLogin(
    client,
    new Headers({ cookie: "other=1; pt_stats_excluded=1" }),
  );
  process.env.VERCEL_ENV = "development";
  queueMemberLogin(client, new Headers());
  expect(after).not.toHaveBeenCalled();
});
