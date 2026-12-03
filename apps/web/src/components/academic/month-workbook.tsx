"use client";
import { useUnsavedChanges } from "@/lib/use-unsaved-changes";
import { useEffect, useState, useTransition } from "react";
import { SelectFilter } from "./filter-controls";
import { getMonth, saveMonth } from "@/app/panel/informes/planillas/actions";
import {
  school,
  ageOn,
  monthDates,
  isSchoolDay,
  activeOn,
  type MonthSheet,
  type SheetExport,
} from "@/lib/institutional-sheets";
import { normalized } from "@/lib/academic-workspace";
import { todayInLaPaz } from "@/lib/attendance-validation";
import { confirmAction } from "@/components/system-feedback";
import { SheetExports } from "./sheet-exports";
export function MonthWorkbook({
  courses,
  mode = "consultar",
  studentData = false,
}: {
  courses: { id: string; label: string }[];
  mode?: string;
  studentData?: boolean;
}) {
  const [course, setCourse] = useState(""),
    [month, setMonth] = useState(todayInLaPaz().slice(0, 7)),
    [result, setResult] = useState<{
      key: string;
      data?: MonthSheet;
      error?: string;
    } | null>(null),
    [draft, setDraft] = useState<Record<string, Record<string, string>>>({}),
    [q, setQ] = useState(""),
    [message, setMessage] = useState(""),
    [pending, start] = useTransition();
  const key = course + month;
  useEffect(() => {
    let cancelled = false;
    if (course && monthDates(month).length)
      getMonth(course, month)
        .then((r) => {
          if (!cancelled) setResult({ key, ...r });
        })
        .catch(() => {
          if (!cancelled)
            setResult({
              key,
              error:
                "No se pudo cargar el mes. Vuelve a seleccionar curso o mes.",
            });
        });
    return () => {
      cancelled = true;
    };
  }, [course, month, key]);
  useUnsavedChanges(Object.keys(draft).length > 0);
  const data = result?.key === key ? result.data : undefined;
  const dates = monthDates(month);
  const writable = data?.editable && mode !== "consultar" && !studentData;
  const mark = (id: string, date: string) =>
    draft[date]?.[id] ??
    data?.marks.find((m) => m.student === id && m.date === date)?.state ??
    "";
  const totals = (id: string) =>
    ["A", "F", "R", "L"].map(
      (s) => dates.filter((d) => mark(id, d) === s).length,
    );
  const rows =
    data?.rows.filter(
      (r) =>
        !q ||
        normalized(r.name + " " + r.ci + " " + r.rude).includes(normalized(q)),
    ) || [];
  const change = async (fn: () => void) => {
    if (
      Object.keys(draft).length &&
      !(await confirmAction(
        "Hay asistencias sin guardar. ¿Descartar los cambios y continuar?",
      ))
    )
      return;
    setDraft({});
    setMessage("");
    fn();
  };
  const save = async () => {
    if (!data) return;
    const days = Object.entries(draft);
    if (
      days.some(([date]) =>
        data.rows.some((r) => activeOn(r, date) && !mark(r.id, date)),
      )
    ) {
      setMessage(
        "Completa las marcas de todos los estudiantes de cada día modificado antes de publicar.",
      );
      return;
    }
    if (
      !(await confirmAction(
        `¿Guardar y publicar ${days.length} jornadas? Se conservarán los demás días del mes.`,
      ))
    )
      return;
    start(async () => {
      try {
        const r = await saveMonth(
          course,
          month,
          data.version,
          days.map(([date]) => ({
            date,
            marks: Object.fromEntries(
              data.rows
                .filter((r) => activeOn(r, date))
                .map((r) => [r.id, mark(r.id, date)]),
            ),
          })),
        );
        if (r.error) setMessage(r.error);
        else {
          const next = await getMonth(course, month);
          setResult({ key, ...next });
          setDraft({});
          setMessage(`${r.count} jornadas publicadas.`);
        }
      } catch {
        setMessage("No se pudo guardar. Tus marcas se conservan.");
      }
    });
  };
  const headers = studentData
    ? [
        "N°",
        "Apellidos y nombres",
        "Género",
        "CI",
        "RUDE",
        "Nacimiento",
        "Edad",
        "PP.FF. / Tutor",
        "Parentesco",
        "Teléfono",
        "Dirección",
      ]
    : [
        "N°",
        "Apellidos y nombres",
        ...dates.map((d) => d.slice(-2)),
        "A",
        "F",
        "R",
        "L",
        "Días registrados",
      ];
  const sheet: SheetExport = {
    title: studentData
      ? "REGISTRO DE ESTUDIANTES CON DATOS"
      : `REGISTRO DE ASISTENCIA · ${month}`,
    meta: [
      ["Unidad educativa", school.name],
      ["Distrito", school.district],
      ["Nivel", school.level],
      ["Curso", data ? `${data.course.grado_id}° ${data.course.paralelo}` : ""],
      ["Gestión", String(data?.course.anio || "")],
      ["Maestro/a", data?.course.teachers || "Sin asignación"],
      ["Turno", school.shift],
    ],
    groups: studentData
      ? undefined
      : [
          { label: "Estudiantes", span: 2 },
          { label: month, span: dates.length },
          { label: "Totales", span: 5 },
        ],
    headers,
    rows: rows.map((r, i) =>
      studentData
        ? [
            i + 1,
            r.name,
            r.gender,
            r.ci,
            r.rude,
            r.birth,
            r.birth ? ageOn(r.birth, todayInLaPaz()) : "",
            r.tutors?.map((t) => t.name).join(" / ") || "",
            r.tutors?.map((t) => t.relation).join(" / ") || "",
            r.tutors
              ?.map((t) => t.phone)
              .filter(Boolean)
              .join(" / ") || r.phone,
            r.address,
          ]
        : [
            i + 1,
            r.name,
            ...dates.map((d) => mark(r.id, d)),
            ...totals(r.id),
            totals(r.id).reduce((s, n) => s + n, 0),
          ],
    ),
  };
  return (
    <section className="institutional-sheet">
      <div className="academic-toolbar">
        <div className="academic-filter-row">
          <SelectFilter
            label="Curso y gestión"
            value={course}
            onChange={(v) => change(() => setCourse(v))}
            empty="Selecciona un curso"
            options={courses.map((c) => ({ id: c.id, label: c.label }))}
          />
          <label>
            Mes
            <input
              type="month"
              value={month}
              onChange={(e) => {
                if (e.target.value) change(() => setMonth(e.target.value));
              }}
            />
          </label>
          <label>
            Buscar estudiante
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Apellidos, nombres, CI o RUDE"
            />
          </label>
        </div>
      </div>
      {!course ? (
        <p className="academic-empty">
          Selecciona un curso y mes para abrir la planilla.
        </p>
      ) : result?.key !== key ? (
        <p role="status" className="academic-empty">
          Cargando el registro mensual…
        </p>
      ) : result.error ? (
        <p role="alert" className="operation-feedback">
          {result.error}
        </p>
      ) : (
        data && (
          <>
            <div className="sheet-heading">
              <h2>{sheet.title}</h2>
              <div className="sheet-meta">
                {sheet.meta.map(([a, b]) => (
                  <span key={a}>
                    {a}: {b}
                  </span>
                ))}
              </div>
            </div>
            <SheetExports sheet={sheet} />
            {!studentData && (
              <p className="sheet-tools">
                A: Asistencia · F: Falta · R: Retraso · L: Licencia. Los fines
                de semana y fechas fuera de la matrícula no se registran. Una
                celda vacía significa sin registro.
              </p>
            )}
            <div className="sheet-scroll">
              <table className="institutional-grid attendance-month">
                <thead>
                  {sheet.groups && (
                    <tr>
                      {sheet.groups.map((g) => (
                        <th key={g.label} colSpan={g.span}>
                          {g.label}
                        </th>
                      ))}
                    </tr>
                  )}
                  <tr>
                    {headers.map((h, i) => (
                      <th key={i}>
                        {h}
                        {writable &&
                          i >= 2 &&
                          i < dates.length + 2 &&
                          isSchoolDay(dates[i - 2]) &&
                          dates[i - 2] <= todayInLaPaz() &&
                          (mode === "editar" ||
                            !data.days.some(
                              (d) => d.fecha === dates[i - 2],
                            )) && (
                            <button
                              type="button"
                              className="mark-all"
                              title="Marcar presentes a todos este día"
                              onClick={() =>
                                setDraft({
                                  ...draft,
                                  [dates[i - 2]]: Object.fromEntries(
                                    data.rows
                                      .filter((r) => activeOn(r, dates[i - 2]))
                                      .map((r) => [r.id, "A"]),
                                  ),
                                })
                              }
                            >
                              A
                            </button>
                          )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={r.id}>
                      {studentData ? (
                        sheet.rows[i].map((c, j) => <td key={j}>{c ?? "—"}</td>)
                      ) : (
                        <>
                          <td>{i + 1}</td>
                          <th className="sheet-name">
                            {r.name}
                            <small>{r.rude || r.ci}</small>
                          </th>
                          {dates.map((date) => {
                            const enabled =
                              writable &&
                              isSchoolDay(date) &&
                              activeOn(r, date) &&
                              date <= todayInLaPaz() &&
                              (mode === "editar" ||
                                !data.days.some((d) => d.fecha === date));
                            return (
                              <td
                                key={date}
                                className={
                                  !isSchoolDay(date) ? "sheet-weekend" : ""
                                }
                              >
                                {enabled ? (
                                  <button
                                    disabled={pending}
                                    type="button"
                                    className={`attendance-mark mark-${mark(r.id, date)}`}
                                    aria-label={`${r.name} · ${date}: ${mark(r.id, date) || "sin registro"}`}
                                    title="Clic: A → F → R → L. También puedes escribir A, F, R o L."
                                    onClick={() => {
                                      const state = ["A", "F", "R", "L"][
                                        (["A", "F", "R", "L"].indexOf(
                                          mark(r.id, date),
                                        ) +
                                          1) %
                                          4
                                      ];
                                      setDraft({
                                        ...draft,
                                        [date]: {
                                          ...draft[date],
                                          [r.id]: state,
                                        },
                                      });
                                    }}
                                    onKeyDown={(e) => {
                                      const state = e.key.toUpperCase();
                                      if (
                                        ["A", "F", "R", "L"].includes(state)
                                      ) {
                                        e.preventDefault();
                                        setDraft({
                                          ...draft,
                                          [date]: {
                                            ...draft[date],
                                            [r.id]: state,
                                          },
                                        });
                                      }
                                    }}
                                  >
                                    {mark(r.id, date) || "·"}
                                  </button>
                                ) : (
                                  mark(r.id, date) || "—"
                                )}
                              </td>
                            );
                          })}
                          {totals(r.id).map((n, j) => (
                            <td className="sheet-calculated" key={j}>
                              {n}
                            </td>
                          ))}
                          <td>{totals(r.id).reduce((s, n) => s + n, 0)}</td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {writable && (
              <div className="sheet-tools">
                <button
                  type="button"
                  className="operation-submit"
                  disabled={pending || !Object.keys(draft).length}
                  onClick={save}
                >
                  {pending
                    ? "Guardando…"
                    : "Guardar y publicar días modificados"}
                </button>
                <p>
                  Registrar conserva los días existentes; utiliza Editar para
                  corregirlos.
                </p>
              </div>
            )}
          </>
        )
      )}
      {message && (
        <p role="status" className="operation-feedback">
          {message}
        </p>
      )}
    </section>
  );
}
