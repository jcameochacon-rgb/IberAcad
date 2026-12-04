"use server";
import { reportContext } from "@/lib/data/report-access";
import { canOpenReport, isReportAdmin } from "@/lib/report-workspace";
import { uuidPattern } from "@/lib/management-validation";
import type { Workbook } from "@/lib/academic-workspace";
import type { MonthSheet } from "@/lib/institutional-sheets";
import { termMonths } from "@/lib/report-workspace";
import { revalidatePath } from "next/cache";
import { getQuarter } from "./actions";
const authorized=reportContext;
export async function loadInstitutionalReport(assignment: string, term: string, kind: string, studentId="") {
  try {
    const {supabase,context,profile}=await authorized();if(kind==="generales"&&!isReportAdmin(profile.rol))throw Error("Acceso restringido a informes generales.");const a=context.assignments.find(x=>x.id===assignment), t=context.terms.find(x=>x.id===term && x.gestion_id===a?.year);if(!a||!t)throw Error("Selecciona una asignación y un trimestre válidos.");
    if(kind==="asistencia") {if(!t.fecha_inicio||!t.fecha_fin)throw Error("El trimestre no tiene fechas configuradas.");const months=await Promise.all(termMonths(t.fecha_inicio,t.fecha_fin).map(m=>supabase.rpc("consultar_planilla_mensual",{p_curso:a.course,p_mes:m+"-01"})));if(months.some(m=>m.error))throw Error("No se pudo consultar la asistencia completa del trimestre.");return {months:months.map(m=>{const sheet=m.data as unknown as MonthSheet;const dates=new Set(sheet.days.filter(d=>d.estado==="PUBLICADO").map(d=>d.fecha));return {...sheet,marks:sheet.marks.filter(m=>dates.has(m.date)),rows:sheet.rows.map(r=>({...r,tutors:[],birth:null,phone:null,address:null,ci:null,rude:null}))};})};}
    if(kind==="generales") {const r=await getQuarter(assignment,term);return r.error?{error:r.error}:{stats:r.data};}
    if(kind!=="calificaciones")throw Error("Tipo de informe inválido.");
    const assignments=studentId?context.assignments.filter(x=>x.course===a.course&&x.year===a.year):[a];
    const results=await Promise.all(assignments.map(async x=>({assignment:x,result:await supabase.rpc("consultar_planilla",{p_asignacion:x.id,p_trimestre:t.id})})));
    if(results.some(x=>x.result.error))throw Error("No se pudieron consultar todas las calificaciones autorizadas.");
    // No enviar notas en borrador al cliente de informes.
    return {grades:results.map(({assignment,result})=>{const w=result.data as unknown as Workbook;return {assignment,workbook:{...w,rows:w.rows.filter(r=>!studentId||r.id===studentId).map(r=>r.status==="PUBLICADO"?r:{...r,ser:null,saber:null,hacer:null,auto:null,extra:0,reason:null,total:null,notes:[],situation:"PENDIENTE"})}};})};
  } catch(e) {return {error:e instanceof Error?e.message:"No se pudo consultar el informe."};}
}
export async function getReportStudents(course:string) {
  try {const {supabase,context}=await authorized();if(!context.assignments.some(a=>a.course===course))return {error:"Curso no autorizado."};const r=await supabase.from("matriculas").select("id,estudiantes!inner(personas!inner(nombres,apellido_paterno,apellido_materno))").eq("curso_id",course).order("id").limit(501);if(r.error||!r.data||r.data.length>500)return {error:"No se pudo cargar la lista completa de estudiantes."};return {students:r.data.map(m=>({id:m.id,label:[m.estudiantes?.personas?.apellido_paterno,m.estudiantes?.personas?.apellido_materno,m.estudiantes?.personas?.nombres].filter(Boolean).join(" ")})).sort((a,b)=>a.label.localeCompare(b.label,"es"))};}catch{return {error:"No se pudo consultar estudiantes."};}
}
export async function saveInstitutionalReport(_:string,f:FormData) {
  try {const {supabase,profile,user,context}=await authorized();
    const id=String(f.get("id")||""),name=String(f.get("nombre")||"").trim(),params=new URLSearchParams(String(f.get("parametros")||""));const kind=params.get("tipo"),view=params.get("vista"),a=context.assignments.find(x=>x.id===params.get("asignacion")),t=context.terms.find(x=>x.id===params.get("trimestre")&&x.gestion_id===a?.year);
    if(!name||name.length>150||!a||!t||!kind||!["calificaciones","asistencia"].includes(kind)||!view||!canOpenReport(profile.rol,kind,view)||!["materia","docente","curso",...(kind==="calificaciones"?["estudiante"]:[])].includes(view)||view==="estudiante"&&!uuidPattern.test(params.get("estudiante")||""))return "Completa los parámetros del informe.";
    if(view==="estudiante"){const students=await getReportStudents(a.course);if(!students.students?.some(s=>s.id===params.get("estudiante")))return "Estudiante no disponible en ese curso.";}
    if(id){const old=await supabase.from("reportes_guardados").select("parametros").eq("id",id).eq("propietario_id",user.id).single();if(old.error||new URLSearchParams(old.data.parametros).get("tipo")!==kind||!canOpenReport(profile.rol,kind,new URLSearchParams(old.data.parametros).get("vista")||"materia"))return "No se puede modificar un informe de otra categoría.";}
    const canonical=new URLSearchParams({tipo:kind,vista:view,asignacion:a.id,trimestre:t.id,...(view==="estudiante"?{estudiante:params.get("estudiante")!}:{})});
    const values={nombre:name,parametros:canonical.toString(),updated_at:new Date().toISOString()};const result=id?await supabase.from("reportes_guardados").update(values).eq("id",id).eq("propietario_id",user.id).select("id"):await supabase.from("reportes_guardados").insert({...values,propietario_id:user.id}).select("id");if(result.error||!result.data?.length)return result.error?.code==="42501"?"No tienes permiso para guardar el informe. Instala la actualización 33 de Supabase si eres docente.":"No se pudo guardar el informe.";revalidatePath("/panel/informes");return "Informe guardado actualizado.";
  }catch{return "No se pudo guardar el informe.";}
}
