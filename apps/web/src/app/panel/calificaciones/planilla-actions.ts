"use server";
import { requireProfile } from "@/lib/auth";
import { canRecordGrades, gradeId } from "@/lib/grades-validation";
import {
  gradeTotal,
  type GradeDraft,
  type GradeHistoryEvent,
  type Workbook,
} from "@/lib/academic-workspace";
import { revalidatePath } from "next/cache";
function message(e: { code?: string; message?: string }) {
  if (["42883", "PGRST202"].includes(e.code || ""))
    return "Ejecuta supabase/14_docentes_planilla.sql para activar esta función.";
  if (e.code === "57014" || /statement timeout/i.test(e.message || ""))
    return "La consulta tardó demasiado. Pulsa Reintentar; si persiste, comunica a Administración que revise la actualización 15 de Supabase.";
  if (e.code === "42501") return "Tu cuenta no tiene acceso a esta materia.";
  if (e.code === "23514" || /Trimestre|Matrícula/.test(e.message || ""))
    return e.message || "Revisa los datos.";
  return "No se pudo completar la operación. Recarga antes de volver a intentarlo.";
}
export async function getWorkbook(
  assignment: string,
  term: string,
): Promise<{ data?: Workbook; error?: string }> {
  const { supabase } = await requireProfile();
  if (!gradeId(assignment) || !gradeId(term))
    return { error: "Selecciona materia y trimestre." };
  const { data, error } = await supabase.rpc("consultar_planilla", {
    p_asignacion: assignment,
    p_trimestre: term,
  });
  return error
    ? { error: message(error) }
    : { data: data as unknown as Workbook };
}
export async function saveWorkbook(
  assignment: string,
  term: string,
  mode: string,
  rows: ({ id: string; version: string } & GradeDraft)[],
  reason: string,
): Promise<{ count?: number; error?: string }> {
  const { supabase, profile } = await requireProfile();
  if (!canRecordGrades(profile.rol))
    return { error: "No tienes permiso para modificar notas." };
  if (
    !gradeId(assignment) ||
    !gradeId(term) ||
    !["registrar", "editar"].includes(mode) ||
    !Array.isArray(rows) ||
    rows.length < 1 ||
    rows.length > 200 ||
    new Set(rows.map((r) => r.id)).size !== rows.length
  )
    return { error: "Selecciona de 1 a 200 estudiantes sin duplicados." };
  if (
    rows.some(
      (r) =>
        !gradeId(r.id) ||
        !/^[0-9a-f]{32}$/.test(r.version) ||
        gradeTotal(r) === null,
    )
  )
    return {
      error:
        "Completa las notas y puntos extra dentro de los rangos, con hasta dos decimales y motivo para puntos extra positivos.",
    };
  if (mode === "editar" && (reason.trim().length < 5 || reason.length > 500))
    return {
      error: "Escribe el motivo de la corrección (5 a 500 caracteres).",
    };
  const { data, error } = await supabase.rpc("guardar_planilla_con_extra", {
    p_asignacion: assignment,
    p_trimestre: term,
    p_modo: mode,
    p_filas: rows,
    p_motivo: reason,
  });
  if (error) return { error: ["42883", "PGRST202"].includes(error.code) ? "Aplica supabase/17_historial_puntos_extra.sql antes de guardar calificaciones." : message(error) };
  revalidatePath("/panel", "layout");
  return { count: data as number };
}

export async function getGradeHistory(grade: string): Promise<{ events?: GradeHistoryEvent[]; error?: string }> {
  const { supabase, profile } = await requireProfile();
  if (!canRecordGrades(profile.rol) || !gradeId(grade)) return { error: "No tienes permiso para consultar este historial." };
  const { data, error } = await supabase.rpc("consultar_historial_nota", { p_id: grade });
  if (error) return { error: ["42883", "PGRST202"].includes(error.code) ? "Aplica la actualización 17 de Supabase para consultar el historial." : message(error) };
  return { events: (data ?? []) as unknown as GradeHistoryEvent[] };
}
