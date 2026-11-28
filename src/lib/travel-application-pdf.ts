import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { TravelApplication } from "@prisma/client";

/**
 * Module isomorphe : utilise pdf-lib (100 % JavaScript) et fonctionne aussi bien
 * côté serveur (Vercel) que côté navigateur. Aucune écriture disque, aucune police
 * externe, aucune dépendance native.
 */

/** Seuls les champs réellement utilisés par le PDF. Permet au client de construire
 *  un objet conforme sans dépendre du modèle Prisma complet. */
export type ApplicationForPdf = Pick<
  TravelApplication,
  | "reference"
  | "createdAt"
  | "locale"
  | "firstName"
  | "lastName"
  | "whatsapp"
  | "email"
  | "residenceCity"
  | "residenceCountry"
  | "destination"
  | "serviceTitle"
  | "highestDiploma"
  | "examTest"
  | "hasPassport"
  | "passportExpiresAt"
  | "additionalInfo"
>;

/**
 * Génère le dossier PDF en mémoire avec pdf-lib (100 % JavaScript).
 * Aucune écriture disque, aucune police externe et aucune dépendance native :
 * compatible avec le filesystem en lecture seule de Vercel.
 */

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 50;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const CONTENT_RIGHT = PAGE_WIDTH - MARGIN;

const INK = rgb(0.067, 0.094, 0.157);
const MUTED = rgb(0.42, 0.447, 0.498);
const GOLD = rgb(0.663, 0.494, 0.184);
const LINE = rgb(0.898, 0.91, 0.925);

const STRINGS = {
  fr: {
    title: "Fiche d'enregistrement — Voyage",
    subtitle: "MOLIÈRE CONSULTING",
    reference: "Référence",
    createdAt: "Date de la demande",
    identity: "1. Informations personnelles",
    firstName: "Prénom",
    lastName: "Nom",
    whatsapp: "Numéro WhatsApp",
    email: "Adresse e-mail",
    residence: "Résidence",
    project: "2. Choix du projet",
    destination: "Destination",
    procedure: "Procédure",
    academic: "3. Parcours académique",
    diploma: "Dernier diplôme",
    exam: "Examen / test de langue",
    documents: "4. Documents",
    passport: "Passeport",
    yes: "Oui",
    no: "Non",
    passportExpiry: "Date d'expiration",
    extra: "5. Informations complémentaires",
    none: "Aucune information complémentaire déclarée.",
    consent: "Consentement",
    consentText:
      "Le déclarant autorise MOLIÈRE CONSULTING à utiliser ces informations pour l'étude de son dossier et à le recontacter. Données conservées dans le cadre du suivi de la demande.",
    footer: "Document généré automatiquement — MOLIÈRE CONSULTING",
    destinations: { CHINA: "Chine", CANADA: "Canada" } as Record<string, string>,
    diplomas: {
      NONE: "Aucun",
      BEPC: "BEPC / équivalent",
      BAC: "Baccalauréat",
      BAC_2: "BAC+2 (DUT, BTS, DEUG)",
      BAC_3: "BAC+3 (Licence)",
      BAC_4: "BAC+4 (Maîtrise)",
      BAC_5: "BAC+5 et plus (Master, Doctorat)",
      OTHER: "Autre",
    } as Record<string, string>,
    exams: {
      NONE: "Aucun pour le moment",
      HSK: "HSK (chinois)",
      IELTS: "IELTS",
      TOEFL: "TOEFL",
      TEF: "TEF",
      TCF: "TCF",
      OTHER: "Autre",
    } as Record<string, string>,
  },
  en: {
    title: "Travel registration form",
    subtitle: "MOLIÈRE CONSULTING",
    reference: "Reference",
    createdAt: "Submission date",
    identity: "1. Personal information",
    firstName: "First name",
    lastName: "Last name",
    whatsapp: "WhatsApp number",
    email: "Email address",
    residence: "Residence",
    project: "2. Project selection",
    destination: "Destination",
    procedure: "Procedure",
    academic: "3. Academic background",
    diploma: "Highest diploma",
    exam: "Exam / language test",
    documents: "4. Documents",
    passport: "Passport",
    yes: "Yes",
    no: "No",
    passportExpiry: "Expiry date",
    extra: "5. Additional information",
    none: "No additional information provided.",
    consent: "Consent",
    consentText:
      "The applicant authorises MOLIÈRE CONSULTING to use this information to assess the application and to contact them back. Data is kept for application follow-up.",
    footer: "Automatically generated document — MOLIÈRE CONSULTING",
    destinations: { CHINA: "China", CANADA: "Canada" } as Record<string, string>,
    diplomas: {
      NONE: "None",
      BEPC: "BEPC / equivalent",
      BAC: "High school diploma",
      BAC_2: "2-year degree",
      BAC_3: "Bachelor's degree",
      BAC_4: "4-year degree",
      BAC_5: "Master's degree or higher",
      OTHER: "Other",
    } as Record<string, string>,
    exams: {
      NONE: "None yet",
      HSK: "HSK (Chinese)",
      IELTS: "IELTS",
      TOEFL: "TOEFL",
      TEF: "TEF",
      TCF: "TCF",
      OTHER: "Other",
    } as Record<string, string>,
  },
};

