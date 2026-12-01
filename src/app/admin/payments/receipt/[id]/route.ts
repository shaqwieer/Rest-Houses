import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/**
 * A finance entry's receipt, for the operator only.
 *
 * Receipts are deliberately not served by /api/images: that route answers
 * anyone holding an id, which is right for a listing photo and wrong for a
 * bank transfer slip. This one checks for an admin session on every request
 * and tells every cache along the way not to keep a copy.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin().catch(() => null);
  if (!admin) return new Response("Unauthorized", { status: 401 });

  const { id } = await params;
  const file = await prisma.financeAttachment.findUnique({
    where: { id },
    select: { fileName: true, mimeType: true, data: true },
  });
  if (!file) return new Response("Not found", { status: 404 });

  // RFC 5987 form for the real (often Arabic) name, plus a plain ASCII
  // fallback for clients that only read `filename`.
  const ascii = file.fileName.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_") || "receipt";
  return new Response(new Uint8Array(file.data), {
    headers: {
      // Stored from a byte sniff at upload, never from the browser's claim.
      "Content-Type": file.mimeType,
      "Content-Disposition": `inline; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
