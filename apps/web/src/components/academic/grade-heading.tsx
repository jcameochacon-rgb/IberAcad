import { school, subjectField } from "@/lib/institutional-sheets";
import type { GradeAssignment, GradeContext } from "@/lib/academic-workspace";
export function GradeHeading({ assignment, term, year }: { assignment: GradeAssignment; term: GradeContext["terms"][number]; year: number | string }) {
  return <div className="sheet-heading grade-heading"><div className="grade-heading-title"><p>{school.name} · {school.district}</p><h2>Registro de evaluación · Trimestre {term.numero}</h2></div><dl className="grade-meta-grid">{[["Nivel", school.level], ["Gestión", String(year)], ["Maestro/a", assignment.teacherName || "Docente asignado"], ["Curso / Paralelo", `${assignment.level}° · Paralelo ${assignment.parallel}`], ["Campo", subjectField(assignment.subject)], ["Área", assignment.subject], ["Turno", `${school.shift} · 14:00–18:05`]].map(([label, value], i) => <div key={label} className={i === 0 ? "meta-wide" : ""}><dt>{label}:</dt><dd>{value}</dd></div>)}</dl></div>;
}
