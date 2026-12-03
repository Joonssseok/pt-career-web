export const TRAFFIC_SOURCE_PARAM = "pt_source";

export const QR_SOURCES = {
  qr: "기본 QR",
  "qr-card": "실물 명함 QR",
  "qr-poster": "포스터 QR",
  "qr-event": "행사 QR",
} as const;

export const LINK_SOURCES = {
  share: "일반 공유 링크",
  kakao: "카카오톡",
  instagram: "인스타그램",
  "naver-blog": "네이버 블로그",
} as const;

export type QrSource = keyof typeof QR_SOURCES;
export type LinkSource = keyof typeof LINK_SOURCES;
export type ShareSource = QrSource | LinkSource;
export type TrafficSource = ShareSource | "internal";

export const TRAFFIC_SOURCE_LABELS = {
  ...QR_SOURCES,
  ...LINK_SOURCES,
  "naver-search": "네이버 검색",
  google: "구글 검색·서비스",
  internal: "PT Career 내부 이동",
  referral: "기타 외부 사이트",
  direct: "직접·출처 없음",
} as const;

export type TrafficSourceRow = {
  source: keyof typeof TRAFFIC_SOURCE_LABELS;
  visitors: number;
  views: number;
  contacts: number;
};

export function isShareSource(value: unknown): value is ShareSource {
  return (
    typeof value === "string" &&
    (Object.prototype.hasOwnProperty.call(QR_SOURCES, value) ||
      Object.prototype.hasOwnProperty.call(LINK_SOURCES, value))
  );
}

export function isTrafficSource(value: unknown): value is TrafficSource {
  return value === "internal" || isShareSource(value);
}

export function isProfileTrafficPath(path: string) {
  return /^\/experts\/[0-9a-f-]{36}$/.test(path);
}

export function readShareSource(search: string): ShareSource | undefined {
  const sources = new URLSearchParams(search).getAll(TRAFFIC_SOURCE_PARAM);
  const source = sources[0];
  if (sources.length === 1 && isShareSource(source)) return source;
}
