/**
 * Référentiels du formulaire d'enregistrement voyage.
 * Fichier partagé client/serveur : aucune dépendance "server-only".
 * Les libellés affichés sont traduits via les clés `travel.application.options.*`.
 */

export const DESTINATIONS = ["CHINA", "CANADA"] as const;
export type Destination = (typeof DESTINATIONS)[number];

/** Dernier diplôme obtenu. */
export const DIPLOMAS = [
  "NONE",
  "BEPC",
  "BAC",
  "BAC_2",
  "BAC_3",
  "BAC_4",
  "BAC_5",
  "OTHER",
] as const;
export type Diploma = (typeof DIPLOMAS)[number];

/** Examen / test de langue déjà passé ou prévu pour la procédure. */
export const EXAMS = ["NONE", "HSK", "IELTS", "TOEFL", "TEF", "TCF", "OTHER"] as const;
export type Exam = (typeof EXAMS)[number];

/**
 * Examens proposés selon la destination et le motif de la procédure.
 * Le serveur revérifie systématiquement cette matrice à la soumission.
 */
export function examsFor(destination: string, motive: string): Exam[] {
  if (destination === "CHINA") {
    return motive === "STUDY" ? ["NONE", "HSK", "OTHER"] : ["NONE"];
  }
  if (destination === "CANADA") {
    if (motive === "STUDY" || motive === "IMMIGRATION") {
      return ["NONE", "IELTS", "TOEFL", "TEF", "TCF", "OTHER"];
    }
    return ["NONE", "OTHER"];
  }
  return ["NONE"];
}

export const APPLICATION_STATUSES = ["NEW", "IN_PROGRESS", "PROCESSED"] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

/** Service proposé dans le menu déroulant « procédure ». */
export type ProcedureOption = {
  id: string;
  country: Destination;
  motive: string;
  title: string;
};
