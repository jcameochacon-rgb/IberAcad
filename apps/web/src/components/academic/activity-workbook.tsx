"use client";
import { useState, useTransition } from "react";
import type {
  Workbook,
  GradeRow,
  GradeAssignment,
  GradeContext,
} from "@/lib/academic-workspace";
import { normalized } from "@/lib/academic-workspace";
import { SelectFilter } from "./filter-controls";
import { confirmAction } from "@/components/system-feedback";
import {
  addColumn,
  saveActivities,
} from "@/app/panel/informes/planillas/actions";
import { getWorkbook } from "@/app/panel/calificaciones/planilla-actions";
import { SheetExports } from "./sheet-exports";
import {
  school,
  subjectField,
  type SheetExport,
} from "@/lib/institutional-sheets";
type Draft = {
  notes: Record<string, string>;
  auto: string;
  extra: string;
  reason: string;
};
const dims = [
  { key: "SER", max: 10 },
  { key: "SABER", max: 45 },
  { key: "HACER", max: 40 },
] as const;
export function ActivityWorkbook({
  initial,
  assignment,
  term,
  mode,
  onDirty,
}: {
  initial: Workbook;
  assignment: GradeAssignment;
  term: GradeContext["terms"][number];
  mode: string;
  role: string;
  onDirty: (v: boolean) => void;
}) {
  const [data, setData] = useState(initial),
    [draft, setDraft] = useState<Record<string, Draft>>({}),
    [selected, setSelected] = useState<string[]>([]),
    [q, setQ] = useState(""),
    [status, setStatus] = useState(""),
    [situation, setSituation] = useState(""),
    [min, setMin] = useState(""),
    [max, setMax] = useState(""),
    [message, setMessage] = useState(""),
    [reason, setReason] = useState(""),
    [dim, setDim] = useState("SER"),
    [column, setColumn] = useState("");
  const [pending, start] = useTransition();
  const criteria = data.criteria || [];
  const writable = mode !== "consultar" && data.editable && !data.locked;
  const values = (r: GradeRow): Draft =>
    draft[r.id] || {
      notes: Object.fromEntries(
        criteria.map((k) => [
          k.id,
          String(r.notes?.find((n) => n.criterio_id === k.id)?.puntaje ?? ""),
        ]),
      ),
      auto: String(r.auto ?? ""),
      extra: String(r.extra),
      reason: r.reason || "",
    };
  const calc = (r: GradeRow) => {
    if (!draft[r.id] && r.source === "PLANILLA") {
      const averages = [r.ser, r.saber, r.hacer];
      return {
        averages,
        subtotal: averages.some((n) => n === null)
          ? null
          : averages.reduce<number>((s, n) => s + (n ?? 0), 0),
        total: r.total,
      };
    }
    const v = values(r);
    const averages = dims.map((d) => {
      const ks = criteria.filter((k) => k.dimension === d.key);
      return !ks.length ||
        ks.some((k) => v.notes[k.id] === "" || v.notes[k.id] === undefined)
        ? null
        : Math.round(
            ks.reduce((s, k) => s + Number(v.notes[k.id]), 0) / ks.length,
          );
    });
    const subtotal = averages.some((x) => x === null)
      ? null
      : averages.reduce<number>((s, n) => s + (n ?? 0), 0);
    const total =
      subtotal === null || v.auto === ""
        ? null
        : Math.min(
            100,
            Math.round(subtotal + Number(v.auto) + Number(v.extra)),
          );
    return { averages, subtotal, total };
  };
  const allowed = (r: GradeRow) =>
    writable && (mode === "registrar" ? r.status !== "PUBLICADO" : !!r.gradeId);
  const patch = (r: GradeRow, change: Partial<Draft>) => {
    setDraft({ ...draft, [r.id]: { ...values(r), ...change } });
    setSelected((s) => (s.includes(r.id) ? s : [...s, r.id]));
    onDirty(true);
  };
  const rows = data.rows.filter((r) => {
    const n = calc(r).total ?? r.total;
    return (
      (!q ||
        normalized(r.name + " " + r.ci + " " + r.rude).includes(
          normalized(q),
        )) &&
      (!status || r.status === status) &&
      (!situation ||
        (n === null ? "PENDIENTE" : n >= 51 ? "APROBADO" : "REPROBADO") ===
          situation) &&
      (min === "" || (n !== null && n >= Number(min))) &&
      (max === "" || (n !== null && n <= Number(max)))
    );
  });
  const refresh = async () => {
    const result = await getWorkbook(assignment.id, term.id);
    if (result.error) throw Error(result.error);
    if (result.data) setData(result.data);
    setDraft({});
    setSelected([]);
    onDirty(false);
  };
  const save = async () => {
    const targets = data.rows.filter(
      (r) => selected.includes(r.id) && allowed(r),
    );
    if (!targets.length) {
      setMessage("Selecciona al menos una fila.");
      return;
    }
    if (mode === "editar" && reason.trim().length < 5) {
      setMessage("Escribe el motivo de la corrección.");
      return;
    }
    if (
      targets.some((r) => {
        const v = values(r);
        return (
          calc(r).total === null ||
          criteria.some(
            (k) =>
              !Number.isFinite(Number(v.notes[k.id])) ||
              Number(v.notes[k.id]) < 0 ||
              Number(v.notes[k.id]) > k.puntaje_maximo,
          ) ||
          Number(v.auto) < 0 ||
          Number(v.auto) > 5 ||
          !Number.isFinite(Number(v.auto)) ||
          !Number.isFinite(Number(v.extra)) ||
          Number(v.extra) < 0 ||
          Number(v.extra) > 100 ||
          (Number(v.extra) > 0 && v.reason.trim() === "")
        );
      })
    ) {
      setMessage(
        "Completa las actividades, autoevaluación y motivo de puntos extra dentro de los rangos. El vacío no equivale a cero.",
      );
      return;
    }
    if (
      !(await confirmAction(
        `¿Guardar y publicar las calificaciones de ${targets.length} estudiantes?`,
      ))
    )
      return;
    start(async () => {
      try {
        const result = await saveActivities(
          assignment.id,
          term.id,
          mode,
          targets.map((r) => {
            const v = values(r);
            return {
              id: r.id,
              version: r.version,
              notes: criteria.map((k) => ({
                criterio_id: k.id,
                puntaje: Number(v.notes[k.id]),
              })),
              auto: Number(v.auto),
              extra: Number(v.extra),
              reason: v.reason,
            };
          }),
          reason,
        );
        if (result.error) {
          setMessage(result.error);
          return;
        }
        await refresh();
        setMessage(`${result.count} calificaciones guardadas y publicadas.`);
      } catch {
        setMessage(
          "No se pudo guardar. Tus cambios se conservan; vuelve a intentarlo.",
        );
      }
    });
  };
  const groups = [
    { label: "Estudiantes", span: 2 },
    ...dims.map((d) => ({
      label: `${d.key} /${d.max}`,
      span: criteria.filter((k) => k.dimension === d.key).length + 1,
    })),
    { label: "Resultados", span: 6 },
  ];
  const headers = [
    "N°",
    "Apellidos y nombres",
    ...dims.flatMap((d) => [
      ...criteria.filter((k) => k.dimension === d.key).map((k) => k.nombre),
      "Promedio " + d.key,
    ]),
    "Total /95",
    "Autoevaluación /5",
    "Trimestral",
    "Puntos extra",
    "Final /100",
    "Situación",
  ];
  const exportData: SheetExport = {
    title: "REGISTRO DE CALIFICACIONES DE UNA MATERIA",
    meta: [
      ["Unidad educativa", school.name],
      ["Distrito", school.district],
      ["Nivel", school.level],
      ["Curso", `${assignment.level}° ${assignment.parallel}`],
      ["Campo", subjectField(assignment.subject)],
      ["Área", assignment.subject],
      ["Maestro/a", assignment.teacherName || "Docente asignado"],
      ["Gestión", term.fecha_inicio?.slice(0, 4) || ""],
      ["Trimestre", String(term.numero)],
      ["Turno", school.shift],
    ],
    groups,
    headers,
    rows: rows.map((r, i) => {
      const c = calc(r),
        v = values(r);
      return [
        i + 1,
        r.name,
        ...dims.flatMap((d, j) => [
          ...criteria
            .filter((k) => k.dimension === d.key)
            .map((k) => v.notes[k.id] ?? ""),
          c.averages[j],
        ]),
        c.subtotal,
        v.auto,
        c.subtotal === null || v.auto === ""
          ? null
          : c.subtotal + Number(v.auto),
        v.extra,
        c.total ?? r.total,
        (c.total ?? r.total) === null
          ? "PENDIENTE"
          : (c.total ?? r.total)! >= 51
            ? "APROBADO"
            : "REPROBADO",
      ];
    }),
  };
  return (
    <section className="institutional-sheet">
      <div className="sheet-heading">
        <p>
          {school.name} · {school.district}
        </p>
        <h2>Registro de evaluación · Trimestre {term.numero}</h2>
        <div className="sheet-meta">
          <span>{school.level}</span>
          <span>
            {assignment.level}° · Paralelo {assignment.parallel}
          </span>
          <span>Campo: {subjectField(assignment.subject)}</span>
          <span>Área: {assignment.subject}</span>
          <span>Gestión: {term.fecha_inicio?.slice(0, 4)}</span>
          <span>Maestro/a: {assignment.teacherName || "Docente asignado"}</span>
          <span>Turno: Tarde · 14:00–18:05</span>
        </div>
      </div>
      <div className="academic-toolbar">
        <div className="academic-filter-row">
          <label>
            Buscar estudiante
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Apellidos, nombres, CI o RUDE"
            />
          </label>
          <SelectFilter
            label="Publicación"
            value={status}
            onChange={setStatus}
            options={["PUBLICADO", "BORRADOR", "SIN REGISTRO"].map((id) => ({
              id,
              label: id,
            }))}
          />
          <SelectFilter
            label="Situación"
            value={situation}
            onChange={setSituation}
            options={["APROBADO", "REPROBADO", "PENDIENTE"].map((id) => ({
              id,
              label: id,
            }))}
          />
          <label>
            Nota mínima
            <input
              type="number"
              min="0"
              max="100"
              value={min}
              onChange={(e) => setMin(e.target.value)}
            />
          </label>
          <label>
            Nota máxima
            <input
              type="number"
              min="0"
              max="100"
              value={max}
              onChange={(e) => setMax(e.target.value)}
            />
          </label>
          <button
            type="button"
            onClick={() => {
              setQ("");
              setStatus("");
              setSituation("");
              setMin("");
              setMax("");
            }}
          >
            Limpiar filtros
          </button>
        </div>
      </div>
      <SheetExports sheet={exportData} />
      {data.locked && (
        <p role="status" className="operation-feedback">
          Carga de notas cerrada por estado, fechas o vigencia académica. Se
          conservan las consultas.
        </p>
      )}
      {writable && (
        <details className="sheet-tools">
          <summary>Añadir una columna de actividad</summary>
          <p>
            Las columnas pertenecen a esta materia y trimestre. Al añadir una
            actividad, sus notas publicadas pasan a borrador hasta completar y
            publicar nuevamente.
          </p>
          <div className="academic-filter-row">
            <SelectFilter
              label="Dimensión"
              empty="Selecciona"
              value={dim}
              onChange={setDim}
              options={dims.map((d) => ({ id: d.key, label: d.key }))}
            />
            <label>
              Nombre de la actividad
              <input
                value={column}
                maxLength={120}
                onChange={(e) => setColumn(e.target.value)}
                placeholder="Ej. Identifica las vocales"
              />
            </label>
            <button
              type="button"
              disabled={pending || !column.trim() || !dim}
              onClick={async () => {
                if (Object.keys(draft).length) {
                  setMessage("Guarda tus cambios antes de añadir una columna.");
                  return;
                }
                if (
                  !(await confirmAction(
                    "¿Añadir la actividad? Las notas de esta materia y trimestre pasarán a borrador para completar la nueva columna.",
                  ))
                )
                  return;
                start(async () => {
                  const r = await addColumn(
                    assignment.id,
                    term.id,
                    dim,
                    column,
                  );
                  if (r.error) setMessage(r.error);
                  else {
                    await refresh();
                    setColumn("");
                    setMessage(
                      "Columna añadida. Completa las notas pendientes.",
                    );
                  }
                });
              }}
            >
              Añadir columna
            </button>
          </div>
        </details>
      )}
      {!criteria.length && (
        <p className="operation-feedback">
          Todavía no hay actividades. Añade columnas en SER, SABER y HACER para
          trabajar con el registro detallado. Las notas previamente publicadas
          se conservan.
        </p>
      )}
      <div className="sheet-scroll">
        <table className="institutional-grid">
          <thead>
            <tr>
              {writable && <th rowSpan={2}>Elegir</th>}
              {groups.map((g, i) => (
                <th colSpan={g.span} key={i}>
                  {g.label}
                </th>
              ))}
            </tr>
            <tr>
              {headers.map((h, i) => (
                <th key={i}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const v = values(r),
                c = calc(r),
                enabled = allowed(r);
              return (
                <tr key={r.id}>
                  {writable && (
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Seleccionar ${r.name}`}
                        disabled={!enabled || pending}
                        checked={selected.includes(r.id)}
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
                  <td>{i + 1}</td>
                  <th className="sheet-name">
                    {r.name}
                    <small>
                      {r.rude || r.ci || "Sin documento"} · {r.status}
                    </small>
                    {r.source === "PLANILLA" && (
                      <small>
                        Cierre por dimensiones: {r.total ?? "Pendiente"}
                      </small>
                    )}
                  </th>
                  {dims.map((d, j) => (
                    <CellGroup key={d.key}>
                      {criteria
                        .filter((k) => k.dimension === d.key)
                        .map((k) => (
                          <td key={k.id}>
                            {enabled ? (
                              <input
                                aria-label={`${r.name} · ${k.nombre}`}
                                type="number"
                                min={0}
                                max={k.puntaje_maximo}
                                step="0.01"
                                value={v.notes[k.id] ?? ""}
                                disabled={pending}
                                onChange={(e) =>
                                  patch(r, {
                                    notes: {
                                      ...v.notes,
                                      [k.id]: e.target.value,
                                    },
                                  })
                                }
                              />
                            ) : (
                              v.notes[k.id] || "—"
                            )}
                          </td>
                        ))}
                      <td className="sheet-calculated">
                        {c.averages[j] ?? "—"}
                      </td>
                    </CellGroup>
                  ))}
                  <td className="sheet-calculated">{c.subtotal ?? "—"}</td>
                  <td>
                    {enabled ? (
                      <input
                        aria-label={`${r.name} · Autoevaluación`}
                        type="number"
                        min={0}
                        max={5}
                        step="0.01"
                        value={v.auto}
                        disabled={pending}
                        onChange={(e) => patch(r, { auto: e.target.value })}
                      />
                    ) : (
                      v.auto || "—"
                    )}
                  </td>
                  <td>
                    {c.subtotal === null || v.auto === ""
                      ? "—"
                      : c.subtotal + Number(v.auto)}
                  </td>
                  <td>
                    {enabled ? (
                      <>
                        <input
                          aria-label={`${r.name} · Puntos extra`}
                          type="number"
                          min={0}
                          max={100}
                          step="0.01"
                          value={v.extra}
                          disabled={pending}
                          onChange={(e) => patch(r, { extra: e.target.value })}
                        />
                        {Number(v.extra) > 0 && (
                          <input
                            aria-label={`${r.name} · Motivo extra`}
                            value={v.reason}
                            disabled={pending}
                            onChange={(e) =>
                              patch(r, { reason: e.target.value })
                            }
                            placeholder="Motivo"
                          />
                        )}
                      </>
                    ) : (
                      v.extra
                    )}
                  </td>
                  <td className="sheet-final">{c.total ?? r.total ?? "—"}</td>
                  <td>
                    {(c.total ?? r.total) === null
                      ? "PENDIENTE"
                      : (c.total ?? r.total)! >= 51
                        ? "APROBADO"
                        : "REPROBADO"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {writable && (
        <div className="sheet-tools">
          {mode === "editar" && (
            <label>
              Motivo de la corrección
              <input
                value={reason}
                minLength={5}
                maxLength={500}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
          )}
          <button
            type="button"
            onClick={() => setSelected(rows.filter(allowed).map((r) => r.id))}
          >
            Seleccionar filas visibles
          </button>
          <button
            type="button"
            className="operation-submit"
            disabled={pending || !selected.length}
            onClick={save}
          >
            {pending
              ? "Guardando…"
              : `${mode === "editar" ? "Actualizar" : "Registrar"} y publicar (${selected.length})`}
          </button>
        </div>
      )}

      {message && (
        <p role="status" className="operation-feedback">
          {message}
        </p>
      )}
    </section>
  );
}
function CellGroup({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
