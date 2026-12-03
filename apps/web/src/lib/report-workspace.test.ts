import { describe,it,expect } from "vitest";
import { attendanceSheet,filterOrder,reportGroups,reportGroupsForRole,canOpenReport,scopeReportContext,sheetPlan,termDates,termMonths } from "./report-workspace";
import type { GradeContext } from "./academic-workspace";
import type { MonthSheet } from "./institutional-sheets";
const base:MonthSheet={course:{id:"c",grado_id:1,paralelo:"A",anio:2026},rows:[{id:"m",name:"Estudiante de prueba",ci:null,rude:null,gender:null,birth:null,phone:null,address:null,from:"2026-02-02",until:null,version:"v"}],marks:[],days:[],editable:false,version:"v"};
describe("Informes institucionales",()=>{
 it("contiene exactamente tres categorías y los filtros en orden",()=>{expect(reportGroups.map(g=>g.options.length)).toEqual([6,5,2]);expect(filterOrder("materia")).toEqual(["subject","course","teacher"]);expect(filterOrder("docente")).toEqual(["teacher","subject","course"]);expect(filterOrder("curso")).toEqual(["course","subject","teacher"]);expect(filterOrder("estudiante")).toEqual(["course"]);});
 it("incluye los días hábiles de todo el trimestre, agrupados por mes",()=>{const dates=termDates("2026-02-01","2026-04-30");expect(dates.length).toBe(64);expect(dates[0]).toBe("2026-02-02");expect(dates.at(-1)).toBe("2026-04-30");expect(termMonths("2026-02-01","2026-04-30")).toEqual(["2026-02","2026-03","2026-04"]);});
 it("cuenta solo jornadas publicadas, no duplica matrículas y no cuenta fines de semana",()=>{const m1={...base,marks:[{student:"m",date:"2026-02-02",state:"A",version:"v"},{student:"m",date:"2026-02-03",state:"F",version:"v"},{student:"m",date:"2026-02-07",state:"F",version:"v"}],days:[{fecha:"2026-02-02",estado:"PUBLICADO"},{fecha:"2026-02-03",estado:"BORRADOR"},{fecha:"2026-02-07",estado:"PUBLICADO"}]};const m2={...base,marks:[{student:"m",date:"2026-03-02",state:"R",version:"v"}],days:[{fecha:"2026-03-02",estado:"PUBLICADO"}]};const s=attendanceSheet([m1,m2],"2026-02-01","2026-04-30",[["Curso","1° A"]]);expect(s.rows.length).toBe(1);expect(s.rows[0].slice(-5)).toEqual([1,0,1,0,2]);expect(s.headers.length).toBe(71);expect(s.groups?.reduce((n,g)=>n+g.span,0)).toBe(s.headers.length);const p=sheetPlan(s,true);expect(p.branding?.compact).toBe(true);expect(p.rows[0].length).toBe(p.widths.length);for(const row of p.headers)expect(row.reduce((n,c)=>n+c.span,0)).toBe(p.widths.length);});
});

 describe("Permisos de informes (actualización 33)",()=>{
  it("admin conserva 13 opciones y docente tiene exactamente 9",()=>{
    for(const role of ["DIRECTOR","SECRETARIA"]) expect(reportGroupsForRole(role).map(g=>g.options.length)).toEqual([6,5,2]);
    expect(reportGroupsForRole("DOCENTE").map(g=>[g.id,g.options.map(([v])=>v)])).toEqual([["calificaciones",["estudiante","materia","curso","editar","mostrar"]],["asistencia",["materia","curso","editar","mostrar"]]]);
    for(const role of ["PADRE","ESTUDIANTE"]) expect(reportGroupsForRole(role)).toEqual([]);
  });
  it("rechaza rutas administrativas y conserva filtros sin docente",()=>{
    expect(canOpenReport("DOCENTE","calificaciones","docente")).toBe(false);
    expect(canOpenReport("DOCENTE","asistencia","docente")).toBe(false);
    expect(canOpenReport("DOCENTE","generales","estudiantes")).toBe(false);
    expect(canOpenReport("DOCENTE","generales","estadisticas")).toBe(false);
    expect(filterOrder("materia","DOCENTE")).toEqual(["subject","course"]);
    expect(filterOrder("curso","DOCENTE")).toEqual(["course","subject"]);
    expect(filterOrder("estudiante","DOCENTE")).toEqual(["course"]);
  });
  it("filtra asignaciones por identidad docente y falla cerrado sin ficha",()=>{
    const context: GradeContext = {
      years: [],
      terms: [],
      assignments: [
        { id: "a", teacher: "own", course: "c1", year: "2026", level: 1, parallel: "A", subject: "Matemática", teacherName: "Docente propio", teacherActive: true, active: true, editable: true },
        { id: "b", teacher: "other", course: "c2", year: "2026", level: 2, parallel: "B", subject: "Lenguaje", teacherName: "Otro docente", teacherActive: true, active: true, editable: true },
      ],
    };
    expect(scopeReportContext(context,"DOCENTE","own").assignments.map(a=>a.id)).toEqual(["a"]);
    expect(scopeReportContext(context,"DOCENTE").assignments).toEqual([]);
    expect(scopeReportContext(context,"DIRECTOR")).toBe(context);
  });
 });
