import type { Workbook, GradeAssignment, GradeContext } from "./academic-workspace";
import { school, subjectField } from "./institutional-sheets";
export type PlanCell = { text: string | number; span: number; color: string; bold?: boolean; vertical?: boolean; red?: boolean; left?: boolean; rowSpan?: number; covered?: boolean };
export type GradePlan = { widths: number[]; headers: PlanCell[][]; rows: PlanCell[][]; heights: number[]; branding?: { title: string; meta: [string,string][]; compact?: boolean } };
export function buildGradePlan(data: Workbook, a: GradeAssignment, t: GradeContext["terms"][number], year: string): GradePlan {
  const dim = ["SER","SABER","HACER"] as const;
  const criteria = dim.map(d => (data.criteria || []).filter(k => k.dimension === d));
  // The reference has three SER criteria, eight SABER and eight HACER; keep the reference's blank space when fewer exist.
  const slots = criteria.map((ks,i) => Math.max(ks.length, [3,10,10][i]));
  const colors = { white:"FFFFFF", gray:"E6E6E6", avg:"D6DCE4", total:"F4B084", auto:"FFD966", trimester:"A9D08E", final:"8EA9DB", banner:"FFC000", pale:"FFF2CC" };
  const cell = (text: string | number | null | undefined, span=1, color=colors.white, opts: Partial<PlanCell> = {}): PlanCell => ({text:text ?? "",span,color,...opts});
  const widths = [28,112,...slots.flatMap((n) => [...Array(n).fill(27),29]),29,46,30,27,30,78];
  const count = widths.length;
  const ord = ["PRIMERO","SEGUNDO","TERCERO","CUARTO","QUINTO","SEXTO"][a.level-1] || String(a.level);
  const first = Math.floor(count*0.48), mid = Math.floor(count*0.28), rest = count-first-mid;
  const headers: PlanCell[][] = [
    [cell("REGISTRO DE CALIFICACIONES DE UNA MATERIA",count,colors.white,{bold:true})],
    [cell("",2),cell(`REGISTRO DE EVALUACIÓN   ${year}   ${["1ER","2DO","3ER"][t.numero-1] || t.numero} TRIMESTRE`,first-2,colors.banner,{bold:true}),cell("",Math.max(1,mid-3),colors.pale),cell("AÑO DE ESCOLARIDAD:",3,colors.white,{bold:true}),cell(ord,rest,colors.white,{bold:true})],
    [cell("NIVEL: "+school.level,first,colors.white,{left:true}),cell("ÁREA: "+a.subject,mid,colors.white,{left:true}),cell("PARALELO: "+a.parallel,rest,colors.white,{bold:true})],
    [cell("CAMPO: "+subjectField(a.subject),first,colors.white,{left:true}),cell("MAESTRA/O: "+(a.teacherName || ""),mid+rest,colors.white,{left:true})],
    [cell(school.name,2,colors.white,{bold:true}),cell("EVALUACIÓN DEL MAESTRO AL ESTUDIANTE (95 PUNTOS)",slots.reduce((s,n)=>s+n,0)+4,colors.total,{bold:true}),cell("AUTOEVALUACIÓN DEL ESTUDIANTE (5 PUNTOS)",1,colors.auto,{bold:true,vertical:true,rowSpan:3}),cell("CALIFICACIÓN TRIMESTRAL",1,colors.trimester,{bold:true,vertical:true,rowSpan:3}),cell("PUNTOS EXTRAS SUMADOS A LA NOTA FINAL",2,colors.final,{bold:true,rowSpan:2}),cell("SITUACIÓN TRIMESTRAL",1,colors.white,{bold:true,vertical:true,rowSpan:3})],
    [cell("UNIDAD EDUCATIVA",2,colors.white,{bold:true}),...dim.map((d,i)=>cell(`${d}/${[10,45,40][i]}`,slots[i]+1,colors.gray,{bold:true})),cell("TOTAL",1,colors.total,{bold:true,vertical:true,rowSpan:2}),cell("",1,colors.auto,{covered:true}),cell("",1,colors.trimester,{covered:true}),cell("",2,colors.final,{covered:true}),cell("",1,colors.white,{covered:true})],
    [cell("N°",1,colors.gray,{bold:true}),cell("APELLIDOS Y NOMBRES",1,colors.gray,{bold:true}),...criteria.flatMap((ks,i)=>[...Array.from({length:slots[i]},(_,j)=>cell(ks[j]?.nombre,1,colors.white,{vertical:true})),cell("PROMEDIO",1,colors.gray,{bold:true,vertical:true})]),cell("",1,colors.total,{covered:true}),cell("",1,colors.auto,{covered:true}),cell("",1,colors.trimester,{covered:true}),cell("PUNTOS EXTRA",1,colors.white,{vertical:true}),cell(`CALIFICACIÓN ${t.numero}° TRIMESTRE`,1,colors.final,{bold:true,vertical:true}),cell("",1,colors.white,{covered:true})]
  ];
  const rows = data.rows.map((r,i) => {
    const bg = i%2 ? colors.gray:colors.white;
    const published = r.status === "PUBLICADO";
    const base = published && r.ser !== null && r.saber !== null && r.hacer !== null ? r.ser+r.saber+r.hacer : null;
    const total = published ? r.total : null;
    const vals = [r.ser,r.saber,r.hacer];
    return [cell(i+1,1,bg),cell(r.name,1,bg,{left:true}),...criteria.flatMap((ks,j)=>[...Array.from({length:slots[j]},(_,k)=>cell(published && ks[k] ? r.notes?.find(n=>n.criterio_id===ks[k].id)?.puntaje : null,1,bg)),cell(published ? vals[j]:null,1,colors.avg,{bold:true})]),cell(base,1,colors.total,{bold:true,red:base!==null&&base<51}),cell(published?r.auto:null,1,colors.auto),cell(base!==null&&r.auto!==null?Math.round(base+r.auto):null,1,colors.trimester,{bold:true,red:base!==null&&r.auto!==null&&Math.round(base+r.auto)<51}),cell(published && r.extra ? r.extra:null,1,bg),cell(total,1,colors.final,{bold:true,red:total!==null&&total<51}),cell(total===null?"PENDIENTE":total>=51?"APROBADO":"REPROBADO",1,bg,{red:total!==null&&total<51})];
  });
  return {widths,headers,rows,heights:[22,22,14,24,15,13,140]};
}
