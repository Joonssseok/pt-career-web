import { createClient as createStorageClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { normalizeServiceKey } from "@/lib/supabase/service-key";
import { watermarkEvidence } from "./watermark";
import sharp from "sharp";

type Thumbnail = { bytes: Buffer; mime: "image/webp"; extension: "webp" };
// Process-local only; both live public-approval checks still run on every hit.
const thumbnails = new Map<string, { expires: number; document: Thumbnail }>();

export const evidenceHeaders = {
  "Cache-Control": "private, no-store",
  Vary: "Cookie, Authorization",
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "sandbox; default-src 'none'",
};
export const evidenceId =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function publicEvidenceDocument(
  review: string,
  file: string,
  thumbnail = false,
) {
  try {
    const client = await createClient();
    const { data, error } = await client.rpc("public_profile_evidence_file", {
      p_review: review,
      p_file: file,
    });
    if (error) return { status: 503 as const };
    const source = data?.[0];
    if (!source) return { status: 404 as const };
    if (!source.revision || Number(source.bytes) > 10 * 1024 * 1024)
      return { status: 422 as const };
    if (
      thumbnail &&
      !["image/jpeg", "image/png", "image/webp"].includes(source.mime)
    )
      return { status: 422 as const };

    const key = JSON.stringify([
      review,
      file,
      source.path,
      source.revision,
      source.mime,
    ]);
    for (const [key, entry] of thumbnails)
      if (entry.expires <= Date.now()) thumbnails.delete(key);
    const cached = thumbnail ? thumbnails.get(key) : undefined;

    // The public resolver checks consent and the current published item before privileged storage access.
    let original: Buffer | undefined;
    if (!cached) {
      const secret = normalizeServiceKey(process.env.SUPABASE_SERVICE_ROLE_KEY);
      const storage = secret
        ? createStorageClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, secret, {
            auth: { persistSession: false, autoRefreshToken: false },
          })
        : client;
      const download = await storage.storage
        .from("damoa-files")
        .download(source.path);
      if (download.error || !download.data) return { status: 503 as const };
      original = Buffer.from(await download.data.arrayBuffer());
    }
    try {
      let document: Awaited<ReturnType<typeof watermarkEvidence>> | Thumbnail =
        cached?.document ??
        (await watermarkEvidence(original!, source.mime, {
          reviewId: review,
          fileId: file,
        }));
      if (thumbnail && !cached) {
        const bytes = await sharp(document.bytes, {
          limitInputPixels: 42_000_000,
        })
          .resize(480, 480, { fit: "inside", withoutEnlargement: true })
          .webp({ quality: 82 })
          .toBuffer();
        document = { bytes, mime: "image/webp", extension: "webp" };
      }
      // Rendering may take time; consent or approval can be withdrawn while it runs.
      const current = await client.rpc("public_profile_evidence_file", {
        p_review: review,
        p_file: file,
      });
      if (current.error) return { status: 503 as const };
      const latest = current.data?.[0];
      if (
        !latest ||
        latest.path !== source.path ||
        latest.revision !== source.revision
      ) {
        thumbnails.delete(key);
        return { status: 404 as const };
      }
      if (
        thumbnail &&
        document.mime === "image/webp" &&
        document.bytes.length <= 512 * 1024
      ) {
        while (thumbnails.size >= 32)
          thumbnails.delete(thumbnails.keys().next().value!);
        thumbnails.set(key, { expires: Date.now() + 5 * 60_000, document });
      }
      const stem = String(source.name)
        .replace(/\.[^.]*$/, "")
        .replace(/[\r\n]/g, "");
      return {
        status: 200 as const,
        document,
        filename: `${stem}.pt-career.${document.extension}`,
      };
    } catch {
      // An unsupported document must never fall back to the unwatermarked original.
      return { status: 422 as const };
    }
  } catch {
    return { status: 503 as const };
  }
}
