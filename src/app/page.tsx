"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { getQuoteOfTheDay } from "@/lib/quotes";
import { viewEnter } from "@/lib/motion";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<"login" | "recover">("login");
  const [recoverSent, setRecoverSent] = useState(false);
  const quote = getQuoteOfTheDay();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const supabase = getSupabaseBrowserClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      setError(translateAuthError(error.message));
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  async function handleRecoverSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const supabase = getSupabaseBrowserClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/restablecer-password`,
    });
    setLoading(false);
    if (error) {
      setError(translateAuthError(error.message));
      return;
    }
    setRecoverSent(true);
  }

  function translateAuthError(message: string): string {
    const m = message.toLowerCase();
    if (m.includes("email not confirmed")) {
      return "Tu correo aún no está confirmado en Supabase. Ve a Authentication → Users, ábrelo y confírmalo (o revisa 'Auto Confirm User' al crearlo).";
    }
    if (m.includes("invalid login credentials")) {
      return "Supabase dice que el correo o la contraseña no coinciden con ningún usuario. Verifica mayúsculas/espacios, o restablece la contraseña desde Authentication → Users.";
    }
    if (m.includes("rate limit") || m.includes("too many requests")) {
      return "Demasiados intentos seguidos. Espera unos minutos antes de volver a intentar.";
    }
    return `No se pudo iniciar sesión (${message}).`;
  }

  return (
    <main className="login-legacy min-h-screen grid md:grid-cols-2">
      <section className="hidden md:flex flex-col justify-between bg-[#4C1D95] text-white p-12 relative overflow-hidden">
        <PsiWatermark />
        <div className="flex items-center gap-3 relative">
          <span className="login-psi-mark w-10 h-10 text-xl">Ψ</span>
          <span className="font-display text-lg">Consultorio Marina Velázquez</span>
        </div>
        <motion.blockquote
          {...viewEnter}
          className="font-display text-2xl leading-snug max-w-md relative"
        >
          “{quote}”
        </motion.blockquote>
        <p className="text-sm text-white/60 relative">
          Psicología Cognitivo-Conductual · Terapia Gestalt
        </p>
      </section>

      <section className="flex items-center justify-center p-8">
        <motion.div
          {...viewEnter}
          className="w-full max-w-sm space-y-5"
        >
          <div className="md:hidden flex items-center gap-3 mb-4">
            <span className="login-psi-mark w-9 h-9 text-lg">Ψ</span>
            <span className="font-display text-lg text-[#4C1D95]">Consultorio</span>
          </div>
          <div>
            <h1 className="font-display text-2xl text-[#4C1D95]">
              {mode === "login" ? "Iniciar sesión" : "Recuperar contraseña"}
            </h1>
            <p className="text-sm text-[#2E1065]/60 mt-1">
              {mode === "login"
                ? "Acceso exclusivo para la psicóloga."
                : "Te enviaremos un enlace para elegir una contraseña nueva."}
            </p>
          </div>

          {mode === "recover" ? (
            recoverSent ? (
              <div className="space-y-4">
                <p className="text-sm text-[#15803D]">
                  ✓ Revisa <strong>{email}</strong>: te enviamos un enlace para crear una
                  contraseña nueva. Si no lo ves, revisa spam.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setRecoverSent(false);
                  }}
                  className="login-btn-secondary w-full"
                >
                  Volver a iniciar sesión
                </button>
              </div>
            ) : (
              <form onSubmit={handleRecoverSubmit} className="space-y-4">
                <div>
                  <label className="login-label" htmlFor="recover-email">Correo</label>
                  <input
                    id="recover-email"
                    type="email"
                    required
                    className="login-input"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="marina@tuconsultorio.com"
                  />
                </div>
                {error && <p className="text-sm text-[#B45309]">{error}</p>}
                <button type="submit" disabled={loading} className="login-btn-primary w-full">
                  {loading ? "Enviando…" : "Enviar enlace de recuperación"}
                </button>
                <button
                  type="button"
                  onClick={() => setMode("login")}
                  className="text-sm text-[#6D28D9] hover:underline block mx-auto"
                >
                  Volver a iniciar sesión
                </button>
              </form>
            )
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="login-label" htmlFor="email">Correo</label>
                <input
                  id="email"
                  type="email"
                  required
                  className="login-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="marina@tuconsultorio.com"
                />
              </div>

              <div>
                <label className="login-label" htmlFor="password">Contraseña</label>
                <input
                  id="password"
                  type="password"
                  required
                  className="login-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>

              {error && <p className="text-sm text-[#B45309]">{error}</p>}

              <button type="submit" disabled={loading} className="login-btn-primary w-full">
                {loading ? "Entrando…" : "Entrar"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode("recover");
                  setError(null);
                }}
                className="text-sm text-[#6D28D9] hover:underline block mx-auto"
              >
                ¿Olvidaste tu contraseña?
              </button>
            </form>
          )}

          <p className="md:hidden text-sm text-[#2E1065]/60 italic pt-4 border-t border-[#8B5CF6]/20">
            “{quote}”
          </p>
        </motion.div>
      </section>
    </main>
  );
}

function PsiWatermark() {
  return (
    <svg
      viewBox="0 0 400 400"
      className="absolute -right-16 -bottom-20 w-80 h-80 opacity-[0.07] pointer-events-none select-none"
      aria-hidden="true"
    >
      <text
        x="50%"
        y="55%"
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize="380"
        fontFamily="var(--font-fraunces), serif"
        fill="white"
      >
        Ψ
      </text>
    </svg>
  );
}
