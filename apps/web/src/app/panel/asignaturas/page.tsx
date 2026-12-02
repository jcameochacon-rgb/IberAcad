import { notFound, redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { loadPanel } from "@/lib/data/live";
import { PanelShell } from "@/components/panel-shell";
import { CrudTable } from "@/components/crud-table";
import { CrudHeading } from "@/components/crud-heading";
import { canManage } from "@/lib/management-validation";
import { allowedActions, readAction } from "@/lib/workspace-navigation";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { supabase, profile } = await requireProfile(),
    params = await searchParams,
    action = readAction(params.accion);
  if (action !== "consultar") redirect("/panel/asignaturas?accion=consultar");
  if (!allowedActions(profile.rol, "asignaturas").includes(action)) notFound();
  const admin = canManage(profile.rol);
  const assigned = await supabase
    .from("asignaciones_docente")
    .select("asignatura_id")
    .eq("activo", true);
  if (assigned.error) throw Error("No se pudieron consultar las asignaciones.");
  let query = supabase.from("asignaturas").select("*").order("nombre");
  if (!admin)
    query = query.in(
      "id",
      assigned.data.map((a) => a.asignatura_id),
    );
  const { data, error } = await query;
  if (error) throw Error("No se pudieron consultar las asignaturas.");
  return (
    <PanelShell model={await loadPanel()}>
      <CrudHeading module="asignaturas" action={action} />
      <p className="mb-5 text-slate-600">
        Las nueve áreas institucionales son fijas. Las asignaciones a docentes y
        cursos se administran por separado.
      </p>
      <CrudTable
        action={action}
        base="/panel/asignaturas"
        rows={data.map((s) => ({
          id: s.id,
          name: s.nombre,
          detail: s.descripcion || "Sin descripción",
          status: s.activo ? "Activa" : "Inactiva",
        }))}
      />
    </PanelShell>
  );
}
