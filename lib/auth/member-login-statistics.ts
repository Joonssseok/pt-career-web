import { after } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { EXCLUDE_COOKIE } from "@/lib/analytics";

export function queueMemberLogin(
  client: SupabaseClient,
  requestHeaders: Headers,
) {
  if (
    process.env.VERCEL_ENV !== "production" ||
    requestHeaders.get("dnt") === "1" ||
    requestHeaders.get("sec-gpc") === "1" ||
    requestHeaders
      .get("cookie")
      ?.split(";")
      .some((cookie) => cookie.trim() === `${EXCLUDE_COOKIE}=1`)
  )
    return;

  try {
    after(async () => {
      try {
        const { error } = await client.rpc("record_member_login");
        if (error && error.code !== "PGRST202") {
          console.error("[statistics] member login collection failed");
        }
      } catch {
        console.error("[statistics] member login collection failed");
      }
    });
  } catch {
    console.error("[statistics] member login collection did not start");
  }
}
