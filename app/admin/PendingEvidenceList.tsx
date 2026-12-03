import Link from "next/link";

export const EVIDENCE_PAGE_SIZE = 6;

export type PendingEvidence = {
  id: string;
  title: string;
  requested_at: string | null;
  owner_id: string;
  category: string | null;
};

const koreanTime = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  month: "long",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function evidenceTime(value: string | null) {
  const time = value ? Date.parse(value) : NaN;
  return Number.isFinite(time) ? koreanTime.format(time) : "접수 시각 미기록";
}

function waitTime(value: string | null, now: number) {
  const elapsed = now - (value ? Date.parse(value) : NaN);
  if (!Number.isFinite(elapsed)) return null;
  const hours = Math.max(0, Math.floor(elapsed / 3600000));
  if (hours >= 24) return `${Math.floor(hours / 24)}일 대기`;
  if (hours) return `${hours}시간 대기`;
  return "1시간 미만 대기";
}

function reviewHref(reviewId: string | null, page = 1) {
  const params = new URLSearchParams({ view: "reviews" });
  if (reviewId) params.set("review", reviewId);
  if (page > 1) params.set("evidencePage", String(page));
  return `/admin?${params}${reviewId ? "" : "#pending-evidence"}`;
}

export function PendingEvidenceList({
  heading,
  rows,
  names,
  count,
  failed,
  reviewId,
  page,
}: {
  heading: string;
  rows: PendingEvidence[];
  names: Map<string, string | null>;
  count: number | null;
  failed: boolean;
  reviewId: string | null;
  page?: number;
}) {
  const now = Date.now();
  return (
    <section className="min-w-0 rounded-xl border border-slate-200">
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <h3 className="font-semibold text-slate-900">{heading}</h3>
        {count !== null && !failed && (
          <span className="text-sm text-slate-600">
            {page === undefined ? "증빙 심사 대기 " : ""}
            {count.toLocaleString("ko-KR")}건
          </span>
        )}
      </header>
      {failed ? (
        <p role="alert" className="px-4 py-3 text-sm text-red-700">
          증빙 심사 대기 목록을 불러오지 못했습니다.
        </p>
      ) : rows.length === 0 ? (
        <p className="px-4 py-3 text-sm text-slate-600">
          {count
            ? "이 페이지에 대기 중인 증빙 심사가 없습니다."
            : "대기 중인 증빙 심사가 없습니다."}
        </p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {rows.map((row) => (
            <li key={row.id}>
              <Link
                href={reviewHref(row.id, page)}
                aria-current={row.id === reviewId ? "page" : undefined}
                className="flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-l-2 border-transparent px-4 py-3 hover:bg-slate-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 aria-[current=page]:border-blue-600 aria-[current=page]:bg-blue-50"
              >
                <span className="min-w-0">
                  <span className="block break-words font-semibold text-slate-900">
                    {row.title}
                  </span>
                  <span className="mt-1 block break-words text-sm text-slate-600">
                    {[
                      names.get(row.owner_id),
                      row.category,
                      evidenceTime(row.requested_at),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                <span className="text-sm text-slate-600">
                  {waitTime(row.requested_at, now)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {page === undefined && (
        <div className="border-t border-slate-200 px-4 py-3">
          <Link
            href={reviewHref(null)}
            className="text-sm font-medium text-primary hover:underline"
          >
            증빙 심사 목록 보기
          </Link>
        </div>
      )}
      {page !== undefined &&
        (page > 1 || (count !== null && count > page * EVIDENCE_PAGE_SIZE)) && (
          <nav
            aria-label="증빙 심사 대기 페이지"
            className="flex flex-wrap gap-4 border-t border-slate-200 px-4 py-3 text-sm font-medium text-primary"
          >
            {page > 1 && (
              <Link href={reviewHref(reviewId, page - 1)}>이전 대기 건</Link>
            )}
            {count !== null && count > page * EVIDENCE_PAGE_SIZE && (
              <Link href={reviewHref(reviewId, page + 1)}>다음 대기 건</Link>
            )}
          </nav>
        )}
    </section>
  );
}
