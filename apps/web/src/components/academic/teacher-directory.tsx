"use client";
import { useState } from "react";
import Link from "next/link";
import { Search, SlidersHorizontal, RotateCcw, Clock3 } from "lucide-react";
import { Filter, SelectFilter, Pager } from "./filter-controls";
import {
  filterTeachers,
  teacherCode,
  type TeacherData,
  type TeacherFilters,
} from "@/lib/academic-workspace";
const unique = (values: string[]) =>
  Array.from(new Set(values))
    .sort((a, b) => a.localeCompare(b, "es", { numeric: true }))
    .map((id) => ({ id, label: id }));
export function TeacherDirectory({
  data,
  mode,
}: {
  data: TeacherData;
  mode: string;
}) {
  const initial: TeacherFilters = {
    q: "",
    state: mode === "eliminar" ? "activo" : "",
    year: data.years.find((y) => y.activo)?.id || data.years[0]?.id || "",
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
  const [f, setF] = useState(initial),
    [page, setPage] = useState(0),
    [size, setSize] = useState(10);
  const update = (patch: Partial<TeacherFilters>) => {
    setF({ ...f, ...patch });
    setPage(0);
  };
  const filtered = filterTeachers(
      data,
      mode === "eliminar" ? { ...f, state: "activo" } : f,
    ),
    pages = Math.max(1, Math.ceil(filtered.length / size)),
    current = Math.min(page, pages - 1);
  const academic = data.assignments.filter(
    (a) =>
      (!f.year || a.year === f.year) &&
      (!f.level || a.level === Number(f.level)),
  );
  const courses = Array.from(
    new Map(
      academic.map((a) => [
        a.course,
        {
          id: a.course,
          label: `${a.level}° de primaria · ${data.years.find((y) => y.id === a.year)?.anio}`,
        },
      ]),
    ).values(),
  );
  const periods = data.periods.filter((p) => p.gestion_id === f.year);
  return (
    <section className="academic-directory">
      <div className="academic-toolbar">
        <div className="academic-filter-row primary">
          <Filter label="Buscar docente">
            <div className="academic-search">
              <Search size={18} />
              <input
                value={f.q}
                onChange={(e) => update({ q: e.target.value })}
                placeholder="Nombre, apellido, código o CI"
              />
            </div>
          </Filter>
          <SelectFilter
            label="Estado"
            disabled={mode === "eliminar"}
            value={f.state}
            onChange={(state) => update({ state })}
            options={[
              { id: "activo", label: "Activo" },
              { id: "inactivo", label: "Inactivo" },
            ]}
          />
          <SelectFilter
            label="Gestión"
            value={f.year}
            empty="Todas"
            onChange={(year) =>
              update({
                year,
                course: "",
                parallel: "",
                period: "",
                free: false,
              })
            }
            options={data.years.map((y) => ({
              id: y.id,
              label: String(y.anio),
            }))}
          />
        </div>
        <div className="academic-filter-row">
          <SelectFilter
            label="Nivel de primaria"
            value={f.level}
            onChange={(level) => update({ level, course: "", parallel: "" })}
            options={[1, 2, 3, 4, 5, 6].map((n) => ({
              id: String(n),
              label: `${n}°`,
            }))}
          />
          <SelectFilter
            label="Curso"
            value={f.course}
            disabled={!f.level}
            onChange={(course) => update({ course, parallel: "" })}
            options={courses}
          />
          <SelectFilter
            label="Paralelo"
            value={f.parallel}
            disabled={!f.course}
            onChange={(parallel) => update({ parallel })}
            options={unique(
              academic
                .filter((a) => a.course === f.course)
                .map((a) => a.parallel),
            )}
          />
          <SelectFilter
            label="Materia o área"
            value={f.subject}
            onChange={(subject) => update({ subject })}
            options={unique(academic.map((a) => a.subject))}
          />
        </div>
        {mode === "consultar" && (
          <details className="academic-advanced">
            <summary>
              <SlidersHorizontal size={16} /> Más filtros · disponibilidad y
              carga semanal
            </summary>
            <div className="academic-filter-row">
              <SelectFilter
                label="Día de la semana"
                value={f.day}
                onChange={(day) => update({ day, free: day ? f.free : false })}
                options={[
                  "Lunes",
                  "Martes",
                  "Miércoles",
                  "Jueves",
                  "Viernes",
                ].map((label, i) => ({ id: String(i + 1), label }))}
              />
              <SelectFilter
                label="Periodo"
                value={f.period}
                disabled={!f.year}
                onChange={(period) =>
                  update({ period, free: period ? f.free : false })
                }
                options={periods.map((p) => ({
                  id: p.id,
                  label: `${p.numero}° · ${p.hora_inicio?.slice(0, 5) || "Sin hora"}–${p.hora_fin?.slice(0, 5) || "sin hora"}`,
                }))}
              />
              <Filter label="Disponibilidad">
                <span className="academic-check">
                  <input
                    type="checkbox"
                    checked={f.free}
                    disabled={
                      !f.day ||
                      !f.period ||
                      !periods.find((p) => p.id === f.period)?.hora_inicio
                    }
                    onChange={(e) => update({ free: e.target.checked })}
                  />{" "}
                  Solo docentes libres
                </span>
              </Filter>
              <Filter label="Carga mínima (periodos/semana)">
                <input
                  type="number"
                  min="0"
                  max="30"
                  value={f.min}
                  onChange={(e) => update({ min: e.target.value })}
                />
              </Filter>
              <Filter label="Carga máxima (periodos/semana)">
                <input
                  type="number"
                  min="0"
                  max="30"
                  value={f.max}
                  onChange={(e) => update({ max: e.target.value })}
                />
              </Filter>
            </div>
            <p className="academic-help">
              <Clock3 size={15} /> Elige gestión, día y periodo con horas
              configuradas. “Libre” indica ausencia de clases en el horario
              registrado; confirma la disponibilidad personal. Cada periodo
              equivale a 40 minutos.
            </p>
          </details>
        )}
        <div className="academic-filter-row">
          <SelectFilter
            label="Ordenar por"
            value={f.sort}
            empty="Selecciona orden"
            onChange={(sort) => update({ sort: sort || "apellido" })}
            options={[
              { id: "apellido", label: "Apellido" },
              { id: "curso", label: "Curso" },
              { id: "materia", label: "Materia" },
            ]}
          />
          <button
            className="academic-clear"
            type="button"
            onClick={() => {
              setF(initial);
              setPage(0);
            }}
          >
            <RotateCcw size={16} /> Limpiar filtros
          </button>
        </div>
      </div>
      <div
        className="academic-table-scroll"
        tabIndex={0}
        role="region"
        aria-label="Resultados de docentes"
      >
        <table className="academic-table">
          <thead>
            <tr>
              <th>Docente / código</th>
              <th>CI / teléfono</th>
              <th>Cursos y materias</th>
              <th>Estado</th>
              {mode === "consultar" && <th>Carga semanal</th>}
              {mode !== "consultar" && <th>Acción</th>}
            </tr>
          </thead>
          <tbody>
            {filtered.slice(current * size, (current + 1) * size).map((t) => {
              const assignments = data.assignments.filter(
                (a) => a.teacher === t.id && (!f.year || a.year === f.year),
              );
              const load = data.schedule.filter(
                (h) => h.teacher === t.id && (!f.year || h.year === f.year),
              ).length;
              return (
                <tr key={t.id}>
                  <td>
                    <strong>{t.name}</strong>
                    <small className="teacher-code">{teacherCode(t.id)}</small>
                    <small>
                      {t.specialty || "Sin especialidad registrada"}
                    </small>
                  </td>
                  <td>
                    {t.ci || "Sin CI"}
                    <small>{t.phone || "Sin teléfono"}</small>
                  </td>
                  <td>
                    {assignments.length
                      ? assignments.map((a) => (
                          <small key={a.id}>
                            {a.level}° {a.parallel} · {a.subject}
                          </small>
                        ))
                      : "Sin asignaciones activas"}
                  </td>
                  <td>
                    <span className={`academic-badge ${t.active ? "ok" : ""}`}>
                      {t.active ? "Activo" : "Inactivo"}
                    </span>
                    {f.free && <small>Libre en el periodo</small>}
                  </td>
                  {mode === "consultar" && (
                    <td>
                      <strong>{load} periodos</strong>
                      <small>
                        {Math.floor((load * 40) / 60)} h {(load * 40) % 60} min
                        {!f.year ? " · todas las gestiones" : ""}
                      </small>
                    </td>
                  )}
                  {mode !== "consultar" && (
                    <td>
                      <Link
                        className="crud-row-action"
                        href={`/panel/gestion/docentes?accion=${mode}&id=${t.id}`}
                      >
                        {mode === "eliminar" ? "Desactivar" : "Editar ficha"}
                      </Link>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!filtered.length && (
        <p className="academic-empty">
          No hay docentes que coincidan. Prueba otros filtros.
        </p>
      )}
      <Pager
        page={current}
        pages={pages}
        total={filtered.length}
        size={size}
        onPage={setPage}
        onSize={(n) => {
          setSize(n);
          setPage(0);
        }}
      />
    </section>
  );
}
