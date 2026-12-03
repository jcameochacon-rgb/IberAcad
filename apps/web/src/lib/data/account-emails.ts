import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@iberdrola/shared";
import { requireProfile } from "@/lib/auth";
import { canManage } from "@/lib/management-validation";

/** Never return emails for accounts outside the caller's authorized role scope. */
export async function loadAccountEmails(ids: string[]): Promise<Map<string, string> | null> {
  const { supabase, profile } = await requireProfile();
  if (!canManage(profile.rol)) return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) return null;
  const allowed = new Set(ids);
  const admin = createClient<Database>(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  const emails = new Map<string, string>();
  // Fetch only authorized IDs, in small groups. Avoid exposing the Auth directory.
  const eligible: string[] = [];
  for (let i=0; i<ids.length; i+=100) {
    const {data,error}=await supabase.from("perfiles").select("id,rol").in("id",ids.slice(i,i+100));
    if(error) return null;
    for(const row of data || []) if(allowed.has(row.id) && (profile.rol === "DIRECTOR" || !["DIRECTOR","SECRETARIA"].includes(row.rol))) eligible.push(row.id);
  }
  // List Auth pages once; only retain the authorized subset.
  const visible=new Set(eligible);
  for(let page=1; page<=20; page++) {
    const {data,error}=await admin.auth.admin.listUsers({page,perPage:200});
    if(error) return null;
    for(const user of data.users) if(visible.has(user.id) && user.email) emails.set(user.id,user.email);
    if(data.users.length<200 || emails.size===visible.size) break;
  }
  return emails;
}
