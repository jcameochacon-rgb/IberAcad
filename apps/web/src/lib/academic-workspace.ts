export type Year = { id: string; anio: number; activo: boolean };
export type TeacherData = {
  years: Year[];
  periods: {
    id: string;
    gestion_id: string;
    numero: number;
    hora_inicio: string | null;
    hora_fin: string | null;
  }[];
  teachers: {
    id: string;
    name: string;
    ci: string | null;
    phone: string | null;
    specialty: string | null;
    active: boolean;
  }[];
  assignments: {
    id: string;
    teacher: string;
    year: string;
    level: number;
    course: string;
    parallel: string;
    subject: string;
  }[];
  schedule: { teacher: string; year: string; day: number; period: string }[];
};
export const normalized = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
export const teacherCode = (id: string) =>
  `DOC-${id.replaceAll("-", "").toUpperCase()}`;
export type TeacherFilters = {
  q: string;
  state: string;
  year: string;
  level: string;
  course: string;
  parallel: string;
  subject: string;
  day: string;
  period: string;
  free: boolean;
  min: string;
  max: string;
  sort: string;
};
export function filterTeachers(data: TeacherData, f: TeacherFilters) {
  const assignments = data.assignments.filter(
    (a) => !f.year || a.year === f.year,
  );
  return data.teachers
    .filter((t) => {
      const text = normalized([t.name, t.ci, teacherCode(t.id)].join(" "));
      if (
        !normalized(f.q)
          .trim()
          .split(/\s+/)
          .every((w) => text.includes(w))
      )
        return false;
      if (f.state && t.active !== (f.state === "activo")) return false;
      const own = assignments.filter((a) => a.teacher === t.id);
      if (
        (f.level || f.course || f.parallel || f.subject) &&
        !own.some(
          (a) =>
            (!f.level || a.level === Number(f.level)) &&
            (!f.course || a.course === f.course) &&
            (!f.parallel || a.parallel === f.parallel) &&
            (!f.subject || a.subject === f.subject),
        )
      )
        return false;
      const schedule = data.schedule.filter(
        (h) => h.teacher === t.id && (!f.year || h.year === f.year),
      );
      if (
        f.free &&
        f.day &&
        f.period &&
        (!t.active ||
          schedule.some(
            (h) => h.day === Number(f.day) && h.period === f.period,
          ))
      )
        return false;
      if (f.min !== "" && schedule.length < Number(f.min)) return false;
      if (f.max !== "" && schedule.length > Number(f.max)) return false;
      return true;
    })
    .sort((a, b) => {
      const key = (id: string) =>
        assignments
          .filter((x) => x.teacher === id)
          .map((x) =>
            f.sort === "materia" ? x.subject : `${x.level} ${x.parallel}`,
          )
          .sort()[0] || "";
      return (
        (f.sort === "apellido"
          ? 0
          : key(a.id).localeCompare(key(b.id), "es", { numeric: true })) ||
        a.name.localeCompare(b.name, "es") ||
        a.id.localeCompare(b.id)
      );
    });
}
export type GradeAssignment = {
  id: string;
  course: string;
  year: string;
  level: number;
  parallel: string;
  subject: string;
  teacher: string;
  teacherName: string | null;
  teacherActive: boolean | null;
  active: boolean;
  editable: boolean;
};
export const SEARCH_TEACHER = "__buscar__";
export function matchesGradeTeacher(
  a: Pick<GradeAssignment, "teacher" | "teacherName" | "teacherActive">,
  teacher: string,
  query: string,
  state: string,
) {
  if (state && a.teacherActive !== (state === "activo")) return false;
  if (teacher === SEARCH_TEACHER) {
    const name = normalized(a.teacherName || "");
    return normalized(query)
      .trim()
      .split(/\s+/)
      .every((part) => name.includes(part));
  }
  return !teacher || a.teacher === teacher;
}
export type GradeContext = {
  years: Year[];
  terms: {
    id: string;
    gestion_id: string;
    numero: number;
    estado: string;
    fecha_inicio: string | null;
    fecha_fin: string | null;
    dias_gracia?: number;
    reapertura_hasta?: string | null;
  }[];
  assignments: GradeAssignment[];
};
export type GradeRow = {
  id: string;
  name: string;
  ci: string | null;
  rude: string | null;
  version: string | null;
  gradeId: string | null;
  status: string;
  ser: number | null;
  saber: number | null;
  hacer: number | null;
  auto: number | null;
  extra: number;
  reason: string | null;
  total: number | null;
  situation: string;
  source: string;
  notes?: {criterio_id:string;puntaje:number}[];
};
export type Criterion = {id:string;dimension:"SER"|"SABER"|"HACER";nombre:string;puntaje_maximo:number;orden:number};
export type Workbook = { rows: GradeRow[]; criteria?:Criterion[]; editable: boolean; locked: boolean };
export const dimensions = [
  { key: "ser", label: "SER", max: 10 },
  { key: "saber", label: "SABER", max: 45 },
  { key: "hacer", label: "HACER", max: 40 },
  { key: "auto", label: "Autoevaluación", max: 5 },
] as const;
export type GradeDraft = {
  ser: string;
  saber: string;
  hacer: string;
  auto: string;
  extra?: string;
  extraReason?: string;
};
export function draftFor(r: GradeRow): GradeDraft {
  return {
    ser: r.ser === null ? "" : String(r.ser),
    saber: r.saber === null ? "" : String(r.saber),
    hacer: r.hacer === null ? "" : String(r.hacer),
    auto: r.auto === null ? "" : String(r.auto),
    extra: String(r.extra),
    extraReason: r.reason || "",
  };
}
export function gradeTotal(d: GradeDraft, extra = 0): number | null {
  if (d.extra !== undefined) {
    if (!/^\d+(?:\.\d{1,2})?$/.test(d.extra) || Number(d.extra) > 100 || (Number(d.extra) > 0 && !d.extraReason?.trim()) || (d.extraReason?.length ?? 0) > 500) return null;
    extra = Number(d.extra);
  }
  if (
    !dimensions.every(
      (k) => /^\d+(?:\.\d{1,2})?$/.test(d[k.key]) && Number(d[k.key]) <= k.max,
    )
  )
    return null;
  return Math.min(
    100,
    Math.round(dimensions.reduce((n, k) => n + Number(d[k.key]), 0) + extra),
  );
}

export type GradeHistoryEvent = { id: number; actor: string; fecha: string; title: string; detail: string | null };
