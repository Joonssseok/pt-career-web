"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { decideProfileEvidence } from "@/app/actions/profile-evidence";
import type { EvidenceReview } from "@/lib/profile-versions/evidence";
export function EvidenceReviewQueue({
  rows,
  detail,
}: {
  rows: EvidenceReview[];
  detail?: { submitter: string; received: string };
}) {
  const [pending, setPending] = useState(false),
    [error, setError] = useState(""),
    [reasons, setReasons] = useState<Record<string, string>>({});
  const [activeFile, setActiveFile] = useState<string | null>(null);
  const [failedPreview, setFailedPreview] = useState<string | null>(null);
  const previewRow = detail ? rows[0] : undefined;
  const previewFile =
    previewRow?.file_ids.find((id) => id === activeFile) ??
    previewRow?.file_ids[0];
  const router = useRouter();
  async function decide(
    row: EvidenceReview,
    decision: "verified" | "rejected",
  ) {
    setPending(true);
    setError("");
    try {
      const r = await decideProfileEvidence(
        row.id,
        decision,
        reasons[row.id] || "",
        row.updated_at,
      );
      if (!r.ok) setError(r.error);
      else router.refresh();
    } catch {
      setError("처리하지 못했습니다. 다시 시도해주세요.");
    } finally {
      setPending(false);
    }
  }
  return (
    <section
      className={`min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 ${detail ? "" : "my-6"}`}
    >
      {!detail && <h2 className="text-lg font-bold">항목별 증빙 심사</h2>}
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      {!rows.length && (
        <p className="mt-3 text-sm text-slate-500">심사 요청이 없습니다.</p>
      )}
      {rows.map((row) => (
        <article
          key={row.id}
          className={detail ? "" : "mt-4 border-t border-slate-100 pt-4"}
        >
          <h3 className="break-words font-semibold">{row.title}</h3>
          {detail && (
            <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 border-b border-slate-100 pb-3 text-sm">
              <dt className="text-slate-600">제출자</dt>
              <dd className="break-words">{detail.submitter}</dd>
              <dt className="text-slate-600">접수 시각</dt>
              <dd>{detail.received}</dd>
            </dl>
          )}
          <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-600">
            {Object.entries(row.item_snapshot ?? {})
              .filter(
                ([key, value]) =>
                  !["id", "title", "license_number_encrypted"].includes(key) &&
                  typeof value === "string",
              )
              .map(([, value]) => value)
              .join(" · ")}
          </p>
          <p className="mt-1 break-words text-xs text-slate-500">
            {row.status === "pending"
              ? "심사 중"
              : row.status === "verified"
                ? "인증 완료"
                : row.status === "rejected"
                  ? "반려"
                  : "첨부 저장"}{" "}
            · 프로필 {row.version_id}
          </p>
          {row.file_ids.map((id, index) => (
            <div
              key={id}
              className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm"
            >
              <a
                href={`/api/profile-evidence/${row.id}/${id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline"
              >
                증빙자료 {index + 1} ·{" "}
                {row.public_file_ids.includes(id)
                  ? "승인 후 공개"
                  : "비공개 인증"}{" "}
                ↗
              </a>
              {detail && row.file_ids.length > 1 && (
                <button
                  type="button"
                  aria-label={`증빙자료 ${index + 1} 미리보기`}
                  aria-pressed={previewFile === id}
                  onClick={() => {
                    setActiveFile(id);
                    setFailedPreview(null);
                  }}
                  className="rounded-md px-2 py-1 text-slate-600 hover:bg-slate-100 aria-pressed:bg-blue-50 aria-pressed:text-blue-800"
                >
                  미리보기
                </button>
              )}
            </div>
          ))}
          {previewRow?.id === row.id && previewFile && (
            <figure className="mt-4 rounded-lg bg-slate-100 p-3">
              <figcaption className="mb-2 text-sm font-semibold text-slate-700">
                제출한 증빙자료 미리보기
              </figcaption>
              {failedPreview === previewFile ? (
                <p role="status" className="text-sm text-slate-600">
                  위의 증빙자료 링크를 눌러 새 탭에서 확인해주세요.
                </p>
              ) : (
                // The existing file route enforces access and serves private, uncached responses.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={previewFile}
                  src={`/api/profile-evidence/${row.id}/${previewFile}`}
                  alt={`${row.title} 증빙자료`}
                  onError={() => setFailedPreview(previewFile)}
                  className="mx-auto max-h-[34rem] max-w-full rounded-sm object-contain"
                />
              )}
            </figure>
          )}
          {row.status === "pending" ? (
            <>
              <label className="mt-3 block text-sm">
                심사 메모 · 반려 시 필수
                <input
                  value={reasons[row.id] || ""}
                  maxLength={2000}
                  onChange={(e) =>
                    setReasons({ ...reasons, [row.id]: e.target.value })
                  }
                  className="mt-2 w-full rounded-lg border p-3"
                />
              </label>
              <div className="mt-3 flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    setReasons((previous) => ({
                      ...previous,
                      [row.id]:
                        "개인정보 가림 부족: 심사에 필요한 정보는 남기고, 주민등록번호 뒷자리·집 주소·전화번호·이메일·얼굴 사진 등 개인정보를 가린 사진 사본으로 다시 제출해주세요.",
                    }))
                  }
                  className="rounded-lg bg-amber-50 px-4 py-3 text-amber-800"
                >
                  개인정보 가림 부족
                </button>
                <button
                  disabled={pending}
                  onClick={() => decide(row, "verified")}
                  className="rounded-lg bg-blue-50 px-4 py-3 text-primary"
                >
                  승인
                </button>
                <button
                  disabled={pending || !reasons[row.id]?.trim()}
                  onClick={() => decide(row, "rejected")}
                  className="rounded-lg bg-red-50 px-4 py-3 text-red-600"
                >
                  반려
                </button>
              </div>
            </>
          ) : (
            <p className="mt-2 text-sm">{row.reason}</p>
          )}
        </article>
      ))}
    </section>
  );
}