type PDFFont = Awaited<ReturnType<PDFDocument["embedFont"]>>;

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const paragraphs = String(text || "").split(/\r?\n/);
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    if (!paragraph.trim()) {
      lines.push("");
      continue;
    }

    const words = paragraph.split(/\s+/);
    let current = "";

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth || !current) {
        current = candidate;
      } else {
        lines.push(current);
        current = word;
      }
    }

    if (current) lines.push(current);
  }

  return lines.length ? lines : [""];
}

export async function buildApplicationPdf(application: ApplicationForPdf): Promise<Uint8Array> {
  const t = application.locale === "en" ? STRINGS.en : STRINGS.fr;
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`${application.reference} — MOLIÈRE CONSULTING`);
  pdfDoc.setAuthor("MOLIÈRE CONSULTING");

  const regular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  let page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  let y = PAGE_HEIGHT - MARGIN;

  const newPageIfNeeded = (height: number) => {
    if (y - height < MARGIN) {
      page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      y = PAGE_HEIGHT - MARGIN;
    }
  };

  const text = (
    value: string,
    options: { font: PDFFont; size: number; color: ReturnType<typeof rgb>; x?: number; width?: number; lineHeight?: number }
  ) => {
    const lines = wrapText(value, options.font, options.size, options.width ?? CONTENT_WIDTH);
    const lineHeight = options.lineHeight ?? options.size * 1.35;
    for (const line of lines) {
      newPageIfNeeded(lineHeight);
      page.drawText(line, {
        x: options.x ?? MARGIN,
        y,
        font: options.font,
        size: options.size,
        color: options.color,
        maxWidth: options.width,
      });
      y -= lineHeight;
    }
  };

  const spacer = (height: number) => {
    y -= height;
  };

  const section = (title: string) => {
    spacer(14);
    newPageIfNeeded(34);
    page.drawText(title, { x: MARGIN, y, font: bold, size: 11, color: GOLD });
    y -= 6;
    page.drawLine({ start: { x: MARGIN, y }, end: { x: CONTENT_RIGHT, y }, thickness: 1, color: LINE });
    y -= 14;
  };

  const row = (label: string, value: string) => {
    const labelLines = wrapText(label, regular, 9.5, 180);
    const valueLines = wrapText(value || "—", bold, 10, 295);
    const lineCount = Math.max(labelLines.length, valueLines.length);
    const blockHeight = lineCount * 13 + 4;
    newPageIfNeeded(blockHeight);

    const startY = y;
    let labelY = startY;
    for (const line of labelLines) {
      page.drawText(line, { x: MARGIN, y: labelY, font: regular, size: 9.5, color: MUTED, maxWidth: 180 });
      labelY -= 13;
    }

    let valueY = startY;
    for (const line of valueLines) {
      page.drawText(line, { x: 245, y: valueY, font: bold, size: 10, color: INK, maxWidth: 295 });
      valueY -= 13;
    }

    y = Math.min(labelY, valueY) - 2;
  };

  const dateFmt = new Intl.DateTimeFormat(application.locale === "en" ? "en-GB" : "fr-FR", {
    dateStyle: "long",
    timeZone: "UTC",
  });

  text(t.subtitle, { font: bold, size: 19, color: INK, width: CONTENT_WIDTH });
  spacer(3);
  text(t.title, { font: regular, size: 12.5, color: GOLD, width: CONTENT_WIDTH });
  spacer(7);
  text(`${t.reference} : ${application.reference}`, { font: regular, size: 9.5, color: MUTED, width: CONTENT_WIDTH });
  text(`${t.createdAt} : ${dateFmt.format(application.createdAt)}`, {
    font: regular,
    size: 9.5,
    color: MUTED,
    width: CONTENT_WIDTH,
  });

  section(t.identity);
  row(t.lastName, application.lastName);
  row(t.firstName, application.firstName);
  row(t.whatsapp, application.whatsapp);
  row(t.email, application.email);
  row(t.residence, `${application.residenceCity}, ${application.residenceCountry}`);

  section(t.project);
  row(t.destination, t.destinations[application.destination] ?? application.destination);
  row(t.procedure, application.serviceTitle);

  section(t.academic);
  row(t.diploma, t.diplomas[application.highestDiploma] ?? application.highestDiploma);
  row(t.exam, t.exams[application.examTest] ?? application.examTest);

  section(t.documents);
  row(t.passport, application.hasPassport ? t.yes : t.no);
  if (application.hasPassport && application.passportExpiresAt) {
    row(t.passportExpiry, dateFmt.format(application.passportExpiresAt));
  }

  section(t.extra);
  text(application.additionalInfo?.trim() ? application.additionalInfo : t.none, {
    font: regular,
    size: 10,
    color: INK,
    width: CONTENT_WIDTH,
    lineHeight: 14,
  });

  section(t.consent);
  text(t.consentText, { font: regular, size: 8.5, color: MUTED, width: CONTENT_WIDTH, lineHeight: 12 });

  spacer(20);
  newPageIfNeeded(20);
  text(`${t.footer} · ${application.reference}`, {
    font: regular,
    size: 8,
    color: MUTED,
    width: CONTENT_WIDTH,
    x: MARGIN,
  });

  return pdfDoc.save();
}
