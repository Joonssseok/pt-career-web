import Link from "next/link";

export function SiteFooter() {
  const linkClass =
    "flex min-h-tap items-center justify-center whitespace-nowrap hover:text-primary sm:min-h-0";

  return (
    <footer className="border-t border-slate-200 py-6 text-center sm:py-10">
      <p className="text-sm font-extrabold tracking-tight text-slate-950 sm:text-lg">
        PT <span className="text-primary">Career</span>
      </p>
      <dl className="mt-3 grid grid-cols-2 justify-items-center gap-x-3 gap-y-1 text-micro leading-relaxed text-slate-600 sm:mt-5 sm:flex sm:flex-wrap sm:justify-center sm:gap-x-5 sm:gap-y-2 sm:text-xs">
        <div className="flex gap-1.5 justify-self-end sm:gap-2">
          <dt className="text-slate-500">상호</dt>
          <dd>피티커리어</dd>
        </div>
        <div className="flex gap-1.5 justify-self-start sm:gap-2">
          <dt className="text-slate-500">대표자</dt>
          <dd>김준석</dd>
        </div>
        <div className="col-span-2 flex gap-1.5 sm:gap-2">
          <dt className="text-slate-500">사업자등록번호</dt>
          <dd>179-24-02294</dd>
        </div>
        <div className="col-span-2 flex w-full justify-center gap-1.5 sm:gap-2">
          <dt className="shrink-0 text-slate-500">소재지</dt>
          <dd className="max-sm:text-left max-sm:break-keep">
            경기도 성남시 중원구 산성대로 106, 3층 C342호
          </dd>
        </div>
        <div className="col-span-2 flex gap-1.5 sm:gap-2">
          <dt className="text-slate-500">호스팅 서비스</dt>
          <dd>Vercel Inc.</dd>
        </div>
      </dl>
      <nav
        aria-label="서비스 안내"
        className="mx-auto mt-3 grid max-w-64 grid-cols-2 gap-x-3 text-micro text-slate-600 max-sm:border-t max-sm:border-slate-200/70 min-[360px]:flex min-[360px]:max-w-none min-[360px]:flex-wrap min-[360px]:justify-center sm:mt-5 sm:gap-x-5 sm:gap-y-2 sm:text-xs"
      >
        <Link href="/about" className={linkClass}>
          서비스 소개
        </Link>
        <Link href="/terms" className={linkClass}>
          이용약관
        </Link>
        <Link
          href="/privacy"
          className={`${linkClass} font-semibold text-slate-800`}
        >
          개인정보처리방침
        </Link>
        <Link href="/feedback" className={linkClass}>
          제안·신고
        </Link>
      </nav>
      <p className="mt-1 text-tiny text-slate-500 sm:mt-5 sm:text-xs">
        © 2026 PT Career. 신뢰할 수 있는 전문가 찾기
      </p>
    </footer>
  );
}
