import { formatActivityPeriod } from "@/lib/activity-period";

export type CareerStatus = "current" | "previous";

// Derive status before hiding dates; ambiguous legacy periods stay unlabelled.
export function careerStatusFromPeriod(
  period: string,
  now = new Date(),
): CareerStatus | undefined {
  const parts = formatActivityPeriod(period).split(" ~ ");
  if (parts.length !== 2) return undefined;
  const boundary = (value: string, end: boolean) => {
    const m = /^(\d{4})년(?: (\d{1,2})월(?: (\d{1,2})일)?)?$/.exec(value);
    if (!m) return NaN;
    const year = Number(m[1]);
    const month = m[2] ? Number(m[2]) : end ? 12 : 1;
    const day = m[3]
      ? Number(m[3])
      : end
        ? new Date(Date.UTC(year, month, 0)).getUTCDate()
        : 1;
    return Date.UTC(year, month - 1, day);
  };
  const start = boundary(parts[0], false);
  const korea = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  const today = Date.UTC(
    korea.getUTCFullYear(),
    korea.getUTCMonth(),
    korea.getUTCDate(),
  );
  if (!Number.isFinite(start) || start > today) return undefined;
  if (parts[1] === "현재") return "current";
  const end = boundary(parts[1], true);
  if (!Number.isFinite(end) || end < start) return undefined;
  return end < today ? "previous" : "current";
}
