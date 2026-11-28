import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { APPLICATION_STATUSES } from "@/lib/travel-application-options";
import { updateApplicationStatus } from "../actions";

export const dynamic = "force-dynamic";

const STATUS_LABEL: Record<string, string> = {
  NEW: "Nouveau",
  IN_PROGRESS: "En cours",
  PROCESSED: "Traité",
};

function Row({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex flex-wrap gap-2 border-b border-ink-100 py-3 last:border-0">
      <span className="w-56 shrink-0 text-sm text-ink-500">{label}</span>
      <span className="flex-1 text-sm font-medium text-ink-900">{value || "—"}</span>
    </div>
  );
}

export default async function ApplicationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const item = await prisma.travelApplication.findUnique({ where: { id } });
  if (!item) notFound();

  const date = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "UTC" });

  return (
    <div>
      <Link href="/admin/demandes" className="inline-flex items-center gap-2 text-sm font-semibold text-ink-500 hover:text-gold-600">
        <ArrowLeft size={16} /> Toutes les demandes
      </Link>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-ink-950">{item.reference}</h1>
          <p className="mt-1 text-sm text-ink-500">Reçue le {date.format(item.createdAt)}</p>
        </div>
        <a
          href={`/admin/api/travel-applications/${item.id}/pdf`}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-gold-gradient px-5 text-sm font-bold text-ink-950 shadow-gold"
        >
          <Download size={16} /> Télécharger le dossier
        </a>
      </div>

      <form action={updateApplicationStatus} className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl border border-ink-150 bg-white p-5">
        <input type="hidden" name="id" value={item.id} />
        <span className="text-sm font-semibold text-ink-700">Statut du dossier</span>
        <select name="status" defaultValue={item.status} className="h-10 rounded-xl border border-ink-200 px-3 text-sm">
          {APPLICATION_STATUSES.map((value) => (
            <option key={value} value={value}>
              {STATUS_LABEL[value]}
            </option>
          ))}
        </select>
        <button type="submit" className="h-10 rounded-xl bg-ink-950 px-5 text-sm font-semibold text-white hover:bg-ink-800">
          Enregistrer
        </button>
        <span className="text-xs text-ink-400">
          E-mail visiteur : {item.visitorEmailSentAt ? "envoyé" : "non envoyé"} · équipe : {item.teamEmailSentAt ? "envoyé" : "non envoyé"}
        </span>
      </form>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-ink-150 bg-white p-6">
          <h2 className="font-display text-base font-bold text-ink-950">Informations personnelles</h2>
          <div className="mt-3">
            <Row label="Nom" value={item.lastName} />
            <Row label="Prénom" value={item.firstName} />
            <Row label="WhatsApp" value={item.whatsapp} />
            <Row label="E-mail" value={item.email} />
            <Row label="Résidence" value={`${item.residenceCity}, ${item.residenceCountry}`} />
          </div>
        </section>

        <section className="rounded-2xl border border-ink-150 bg-white p-6">
          <h2 className="font-display text-base font-bold text-ink-950">Projet et parcours</h2>
          <div className="mt-3">
            <Row label="Destination" value={item.destination === "CHINA" ? "Chine" : "Canada"} />
            <Row label="Procédure" value={item.serviceTitle} />
            <Row label="Dernier diplôme" value={item.highestDiploma} />
            <Row label="Examen / test" value={item.examTest} />
            <Row label="Passeport" value={item.hasPassport ? "Oui" : "Non"} />
            <Row
              label="Expiration passeport"
              value={item.passportExpiresAt ? date.format(item.passportExpiresAt) : null}
            />
          </div>
        </section>
      </div>

      <section className="mt-6 rounded-2xl border border-ink-150 bg-white p-6">
        <h2 className="font-display text-base font-bold text-ink-950">Informations complémentaires</h2>
        <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-ink-700">
          {item.additionalInfo || "Aucune information complémentaire déclarée."}
        </p>
        <p className="mt-4 text-xs text-ink-400">Consentement donné le {date.format(item.consentAt)} · langue : {item.locale}</p>
      </section>
    </div>
  );
}
