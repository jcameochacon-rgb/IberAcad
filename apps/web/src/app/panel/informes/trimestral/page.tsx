import Link from "next/link";
import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { loadPanel } from "@/lib/data/live";
import { PanelShell } from "@/components/panel-shell";
import { QuarterReport } from "@/components/academic/quarter-report";
import type { GradeContext } from "@/lib/academic-workspace";
export default async function Page({ searchParams }: { searchParams: Promise<{tipo?: string;detalle?:string}> }) {
  const params = await searchParams;
  if(params.detalle!=="curricular") redirect(params.tipo==="calificaciones"?"/panel/informes/planillas?tipo=calificaciones&vista=materia":"/panel/informes/planillas?tipo=generales&vista=estadisticas");
  const { supabase, profile } = await requireProfile();
  const context = await supabase.rpc("consultar_planilla_contexto");
  return (
    <PanelShell model={await loadPanel()} current="informes">
      <div className="academic-title">
        <div>
          <p className="academic-eyebrow">Informes y reportes</p>
          <h1>Desarrollo curricular trimestral</h1>
          <p>Resultados académicos, avance de temas, dificultades y logros.</p>
        </div>
      </div>
      <Link className="excel-toggle mb-5" href="/panel/informes/planillas">
        Ver registros institucionales
      </Link>
      {context.error ? (
        <p role="alert">No se pudo cargar el contexto del informe.</p>
      ) : (
        <QuarterReport
          context={context.data as unknown as GradeContext}
          role={profile.rol}
          initialTab={params.tipo === "calificaciones" ? "planilla" : "resumen"}
        />
      )}
    </PanelShell>
  );
}
