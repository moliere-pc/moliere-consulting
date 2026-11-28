import "server-only";
import nodemailer from "nodemailer";
import type { TravelApplication } from "@prisma/client";

/**
 * Envoi du dossier PDF par email (visiteur + équipe).
 * Le SMTP est optionnel : sans configuration, on retourne simplement "non envoyé"
 * et la demande reste enregistrée et téléchargeable.
 */

export function isSmtpConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function transporter() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT || 587) === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
}

export async function sendApplicationEmails(
  application: TravelApplication,
  pdf: Uint8Array
): Promise<{ visitor: boolean; team: boolean }> {
  if (!isSmtpConfigured()) {
    console.warn("SMTP non configuré : dossier non envoyé par email.", application.reference);
    return { visitor: false, team: false };
  }

  const isEn = application.locale === "en";
  const from = `MOLIÈRE CONSULTING <${process.env.SMTP_USER}>`;
  const fileName = `${application.reference}.pdf`;
  const attachment = Buffer.from(pdf);
  const mailer = transporter();

  const visitorText = isEn
    ? `Hello ${application.firstName},\n\nYour registration form ${application.reference} has been received. You will find your file attached.\n\nOur team will contact you shortly.\n\nMOLIÈRE CONSULTING`
    : `Bonjour ${application.firstName},\n\nVotre fiche d'enregistrement ${application.reference} a bien été reçue. Vous trouverez votre dossier en pièce jointe.\n\nNotre équipe vous recontactera rapidement.\n\nMOLIÈRE CONSULTING`;

  const teamText = `Nouvelle demande ${application.reference}\n\n${application.firstName} ${application.lastName}\nWhatsApp : ${application.whatsapp}\nEmail : ${application.email}\nRésidence : ${application.residenceCity}, ${application.residenceCountry}\nDestination : ${application.destination}\nProcédure : ${application.serviceTitle}\nDiplôme : ${application.highestDiploma}\nExamen : ${application.examTest}\nPasseport : ${application.hasPassport ? "oui" : "non"}\n\nDossier PDF en pièce jointe.`;

  const [visitor, team] = await Promise.allSettled([
    mailer.sendMail({
      from,
      to: application.email,
      subject: isEn
        ? `Your registration form ${application.reference}`
        : `Votre fiche d'enregistrement ${application.reference}`,
      text: visitorText,
      attachments: [{ filename: fileName, content: attachment, contentType: "application/pdf" }],
    }),
    process.env.LEADS_TO_EMAIL
      ? mailer.sendMail({
          from,
          to: process.env.LEADS_TO_EMAIL,
          replyTo: application.email,
          subject: `Nouvelle demande ${application.reference} — ${application.serviceTitle}`,
          text: teamText,
          attachments: [{ filename: fileName, content: attachment, contentType: "application/pdf" }],
        })
      : Promise.reject(new Error("LEADS_TO_EMAIL manquant")),
  ]);

  if (visitor.status === "rejected") console.error("Email visiteur échoué", visitor.reason);
  if (team.status === "rejected") console.error("Email équipe échoué", team.reason);

  return { visitor: visitor.status === "fulfilled", team: team.status === "fulfilled" };
}
