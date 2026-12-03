import "server-only";
import { requireProfile } from "@/lib/auth";
import { readAll } from "@/lib/data/live";
import { canManage } from "@/lib/management-validation";
import type {
  ScheduleSheet,
  TeacherLoad,
} from "@/lib/schedule-validation";
export async function loadScheduleCourses() {
  const { supabase } = await requireProfile();
  const { data, error } = await supabase
    .from("cursos")
    .select("id,grado_id,paralelo,activo,gestiones(anio,activo)")
    .order("grado_id")
    .order("paralelo")
    .limit(501);
  if (error) throw Error("No se pudieron consultar los cursos.");
  if ((data?.length || 0) > 500)
    throw Error(
      "Se necesita un filtro por gestión para mostrar más de 500 cursos.",
    );
  return (data || []).map((c) => ({
    id: c.id,
    label: `${c.grado_id}° ${c.paralelo} · ${c.gestiones?.anio}${!c.activo || !c.gestiones?.activo ? " · Inactivo" : ""}`,
  }));
}
export async function loadScheduleSheet(
  course: string,
): Promise<{ sheet: ScheduleSheet | null; error?: string }> {
  const { supabase } = await requireProfile();
  const { data, error } = await supabase.rpc("consultar_horario_curso", {
    p_curso: course,
  });
  if (error)
    return {
      sheet: null,
      error: ["42883", "PGRST202"].includes(error.code)
        ? "Falta instalar 202610090002_registro_horarios.sql en Supabase."
        : error.code === "42501"
          ? "Tu cuenta no tiene acceso al horario de este curso."
          : "No se pudo cargar el horario. Comprueba la conexión.",
    };
  return { sheet: data as unknown as ScheduleSheet };
}

/**
 * Clases que ya tienen los docentes de las materias del curso abierto, en todos
 * los cursos de la gestión. Solo sirve para mostrar disponibilidad: la base de
 * datos sigue siendo quien rechaza los cruces.
 */
export async function loadTeacherLoad(
  sheet: ScheduleSheet,
): Promise<TeacherLoad> {
  const { supabase, profile } = await requireProfile();
  if (!canManage(profile.rol)) return { docentes: {}, slots: [], unavailable: true };
  const own = await supabase
    .from("asignaciones_docente")
    .select("id,docente_id")
    .eq("curso_id", sheet.curso.id);
  if (own.error) return { docentes: {}, slots: [], unavailable: true };
  const docentes = Object.fromEntries(
    (own.data || []).map((a) => [a.id, a.docente_id]),
  );
  const ids = Array.from(new Set(Object.values(docentes)));
  if (!ids.length) return { docentes, slots: [] };
  try {
  const [blocks, courses] = await Promise.all([
    readAll(supabase
      .from("horarios")
      .select("id,curso_id,docente_id,dia_semana,periodo_id")
      .eq("gestion_id", sheet.curso.gestion_id)
      .in("docente_id", ids)
      .order("id")),
    readAll(supabase
      .from("cursos")
      .select("id,grado_id,paralelo")
      .eq("gestion_id", sheet.curso.gestion_id)
      .order("id")),
  ]);

  const names = new Map(
    (courses.data || []).map((c) => [c.id, `${c.grado_id}° ${c.paralelo}`]),
  );
  return {
    docentes,
    slots: (blocks.data || []).map((h) => ({
      horario_id: h.id,
      docente_id: h.docente_id,
      dia_semana: h.dia_semana,
      periodo_id: h.periodo_id,
      curso: names.get(h.curso_id) || "otro curso",
    })),
  };
  } catch {
    return { docentes, slots: [], unavailable: true };
  }
}
