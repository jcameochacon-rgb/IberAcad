import { describe, it, expect } from "vitest";
import {
  matchesGradeTeacher,
  SEARCH_TEACHER,
  filterTeachers,
  gradeTotal,
  type TeacherData,
  type TeacherFilters,
  teacherCode,
} from "./academic-workspace";
const data: TeacherData = {
  years: [],
  periods: [],
  teachers: [
    {
      id: "a",
      name: "Álvarez Pérez Juan",
      ci: "123",
      phone: null,
      specialty: null,
      active: true,
    },
    {
      id: "b",
      name: "Vargas Ana",
      ci: "456",
      phone: null,
      specialty: null,
      active: true,
    },
  ],
  assignments: [
    {
      id: "1",
      teacher: "a",
      year: "2026",
      level: 1,
      course: "primero",
      parallel: "A",
      subject: "Lenguaje",
    },
    {
      id: "2",
      teacher: "a",
      year: "2026",
      level: 2,
      course: "segundo",
      parallel: "B",
      subject: "Matemática",
    },
  ],
  schedule: [
    { teacher: "a", year: "2026", day: 1, period: "1" },
    { teacher: "a", year: "2025", day: 2, period: "2" },
  ],
};
const f: TeacherFilters = {
  q: "",
  state: "",
  year: "2026",
  level: "",
  course: "",
  parallel: "",
  subject: "",
  day: "",
  period: "",
  free: false,
  min: "",
  max: "",
  sort: "apellido",
};
describe("Directorio y notas", () => {
  it("busca nombre normalizado, CI y código", () => {
    expect(filterTeachers(data, { ...f, q: "alvarez juan" })).toHaveLength(1);
    expect(filterTeachers(data, { ...f, q: "456" })[0].id).toBe("b");
    expect(filterTeachers(data, { ...f, q: teacherCode("a") })[0].id).toBe("a");
  });
  it("filtros académicos pertenecen a la misma asignación", () => {
    expect(
      filterTeachers(data, { ...f, level: "1", subject: "Matemática" }),
    ).toHaveLength(0);
  });
  it("disponibilidad por día y periodo y carga por gestión", () => {
    expect(
      filterTeachers(data, { ...f, free: true, day: "1", period: "1" }).map(
        (t) => t.id,
      ),
    ).toEqual(["b"]);
    expect(filterTeachers(data, { ...f, max: "0" }).map((t) => t.id)).toEqual([
      "b",
    ]);
    expect(filterTeachers(data, { ...f, min: "2" })).toHaveLength(0);
  });
  it("no confunde vacío con cero y valida rangos y decimales", () => {
    expect(gradeTotal({ ser: "0", saber: "0", hacer: "0", auto: "0" })).toBe(0);
    expect(gradeTotal({ ser: "", saber: "40", hacer: "30", auto: "5" })).toBe(
      null,
    );
    expect(gradeTotal({ ser: "11", saber: "40", hacer: "30", auto: "5" })).toBe(
      null,
    );
    expect(
      gradeTotal({ ser: "1.123", saber: "40", hacer: "30", auto: "5" }),
    ).toBe(null);
  });
  it("valida extra editable con motivo y conserva el límite de 100", () => {
    const base = {ser:"10", saber:"45", hacer:"40", auto:"5"};
    expect(gradeTotal({...base, extra:"8", extraReason:"Participación"})).toBe(100);
    expect(gradeTotal({...base, extra:"8", extraReason:""})).toBe(null);
    expect(gradeTotal({...base, extra:"101", extraReason:"Motivo"})).toBe(null);
    expect(gradeTotal({...base, extra:"0", extraReason:""})).toBe(100);
  });
  it("suma, redondea y limita a 100 con extras", () => {
    expect(gradeTotal({ ser: "8", saber: "40", hacer: "35", auto: "5" })).toBe(
      88,
    );
    expect(
      gradeTotal({ ser: "10", saber: "45", hacer: "40", auto: "5" }, 20),
    ).toBe(100);
  });
});

describe("Filtros de docentes en calificaciones", () => {
  const teacher = {
    teacher: "t1",
    teacherName: "Apaza Crúz Mariela",
    teacherActive: true,
  };
  it("busca palabras en cualquier orden sin distinguir tildes", () => {
    expect(
      matchesGradeTeacher(teacher, SEARCH_TEACHER, "mariela CRUZ", "activo"),
    ).toBe(true);
    expect(matchesGradeTeacher(teacher, SEARCH_TEACHER, "raquel", "")).toBe(
      false,
    );
    expect(matchesGradeTeacher(teacher, "", "texto anterior", "")).toBe(true);
  });
  it("combina selección y estado real, sin inferir un estado desconocido", () => {
    expect(matchesGradeTeacher(teacher, "t1", "", "inactivo")).toBe(false);
    expect(
      matchesGradeTeacher(
        { ...teacher, teacherActive: false },
        "t1",
        "",
        "inactivo",
      ),
    ).toBe(true);
    expect(
      matchesGradeTeacher(
        { ...teacher, teacherActive: null },
        "",
        "",
        "inactivo",
      ),
    ).toBe(false);
    expect(matchesGradeTeacher(teacher, "t2", "", "")).toBe(false);
  });
});
