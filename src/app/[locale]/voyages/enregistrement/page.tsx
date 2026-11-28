import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { pageMetadata } from "@/lib/seo";
import { getTravelServices } from "@/lib/content";
import { localized } from "@/lib/localized";
import type { Locale } from "@/i18n/routing";
import { TravelApplicationForm } from "@/components/travel/travel-application-form";
import type { Destination, ProcedureOption } from "@/lib/travel-application-options";

// La page lit les procédures en base : elle ne doit pas être figée au build.
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations("travel.application");
  return pageMetadata({ locale, path: "/voyages/enregistrement", title: t("metaTitle"), description: t("metaDescription") });
}

export default async function TravelApplicationPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ country?: string; service?: string }>;
}) {
  const { locale } = await params;
  const { country, service } = await searchParams;
  const t = await getTranslations("travel.application");

  const [china, canada] = await Promise.all([getTravelServices("CHINA"), getTravelServices("CANADA")]);

  const toOption =
    (destination: Destination) =>
    (item: (typeof china)[number]): ProcedureOption => ({
      id: item.id,
      country: destination,
      motive: item.motive ?? "",
      title: localized(item, "title", locale),
    });

  const procedures: ProcedureOption[] = [
    ...china.map(toOption("CHINA")),
    ...canada.map(toOption("CANADA")),
  ];

  const initialCountry = country === "CANADA" || country === "CHINA" ? country : undefined;
  const initialServiceId = procedures.some((p) => p.id === service) ? service : undefined;

  return (
    <section className="bg-cream py-16 sm:py-24">
      <div className="container-x">
        <div className="mx-auto max-w-3xl">
          <span className="inline-block rounded-full border border-gold-300/50 bg-gold-400/10 px-4 py-1.5 text-xs font-bold uppercase tracking-[0.18em] text-gold-600">
            {t("kicker")}
          </span>
          <h1 className="mt-4 font-display text-3xl font-extrabold text-ink-950 sm:text-4xl">
            {t("title")}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-ink-600 sm:text-base">{t("intro")}</p>

          <div className="mt-9">
            <TravelApplicationForm
              procedures={procedures}
              locale={locale === "en" ? "en" : "fr"}
              initialCountry={initialCountry}
              initialServiceId={initialServiceId}
            />
          </div>

          <p className="mt-6 text-center text-xs text-ink-500">{t("privacy")}</p>
        </div>
      </div>
    </section>
  );
}
