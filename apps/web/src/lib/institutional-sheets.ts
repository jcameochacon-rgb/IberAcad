export const school = {
  name: "Unidad Educativa Iberdrola A",
  district: "El Alto",
  level: "Primaria Comunitaria Vocacional",
  shift: "Tarde",
  hours: "14:00 a 18:05",
  break: "16:00 a 16:05",
};
export type MonthRow = {
  tutors?: { name: string; relation: string; phone: string | null }[];
  id: string;
  name: string;
  ci: string | null;
  rude: string | null;
  gender: string | null;
  birth: string | null;
  phone: string | null;
  address: string | null;
  from: string;
  until: string | null;
  version: string;
};
export type MonthSheet = {
  course: {
    id: string;
    grado_id: number;
    paralelo: string;
    anio: number;
    teachers?: string;
  };
  rows: MonthRow[];
  marks: { student: string; date: string; state: string; version: string }[];
  days: { fecha: string; estado: string }[];
  editable: boolean;
  version: string;
};
export function monthDates(month: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return [];
  const [y, m] = month.split("-").map(Number);
  return Array.from(
    { length: new Date(Date.UTC(y, m, 0)).getUTCDate() },
    (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`,
  );
}
export function isSchoolDay(date: string) {
  const d = new Date(date + "T12:00:00Z").getUTCDay();
  return d > 0 && d < 6;
}
export function activeOn(row: MonthRow, date: string) {
  return row.from <= date && (!row.until || row.until >= date);
}
export type SheetExport = {
  title: string;
  meta: [string, string][];
  groups?: { label: string; span: number }[];
  headers: string[];
  rows: (string | number | null)[][];
};
export function safeCell(v: unknown) {
  const s = String(v ?? "");
  return /^[\s\u0000-\u001f]*[=+@-]/.test(s) ? "'" + s : s;
}

export function termAvailability(
  t: {
    estado: string;
    fecha_inicio: string | null;
    fecha_fin: string | null;
    dias_gracia?: number;
    reapertura_hasta?: string | null;
  },
  now = new Date(),
) {
  if (!t.fecha_inicio || !t.fecha_fin) return "SIN FECHAS";
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/La_Paz",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  if (t.estado !== "ABIERTO") return "CERRADO";
  if (today < t.fecha_inicio) return "PRÓXIMAMENTE";
  if (t.reapertura_hasta && new Date(t.reapertura_hasta) > now)
    return "REAPERTURA TEMPORAL";
  const end = new Date(t.fecha_fin + "T12:00:00Z");
  end.setUTCDate(end.getUTCDate() + (t.dias_gracia ?? 7));
  return today > end.toISOString().slice(0, 10)
    ? "CERRADO"
    : today > t.fecha_fin
      ? "PLAZO ADICIONAL"
      : "ABIERTO";
}
export function ageOn(birth: string, date: string) {
  const b = birth.split("-").map(Number),
    d = date.split("-").map(Number);
  return Math.max(
    0,
    d[0] - b[0] - (d[1] < b[1] || (d[1] === b[1] && d[2] < b[2]) ? 1 : 0),
  );
}
// Fuente: https://www.minedu.gob.bo/files/publicaciones/ver/dgep/2021/ProgPrimaria2021.pdf (p. 8).
export function subjectField(subject: string) {
  return ["Matemática", "Técnica Vocacional"].includes(subject)
    ? "Ciencia, Tecnología y Producción"
    : subject === "Ciencias Naturales"
      ? "Vida, Tierra y Territorio"
      : subject === "Religión" || subject === "Valores"
        ? "Cosmos y Pensamiento"
        : "Comunidad y Sociedad";
}
