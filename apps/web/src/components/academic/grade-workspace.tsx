"use client";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { confirmAction } from "@/components/system-feedback";
import { TermSettings } from "./term-settings";
import { termAvailability } from "@/lib/institutional-sheets";
import { useUnsavedChanges } from "@/lib/use-unsaved-changes";
import { ActivityWorkbook } from "./activity-workbook";
import Link from "next/link";
import {
  BookOpen,
  CalendarDays,
  ChevronRight,
  Search,
  Table2,
  RotateCcw,
  Check,
  Save,
  ArrowLeft,
} from "lucide-react";
import { Filter, SelectFilter, Pager } from "./filter-controls";
import {
  getWorkbook,
  saveWorkbook,
} from "@/app/panel/calificaciones/planilla-actions";
import {
  SEARCH_TEACHER,
  matchesGradeTeacher,
  dimensions,
  draftFor,
  gradeTotal,
  normalized,
  type GradeContext,
  type GradeDraft,
  type GradeRow,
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
        <label className="excel-toggle">
          <Table2 size={18} />
          <span>Modo tabla Excel</span>
          <input
            type="checkbox"
            role="switch"
            checked={excel}
            onChange={(e) => setExcel(e.target.checked)}
          />
          <i aria-hidden="true" />
        </label>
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
            (excel ? (
              <ActivityWorkbook
                key={key}
                initial={response.data}
                assignment={selected}
                term={selectedTerm!}
                mode={mode}
                role={role}
                onDirty={setDirty}
              />
            ) : (
              <WorkbookGrid
                key={key}
                data={response.data}
                assignment={selected.id}
                term={term}
                mode={mode}
                excel={excel}
                onDirty={setDirty}
              />
            ))
          )}
        </>
      )}
    </div>
  );
}
function WorkbookGrid({
  data,
  assignment,
  term,
  mode,
  excel,
  onDirty,
}: {
  data: Workbook;
  assignment: string;
  term: string;
  mode: string;
  excel: boolean;
  onDirty: (v: boolean) => void;
}) {
  const [localRows, setLocalRows] = useState(data.rows),
    [stale, setStale] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, GradeDraft>>({}),
    [selected, setSelected] = useState<string[]>([]),
    [q, setQ] = useState(""),
    [state, setState] = useState(""),
    [situation, setSituation] = useState(""),
    [min, setMin] = useState(""),
    [max, setMax] = useState(""),
    [reason, setReason] = useState(""),
    [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    [page, setPage] = useState(0),
    [size, setSize] = useState(10),
    [pending, start] = useTransition();
  const readOnly =
    mode === "consultar" || !data.editable || data.locked || stale;
  const eligible = (r: GradeRow) =>
    !readOnly && (mode === "registrar" ? !r.gradeId : !!r.gradeId);
  const dirtyCount = Object.keys(drafts).length;
  const total = (r: GradeRow) =>
    drafts[r.id] ? gradeTotal(drafts[r.id], r.extra) : r.total;
  const rows = localRows.filter(
    (r) =>
      normalized([r.name, r.ci, r.rude].join(" ")).includes(normalized(q)) &&
      (!state || r.status === state) &&
      (!situation || r.situation === situation) &&
      (min === "" || (total(r) !== null && total(r)! >= Number(min))) &&
      (max === "" || (total(r) !== null && total(r)! <= Number(max))),
  );
  const pages = Math.max(1, Math.ceil(rows.length / size)),
    current = Math.min(page, pages - 1),
    visible = rows.slice(current * size, (current + 1) * size);
  const change = (r: GradeRow, k: keyof GradeDraft, v: string) => {
    setDrafts({
      ...drafts,
      [r.id]: { ...(drafts[r.id] || draftFor(r)), [k]: v },
    });
    setSelected(Array.from(new Set([...selected, r.id])));
    onDirty(true);
    setMessage("");
    setError("");
  };
  const save = async (ids: string[]) => {
    const targets = localRows.filter((r) => ids.includes(r.id) && eligible(r));
    setError("");
    setMessage("");
    if (!targets.length) {
      setError("Selecciona al menos un estudiante habilitado.");
      return;
    }
    if (
      targets.some(
        (r) => gradeTotal(drafts[r.id] || draftFor(r), r.extra) === null,
      )
    ) {
      setError(
        "Completa las cuatro notas de las filas seleccionadas. Un cero es válido; un campo vacío está pendiente.",
      );
      return;
    }
    if (mode === "editar" && reason.trim().length < 5) {
      setError("Describe el motivo de la corrección (mínimo 5 caracteres).");
      return;
    }
    if (
      !(await confirmAction(
        `${mode === "registrar" ? "Registrar y publicar" : "Corregir y publicar"} ${targets.length} calificación(es)?`,
      ))
    )
      return;
    start(async () => {
      try {
        const result = await saveWorkbook(
          assignment,
          term,
          mode,
          targets.map((r) => ({
            id: r.id,
            version: r.version!,
            ...(drafts[r.id] || draftFor(r)),
          })),
          reason,
        );
        if (result.error) {
          setError(result.error);
          return;
        }
        const saved = new Set(targets.map((r) => r.id));
        const remaining = Object.fromEntries(
          Object.entries(drafts).filter(([id]) => !saved.has(id)),
        );
        const refreshed = await getWorkbook(assignment, term);
        if (refreshed.data) {
          setLocalRows((previous) =>
            refreshed.data!.rows.map((row) =>
              remaining[row.id]
                ? previous.find((old) => old.id === row.id) || row
                : row,
            ),
          );
        } else {
          setStale(true);
          setError(
            "Las notas se guardaron, pero no se pudo actualizar la vista. Recarga antes de continuar.",
          );
        }
        setDrafts(remaining);
        setSelected(selected.filter((id) => !saved.has(id)));
        onDirty(Object.keys(remaining).length > 0);
        setMessage(`${result.count} calificación(es) guardadas y publicadas.`);
      } catch {
        setError(
          "No se pudo confirmar el guardado. Conservamos tus entradas; recarga antes de reintentar para comprobar si se guardaron.",
        );
      }
    });
  };
  const reset = () => {
    setQ("");
    setState("");
    setSituation("");
    setMin("");
    setMax("");
    setPage(0);
  };
  const cells = (r: GradeRow) =>
    dimensions.map((d) => (
      <td key={d.key}>
        {eligible(r) ? (
          <input
            aria-label={`${d.label} de ${r.name}`}
            inputMode="decimal"
            type="number"
            min="0"
            max={d.max}
            step="0.01"
            value={(drafts[r.id] || draftFor(r))[d.key]}
            onChange={(e) => change(r, d.key, e.target.value)}
            disabled={pending}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                const inputs = Array.from(
                  e.currentTarget
                    .closest("table")
                    ?.querySelectorAll<HTMLInputElement>(
                      'input[type="number"]:not(:disabled)',
                    ) || [],
                );
                inputs[inputs.indexOf(e.currentTarget) + 4]?.focus();
              }
            }}
          />
        ) : (
          <span>{r[d.key] ?? "—"}</span>
        )}
      </td>
    ));
  return (
    <section className="academic-workbook">
      {data.locked && mode !== "consultar" && (
        <p className="academic-notice" role="status">
          Solo lectura: se necesita una asignación, curso y gestión activos, y
          un trimestre abierto con fechas configuradas.
        </p>
      )}
      <div className="academic-toolbar">
        <div className="academic-filter-row">
          <Filter
            label={data.editable ? "Buscar estudiante" : "Estudiante / hijo"}
          >
            <div className="academic-search">
              <Search size={17} />
              <input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(0);
                }}
                placeholder="Apellido, nombres, CI o RUDE"
              />
            </div>
          </Filter>
          <SelectFilter
            label="Publicación"
            value={state}
            onChange={(v) => {
              setState(v);
              setPage(0);
            }}
            options={options(localRows.map((r) => r.status))}
          />
          <SelectFilter
            label="Situación académica"
            value={situation}
            onChange={(v) => {
              setSituation(v);
              setPage(0);
            }}
            options={options(localRows.map((r) => r.situation))}
          />
          <Filter label="Nota mínima">
            <input
              type="number"
              min="0"
              max="100"
              value={min}
              onChange={(e) => {
                setMin(e.target.value);
                setPage(0);
              }}
            />
          </Filter>
          <Filter label="Nota máxima">
            <input
              type="number"
              min="0"
              max="100"
              value={max}
              onChange={(e) => {
                setMax(e.target.value);
                setPage(0);
              }}
            />
          </Filter>
          <button className="academic-clear" onClick={reset}>
            <RotateCcw size={16} /> Limpiar filtros
          </button>
        </div>
      </div>
      {data.editable && mode !== "consultar" && (
        <p className="academic-help mx-5">
          <Link
            className="crud-row-action"
            href={`/panel/calificaciones/registro/detalle?accion=${mode === "consultar" ? "editar" : mode}&asignacion=${assignment}&trimestre=${term}`}
          >
            Gestionar actividades y puntos extra
          </Link>
        </p>
      )}
      <div className="academic-summary">
        <span>
          <strong>{rows.length}</strong> estudiantes visibles
        </span>
        <span>
          <strong>
            {rows.filter((r) => r.status === "SIN REGISTRO").length}
          </strong>{" "}
          sin registro
        </span>
        {mode !== "consultar" && (
          <>
            <span>
              <strong>{selected.length}</strong> seleccionados
            </span>
            <span>
              <strong>{dirtyCount}</strong> filas con cambios
            </span>
          </>
        )}
      </div>
      <p className="academic-help">
        Orden: apellido paterno, materno y nombres. SER /10 + SABER /45 + HACER
        /40 + Autoevaluación /5. Total máximo: 100.{" "}
        {mode === "consultar"
          ? "Solo se muestran las calificaciones autorizadas para tu cuenta."
          : "Los puntos extra existentes se conservan. Las cuatro casillas guardan el cierre de cada dimensión sin borrar las actividades anteriores."}
      </p>
      {mode !== "consultar" && !readOnly && (
        <div className="academic-savebar">
          <label className="academic-check">
            <input
              type="checkbox"
              checked={
                visible.filter(eligible).length > 0 &&
                visible.filter(eligible).every((r) => selected.includes(r.id))
              }
              onChange={(e) => {
                const ids = visible.filter(eligible).map((r) => r.id);
                setSelected(
                  e.target.checked
                    ? Array.from(new Set([...selected, ...ids]))
                    : selected.filter((id) => !ids.includes(id)),
                );
              }}
            />{" "}
            Seleccionar página
          </label>
          <Button
            disabled={pending || !selected.length}
            onClick={() => save(selected)}
          >
            <Save size={17} />
            {pending
              ? "Guardando…"
              : `${mode === "registrar" ? "Registrar" : "Guardar cambios"} seleccionados (${selected.length})`}
          </Button>
          <span>Incluye seleccionados en otras páginas.</span>
        </div>
      )}
      {mode === "editar" && !readOnly && (
        <Filter label="Motivo de la corrección (queda en el historial)">
          <input
            value={reason}
            maxLength={500}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Ej.: corrección de la nota de evaluación final"
          />
        </Filter>
      )}
      {error && (
        <p className="academic-notice error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="academic-notice" role="status">
          {message}
        </p>
      )}
      {excel && (
        <p className="academic-help mx-5">
          Desliza la tabla horizontalmente para ver todas las columnas. Tab
          avanza a la siguiente casilla; Enter baja a la siguiente fila.
        </p>
      )}
      {excel ? (
        <div
          className="academic-table-scroll grade-grid"
          tabIndex={0}
          role="region"
          aria-label="Planilla de calificaciones"
        >
          <table className="academic-table">
            <thead>
              <tr>
                {!readOnly && <th>Elegir</th>}
                <th>N°</th>
                <th className="student-col">Paterno Materno Nombres</th>
                {dimensions.map((d) => (
                  <th key={d.key}>
                    {d.label}
                    <small>Máximo {d.max}</small>
                  </th>
                ))}
                <th>Extra</th>
                <th>Total /100</th>
                <th>Estado</th>
                {!readOnly && <th>Acción</th>}
              </tr>
            </thead>
            <tbody>
              {visible.map((r, i) => (
                <tr key={r.id} className={drafts[r.id] ? "edited" : ""}>
                  {!readOnly && (
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Seleccionar ${r.name}`}
                        checked={selected.includes(r.id)}
                        disabled={!eligible(r) || pending}
                        onChange={(e) =>
                          setSelected(
                            e.target.checked
                              ? [...selected, r.id]
                              : selected.filter((id) => id !== r.id),
                          )
                        }
                      />
                    </td>
                  )}
                  <td>{current * size + i + 1}</td>
                  <th scope="row" className="student-col">
                    {r.name}
                    <small>
                      {r.rude ? `RUDE ${r.rude}` : r.ci ? `CI ${r.ci}` : ""}
                    </small>
                  </th>
                  {cells(r)}
                  <td title={r.reason || ""}>{r.extra}</td>
                  <td className="grade-total">
                    <output aria-label={`Total de ${r.name}`}>
                      {total(r) ?? "—"}
                    </output>
                  </td>
                  <td>
                    <span className="academic-badge">{r.status}</span>
                    {drafts[r.id] && <small>Sin guardar</small>}
                  </td>
                  {!readOnly && (
                    <td>
                      {eligible(r) ? (
                        <button
                          className="crud-row-action"
                          disabled={pending}
                          onClick={() => save([r.id])}
                        >
                          {mode === "registrar" ? "Registrar" : "Guardar"}
                        </button>
                      ) : (
                        <small>
                          {mode === "registrar"
                            ? "Ya registrada · usa Editar"
                            : "Sin registro · usa Registrar"}
                        </small>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grade-card-list">
          {visible.map((r) => (
            <article className="grade-student-card" key={r.id}>
              <header>
                <div>
                  <h3>{r.name}</h3>
                  <p>
                    {r.ci ? `CI ${r.ci} · ` : ""}
                    {r.status}
                  </p>
                </div>
                <strong className="grade-total">
                  {total(r) ?? "—"}
                  <small>/100</small>
                </strong>
              </header>
              <div className="grade-card-fields">
                {dimensions.map((d) => (
                  <Filter label={`${d.label} /${d.max}`} key={d.key}>
                    <input
                      type="number"
                      min="0"
                      max={d.max}
                      step="0.01"
                      value={(drafts[r.id] || draftFor(r))[d.key]}
                      readOnly={!eligible(r)}
                      disabled={pending}
                      onChange={(e) => change(r, d.key, e.target.value)}
                    />
                  </Filter>
                ))}
              </div>
              <footer>
                <span>
                  Extra: {r.extra} ·{" "}
                  {r.source === "PLANILLA"
                    ? "Cierre por dimensiones"
                    : "Promedios de actividades"}
                </span>
                {eligible(r) && (
                  <Button disabled={pending} onClick={() => save([r.id])}>
                    <Check size={16} />
                    {mode === "registrar" ? "Registrar" : "Guardar cambios"}
                  </Button>
                )}
              </footer>
            </article>
          ))}
        </div>
      )}
      {!rows.length && (
        <p className="academic-empty">
          No hay estudiantes con estos filtros o matrículas vigentes en el
          trimestre.
        </p>
      )}
      <Pager
        page={current}
        pages={pages}
        total={rows.length}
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
