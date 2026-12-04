import { requireProfile } from "@/lib/auth";
import { loadPanel } from "@/lib/data/live";
import { PanelShell } from "@/components/panel-shell";
import { GradeWorkspace } from "./grade-workspace";
import type { GradeContext } from "@/lib/academic-workspace";
import { canRecordGrades } from "@/lib/grades-validation";
export async function GradeWorkspacePage({
  mode = "consultar",
}: {
  mode?: string;
}) {
  const { supabase, profile } = await requireProfile();
  const model = await loadPanel();
  const allowed = mode === "consultar" || canRecordGrades(profile.rol);
  const { data, error } = allowed
    ? await supabase.rpc("consultar_planilla_contexto")
    : { data: null, error: null };
  return (
    <PanelShell model={model} current="calificaciones">
      {!allowed ? (
        <p role="alert">
          Tu cuenta solo puede consultar sus calificaciones autorizadas.
        </p>
      ) : error ? (
        <div className="academic-empty" role="alert">
          {["42883", "PGRST202"].includes(error.code)
            ? "Ejecuta supabase/14_docentes_planilla.sql para activar la planilla y los nuevos filtros."
            : "No se pudieron cargar los cursos. Recarga la página."}
        </div>
      ) : (
        <GradeWorkspace
          key={mode}
          context={data as unknown as GradeContext}
          mode={mode as "registrar" | "consultar" | "editar"}
          role={profile.rol}
        />
      )}
    </PanelShell>
  );
}
