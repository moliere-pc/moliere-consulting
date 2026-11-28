import { prisma } from "@/lib/prisma";
import { buildApplicationPdf } from "@/lib/travel-application-pdf";

export const runtime = "nodejs";

/**
 * Téléchargement public du dossier, protégé par un token aléatoire non devinable.
 * Aucune liste publique n'existe : seul le détenteur du lien peut lire le PDF.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  if (!token || token.length < 20) return new Response("Introuvable", { status: 404 });

  const application = await prisma.travelApplication.findUnique({ where: { pdfToken: token } });
  if (!application) return new Response("Introuvable", { status: 404 });

  let pdf: Buffer;
  try {
    pdf = await buildApplicationPdf(application);
  } catch (error) {
    console.error("Génération PDF impossible", error);
    return new Response("Erreur de génération du PDF", { status: 500 });
  }

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${application.reference}.pdf"`,
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
