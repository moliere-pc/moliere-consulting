import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { buildApplicationPdf } from "@/lib/travel-application-pdf";

export const runtime = "nodejs";

/** Régénération du dossier PDF côté admin (session requise). */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return new Response("Non autorisé", { status: 401 });

  const { id } = await params;
  const application = await prisma.travelApplication.findUnique({ where: { id } });
  if (!application) return new Response("Introuvable", { status: 404 });

  let pdf: Buffer;
  try {
    pdf = await buildApplicationPdf(application);
  } catch (error) {
    console.error("Génération PDF admin impossible", error);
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
