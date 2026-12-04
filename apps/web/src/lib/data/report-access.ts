import "server-only";
import { requireProfile } from "@/lib/auth";
import type { GradeContext } from "@/lib/academic-workspace";
import { canSaveReports, scopeReportContext } from "@/lib/report-workspace";

export async function reportContext() {
  const auth = await requireProfile();
  if (!canSaveReports(auth.profile.rol)) throw Error("Acceso restringido a informes institucionales.");
  const result = await auth.supabase.rpc("consultar_planilla_contexto");
  if (result.error) throw Error("No se pudo consultar el contexto del informe.");
  let teacherId: string | undefined;
  if (auth.profile.rol === "DOCENTE") {
    const teacher = await auth.supabase.from("docentes").select("id").eq("persona_id",auth.profile.persona_id).eq("activo",true).maybeSingle();
    if (teacher.error) throw Error("No se pudo verificar la asignación del docente.");
    teacherId = teacher.data?.id;
  }
  return {...auth, context:scopeReportContext(result.data as unknown as GradeContext,auth.profile.rol,teacherId)};
}
