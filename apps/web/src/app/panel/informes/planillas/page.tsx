import Link from "next/link";
import { loadPanel } from "@/lib/data/live";
import { loadScheduleCourses } from "@/lib/data/schedule";
import { requireProfile } from "@/lib/auth";
import { canManage } from "@/lib/management-validation";
import { PanelShell } from "@/components/panel-shell";
import { InstitutionalReport,StudentDataReport } from "@/components/academic/report-workspace";
import { reportGroups, reportHref, type ReportKind } from "@/lib/report-workspace";
import type { GradeContext } from "@/lib/academic-workspace";
import { SavedReports } from "@/components/saved-reports";
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}) {
  const p=await searchParams,{supabase,profile,user}=await requireProfile(),model=await loadPanel(),canSave=canManage(profile.rol);
  const kind:ReportKind=p.tipo==="asistencia"?"asistencia":p.tipo==="generales"||p.tipo==="estudiantes"?"generales":"calificaciones";
  const group=reportGroups.find(g=>g.id===kind)!;
  const view=group.options.some(([v])=>v===p.vista)?p.vista!:kind==="generales"?(p.tipo==="estudiantes"?"estudiantes":"estadisticas"):"materia";
  const title=group.options.find(([v])=>v===view)?.[1]||group.label;
  let initial=Object.fromEntries(Object.entries(p).filter((entry):entry is [string,string]=>typeof entry[1]==="string")),editId:string|undefined,name:string|undefined;
  let saved: {id:string;nombre:string;parametros:string;updated_at:string}[]=[];let savedError=false;
  if(canSave&&(view==="mostrar"||view==="editar"||p.id)){const r=await supabase.from("reportes_guardados").select("id,nombre,parametros,updated_at").eq("propietario_id",user.id).order("updated_at",{ascending:false});savedError=!!r.error;saved=(r.data||[]).filter(r=>(new URLSearchParams(r.parametros).get("tipo")||"calificaciones")===kind);const selected=saved.find(r=>r.id===p.id);if(selected&&view==="editar"){initial=Object.fromEntries(new URLSearchParams(selected.parametros));editId=selected.id;name=selected.nombre;}}
  const legacy=editId&&!initial.asignacion;
  const effectiveView=editId&&initial.vista?initial.vista:view;
  const context=!(view==="mostrar"||view==="editar"&&!editId||legacy||view==="estudiantes")?await supabase.rpc("consultar_planilla_contexto"):null;
  return <PanelShell model={model} current="informes"><div className="academic-title"><div><p className="academic-eyebrow">{group.label}</p><h1>{title}</h1><p>Consulta, prepara y exporta los registros institucionales.</p></div></div>
  <nav className="sheet-exports" aria-label="Categorías de informes">{reportGroups.map(g=><Link key={g.id} href={reportHref(g.id,g.id==="generales"?"estudiantes":"materia")} aria-current={kind===g.id?"page":undefined}>{g.label}</Link>)}</nav>
  <nav className="sheet-exports" aria-label="Opciones del informe">{group.options.filter(([v])=>canSave||!["editar","mostrar"].includes(v)).map(([v,l])=><Link key={v} href={reportHref(kind,v)} aria-current={view===v?"page":undefined}>{l}</Link>)}</nav>
  {view==="estadisticas"&&<Link className="excel-toggle mb-5" href="/panel/informes/trimestral?detalle=curricular">Consultar avance curricular, dificultades y logros</Link>}
  {view==="mostrar"||view==="editar"&&!editId?<section className="institutional-sheet"><h2 className="text-xl font-semibold">{title}</h2>{!canSave?<p>Tu cuenta no administra informes guardados.</p>:savedError?<p role="alert">No se pudieron consultar los informes guardados.</p>:!saved.length?<p className="academic-empty">No hay informes guardados de esta categoría.</p>:<div className="sheet-scroll"><table className="institutional-grid"><thead><tr><th>Nombre</th><th>Actualizado</th><th>Acción</th></tr></thead><tbody>{saved.map(r=>{const params=new URLSearchParams(r.parametros),modern=params.has("asignacion");return <tr key={r.id}><td>{r.nombre}</td><td>{new Date(r.updated_at).toLocaleString("es-BO",{timeZone:"America/La_Paz"})}</td><td><Link className="excel-toggle" href={view==="editar"?`${reportHref(kind,"editar")}&id=${r.id}`:modern?`/panel/informes/planillas?${params}`:`/panel/informes?${params}&accion=consultar`}>{view==="editar"?"Editar parámetros":"Abrir informe"}</Link></td></tr>;})}</tbody></table></div>}</section>:legacy?<SavedReports mode="editar" params={initial?new URLSearchParams(initial).toString():""} id={editId} scope={kind}/>:view==="estudiantes"?<StudentDataReport courses={await loadScheduleCourses()}/>:context?.error?<p role="alert">No se pudo consultar el contexto de informes.</p>:context?.data?<InstitutionalReport context={context.data as unknown as GradeContext} kind={kind} view={effectiveView} initial={initial} canSave={canSave} editId={editId} name={name}/>:null}
  </PanelShell>;
}
