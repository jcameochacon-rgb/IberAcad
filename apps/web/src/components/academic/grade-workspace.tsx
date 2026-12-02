"use client";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { confirmAction } from "@/components/system-feedback";
import { TermSettings } from "./term-settings";
import { termAvailability } from "@/lib/institutional-sheets";
import { useUnsavedChanges } from "@/lib/use-unsaved-changes";
import { ActivityWorkbook } from "./activity-workbook";
import {
  BookOpen,
  CalendarDays,
  ChevronRight,
  Search,
  Table2,
  RotateCcw,
  ArrowLeft,
  History,
} from "lucide-react";
import { Filter, SelectFilter } from "./filter-controls";
import {
  getWorkbook,
} from "@/app/panel/calificaciones/planilla-actions";
import {
  SEARCH_TEACHER,
  matchesGradeTeacher,
  type GradeContext,
  type Workbook,
} from "@/lib/academic-workspace";
import { Button } from "@/components/ui/button";
const options = (values: string[]) =>
  Array.from(new Set(values))
    .sort((a, b) => a.localeCompare(b, "es", { numeric: true }))
    .map((id) => ({ id, label: id }));
export function GradeWorkspace({
  context,
  mode,
  role,
}: {
  context: GradeContext;
  mode: "registrar" | "consultar" | "editar";
  role: string;
}) {
  const params = useSearchParams();
  const [excel, setExcel] = useState(params.get("excel") === "1"),
    [year, setYear] = useState(
      context.years.find((y) => y.activo)?.id || context.years[0]?.id || "",
    );
  const [level, setLevel] = useState(""),
    [parallel, setParallel] = useState(""),
    [subject, setSubject] = useState(""),
    [teacher, setTeacher] = useState(""),
    [teacherQuery, setTeacherQuery] = useState(""),
    [teacherState, setTeacherState] = useState(""),
    [course, setCourse] = useState(""),
    [term, setTerm] = useState(""),
    [assignment, setAssignment] = useState("");
  const [dirty, setDirty] = useState(false),
    [response, setResponse] = useState<{
      key: string;
      data?: Workbook;
      error?: string;
    } | null>(null),
    [revision, setRevision] = useState(0);
  const [history, setHistory] = useState(false);
  const historyAllowed = mode === "consultar" && ["DIRECTOR", "SECRETARIA", "DOCENTE"].includes(role);
  const admin = ["DIRECTOR", "SECRETARIA"].includes(role);
  const assignments = context.assignments.filter(
    (a) =>
      a.year === year && (mode === "consultar" || (a.editable && a.active)),
  );
  const filtered = assignments.filter(
    (a) =>
      (!level || a.level === Number(level)) &&
      (!parallel || a.parallel === parallel) &&
      (!subject || a.subject === subject) &&
      (!admin || matchesGradeTeacher(a, teacher, teacherQuery, teacherState)),
  );
  const courses = Array.from(
    new Map(filtered.map((a) => [a.course, a])).values(),
  );
  const subjects = filtered.filter((a) => a.course === course);
  const selected =
    subjects.find((a) => a.id === assignment) ||
    (subjects.length === 1 ? subjects[0] : undefined);
  const selectedTerm = context.terms.find(
    (t) => t.id === term && t.gestion_id === year,
  );
  const key =
    selected && selectedTerm
      ? `${selected.id}:${selectedTerm.id}:${revision}`
      : "";
  useEffect(() => {
    let cancelled = false;
    if (key && selected && selectedTerm) {
      getWorkbook(selected.id, selectedTerm.id)
        .then((r) => {
          if (!cancelled) setResponse({ key, ...r });
        })
        .catch(() => {
          if (!cancelled)
            setResponse({
              key,
              error: "No se pudo cargar la planilla. Intenta de nuevo.",
            });
        });
    }
    return () => {
      cancelled = true;
    };
  }, [key, selected, selectedTerm]);
  useUnsavedChanges(dirty);
  const change = async (fn: () => void) => {
    if (
      dirty &&
      !(await confirmAction(
        "Hay notas sin guardar. ¿Descartar los cambios y continuar?",
      ))
    )
      return;
    setDirty(false);
    fn();
  };
  const resetSelection = () => {
    setCourse("");
    setTerm("");
    setAssignment("");
  };
  const verb =
    mode === "registrar"
      ? "Registrar"
      : mode === "editar"
        ? "Editar"
        : "Consultar";
  return (
    <div className="grade-workspace">
      <div className="academic-title">
        <div>
          <p className="academic-eyebrow">Gestión de calificaciones</p>
          <h1>{verb} calificaciones</h1>
          <p>
            Curso, trimestre y materia. Toda la información que necesitas en un
            solo lugar.
          </p>
        </div>
        <div className="grade-view-toggles"><label className="excel-toggle">
          <Table2 size={18} />
          <span>Modo tabla Excel</span>
          <input
            type="checkbox"
            role="switch"
            checked={excel}
            onChange={(e) => { const checked = e.target.checked; void change(() => { setExcel(checked); setRevision(n => n + 1); }); }}
          />
          <i aria-hidden="true" />
        </label>
        {historyAllowed && <label className="excel-toggle"><History size={18}/><span>Registro</span><input type="checkbox" role="switch" checked={history} onChange={e => setHistory(e.target.checked)}/><i aria-hidden="true"/></label>}</div>
      </div>
      <div className="academic-toolbar">
        <div className="academic-filter-row">
          <SelectFilter
            label="Gestión académica"
            value={year}
            onChange={(v) =>
              change(() => {
                setYear(v);
                resetSelection();
              })
            }
            options={context.years.map((y) => ({
              id: y.id,
              label: String(y.anio),
            }))}
            empty="Selecciona gestión"
          />
          <SelectFilter
            label="Nivel"
            value={level}
            onChange={(v) =>
              change(() => {
                setLevel(v);
                setParallel("");
                resetSelection();
              })
            }
            options={[1, 2, 3, 4, 5, 6].map((n) => ({
              id: String(n),
              label: `${n}° de primaria`,
            }))}
          />
          <SelectFilter
            label="Paralelo"
            value={parallel}
            onChange={(v) =>
              change(() => {
                setParallel(v);
                resetSelection();
              })
            }
            options={options(
              assignments
                .filter((a) => !level || a.level === Number(level))
                .map((a) => a.parallel),
            )}
          />
          <SelectFilter
            label="Materia o área"
            value={subject}
            onChange={(v) =>
              change(() => {
                setSubject(v);
                resetSelection();
              })
            }
            options={options(assignments.map((a) => a.subject))}
          />
          {admin && (
            <SelectFilter
              label="Docente"
              value={teacher}
              onChange={(v) =>
                change(() => {
                  setTeacher(v);
                  setTeacherQuery("");
                  resetSelection();
                })
              }
              options={[
                { id: SEARCH_TEACHER, label: "Buscar" },
                ...Array.from(
                  new Map(
                    assignments
                      .filter(
                        (a) =>
                          !teacherState ||
                          a.teacherActive === (teacherState === "activo"),
                      )
                      .map((a) => [
                        a.teacher,
                        {
                          id: a.teacher,
                          label: a.teacherName || "Docente sin ficha visible",
                        },
                      ]),
                  ).values(),
                ).sort((a, b) => a.label.localeCompare(b.label, "es")),
              ]}
            />
          )}
          {admin && (
            <SelectFilter
              label="Estado del docente"
              value={teacherState}
              onChange={(v) =>
                change(() => {
                  setTeacherState(v);
                  if (teacher !== SEARCH_TEACHER) setTeacher("");
                  resetSelection();
                })
              }
              options={[
                { id: "activo", label: "Activo" },
                { id: "inactivo", label: "Inactivo" },
              ]}
            />
          )}
          <button
            type="button"
            className="academic-clear"
            onClick={() =>
              change(() => {
                setLevel("");
                setParallel("");
                setSubject("");
                setTeacher("");
                setTeacherQuery("");
                setTeacherState("");
                resetSelection();
              })
            }
          >
            <RotateCcw size={16} /> Limpiar filtros
          </button>
        </div>
        {admin && teacher === SEARCH_TEACHER && (
          <div className="academic-teacher-search" id="buscar-docente-planilla">
            <Filter label="Buscar docente por nombre o apellido">
              <div className="academic-search">
                <Search size={18} aria-hidden="true" />
                <input
                  type="search"
                  placeholder="Ej.: Mariela Apaza o Raquel Cameo"
                  value={teacherQuery}
                  onChange={(e) =>
                    change(() => {
                      setTeacherQuery(e.target.value);
                      resetSelection();
                    })
                  }
                />
              </div>
            </Filter>
            <p role="status">
              {new Set(filtered.map((a) => a.teacher)).size} docente(s)
              coinciden con los filtros.
            </p>
          </div>
        )}
      </div>
      <nav className="academic-steps" aria-label="Selección de planilla">
        <button
          onClick={() => change(resetSelection)}
          className={!course ? "current" : ""}
        >
          1. Cursos
        </button>
        <ChevronRight size={16} />
        <button
          disabled={!course}
          onClick={() => change(() => setTerm(""))}
          className={course && !term ? "current" : ""}
        >
          2. Trimestre
        </button>
        <ChevronRight size={16} />
        <span className={term ? "current" : ""}>3. Calificaciones</span>
      </nav>
      {!course ? (
        <>
          <h2 className="academic-section-title">
            {role === "DOCENTE" ? "Mis cursos" : "Cursos disponibles"}
          </h2>
          <div className="academic-tiles">
            {courses.map((c) => (
              <button
                className="academic-tile"
                key={c.course}
                onClick={() =>
                  change(() => {
                    setCourse(c.course);
                    setAssignment("");
                  })
                }
              >
                <span className="tile-icon">
                  <BookOpen />
                </span>
                <strong>
                  {c.level}° de primaria <em>Paralelo {c.parallel}</em>
                </strong>
                <span>
                  {filtered.filter((a) => a.course === c.course).length}{" "}
                  materias · {context.years.find((y) => y.id === year)?.anio}
                </span>
                <span className="tile-link">
                  Ver trimestres <ChevronRight size={16} />
                </span>
              </button>
            ))}
          </div>
          {!courses.length && (
            <p className="academic-empty">
              No hay cursos autorizados con estos filtros.
            </p>
          )}
        </>
      ) : !term ? (
        <>
          <h2 className="academic-section-title">Selecciona el trimestre</h2>
          <div className="academic-tiles">
            {[1, 2, 3].map((n) => {
              const t = context.terms.find(
                (t) => t.gestion_id === year && t.numero === n,
              );
              return (
                <button
                  key={n}
                  className="academic-tile"
                  disabled={!t}
                  onClick={() => change(() => setTerm(t!.id))}
                >
                  <span className="tile-icon">
                    <CalendarDays />
                  </span>
                  <strong>{n}° trimestre</strong>
                  <span>
                    {t?.fecha_inicio && t?.fecha_fin
                      ? `${t.fecha_inicio} al ${t.fecha_fin}`
                      : "Fechas pendientes de configuración"}
                  </span>
                  <span
                    className={`academic-badge ${t && termAvailability(t) !== "CERRADO" ? "ok" : ""}`}
                  >
                    {t ? termAvailability(t) : "No configurado"}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <>
          <div className="academic-context">
            <button
              className="academic-clear"
              onClick={() => change(() => setTerm(""))}
            >
              <ArrowLeft size={16} /> Trimestres
            </button>
            <strong>
              {courses.find((c) => c.course === course)?.level}°{" "}
              {courses.find((c) => c.course === course)?.parallel} · Trimestre{" "}
              {selectedTerm?.numero}
            </strong>
            <SelectFilter
              label="Materia de la planilla"
              value={selected?.id || ""}
              empty="Selecciona materia"
              onChange={(v) => change(() => setAssignment(v))}
              options={subjects.map((a) => ({
                id: a.id,
                label: `${a.subject}${admin && a.teacherName ? " · " + a.teacherName : ""}`,
              }))}
            />
          </div>
          {mode === "editar" && role === "DIRECTOR" && selectedTerm && (
            <TermSettings
              key={selectedTerm.id}
              term={selectedTerm}
              onUpdated={() => setRevision((n) => n + 1)}
            />
          )}
          {!selected ? (
            <p className="academic-empty">
              Selecciona una materia para mostrar las calificaciones.
            </p>
          ) : response?.key !== key ? (
            <div className="academic-empty" role="status">
              Cargando estudiantes y calificaciones…
            </div>
          ) : response.error ? (
            <div className="academic-empty" role="alert">
              {response.error}
              <Button
                variant="outline"
                onClick={() => setRevision((n) => n + 1)}
              >
                Reintentar
              </Button>
            </div>
          ) : (
            response.data &&
            <ActivityWorkbook
                key={key}
                initial={response.data}
                assignment={selected}
                term={selectedTerm!}
                mode={mode}
                role={role}
                history={historyAllowed && history}
                excel={excel}
                year={context.years.find(y => y.id === year)?.anio ?? ""}
                onDirty={setDirty}
              />
          )}
        </>
      )}
    </div>
  );
}
