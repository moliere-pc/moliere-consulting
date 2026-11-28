"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, Download, Loader2, Send } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { WhatsAppLinkButton } from "@/components/ui/whatsapp-button";
import {
  DIPLOMAS,
  examsFor,
  type Destination,
  type ProcedureOption,
} from "@/lib/travel-application-options";
import {
  academicSchema,
  additionalSchema,
  fieldErrors,
  passportSchema,
  personalSchema,
  projectSchema,
} from "@/lib/travel-application-validation";
import { buildApplicationPdf, type ApplicationForPdf } from "@/lib/travel-application-pdf";

type Errors = Record<string, string>;

type State = {
  firstName: string;
  lastName: string;
  whatsapp: string;
  email: string;
  residenceCity: string;
  residenceCountry: string;
  destination: Destination;
  serviceId: string;
  highestDiploma: string;
  examTest: string;
  hasPassport: boolean | null;
  passportExpiresAt: string;
  additionalInfo: string;
  consent: boolean;
  website: string;
};

type Result = {
  reference: string;
  pdfUrl: string;
  whatsappUrl: string;
  emailStatus: { visitor: boolean; team: boolean };
};

const inputClass =
  "h-12 w-full rounded-xl border border-ink-200 bg-white px-4 text-sm text-ink-900 outline-none transition-colors placeholder:text-ink-400 focus:border-gold-400 focus:ring-2 focus:ring-gold-300/40";

function Field({
  label,
  error,
  children,
  optional,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
  optional?: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-ink-800">
        {label}
        {optional && <span className="ml-1 font-normal text-ink-400">(optionnel)</span>}
      </span>
      {children}
      {error && <span className="mt-1 block text-xs font-medium text-red-600">{error}</span>}
    </label>
  );
}

