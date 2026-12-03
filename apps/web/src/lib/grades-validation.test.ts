import { describe, it, expect } from "vitest";
import {
  gradeNumber,
  isGradeScore,
  updateGradeInput,
  parseGradeForm,
  canRecordGrades,
} from "./grades-validation";
const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
function form() {
  const f = new FormData();
  for (const [k, v] of Object.entries({
    asignacion: id(1),
    trimestre: id(2),
    matricula: id(3),
    version: "a".repeat(32),
    accion: "guardar",
    extra: "0",
    criterio: id(4),
  }))
    f.set(k, v);
  return f;
}
describe("captura de calificaciones", () => {
  it("distingue cero de pendiente", () => {
    expect(gradeNumber("", 10)).toBeNull();
    expect(gradeNumber("0", 10)).toBe(0);
    expect(parseGradeForm(form()).notas[0].puntaje).toBeNull();
  });
  it("rechaza rangos, notación ambigua y decimales excedidos", () => {
    for (const v of ["-1", "11", "NaN", "Infinity", "1e1", "2,5", "2.555"])
      expect(() => gradeNumber(v, 10)).toThrow();
    expect(gradeNumber("2.55", 10)).toBe(2.55);
  });
  it("exige motivo para puntos extra", () => {
    const f = form();
    f.set("extra", "3");
    expect(() => parseGradeForm(f)).toThrow(/motivo/);
    f.set("motivo", "Participación");
    expect(parseGradeForm(f).extra).toBe(3);
  });
  it("rechaza identidades y actividades duplicadas", () => {
    const f = form();
    f.append("criterio", id(4));
    expect(() => parseGradeForm(f)).toThrow();
    f.delete("criterio");
    f.set("matricula", "no");
    expect(() => parseGradeForm(f)).toThrow();
  });
  it("permite captura administrativa y docente", () => {
    expect(canRecordGrades("DIRECTOR")).toBe(true);
    expect(canRecordGrades("DOCENTE")).toBe(true);
    expect(canRecordGrades("SECRETARIA")).toBe(true);
    for (const r of ["PADRE", "ESTUDIANTE", ""])
      expect(canRecordGrades(r)).toBe(false);
  });
});


describe("límites de captura inmediata (Excel y normal)", () => {
  const change = (next: string, previous: string, max: number, badInput = false) => {
    const input = { value: next, validity: { badInput } as ValidityState };
    let result = previous;
    let commits = 0;
    updateGradeInput(input, previous, max, value => { result = value; commits++; });
    return { result, shown: input.value, commits };
  };
  for (const max of [5, 10, 40, 45, 100]) {
    it(`acepta 0, vacío y el límite ${max}; rechaza exceso, negativos y formatos inválidos`, () => {
      for (const v of ["", "0", "1.25", String(max)]) {
        expect(change(v, "1", max)).toEqual({ result: v, shown: v, commits: 1 });
      }
      for (const v of [String(max + 1), String(max + 0.01), "1211", "-1", "1e1", "1.234", "NaN", "Infinity", "2,5"]) {
        expect(change(v, "1", max)).toEqual({ result: "1", shown: "1", commits: 0 });
        expect(isGradeScore(v, max)).toBe(false);
      }
      expect(change("", "1", max, true)).toEqual({ result: "1", shown: "1", commits: 0 });
    });
  }
  it("no convierte una nota fuera del rango pegada en una nota máxima", () => {
    expect(change("1211", "", 10)).toEqual({ result: "", shown: "", commits: 0 });
    expect(change("1211", "7", 10)).toEqual({ result: "7", shown: "7", commits: 0 });
  });
});
