import { prisma } from "@/lib/prisma";
import { buildApplicationPdf } from "@/lib/travel-application-pdf";

export const runtime = "nodejs";

/**
 * Téléchargement public du dossier, protégé par un token aléatoire non devinable.
 * Aucune liste publique n'existe : seul le détenteur du lien peut lire le PDF.
 */
function debugError(error: unknown, code: string): Response {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[travel-pdf] ${code}`, error);
  return new Response(`PDF_DEBUG ${code}: ${message}`, {
    status: 500,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    if (!token || token.length < 20) return new Response("Introuvable", { status: 404 });

    const application = await prisma.travelApplication.findUnique({ where: { pdfToken: token } });
    if (!application) return new Response("Introuvable", { status: 404 });

    let pdf: Buffer;
    try {
      pdf = await buildApplicationPdf(application);
    } catch (error) {
      return debugError(error, "PDF_BUILD_FAILED");
    }

    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${application.reference}.pdf"`,
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex",
      },
    });
  } catch (error) {
    return debugError(error, "PDF_ROUTE_FAILED");
  }
}
