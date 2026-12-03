import Link from "next/link";
import { loadPanel } from "@/lib/data/live";
import { loadScheduleCourses } from "@/lib/data/schedule";
import { requireProfile } from "@/lib/auth";
import { notFound } from "next/navigation";
import { reportContext } from "@/lib/data/report-access";
import { PanelShell } from "@/components/panel-shell";
import { InstitutionalReport,StudentDataReport } from "@/components/academic/report-workspace";
import { reportGroups, reportHref, canOpenReport, canSaveReports, type ReportKind } from "@/lib/report-workspace";
import type { GradeContext } from "@/lib/academic-workspace";
import { QuarterReport } from "@/components/academic/quarter-report";
import { SavedReports } from "@/components/saved-reports";
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}) {
  const p=await searchParams,{supabase,profile,user}=await requireProfile(),model=await loadPanel(),canSave=canSaveReports(profile.rol);
  const kind:ReportKind=p.tipo==="asistencia"?"asistencia":p.tipo==="generales"||p.tipo==="estudiantes"?"generales":"calificaciones";
  const group=reportGroups.find(g=>g.id===kind)!;
  const view=group.options.some(([v])=>v===p.vista)?p.vista!:kind==="generales"?(p.tipo==="estudiantes"?"estudiantes":"estadisticas"):"materia";
  if (!canOpenReport(profile.rol,kind,view)) notFound();
  const title=group.options.find(([v])=>v===view)?.[1]||group.label;
  const scoped = await reportContext().then(r=>({data:r.context,error:false})).catch(()=>({data:null,error:true}));
  let initial=Object.fromEntries(Object.entries(p).filter((entry):entry is [string,string]=>typeof entry[1]==="string")),editId:string|undefined,name:string|undefined;
  let saved: {id:string;nombre:string;parametros:string;updated_at:string}[]=[];let savedError=false;
  if(canSave&&(view==="mostrar"||view==="editar"||p.id)){const r=await supabase.from("reportes_guardados").select("id,nombre,parametros,updated_at").eq("propietario_id",user.id).order("updated_at",{ascending:false});savedError=!!r.error;saved=(r.data||[]).filter(r=>(new URLSearchParams(r.parametros).get("tipo")||"calificaciones")===kind);saved=saved.filter(r=>{const q=new URLSearchParams(r.parametros);return !q.has("asignacion")?profile.rol!=="DOCENTE":canOpenReport(profile.rol,kind,q.get("vista")||"materia")&&(profile.rol!=="DOCENTE"||!!scoped.data?.assignments.some(a=>a.id===q.get("asignacion")));});const selected=saved.find(r=>r.id===p.id);if(selected&&view==="editar"){initial=Object.fromEntries(new URLSearchParams(selected.parametros));editId=selected.id;name=selected.nombre;}}
  const legacy=editId&&!initial.asignacion;
  const effectiveView=editId&&initial.vista?initial.vista:view;
  if (editId && !legacy && !canOpenReport(profile.rol,kind,effectiveView)) notFound();
  const context=!(view==="mostrar"||view==="editar"&&!editId||legacy||view==="estudiantes")?scoped:null;
  return <PanelShell model={model} current="informes"><div className="academic-title"><div><p className="academic-eyebrow">{group.label}</p><h1>{title}</h1><p>Consulta, prepara y exporta los registros institucionales.</p></div></div>
  {view==="mostrar"||view==="editar"&&!editId?<section className="institutional-sheet"><h2 className="text-xl font-semibold">{title}</h2>{!canSave?<p>Tu cuenta no administra informes guardados.</p>:(savedError||profile.rol==="DOCENTE"&&scoped.error)?<p role="alert">No se pudieron consultar los informes guardados.</p>:!saved.length?<p className="academic-empty">No hay informes guardados de esta categoría.</p>:<div className="sheet-scroll"><table className="institutional-grid"><thead><tr><th>Nombre</th><th>Actualizado</th><th>Acción</th></tr></thead><tbody>{saved.map(r=>{const params=new URLSearchParams(r.parametros),modern=params.has("asignacion");return <tr key={r.id}><td>{r.nombre}</td><td>{new Date(r.updated_at).toLocaleString("es-BO",{timeZone:"America/La_Paz"})}</td><td><Link className="excel-toggle" href={view==="editar"?`${reportHref(kind,"editar")}&id=${r.id}`:modern?`/panel/informes/planillas?${params}`:`/panel/informes?${params}&accion=consultar`}>{view==="editar"?"Editar parámetros":"Abrir informe"}</Link></td></tr>;})}</tbody></table></div>}</section>:legacy?<SavedReports mode="editar" params={initial?new URLSearchParams(initial).toString():""} id={editId} scope={kind}/>:view==="estudiantes"?<StudentDataReport courses={await loadScheduleCourses()}/>:context?.error?<p role="alert">No se pudo consultar el contexto de informes.</p>:context?.data?<InstitutionalReport context={context.data as GradeContext} role={profile.rol} kind={kind} view={effectiveView} initial={initial} canSave={canSave} editId={editId} name={name}/>:null}
  {view==="estadisticas"&&context?.data&&<details className="institutional-sheet mt-6"><summary className="cursor-pointer text-lg font-semibold">Avance curricular, dificultades y logros</summary><div className="mt-4"><QuarterReport context={context.data} role={profile.rol} initialTab="resumen"/></div></details>}
  </PanelShell>;
}