export function TravelApplicationForm({
  procedures,
  locale,
  initialCountry,
  initialServiceId,
}: {
  procedures: ProcedureOption[];
  locale: "fr" | "en";
  initialCountry?: Destination;
  initialServiceId?: string;
}) {
  const t = useTranslations("travel.application");
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const downloaded = useRef(false);
  const blobUrlRef = useRef<string | null>(null);

  // Libération de l'URL blob générée côté client au démontage.
  useEffect(() => {
    return () => {
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    };
  }, []);

  const [state, setState] = useState<State>({
    firstName: "",
    lastName: "",
    whatsapp: "",
    email: "",
    residenceCity: "",
    residenceCountry: "",
    destination: initialCountry ?? "CHINA",
    serviceId: initialServiceId ?? "",
    highestDiploma: "BAC",
    examTest: "NONE",
    hasPassport: null,
    passportExpiresAt: "",
    additionalInfo: "",
    consent: false,
    website: "",
  });

  const set = <K extends keyof State>(key: K, value: State[K]) => {
    setState((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: "" }));
  };

  const destinationProcedures = useMemo(
    () => procedures.filter((p) => p.country === state.destination),
    [procedures, state.destination]
  );
  const selectedProcedure = procedures.find((p) => p.id === state.serviceId);
  const availableExams = examsFor(state.destination, selectedProcedure?.motive ?? "");

  // Construit l'objet attendu par le générateur PDF isomorphe, à partir des
  // données saisies et de la référence renvoyée par le serveur.
  function buildClientApplication(reference: string): ApplicationForPdf {
    return {
      reference,
      createdAt: new Date(),
      locale,
      firstName: state.firstName,
      lastName: state.lastName,
      whatsapp: state.whatsapp,
      email: state.email,
      residenceCity: state.residenceCity,
      residenceCountry: state.residenceCountry,
      destination: state.destination,
      serviceTitle: selectedProcedure?.title ?? "",
      highestDiploma: state.highestDiploma,
      examTest: state.examTest,
      hasPassport: state.hasPassport === true,
      passportExpiresAt:
        state.hasPassport === true && state.passportExpiresAt
          ? new Date(state.passportExpiresAt)
          : null,
      additionalInfo: state.additionalInfo || null,
    };
  }

  const steps = [t("step1"), t("step2"), t("step3"), t("step4"), t("step5")];

  function validateStep(index: number): boolean {
    let parsed;
    if (index === 0) parsed = personalSchema.safeParse(state);
    else if (index === 1) parsed = projectSchema.safeParse(state);
    else if (index === 2) parsed = academicSchema.safeParse(state);
    else if (index === 3) {
      if (state.hasPassport === null) {
        setErrors({ hasPassport: t("errors.required") });
        return false;
      }
      parsed = passportSchema.safeParse(state);
    } else parsed = additionalSchema.safeParse(state);

    if (parsed.success) {
      setErrors({});
      return true;
    }
    const raw = fieldErrors(parsed.error);
    const translated: Errors = {};
    for (const [key, value] of Object.entries(raw)) {
      translated[key] = t(`errors.${key}` as never) || value;
    }
    setErrors(translated);
    return false;
  }

  function goTo(index: number) {
    setStep(index);
    setFormError(null);
    requestAnimationFrame(() => headingRef.current?.focus());
  }

  async function submit() {
    if (!validateStep(4)) return;
    setSubmitting(true);
    setFormError(null);
    try {
      const response = await fetch("/api/travel-applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...state, hasPassport: state.hasPassport === true, locale }),
      });
      const data = await response.json();
      if (!response.ok) {
        if (data.fields) {
          const translated: Errors = {};
          for (const key of Object.keys(data.fields)) translated[key] = t(`errors.${key}` as never);
          setErrors(translated);
        }
        setFormError(t(response.status === 429 ? "errors.rate_limited" : "errors.submit"));
        return;
      }
      const parsed = data as Result;

      // Le PDF est généré dans le navigateur (pdf-lib isomorphe) : c'est la voie
      // fiable, indépendante de la route serveur qui peut échouer sur Vercel.
      // En cas d'échec, on retombe sur le lien serveur renvoyé par l'API.
      let downloadUrl = parsed.pdfUrl;
      try {
        const pdfBytes = await buildApplicationPdf(buildClientApplication(parsed.reference));
        const blob = new Blob([pdfBytes as BlobPart], { type: "application/pdf" });
        if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
        downloadUrl = URL.createObjectURL(blob);
        blobUrlRef.current = downloadUrl;
      } catch (error) {
        console.error("Génération du PDF côté client impossible", error);
      }

      setResult({ ...parsed, pdfUrl: downloadUrl });
    } catch {
      setFormError(t("errors.network"));
    } finally {
      setSubmitting(false);
    }
  }

  // Téléchargement automatique du dossier dès la confirmation.
  if (result && !downloaded.current) {
    downloaded.current = true;
    const link = document.createElement("a");
    link.href = result.pdfUrl;
    link.download = `${result.reference}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  if (result) {
    return (
      <div className="rounded-3xl border border-emerald-200 bg-emerald-50/60 p-8 text-center sm:p-10">
        <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white">
          <Check size={28} />
        </span>
        <h2 className="mt-5 font-display text-2xl font-extrabold text-ink-950">{t("successTitle")}</h2>
        <p className="mt-2 text-sm text-ink-600">{t("successText")}</p>
        <p className="mt-5 inline-block rounded-full bg-white px-5 py-2 font-display text-lg font-bold text-gold-600 shadow-sm">
          {result.reference}
        </p>

        {!result.emailStatus.visitor && (
          <p className="mx-auto mt-4 max-w-md text-xs text-amber-700">{t("emailWarning")}</p>
        )}

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <a
            href={result.pdfUrl}
            download={`${result.reference}.pdf`}
            className="inline-flex h-12 items-center gap-2 rounded-full bg-gold-gradient px-6 text-sm font-bold text-ink-950 shadow-gold transition hover:brightness-105"
          >
            <Download size={18} />
            {t("download")}
          </a>
          <WhatsAppLinkButton href={result.whatsappUrl}>
            {t("sendWhatsapp")}
          </WhatsAppLinkButton>
        </div>
        <p className="mx-auto mt-5 max-w-md text-xs text-ink-500">{t("keepReference")}</p>
      </div>
    );
  }

  return (
    <div className="rounded-3xl border border-ink-150 bg-white p-6 shadow-card sm:p-9">
      {/* Progression */}
      <ol className="mb-8 flex flex-wrap items-center gap-2">
        {steps.map((label, index) => (
          <li key={label} className="flex items-center gap-2">
            <span
              className={cn(
                "inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold",
                index < step && "bg-emerald-600 text-white",
                index === step && "bg-gold-gradient text-ink-950",
                index > step && "bg-ink-100 text-ink-400"
              )}
            >
              {index < step ? <Check size={14} /> : index + 1}
            </span>
            <span
              className={cn(
                "hidden text-xs font-semibold sm:block",
                index === step ? "text-ink-900" : "text-ink-400"
              )}
            >
              {label}
            </span>
            {index < steps.length - 1 && <span className="h-px w-4 bg-ink-200 sm:w-6" aria-hidden />}
          </li>
        ))}
      </ol>

      <h2 ref={headingRef} tabIndex={-1} className="font-display text-xl font-extrabold text-ink-950 outline-none">
        {steps[step]}
      </h2>

      <div aria-live="polite">
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.2 }}
            className="mt-6 space-y-5"
          >
            {step === 0 && (
              <>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label={t("lastName")} error={errors.lastName}>
                    <input className={inputClass} value={state.lastName} onChange={(e) => set("lastName", e.target.value)} autoComplete="family-name" />
                  </Field>
                  <Field label={t("firstName")} error={errors.firstName}>
                    <input className={inputClass} value={state.firstName} onChange={(e) => set("firstName", e.target.value)} autoComplete="given-name" />
                  </Field>
                </div>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label={t("whatsapp")} error={errors.whatsapp}>
                    <input className={inputClass} value={state.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} placeholder="+237 6 XX XX XX XX" inputMode="tel" autoComplete="tel" />
                  </Field>
                  <Field label={t("email")} error={errors.email}>
                    <input className={inputClass} type="email" value={state.email} onChange={(e) => set("email", e.target.value)} autoComplete="email" />
                  </Field>
                </div>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label={t("residenceCity")} error={errors.residenceCity}>
                    <input className={inputClass} value={state.residenceCity} onChange={(e) => set("residenceCity", e.target.value)} />
                  </Field>
                  <Field label={t("residenceCountry")} error={errors.residenceCountry}>
                    <input className={inputClass} value={state.residenceCountry} onChange={(e) => set("residenceCountry", e.target.value)} />
                  </Field>
                </div>
              </>
            )}

            {step === 1 && (
              <>
                <Field label={t("destination")} error={errors.destination}>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(["CHINA", "CANADA"] as Destination[]).map((country) => (
                      <button
                        type="button"
                        key={country}
                        onClick={() => {
                          setState((prev) => ({ ...prev, destination: country, serviceId: "", examTest: "NONE" }));
                          setErrors({});
                        }}
                        className={cn(
                          "flex h-14 items-center justify-center gap-2 rounded-xl border text-base font-bold transition",
                          state.destination === country
                            ? "border-gold-400 bg-gold-400/10 text-ink-950"
                            : "border-ink-200 text-ink-500 hover:border-gold-300"
                        )}
                      >
                        {country === "CHINA" ? "🇨🇳" : "🇨🇦"} {t(`destinations.${country}`)}
                      </button>
                    ))}
                  </div>
                </Field>
                <Field label={t("procedure")} error={errors.serviceId}>
                  <select
                    className={inputClass}
                    value={state.serviceId}
                    onChange={(e) => {
                      setState((prev) => ({ ...prev, serviceId: e.target.value, examTest: "NONE" }));
                      setErrors({});
                    }}
                  >
                    <option value="">{t("procedurePlaceholder")}</option>
                    {destinationProcedures.map((procedure) => (
                      <option key={procedure.id} value={procedure.id}>
                        {procedure.title}
                      </option>
                    ))}
                  </select>
                </Field>
              </>
            )}

            {step === 2 && (
              <>
                <Field label={t("highestDiploma")} error={errors.highestDiploma}>
                  <select className={inputClass} value={state.highestDiploma} onChange={(e) => set("highestDiploma", e.target.value)}>
                    {DIPLOMAS.map((diploma) => (
                      <option key={diploma} value={diploma}>
                        {t(`diplomas.${diploma}`)}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label={t("examTest")} error={errors.examTest}>
                  <select className={inputClass} value={state.examTest} onChange={(e) => set("examTest", e.target.value)}>
                    {availableExams.map((exam) => (
                      <option key={exam} value={exam}>
                        {t(`exams.${exam}`)}
                      </option>
                    ))}
                  </select>
                </Field>
                <p className="text-xs text-ink-500">{t("examHint")}</p>
              </>
            )}

            {step === 3 && (
              <>
                <Field label={t("hasPassport")} error={errors.hasPassport}>
                  <div className="flex gap-3">
                    {[true, false].map((value) => (
                      <button
                        type="button"
                        key={String(value)}
                        onClick={() => set("hasPassport", value)}
                        className={cn(
                          "h-12 flex-1 rounded-xl border text-sm font-bold transition",
                          state.hasPassport === value
                            ? "border-gold-400 bg-gold-400/10 text-ink-950"
                            : "border-ink-200 text-ink-500 hover:border-gold-300"
                        )}
                      >
                        {value ? t("yes") : t("no")}
                      </button>
                    ))}
                  </div>
                </Field>
                {state.hasPassport === true && (
                  <Field label={t("passportExpiresAt")} error={errors.passportExpiresAt}>
                    <input className={inputClass} type="date" value={state.passportExpiresAt} onChange={(e) => set("passportExpiresAt", e.target.value)} />
                  </Field>
                )}
              </>
            )}

            {step === 4 && (
              <>
                <Field label={t("additionalInfo")} error={errors.additionalInfo} optional>
                  <textarea
                    className="min-h-32 w-full rounded-xl border border-ink-200 bg-white p-4 text-sm text-ink-900 outline-none transition-colors focus:border-gold-400 focus:ring-2 focus:ring-gold-300/40"
                    value={state.additionalInfo}
                    onChange={(e) => set("additionalInfo", e.target.value)}
                    placeholder={t("additionalPlaceholder")}
                  />
                </Field>
                <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-cream p-4">
                  <input
                    type="checkbox"
                    checked={state.consent}
                    onChange={(e) => set("consent", e.target.checked)}
                    className="mt-1 h-4 w-4 accent-gold-500"
                  />
                  <span className="text-xs leading-relaxed text-ink-600">{t("consent")}</span>
                </label>
                {errors.consent && <p className="text-xs font-medium text-red-600">{errors.consent}</p>}
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Honeypot : invisible pour les humains, rempli par les robots */}
      <input
        type="text"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        value={state.website}
        onChange={(e) => set("website", e.target.value)}
        className="pointer-events-none absolute -left-[9999px] h-0 w-0 opacity-0"
      />

      {formError && <p className="mt-5 rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">{formError}</p>}

      <div className="mt-8 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => goTo(step - 1)}
          disabled={step === 0 || submitting}
          className="inline-flex h-12 items-center gap-2 rounded-full border border-ink-200 px-5 text-sm font-semibold text-ink-600 transition enabled:hover:border-gold-300 disabled:opacity-40"
        >
          <ArrowLeft size={16} />
          {t("previous")}
        </button>

        {step < 4 ? (
          <button
            type="button"
            onClick={() => validateStep(step) && goTo(step + 1)}
            className="inline-flex h-12 items-center gap-2 rounded-full bg-gold-gradient px-6 text-sm font-bold text-ink-950 shadow-gold transition hover:brightness-105"
          >
            {t("next")}
            <ArrowRight size={16} />
          </button>
        ) : (
          <button
            type="button"
            onClick={submit}
            disabled={submitting}
            className="inline-flex h-12 items-center gap-2 rounded-full bg-gold-gradient px-6 text-sm font-bold text-ink-950 shadow-gold transition hover:brightness-105 disabled:opacity-60"
          >
            {submitting ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            {submitting ? t("sending") : t("submit")}
          </button>
        )}
      </div>
    </div>
  );
}
