"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import PublicShell from "@/components/PublicShell";

export default function RestablecerPasswordPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) setReady(true);
    });
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) setReady(true);
    });
    const timeout = setTimeout(() => {
      setReady((r) => {
        if (!r) setInvalid(true);
        return r;
      });
    }, 4000);
    return () => {
      subscription.unsubscribe();
      clearTimeout(timeout);
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) return setError("Usa al menos 8 caracteres.");
    if (password !== confirm) return setError("Las contraseñas no coinciden.");
    setLoading(true);
    const { error } = await getSupabaseBrowserClient().auth.updateUser({ password });
    setLoading(false);
    if (error) return setError(`No se pudo actualizar la contraseña (${error.message}).`);
    setDone(true);
    setTimeout(() => router.push("/"), 1800);
  }

  return (
    <PublicShell title="Nueva contraseña" subtitle="Elige la contraseña con la que entrarás al panel.">
      {done ? (
        <p className="text-sm text-ok">Contraseña actualizada. Te llevamos al inicio de sesión.</p>
      ) : !ready && invalid ? (
        <p className="text-sm text-risk">El enlace no es válido o ya expiró. Solicita uno nuevo desde la pantalla de inicio de sesión.</p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="field-label" htmlFor="new-password">Contraseña nueva</label>
            <input id="new-password" type="password" required minLength={8} autoComplete="new-password" className="input-field" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <div>
            <label className="field-label" htmlFor="confirm-password">Repite la contraseña</label>
            <input id="confirm-password" type="password" required minLength={8} autoComplete="new-password" className="input-field" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </div>
          {error && <p className="text-sm text-risk">{error}</p>}
          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? "Guardando…" : "Guardar contraseña"}
          </button>
        </form>
      )}
    </PublicShell>
  );
}
