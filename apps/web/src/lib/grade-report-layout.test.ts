import { describe, it, expect } from "vitest";
import { buildGradePlan } from "./grade-report-layout";
import { SER_CRITERIA } from "./grade-criteria";
import type { GradeAssignment, GradeContext, GradeRow, Criterion } from "./academic-workspace";
const assignment: GradeAssignment = {id:"a",course:"c",year:"y",level:1,parallel:"A",subject:"Lenguaje y Comunicación",teacher:"d",teacherName:"Docente de prueba",teacherActive:true,active:true,editable:true};
const term: GradeContext["terms"][number] = {id:"t",gestion_id:"y",numero:1,estado:"ABIERTO",fecha_inicio:"2026-02-01",fecha_fin:"2026-05-01"};
const row: GradeRow = {id:"1",name:"Estudiante de prueba",ci:null,rude:null,version:null,gradeId:"g",status:"PUBLICADO",ser:7,saber:18,hacer:15,auto:2,extra:0,reason:null,total:42,situation:"REPROBADO",source:"ACTIVIDADES",notes:[{criterio_id:"s0",puntaje:0}]};
describe("Planilla institucional de calificaciones",()=>{
 for(const size of [0,1,3,8,10,20,32]) it(`mantiene la geometría y los datos con ${size} actividades por dimensión`,()=>{
  const criteria: Criterion[] = [...SER_CRITERIA.map((nombre,i)=>({id:`s${i}`,nombre,dimension:"SER" as const,puntaje_maximo:10,orden:i+1})),...Array.from({length:size},(_,i)=>({id:`a${i}`,nombre:`Actividad ${i}`,dimension:"SABER" as const,puntaje_maximo:45,orden:i+1})),...Array.from({length:size},(_,i)=>({id:`h${i}`,nombre:`Actividad ${i}`,dimension:"HACER" as const,puntaje_maximo:40,orden:i+1}))];
  const plan=buildGradePlan({criteria,editable:true,locked:false,rows:[row,{...row,status:"BORRADOR"},{...row,total:100,extra:10,ser:10,saber:45,hacer:40,auto:5}]},assignment,term,"2026");
  for(const cells of [...plan.headers,...plan.rows]) expect(cells.reduce((n,c)=>n+c.span,0)).toBe(plan.widths.length);
  const covered=Array.from({length:plan.headers.length},()=>Array(plan.widths.length).fill(false));
  plan.headers.forEach((cells,i)=>{let col=0;cells.forEach(c=>{for(let j=col;j<col+c.span;j++)expect(covered[i][j]).toBe(!!c.covered);if(c.rowSpan)for(let r=i+1;r<i+c.rowSpan;r++)for(let j=col;j<col+c.span;j++){expect(covered[r][j]).toBe(false);covered[r][j]=true;}col+=c.span;});});
  expect(plan.rows[0][2].text).toBe(0);expect(plan.rows[0].at(-2)?.text).toBe(42);expect(plan.rows[0].at(-1)?.red).toBe(true);expect(plan.rows[1].at(-2)?.text).toBe("");expect(plan.rows[2].at(-2)?.text).toBe(100);
 });
});
