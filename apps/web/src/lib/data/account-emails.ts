import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@iberdrola/shared";

/**
 * Correos de acceso por id de cuenta. El correo vive en Supabase Auth, así que
 * solo se puede leer con la clave de servidor. Sin ella devuelve null y la
 * pantalla funciona igual, sin mostrar ni editar correos.
 */
export async function loadAccountEmails(): Promise<Map<string, string> | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) return null;
  const admin = createClient<Database>(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const emails = new Map<string, string>();
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: 200,
    });
    if (error) return null;
    for (const u of data.users) if (u.email) emails.set(u.id, u.email);
    if (data.users.length < 200) break;
  }
  return emails;
}
