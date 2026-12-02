import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  getCurrentUser,
  getCurrentProfile,
} from "@/lib/account/current-account";
import { MobileSiteMenu } from "./MobileSiteMenu";

export async function SiteHeader() {
  const user = await getCurrentUser();

  // 환영 문구 이름: 전문가 프로필 활동명 > 소셜 로그인 이름 > 이메일 앞부분
  let welcomeName: string | null = null;
  if (user) {
    const { data: profile } = await getCurrentProfile();
    welcomeName =
      profile?.display_name ||
      (user.user_metadata?.full_name as string | undefined) ||
      user.email?.split("@")[0] ||
      null;
  }

  const menuItem =
    "flex min-h-tap w-full items-center rounded-lg px-3 text-sm font-medium transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-primary sm:min-h-0 sm:w-auto sm:rounded-none sm:px-0 sm:hover:bg-transparent";
  const primaryLinks = [
    { href: "/experts", label: "전문가 탐색" },
    { href: "/about", label: "서비스 소개" },
  ].map(({ href, label }) => (
    <Link
      key={href}
      href={href}
      className={`${menuItem} text-gray-600 hover:text-gray-900 sm:translate-y-[10px]`}
    >
      {label}
    </Link>
  ));
  const accountLinks = user ? (
    <>
      <Link
        href="/my"
        className={`${menuItem} text-blue-600 hover:text-blue-700`}
      >
        마이페이지
      </Link>
      <form
        action={async () => {
          "use server";
          const sb = await createClient();
          await sb.auth.signOut();
          redirect("/login");
        }}
      >
        <button
          type="submit"
          className={`${menuItem} text-gray-500 hover:text-gray-700`}
        >
          로그아웃
        </button>
      </form>
    </>
  ) : (
    <>
      <Link
        href="/login"
        className={`${menuItem} text-gray-600 hover:text-gray-900`}
      >
        로그인
      </Link>
      <Link
        href="/signup"
        className={`${menuItem} text-blue-600 hover:text-blue-700`}
      >
        회원가입
      </Link>
    </>
  );

  return (
    <nav
      aria-label="사이트 탐색"
      className="sticky top-0 z-40 h-(--site-header-height) bg-white/88 backdrop-blur-xl"
    >
      <div className="mx-auto flex h-full w-full max-w-page items-center justify-between px-5 lg:px-8">
        <div className="flex min-w-0 items-baseline gap-6 lg:gap-9">
          <Link
            href="/"
            className="flex min-h-tap items-center gap-1 whitespace-nowrap text-page-title font-extrabold tracking-tight text-slate-900 max-sm:leading-none sm:block sm:min-h-0 sm:text-4xl"
          >
            PT <span className="text-primary">Career</span>
          </Link>
          <div className="hidden sm:contents">{primaryLinks}</div>
        </div>

        <div className="hidden shrink-0 translate-y-[18px] items-center gap-6 sm:flex lg:gap-9">
          {welcomeName && (
            <span className="hidden max-w-[12rem] truncate text-sm text-gray-600 lg:inline">
              <span className="font-semibold text-gray-900">{welcomeName}</span>
              님 환영합니다
            </span>
          )}
          {accountLinks}
        </div>

        <MobileSiteMenu>
          {primaryLinks}
          <div className="mt-1 border-t border-slate-100 pt-1">
            {accountLinks}
          </div>
        </MobileSiteMenu>
      </div>
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-linear-to-r from-transparent via-primary to-transparent sm:h-0.5"
      />
    </nav>
  );
}
