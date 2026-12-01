import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { loadPanel } from "@/lib/data/live";
import { loadScheduleCourses } from "@/lib/data/schedule";
import { PanelShell } from "@/components/panel-shell";
import { MonthWorkbook } from "@/components/academic/month-workbook";
import { canRecordAttendance } from "@/lib/attendance-validation";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { profile } = await requireProfile();
  const p = await searchParams;
  const mode =
    canRecordAttendance(profile.rol) &&
    ["registrar", "editar"].includes(p.accion || "")
      ? p.accion!
      : "consultar";
  return (
    <PanelShell model={await loadPanel()} current="asistencia">
      <div className="academic-title">
        <div>
          <p className="academic-eyebrow">Control de asistencia</p>
          <h1>
            {mode === "consultar"
              ? "Consultar"
              : mode === "editar"
                ? "Editar"
                : "Registrar"}{" "}
            asistencia mensual
          </h1>
        </div>
        <Link
          className="excel-toggle"
          role="switch"
          aria-checked="true"
          href={
            mode === "consultar"
              ? "/panel/asistencia"
              : `/panel/asistencia/registro?accion=${mode}`
          }
        >
          Modo tabla Excel · Activado
        </Link>
      </div>
      <MonthWorkbook courses={await loadScheduleCourses()} mode={mode} />
    </PanelShell>
  );
}
