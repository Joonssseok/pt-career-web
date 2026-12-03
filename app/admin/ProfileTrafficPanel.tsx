import {
  TRAFFIC_SOURCE_LABELS,
  type TrafficSourceRow,
} from "@/lib/traffic-sources";

export type ProfileTrafficReport = {
  rows: TrafficSourceRow[];
  status: "ready" | "unavailable" | "failed";
};

export function ProfileTrafficPanel({
  report,
}: {
  report: ProfileTrafficReport;
}) {
  return (
    <section
      aria-labelledby="profile-traffic-heading"
      className="rounded-2xl border border-slate-200 p-4 sm:p-5"
    >
      <h3 id="profile-traffic-heading" className="font-bold">
        프로필 유입 경로
      </h3>
      {report.status === "ready" && report.rows.length ? (
        <table className="mt-3 w-full table-fixed text-sm">
          <caption className="sr-only">
            배포처별 프로필 방문과 연락 클릭
          </caption>
          <thead className="text-slate-600">
            <tr className="border-b border-slate-200">
              <th
                scope="col"
                className="w-[37%] py-2 pr-1 text-left font-medium"
              >
                경로
              </th>
              <th scope="col" className="px-1 py-2 text-right font-medium">
                방문
                <br className="sm:hidden" /> 브라우저
              </th>
              <th scope="col" className="px-1 py-2 text-right font-medium">
                프로필
                <br className="sm:hidden" /> 조회
              </th>
              <th scope="col" className="py-2 pl-1 text-right font-medium">
                연락
                <br className="sm:hidden" /> 클릭
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {report.rows.map((row) => (
              <tr key={row.source}>
                <th
                  scope="row"
                  className="break-words py-2.5 pr-1 text-left font-medium text-slate-900"
                >
                  {TRAFFIC_SOURCE_LABELS[row.source]}
                </th>
                <td className="px-1 py-2.5 text-right tabular-nums">
                  {row.visitors.toLocaleString("ko-KR")}
                </td>
                <td className="px-1 py-2.5 text-right tabular-nums">
                  {row.views.toLocaleString("ko-KR")}
                </td>
                <td className="py-2.5 pl-1 text-right tabular-nums">
                  {row.contacts.toLocaleString("ko-KR")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p
          role={report.status === "failed" ? "alert" : undefined}
          className="mt-3 text-sm text-slate-600"
        >
          {report.status === "unavailable"
            ? "유입 경로별 집계 연결 전입니다."
            : report.status === "failed"
              ? "유입 경로별 통계를 불러오지 못했습니다."
              : "선택한 기간에 집계된 프로필 유입이 없습니다."}
        </p>
      )}
      {report.status === "ready" && (
        <p className="mt-3 text-xs leading-5 text-slate-600">
          공유 링크는 출처를 확인할 수 있으면 해당 서비스로 집계합니다. QR은
          프로필이 열린 방문, 연락 클릭은 연락 링크를 누른 횟수입니다.
        </p>
      )}
    </section>
  );
}
