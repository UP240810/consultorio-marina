"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { SURVEY_QUESTIONS } from "@/types";
import { stepVariants } from "@/lib/motion";
import { CLINIC } from "@/lib/clinic";

export default function SurveyForm({ token, patientName }: { token: string; patientName: string }) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [readiness, setReadiness] = useState<number | null>(null);
  const [risk, setRisk] = useState<boolean | null>(null);
  const [riskDetail, setRiskDetail] = useState("");
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const total = SURVEY_QUESTIONS.length + 2;
  const question = SURVEY_QUESTIONS[step];

  function go(to: number) {
    setDirection(to > step ? 1 : -1);
    setStep(to);
  }

  async function submit() {
    if (readiness === null || risk === null) return setError("Faltan preguntas por responder.");
    setLoading(true);
    setError(null);
    const res = await fetch(`/api/survey/${token}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mood_answers: answers,
        discharge_readiness: readiness,
        risk_factor: risk,
        risk_factor_detail: risk ? riskDetail : null,
      }),
    });
    setLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      return setError(data.error || "No se pudo enviar la encuesta. Intenta de nuevo.");
    }
    setSubmitted(true);
  }

  if (submitted) {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-3">
        <p className="text-[15px] font-medium text-ink">Gracias, {patientName.split(" ")[0]}.</p>
        <p className="text-sm text-ink-soft">Tus respuestas quedaron registradas.</p>
        {risk && <CrisisLines />}
      </motion.div>
    );
  }

  const option = (selected: boolean) =>
    `rounded-md border px-3 py-2.5 text-left text-sm transition-colors ${
      selected ? "border-brand-500 bg-brand-50 text-brand-700" : "border-line-strong bg-white text-ink hover:border-brand-300"
    }`;

  return (
    <div>
      <div className="mb-5 flex items-center gap-3">
        <div className="h-1 flex-1 overflow-hidden rounded-full bg-paper">
          <motion.div
            className="h-full rounded-full bg-brand-500"
            animate={{ width: `${((step + 1) / total) * 100}%` }}
            transition={{ duration: 0.3 }}
          />
        </div>
        <span className="text-xs tabular-nums text-ink-muted">
          {step + 1} de {total}
        </span>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={step} {...stepVariants(direction)}>
          {step < SURVEY_QUESTIONS.length && (
            <fieldset>
              <legend className="mb-3 text-[15px] font-medium text-ink">{question.label}</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {question.options.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    className={option(answers[question.id] === opt)}
                    onClick={() => {
                      setAnswers((a) => ({ ...a, [question.id]: opt }));
                      go(step + 1);
                    }}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          {step === SURVEY_QUESTIONS.length && (
            <fieldset>
              <legend className="mb-1 text-[15px] font-medium text-ink">
                Del 1 al 10, ¿qué tan cerca te sientes de concluir tu proceso terapéutico?
              </legend>
              <p className="mb-3 text-xs text-ink-muted">1 es “todavía lejos” y 10 es “lista o listo para cerrar”.</p>
              <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
                {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={`${option(readiness === n)} text-center tabular-nums`}
                    onClick={() => {
                      setReadiness(n);
                      go(step + 1);
                    }}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          {step === SURVEY_QUESTIONS.length + 1 && (
            <fieldset className="space-y-4">
              <legend className="text-[15px] font-medium text-ink">
                ¿Hay algo que ponga en riesgo tu seguridad y que tu psicóloga deba saber antes de la próxima sesión?
              </legend>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className={option(risk === false)} onClick={() => setRisk(false)}>
                  No
                </button>
                <button type="button" className={option(risk === true)} onClick={() => setRisk(true)}>
                  Sí
                </button>
              </div>
              {risk && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="space-y-3 overflow-hidden">
                  <textarea
                    className="input-field"
                    rows={3}
                    maxLength={2000}
                    placeholder="Si quieres, cuéntanos brevemente qué está pasando."
                    value={riskDetail}
                    onChange={(e) => setRiskDetail(e.target.value)}
                  />
                  <CrisisLines />
                </motion.div>
              )}
              {risk !== null && (
                <button type="button" onClick={submit} disabled={loading} className="btn-primary w-full py-2.5">
                  {loading ? "Enviando…" : "Enviar respuestas"}
                </button>
              )}
            </fieldset>
          )}
        </motion.div>
      </AnimatePresence>

      <div className="mt-5 flex items-center justify-between">
        {step > 0 ? (
          <button type="button" className="btn-ghost px-0 text-ink-muted" onClick={() => go(step - 1)}>
            Anterior
          </button>
        ) : (
          <span />
        )}
        {error && <p className="text-sm text-risk">{error}</p>}
      </div>
    </div>
  );
}

function CrisisLines() {
  return (
    <div className="rounded-md border border-risk/20 bg-risk-bg px-3.5 py-3 text-sm text-ink-soft">
      <p className="font-medium text-ink">Si estás en peligro ahora, no esperes a la próxima sesión.</p>
      <p className="mt-1">
        Llama al <a className="font-semibold text-risk" href="tel:911">911</a> o a la Línea de la Vida{" "}
        <a className="font-semibold text-risk" href={`tel:${CLINIC.crisisLine.replace(/\s/g, "")}`}>{CLINIC.crisisLine}</a>, gratuita
        y disponible las 24 horas.
      </p>
    </div>
  );
}
