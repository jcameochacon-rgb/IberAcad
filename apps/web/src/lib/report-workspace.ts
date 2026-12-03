import type { GradeAssignment, GradeContext } from "./academic-workspace";
import { isSchoolDay, school, type MonthSheet, type SheetExport } from "./institutional-sheets";
import type { GradePlan, PlanCell } from "./grade-report-layout";
export type ReportKind = "calificaciones" | "asistencia" | "generales";
export const reportGroups = [
  { id: "calificaciones", label: "Informes y reportes calificaciones", options: [["estudiante", "Calificaciones por estudiante"], ["materia", "Calificaciones por materia"], ["docente", "Calificaciones por docente"], ["curso", "Calificaciones por curso"], ["editar", "Editar informe anterior"], ["mostrar", "Mostrar informes"]] },
  { id: "asistencia", label: "Informes y reportes asistencias", options: [["materia", "Asistencia por materia"], ["docente", "Asistencia por docente"], ["curso", "Asistencia por curso"], ["editar", "Editar informe anterior"], ["mostrar", "Mostrar informes"]] },
  { id: "generales", label: "Informes y reportes generales", options: [["estudiantes", "Datos de estudiantes"], ["estadisticas", "Estadísticas"]] },
] as const;
export const isReportAdmin = (role: string) => role === "DIRECTOR" || role === "SECRETARIA";
export const canSaveReports = (role: string) => isReportAdmin(role) || role === "DOCENTE";
export function canOpenReport(role: string, kind: string, view: string) {
  if (!canSaveReports(role)) return false;
  if (role === "DOCENTE" && (kind === "generales" || view === "docente")) return false;
  return reportGroups.some(g => g.id === kind && g.options.some(([v]) => v === view));
}
export function reportGroupsForRole(role: string) {
  return reportGroups.filter(g => g.options.some(([v]) => canOpenReport(role,g.id,v))).map(g => ({...g, options: [...g.options].filter(([v]) => canOpenReport(role,g.id,v))}));
}
export function scopeReportContext(context: GradeContext, role: string, teacherId?: string): GradeContext {
  return role === "DOCENTE" ? {...context, assignments: context.assignments.filter(a => !!teacherId && a.teacher === teacherId)} : context;
}
export function reportHref(kind: string, view: string) { return `/panel/informes/planillas?tipo=${kind}&vista=${view}`; }
export type ReportDimension = "course" | "subject" | "teacher";
export function filterOrder(view: string, role?: string): ReportDimension[] {
  const fields: ReportDimension[] = view === "materia" ? ["subject", "course", "teacher"] : view === "docente" ? ["teacher", "subject", "course"] : view === "estudiante" ? ["course"] : ["course", "subject", "teacher"];
  return role === "DOCENTE" ? fields.filter(f => f !== "teacher") : fields;
}
export const fieldLabels = { course: "Curso y paralelo", subject: "Materia", teacher: "Docente" };
export function assignmentLabel(a: GradeAssignment, field: ReportDimension, context: GradeContext) {
  return field === "course" ? `${a.level}° ${a.parallel} · ${context.years.find(y => y.id === a.year)?.anio || ""}` : field === "teacher" ? a.teacherName || "Docente asignado" : a.subject;
}
export function termDates(start: string, end: string) {
  const dates: string[] = []; const d = new Date(start + "T12:00:00Z");
  while (Number.isFinite(d.getTime()) && d.toISOString().slice(0,10) <= end && dates.length < 366) { const day = d.toISOString().slice(0,10); if (isSchoolDay(day)) dates.push(day); d.setUTCDate(d.getUTCDate()+1); }
  return dates;
}
export function termMonths(start: string, end: string) {
  return [...new Set(termDates(start,end).map(d=>d.slice(0,7)))];
}
export function attendanceSheet(months: MonthSheet[], start: string, end: string, meta: [string,string][]): SheetExport {
  const dates = termDates(start,end), rows = new Map<string,MonthSheet["rows"][number]>(), marks = new Map<string,string>();
  for (const m of months) { for (const r of m.rows) if(r.from<=end && (!r.until || r.until>=start)) rows.set(r.id,r); const published = new Set(m.days.filter(d=>d.estado === "PUBLICADO").map(d=>d.fecha)); for(const x of m.marks) if(published.has(x.date)) marks.set(`${x.student}:${x.date}`,x.state); }
  const groups = [...new Set(dates.map(d=>d.slice(0,7)))].map(m=>({label:m,span:dates.filter(d=>d.startsWith(m)).length}));
  return {title:"REGISTRO DE ASISTENCIA TRIMESTRAL",meta,groups:[{label:"Estudiantes",span:2},...groups,{label:"Totales",span:5}],headers:["N°","Apellidos y nombres",...dates.map(d=>d.slice(8)),"A","F","R","L","Total"],rows:[...rows.values()].sort((a,b)=>a.name.localeCompare(b.name,"es")).map((r,i)=>{const values=dates.map(d=>r.from<=d&&(!r.until||r.until>=d)?marks.get(`${r.id}:${d}`)||"":"");const totals=["A","F","R","L"].map(s=>values.filter(x=>x===s).length);return [i+1,r.name,...values,...totals,totals.reduce((a,b)=>a+b,0)];})};
}
export function reportMeta(a: GradeAssignment,t:GradeContext["terms"][number],context:GradeContext):[string,string][] {return [["Unidad educativa",school.name],["Nivel",school.level],["Curso",`${a.level}° ${a.parallel}`],["Materia",a.subject],["Docente",a.teacherName || "Docente asignado"],["Gestión",String(context.years.find(y=>y.id===a.year)?.anio||"")],["Trimestre",String(t.numero)]];}
export function sheetPlan(sheet: SheetExport, compact=false):GradePlan {
  const n=sheet.headers.length;const cell=(text: string|number|null,span=1,color="FFFFFF",bold=false,left=false):PlanCell=>({text:text??"",span,color,bold,left});
  const headers:PlanCell[][]=[[cell(sheet.title,n,"E3F1F5",true)],...(sheet.groups?[sheet.groups.map(g=>cell(g.label,g.span,"C5E0EA",true))]:[]),sheet.headers.map(h=>cell(h,1,"E3F1F5",true))];
  return { widths:sheet.headers.map((_,i)=>i===0?30:i===1?180:compact?14:80),headers,heights:sheet.groups?[24,18,20]:[24,24],rows:sheet.rows.map((r,i)=>r.map((x,j)=>cell(x,1,i%2?"F0F6FA":"FFFFFF",false,j===1))),branding:{title:sheet.title,meta:sheet.meta,compact} };
}
