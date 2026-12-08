"use client";

import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import Icon from "@/components/Icon";

export default function SignOutButton() {
  const router = useRouter();

  async function handleSignOut() {
    await getSupabaseBrowserClient().auth.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <button onClick={handleSignOut} className="btn w-full justify-start px-2.5 text-brand-100 hover:bg-white/[0.06] hover:text-white">
      <Icon name="logout" className="text-brand-300" />
      Cerrar sesión
    </button>
  );
}
