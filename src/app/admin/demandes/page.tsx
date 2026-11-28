import Link from "next/link";
import { Download, Search } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { APPLICATION_STATUSES } from "@/lib/travel-application-options";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;

const STATUS_LABEL: Record<string, string> = {
  NEW: "Nouveau",
  IN_PROGRESS: "En cours",
  PROCESSED: "Traité",
};

const STATUS_CLASS: Record<string, string> = {
  NEW: "bg-gold-400/15 text-gold-700",
  IN_PROGRESS: "bg-blue-100 text-blue-700",
  PROCESSED: "bg-emerald-100 text-emerald-700",
};

export default async function ApplicationsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  await requireUser();
  const { q = "", status = "", page = "1" } = await searchParams;

  const where = {
    ...(status && APPLICATION_STATUSES.includes(status as never) ? { status } : {}),
    ...(q
      ? {
          OR: [
            { reference: { contains: q, mode: "insensitive" as const } },
            { lastName: { contains: q, mode: "insensitive" as const } },
            { firstName: { contains: q, mode: "insensitive" as const } },
            { email: { contains: q, mode: "insensitive" as const } },
            { whatsapp: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const currentPage = Math.max(1, Number(page) || 1);
  const [total, items] = await Promise.all([
    prisma.travelApplication.count({ where }),
    prisma.travelApplication.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (currentPage - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-ink-950">Demandes d'enregistrement</h1>
          <p className="mt-1 text-sm text-ink-500">{total} fiche{total > 1 ? "s" : ""} voyage</p>
        </div>
      </div>

      <form className="mt-6 flex flex-wrap items-center gap-3" action="/admin/demandes">
        <div className="relative flex-1 min-w-56">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400" />
          <input
            name="q"
            defaultValue={q}
            placeholder="Référence, nom, e-mail, WhatsApp…"
            className="h-11 w-full rounded-xl border border-ink-200 bg-white pl-10 pr-4 text-sm outline-none focus:border-gold-400"
          />
        </div>
        <select
          name="status"
          defaultValue={status}
          className="h-11 rounded-xl border border-ink-200 bg-white px-4 text-sm outline-none focus:border-gold-400"
        >
          <option value="">Tous les statuts</option>
          {APPLICATION_STATUSES.map((value) => (
            <option key={value} value={value}>
              {STATUS_LABEL[value]}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="h-11 rounded-xl bg-ink-950 px-5 text-sm font-semibold text-white transition hover:bg-ink-800"
        >
          Filtrer
        </button>
      </form>

      <div className="mt-6 overflow-x-auto rounded-2xl border border-ink-150 bg-white">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-ink-150 bg-cream text-xs uppercase tracking-wide text-ink-500">
            <tr>
              <th className="px-5 py-3 font-semibold">Référence</th>
              <th className="px-5 py-3 font-semibold">Candidat</th>
              <th className="px-5 py-3 font-semibold">Procédure</th>
              <th className="px-5 py-3 font-semibold">Statut</th>
              <th className="px-5 py-3 font-semibold">Date</th>
              <th className="px-5 py-3 font-semibold">PDF</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 && (
              <tr>
                <td colSpan={6} className="px-5 py-10 text-center text-ink-400">
                  Aucune demande pour le moment.
                </td>
              </tr>
            )}
            {items.map((item) => (
              <tr key={item.id} className="border-b border-ink-100 last:border-0 hover:bg-cream/60">
                <td className="px-5 py-3.5 font-semibold text-ink-900">
                  <Link href={`/admin/demandes/${item.id}`} className="hover:text-gold-600">
                    {item.reference}
                  </Link>
                </td>
                <td className="px-5 py-3.5">
                  <span className="block font-medium text-ink-900">
                    {item.firstName} {item.lastName}
                  </span>
                  <span className="block text-xs text-ink-500">{item.whatsapp}</span>
                </td>
                <td className="px-5 py-3.5 text-ink-600">{item.serviceTitle}</td>
                <td className="px-5 py-3.5">
                  <span className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${STATUS_CLASS[item.status]}`}>
                    {STATUS_LABEL[item.status]}
                  </span>
                </td>
                <td className="px-5 py-3.5 text-ink-500">
                  {new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeZone: "UTC" }).format(item.createdAt)}
                </td>
                <td className="px-5 py-3.5">
                  <a
                    href={`/admin/api/travel-applications/${item.id}/pdf`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-700 hover:text-gold-600"
                  >
                    <Download size={14} /> PDF
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <div className="mt-5 flex items-center justify-center gap-2 text-sm">
          {Array.from({ length: pages }, (_, index) => index + 1).map((value) => (
            <Link
              key={value}
              href={`/admin/demandes?q=${encodeURIComponent(q)}&status=${status}&page=${value}`}
              className={`h-9 w-9 rounded-lg text-center leading-9 ${
                value === currentPage ? "bg-ink-950 font-bold text-white" : "bg-white text-ink-600 hover:bg-cream"
              }`}
            >
              {value}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
