"use server";
import { requireProfile } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import type { Json } from "@iberdrola/shared";
import type { MonthSheet } from "@/lib/institutional-sheets";
function errorText(e: { code?: string; message: string }) {
  return ["23514", "42501", "P0001", "23505"].includes(e.code || "")
    ? e.message
    : "No se pudo completar la operación. Comprueba la conexión y la actualización 16 de la base de datos.";
}
export async function getMonth(course: string, month: string) {
  const { supabase } = await requireProfile();
  const { data, error } = await supabase.rpc("consultar_planilla_mensual", {
    p_curso: course,
    p_mes: month + "-01",
  });
  return error
    ? { error: errorText(error) }
    : { data: data as unknown as MonthSheet };
}
export async function saveMonth(
  course: string,
  month: string,
  version: string,
  days: Json,
) {
  const { supabase } = await requireProfile();
  const { data, error } = await supabase.rpc("guardar_planilla_mensual", {
    p_curso: course,
    p_mes: month + "-01",
    p_version: version,
    p_dias: days,
  });
  if (error) return { error: errorText(error) };
  revalidatePath("/panel", "layout");
  return { count: data };
}
export async function addColumn(
  assignment: string,
  term: string,
  dimension: string,
  name: string,
) {
  if (!["SABER", "HACER"].includes(dimension) || !name.trim() || name.trim().length > 120) return { error: "Solo se admiten nuevas actividades de SABER y HACER con nombre válido." };
  const { supabase } = await requireProfile();
  const { error } = await supabase.rpc("agregar_columna_planilla", {
    p_asignacion: assignment,
    p_trimestre: term,
    p_dimension: dimension,
    p_nombre: name,
  });
  if (error) return { error: errorText(error) };
  revalidatePath("/panel", "layout");
  return { ok: true };
}
export async function saveActivities(
  assignment: string,
  term: string,
  mode: string,
  rows: Json,
  reason: string,
) {
  const { supabase } = await requireProfile();
  const { data, error } = await supabase.rpc("guardar_actividades_planilla", {
    p_asignacion: assignment,
    p_trimestre: term,
    p_modo: mode,
    p_filas: rows,
    p_motivo: reason,
  });
  if (error) return { error: errorText(error) };
  revalidatePath("/panel", "layout");
  return { count: data };
}
export async function reopenTerm(
  term: string,
  days: number,
  until: string,
  reason: string,
) {
  const { supabase, profile } = await requireProfile();
  if (profile.rol !== "DIRECTOR")
    return { error: "Solo Administrador puede reabrir trimestres." };
  if (until && Number.isNaN(new Date(until + "-04:00").getTime()))
    return { error: "Selecciona una fecha y hora válidas." };
  const { error } = await supabase.rpc("configurar_plazo_notas", {
    p_trimestre: term,
    p_dias: days,
    p_hasta: until ? new Date(until + "-04:00").toISOString() : null,
    p_motivo: reason,
  });
  if (error) return { error: errorText(error) };
  revalidatePath("/panel", "layout");
  return { ok: true };
}
export async function getQuarter(assignment: string, term: string) {
  const { supabase, profile } = await requireProfile();
  if (!["DIRECTOR", "SECRETARIA"].includes(profile.rol)) return { error: "Acceso restringido a informes generales." };
  const [grades, topics, observations] = await Promise.all([
    supabase.rpc("consultar_planilla", {
      p_asignacion: assignment,
      p_trimestre: term,
    }),
    supabase
      .from("avances_curriculares")
      .select("id,tema,descripcion,estado,fecha")
      .eq("asignacion_docente_id", assignment)
      .eq("trimestre_id", term)
      .order("fecha")
      .limit(1001),
    supabase
      .from("observaciones_estudiantes")
      .select("id,matricula_id,tipo,descripcion,fecha,visible_familia")
      .eq("asignacion_docente_id", assignment)
      .eq("trimestre_id", term)
      .order("fecha")
      .limit(1001),
  ]);
  const error = grades.error || topics.error || observations.error;
  if (error) return { error: errorText(error) };
  if (topics.data!.length > 1000 || observations.data!.length > 1000)
    return {
      error:
        "El informe supera 1000 registros; reduce el alcance antes de exportar.",
    };
  return {
    data: {
      grades:
        grades.data as unknown as import("@/lib/academic-workspace").Workbook,
      topics: topics.data!,
      observations: observations.data!,
    },
  };
}
export async function saveFollowup(
  assignment: string,
  term: string,
  form: {
    kind: string;
    title: string;
    description: string;
    date: string;
    state: string;
    student: string;
    visible: boolean;
  },
) {
  const { supabase, profile } = await requireProfile();
  if (!["DIRECTOR", "SECRETARIA", "DOCENTE"].includes(profile.rol))
    return { error: "Tu cuenta solo puede consultar." };
  if (
    !["tema", "observacion"].includes(form.kind) ||
    !form.description.trim() ||
    form.description.length > 2000 ||
    !/^\d{4}-\d{2}-\d{2}$/.test(form.date)
  )
    return {
      error: "Completa la fecha y una descripción de hasta 2000 caracteres.",
    };
  const a = await supabase
    .from("asignaciones_docente")
    .select("id,curso_id,gestion_id")
    .eq("id", assignment)
    .single();
  if (a.error) return { error: "Asignación no disponible." };
  const common = {
    asignacion_docente_id: a.data.id,
    curso_id: a.data.curso_id,
    gestion_id: a.data.gestion_id,
    trimestre_id: term,
    fecha: form.date,
    descripcion: form.description.trim(),
  };
  if (
    form.kind === "tema" &&
    (!form.title.trim() ||
      form.title.length > 200 ||
      !["PLANIFICADO", "EN_PROGRESO", "COMPLETADO"].includes(form.state))
  )
    return { error: "Indica el tema y su estado." };
  if (
    form.kind === "observacion" &&
    (!form.student ||
      !["DIFICULTAD", "LOGRO", "APRENDIZAJE", "CONDUCTA", "OTRO"].includes(
        form.state,
      ))
  )
    return { error: "Selecciona estudiante y tipo de observación." };
  const result =
    form.kind === "tema"
      ? await supabase
          .from("avances_curriculares")
          .insert({ ...common, tema: form.title.trim(), estado: form.state })
      : await supabase
          .from("observaciones_estudiantes")
          .insert({
            ...common,
            matricula_id: form.student,
            tipo: form.state,
            visible_familia: form.visible,
          });
  if (result.error) return { error: errorText(result.error) };
  revalidatePath("/panel", "layout");
  return { ok: true };
}

export async function prepareSer(assignment: string, term: string) {
  const { supabase } = await requireProfile();
  const { error } = await supabase.rpc("inicializar_ser_planilla", { p_asignacion: assignment, p_trimestre: term });
  if (error) return { error: ["42883", "PGRST202"].includes(error.code) ? "Instala supabase/18_criterios_ser.sql antes de preparar SER." : errorText(error) };
  revalidatePath("/panel", "layout");
  return { ok: true };
}
