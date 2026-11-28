import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { applicationSchema, fieldErrors } from "@/lib/travel-application-validation";
import { examsFor } from "@/lib/travel-application-options";
import { rateLimit } from "@/lib/rate-limit";
import { buildApplicationPdf } from "@/lib/travel-application-pdf";
import { sendApplicationEmails } from "@/lib/travel-application-mailer";
import { whatsappUrl } from "@/lib/whatsapp";
import { SITE_URL } from "@/lib/seo";

export const runtime = "nodejs";

/** Numérotation MOL-<année>-<n°> : transaction sérialisable + nouvelle tentative bornée. */
async function createApplication(data: {
  referenceYear: number;
  payload: Omit<Prisma.TravelApplicationCreateInput, "reference" | "referenceYear" | "referenceNumber">;
}) {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await prisma.$transaction(
        async (tx) => {
          const last = await tx.travelApplication.findFirst({
            where: { referenceYear: data.referenceYear },
            orderBy: { referenceNumber: "desc" },
            select: { referenceNumber: true },
          });
          const referenceNumber = (last?.referenceNumber ?? 0) + 1;
          const reference = `MOL-${data.referenceYear}-${String(referenceNumber).padStart(4, "0")}`;
          return tx.travelApplication.create({
            data: { ...data.payload, reference, referenceYear: data.referenceYear, referenceNumber },
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
      );
    } catch (error) {
      lastError = error;
      // Conflit d'écriture concurrente ou doublon de référence : on recommence.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === "P2034" || error.code === "P2002")
      ) {
        continue;
      }
      throw error;
    }
  }
  throw lastError;
}

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const limit = rateLimit(`travel-application:${ip}`);
  if (!limit.ok) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const parsed = applicationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "validation", fields: fieldErrors(parsed.error) }, { status: 400 });
  }
  const data = parsed.data;

  // Honeypot : un humain ne remplit jamais ce champ invisible.
  if (data.website) {
    return NextResponse.json({ error: "rejected" }, { status: 400 });
  }

  // Le service est relu en base : aucune donnée de procédure venant du navigateur n'est fiable.
  const service = await prisma.service.findFirst({
    where: { id: data.serviceId, published: true, pole: { slug: "voyages" } },
  });
  if (!service || service.country !== data.destination) {
    return NextResponse.json(
      { error: "validation", fields: { serviceId: "invalid" } },
      { status: 400 }
    );
  }

  const motive = service.motive ?? "";
  if (!examsFor(data.destination, motive).includes(data.examTest)) {
    return NextResponse.json(
      { error: "validation", fields: { examTest: "invalid" } },
      { status: 400 }
    );
  }

  const locale = data.locale === "en" ? "en" : "fr";
  const serviceTitle = locale === "en" ? service.titleEn : service.titleFr;

  let application;
  try {
    application = await createApplication({
      referenceYear: new Date().getUTCFullYear(),
      payload: {
        pdfToken: randomBytes(32).toString("base64url"),
        locale,
        firstName: data.firstName,
        lastName: data.lastName,
        whatsapp: data.whatsapp,
        email: data.email,
        residenceCity: data.residenceCity,
        residenceCountry: data.residenceCountry,
        destination: data.destination,
        service: { connect: { id: service.id } },
        serviceTitle,
        procedureMotive: motive,
        highestDiploma: data.highestDiploma,
        examTest: data.examTest,
        hasPassport: data.hasPassport,
        passportExpiresAt:
          data.hasPassport && data.passportExpiresAt ? new Date(data.passportExpiresAt) : null,
        additionalInfo: data.additionalInfo || null,
        consentAt: new Date(),
      },
    });
  } catch (error) {
    console.error("Création de la demande impossible", error);
    return NextResponse.json({ error: "server" }, { status: 500 });
  }

  // Le PDF est la seule étape bloquante après l'enregistrement. Un échec e-mail
  // ou WhatsApp ne doit jamais empêcher le visiteur de récupérer sa référence.
  let pdf: Buffer | null = null;
  try {
    pdf = await buildApplicationPdf(application);
  } catch (error) {
    console.error("Génération PDF impossible", error);
  }

  let emails = { visitor: false, team: false };
  try {
    emails = pdf ? await sendApplicationEmails(application, pdf) : emails;
  } catch (error) {
    console.error("Envoi des e-mails impossible", error);
  }

  if (pdf && (emails.visitor || emails.team)) {
    try {
      await prisma.travelApplication.update({
        where: { id: application.id },
        data: {
          visitorEmailSentAt: emails.visitor ? new Date() : null,
          teamEmailSentAt: emails.team ? new Date() : null,
        },
      });
    } catch (error) {
      console.error("Mise à jour des statuts d'e-mail impossible", error);
    }
  }

  if (!pdf) {
    return NextResponse.json(
      { error: "pdf_generation_failed", reference: application.reference },
      { status: 500 }
    );
  }

  const absolutePdfUrl = `${SITE_URL}/api/travel-applications/${application.pdfToken}/pdf`;
  const recap =
    locale === "en"
      ? `Hello, I have just submitted my registration form ${application.reference} (${application.serviceTitle}). My name is ${application.firstName} ${application.lastName}.\n\nDownload my PDF file: ${absolutePdfUrl}`
      : `Bonjour, je viens d'envoyer ma fiche d'enregistrement ${application.reference} (${application.serviceTitle}). Je m'appelle ${application.firstName} ${application.lastName}.\n\nTélécharger mon dossier PDF : ${absolutePdfUrl}`;
  let waUrl = "#";
  try {
    waUrl = await whatsappUrl(recap, locale);
  } catch (error) {
    console.error("Génération du lien WhatsApp impossible", error);
  }

  return NextResponse.json(
    {
      reference: application.reference,
      pdfUrl: `/api/travel-applications/${application.pdfToken}/pdf`,
      whatsappUrl: waUrl,
      emailStatus: emails,
    },
    { status: 201 }
  );
}
