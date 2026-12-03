import { TRAFFIC_SOURCE_PARAM, type ShareSource } from "@/lib/traffic-sources";

// Printed codes keep the production domain and the profile owner's stable ID.
export function profileShareUrl(profileId: string, source?: ShareSource) {
  const url = new URL(
    `https://ptcareer.co.kr/experts/${encodeURIComponent(profileId)}`,
  );
  if (source) url.searchParams.set(TRAFFIC_SOURCE_PARAM, source);
  return url.href;
}

export async function profileQrImage(url: string) {
  const QRCode = await import("qrcode");
  return QRCode.toDataURL(url, {
    type: "image/png",
    width: 1024,
    margin: 4,
    errorCorrectionLevel: "M",
    color: { dark: "#000000ff", light: "#ffffffff" },
  });
}
