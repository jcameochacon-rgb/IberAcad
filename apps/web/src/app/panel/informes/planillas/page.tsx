import Link from "next/link";
import { loadPanel } from "@/lib/data/live";
import { loadScheduleCourses } from "@/lib/data/schedule";
import { PanelShell } from "@/components/panel-shell";
import { MonthWorkbook } from "@/components/academic/month-workbook";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const p = await searchParams;
  return (
    <PanelShell model={await loadPanel()} current="informes">
      <div className="academic-title">
        <div>
          <p className="academic-eyebrow">Informes y reportes</p>
          <h1>Registros institucionales</h1>
          <p>Planillas del colegio con exportación a Word, Excel, PDF y CSV.</p>
        </div>
      </div>
      <nav className="sheet-exports">
        <Link href="?tipo=estudiantes">Datos de estudiantes</Link>
        <Link href="?tipo=asistencia">Asistencia mensual</Link>
        <Link href="/panel/informes/trimestral?tipo=calificaciones">
          Calificaciones por materia
        </Link>
        <Link href="/panel/informes/trimestral">
          Informes y estadísticas trimestrales
        </Link>
      </nav>
      <MonthWorkbook
        key={p.tipo}
        courses={await loadScheduleCourses()}
        studentData={p.tipo === "estudiantes"}
      />
    </PanelShell>
  );
}
