import { z } from "zod";
import { DESTINATIONS, DIPLOMAS, EXAMS } from "./travel-application-options";

/** Schémas par étape : réutilisés côté client (validation à la volée) et côté serveur. */

export const personalSchema = z.object({
  firstName: z.string().trim().min(2).max(80),
  lastName: z.string().trim().min(2).max(80),
  whatsapp: z
    .string()
    .trim()
    .min(8)
    .max(25)
    .regex(/^[+0-9][0-9\s().-]{6,24}$/, "whatsapp"),
  email: z.string().trim().email().max(160),
  residenceCity: z.string().trim().min(2).max(120),
  residenceCountry: z.string().trim().min(2).max(120),
});

export const projectSchema = z.object({
  destination: z.enum(DESTINATIONS),
  serviceId: z.string().trim().min(1).max(64),
});

export const academicSchema = z.object({
  highestDiploma: z.enum(DIPLOMAS),
  examTest: z.enum(EXAMS),
});

const passportFields = z.object({
  hasPassport: z.boolean(),
  passportExpiresAt: z.string().trim().max(10).optional().or(z.literal("")),
});

/** La date d'expiration n'est exigée que si le candidat déclare un passeport. */
function refinePassport(value: { hasPassport: boolean; passportExpiresAt?: string }, ctx: z.RefinementCtx) {
  if (!value.hasPassport) return;
  if (!value.passportExpiresAt) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["passportExpiresAt"], message: "required" });
  } else if (Number.isNaN(Date.parse(value.passportExpiresAt))) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["passportExpiresAt"], message: "invalid" });
  }
}

export const passportSchema = passportFields.superRefine(refinePassport);

export const additionalSchema = z.object({
  additionalInfo: z.string().trim().max(4000).optional().or(z.literal("")),
  consent: z.literal(true),
});

export const applicationSchema = personalSchema
  .merge(projectSchema)
  .merge(academicSchema)
  .merge(passportFields)
  .merge(additionalSchema)
  .extend({
    locale: z.enum(["fr", "en"]).default("fr"),
    // Anti-spam : doit rester vide (champ invisible pour les humains).
    website: z.string().max(0).optional().or(z.literal("")),
  })
  .superRefine(refinePassport);

export type ApplicationInput = z.infer<typeof applicationSchema>;

/** Extraire les messages d'erreur par champ pour l'affichage. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
