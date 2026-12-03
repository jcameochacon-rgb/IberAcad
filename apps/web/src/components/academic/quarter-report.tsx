"use client";
import { useEffect, useState, useTransition } from "react";
import type { GradeContext } from "@/lib/academic-workspace";
import { SelectFilter } from "./filter-controls";
import {
  getQuarter,
  saveFollowup,
} from "@/app/panel/informes/planillas/actions";
import { GradePlanExports } from "./grade-plan-exports";
import { buildGradePlan } from "@/lib/grade-report-layout";
import { SheetExports } from "./sheet-exports";
import { school, type SheetExport } from "@/lib/institutional-sheets";
import { todayInLaPaz } from "@/lib/attendance-validation";
type Result = Awaited<ReturnType<typeof getQuarter>>;
export function QuarterReport({
  context,
  role,
  initialTab = "resumen",
}: {
  context: GradeContext;
  role: string;
  initialTab?: string;
}) {
  const [assignment, setAssignment] = useState(""),
    [term, setTerm] = useState(""),
    [tab, setTab] = useState(initialTab),
    [result, setResult] = useState<Result>(),
    [revision, setRevision] = useState(0),
    [message, setMessage] = useState(""),
    [pending, start] = useTransition();
  const [kind, setKind] = useState("tema"),
    [title, setTitle] = useState(""),
    [description, setDescription] = useState(""),
    [date, setDate] = useState(todayInLaPaz()),
    [state, setState] = useState("PLANIFICADO"),
    [student, setStudent] = useState(""),
    [visible, setVisible] = useState(false);
  const a = context.assignments.find((a) => a.id === assignment),
    t = context.terms.find((t) => t.id === term);
  const key = assignment + term + revision;
  const [loadedKey, setLoadedKey] = useState("");
  useEffect(() => {
    let cancel = false;
    if (assignment && term)
      getQuarter(assignment, term)
        .then((r) => {
          if (!cancel) {
            setResult(r);
            setLoadedKey(key);
          }
        })
        .catch(() => {
          if (!cancel) {
            setResult({ error: "No se pudo cargar el informe." });
            setLoadedKey(key);
          }
        });
    return () => {
      cancel = true;
    };
  }, [assignment, term, key]);
  const data = loadedKey === key ? result?.data : undefined;
  const published =
      data?.grades.rows.filter(
        (r) => r.status === "PUBLICADO" && r.total !== null,
      ) || [],
    approved = published.filter((r) => r.total! >= 51).length,
    failed = published.length - approved,
    topics = data?.topics || [],
    obs = data?.observations || [];
  const meta: [string, string][] = [
    ["Unidad educativa", school.name],
    ["Distrito", school.district],
    ["Nivel", school.level],
    ["Curso", a ? `${a.level}° ${a.parallel}` : ""],
    ["Materia", a?.subject || ""],
    ["Docente", a?.teacherName || "Docente asignado"],
    [
      "Gestión",
      String(context.years.find((y) => y.id === a?.year)?.anio || ""),
    ],
    ["Trimestre", String(t?.numero || "")],
  ];
  const sheet: SheetExport = {
    title:
      tab === "temas"
        ? "AVANCE CURRICULAR TRIMESTRAL"
        : tab === "observaciones"
          ? "DIFICULTADES Y LOGROS DEL TRIMESTRE"
          : "INFORME ESTADÍSTICO TRIMESTRAL",
    meta,
    headers:
      tab === "temas"
        ? ["N°", "Tema", "Descripción", "Estado", "Fecha"]
        : tab === "observaciones"
          ? [
              "N°",
              "Estudiante",
              "Tipo",
              "Descripción",
              "Fecha",
              "Visible a la familia",
            ]
          : ["N°", "Indicador", "Cantidad", "Referencia"],
    rows:
      tab === "temas"
        ? topics.map((x, i) => [
            i + 1,
            x.tema,
            x.descripcion,
            x.estado,
            x.fecha,
          ])
        : tab === "observaciones"
          ? obs.map((x, i) => [
              i + 1,
              data?.grades.rows.find((r) => r.id === x.matricula_id)?.name ||
                "Estudiante autorizado",
              x.tipo,
              x.descripcion,
              x.fecha,
              x.visible_familia ? "Sí" : "No",
            ])
          : [
              [
                1,
                "Estudiantes visibles",
                data?.grades.rows.length || 0,
                "Curso y trimestre seleccionado",
              ],
              [2, "Aprobados", approved, "Nota publicada de 51 a 100"],
              [3, "Reprobados", failed, "Nota publicada de 0 a 50"],
              [
                4,
                "Sin nota publicada",
                (data?.grades.rows.length || 0) - published.length,
                "No se consideran reprobados",
              ],
              [
                5,
                "Temas planificados",
                topics.filter((x) => x.estado === "PLANIFICADO").length,
                "Avance curricular",
              ],
              [
                6,
                "Temas en progreso",
                topics.filter((x) => x.estado === "EN_PROGRESO").length,
                "Avance curricular",
              ],
              [
                7,
                "Temas completados",
                topics.filter((x) => x.estado === "COMPLETADO").length,
                "Avance curricular",
              ],
              [
                8,
                "Avance de temas (%)",
                topics.length
                  ? Math.round(
                      (100 *
                        topics.filter((x) => x.estado === "COMPLETADO")
                          .length) /
                        topics.length,
                    )
                  : null,
                "Completados / total de temas",
              ],
              [
                9,
                "Estudiantes con dificultades de aprendizaje",
                new Set(
                  obs
                    .filter((x) =>
                      ["DIFICULTAD", "APRENDIZAJE"].includes(x.tipo),
                    )
                    .map((x) => x.matricula_id),
                ).size,
                "Solo observaciones autorizadas",
              ],
              [
                10,
                "Logros registrados",
                obs.filter((x) => x.tipo === "LOGRO").length,
                "Observaciones del trimestre",
              ],
            ],
  };
  return (
    <section className="institutional-sheet">
      <div className="academic-toolbar">
        <div className="academic-filter-row">
          <SelectFilter
            label="Curso, materia y docente"
            value={assignment}
            empty="Selecciona una asignación"
            options={context.assignments.map((a) => ({
              id: a.id,
              label: `${context.years.find((y) => y.id === a.year)?.anio} · ${a.level}° ${a.parallel} · ${a.subject}${a.teacherName ? " · " + a.teacherName : ""}`,
            }))}
            onChange={(v) => {
              setAssignment(v);
              setTerm("");
            }}
          />
          <SelectFilter
            label="Trimestre"
            value={term}
            onChange={setTerm}
            empty="Selecciona un trimestre"
            options={context.terms
              .filter((t) => t.gestion_id === a?.year)
              .map((t) => ({ id: t.id, label: `Trimestre ${t.numero}` }))}
          />
          <SelectFilter
            label="Contenido del informe"
            value={tab}
            onChange={setTab}
            empty="Selecciona contenido"
            options={[
              { id: "planilla", label: "Registro de calificaciones por materia" },
              { id: "resumen", label: "Estadísticas" },
              { id: "temas", label: "Avance de temas" },
              { id: "observaciones", label: "Dificultades y logros" },
            ]}
          />
        </div>
      </div>
      {!assignment || !term ? (
        <p className="academic-empty">Selecciona curso, materia y trimestre.</p>
      ) : loadedKey !== key ? (
        <p className="academic-empty" role="status">
          Preparando el informe…
        </p>
      ) : result?.error ? (
        <p role="alert" className="operation-feedback">
          {result.error}
        </p>
      ) : (
        data && (
          tab === "planilla" && a && t ? <GradePlanExports plan={{...buildGradePlan(data.grades,a,t,meta.find(([k]) => k === "Gestión")?.[1] || ""),branding:{title:"REGISTRO DE CALIFICACIONES DE UNA MATERIA",meta}}}/> : <>
            <div className="sheet-heading">
              <h2>{sheet.title}</h2>
              <div className="sheet-meta">
                {meta.map(([k, v]) => (
                  <span key={k}>
                    {k}: {v}
                  </span>
                ))}
              </div>
            </div>
            <p className="sheet-tools">
              Las estadísticas usan notas publicadas. Las dificultades y logros
              contienen únicamente registros autorizados para tu cuenta.
            </p>
            <SheetExports sheet={sheet} />
            <div className="sheet-scroll">
              <table className="institutional-grid">
                <thead>
                  <tr>
                    {sheet.headers.map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sheet.rows.map((r, i) => (
                    <tr key={i}>
                      {r.map((v, j) => (
                        <td key={j}>{v ?? "Sin datos"}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              {!sheet.rows.length && (
                <p className="academic-empty">
                  No hay registros para este trimestre.
                </p>
              )}
            </div>
            {["DIRECTOR", "SECRETARIA", "DOCENTE"].includes(role) &&
              a?.editable &&
              !data.grades.locked && (
                <details className="sheet-tools">
                  <summary>Registrar avance, dificultad o logro</summary>
                  <form
                    className="academic-filter-row"
                    onSubmit={(e) => {
                      e.preventDefault();
                      start(async () => {
                        try {
                          const r = await saveFollowup(assignment, term, {
                            kind,
                            title,
                            description,
                            date,
                            state,
                            student,
                            visible,
                          });
                          if (r.error) setMessage(r.error);
                          else {
                            setMessage("Seguimiento registrado.");
                            setDescription("");
                            setTitle("");
                            setRevision((v) => v + 1);
                          }
                        } catch {
                          setMessage("No se pudo guardar el seguimiento.");
                        }
                      });
                    }}
                  >
                    <SelectFilter
                      label="Registro"
                      value={kind}
                      onChange={(v) => {
                        setKind(v);
                        setState(v === "tema" ? "PLANIFICADO" : "DIFICULTAD");
                      }}
                      empty="Selecciona"
                      options={[
                        { id: "tema", label: "Avance de tema" },
                        {
                          id: "observacion",
                          label: "Observación de estudiante",
                        },
                      ]}
                    />
                    {kind === "tema" ? (
                      <label>
                        Tema
                        <input
                          required
                          maxLength={200}
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                        />
                      </label>
                    ) : (
                      <SelectFilter
                        label="Estudiante"
                        value={student}
                        onChange={setStudent}
                        empty="Selecciona estudiante"
                        options={data.grades.rows.map((r) => ({
                          id: r.id,
                          label: r.name,
                        }))}
                      />
                    )}
                    <SelectFilter
                      label={
                        kind === "tema"
                          ? "Estado del tema"
                          : "Tipo de observación"
                      }
                      value={state}
                      onChange={setState}
                      empty="Selecciona"
                      options={(kind === "tema"
                        ? ["PLANIFICADO", "EN_PROGRESO", "COMPLETADO"]
                        : [
                            "DIFICULTAD",
                            "LOGRO",
                            "APRENDIZAJE",
                            "CONDUCTA",
                            "OTRO",
                          ]
                      ).map((id) => ({ id, label: id.replaceAll("_", " ") }))}
                    />
                    <label>
                      Fecha
                      <input
                        required
                        type="date"
                        min={t?.fecha_inicio || undefined}
                        max={t?.fecha_fin || undefined}
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                      />
                    </label>
                    <label>
                      Descripción
                      <textarea
                        required
                        maxLength={2000}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                      />
                    </label>
                    {kind === "observacion" && (
                      <label>
                        <input
                          type="checkbox"
                          checked={visible}
                          onChange={(e) => setVisible(e.target.checked)}
                        />{" "}
                        Visible a la familia
                      </label>
                    )}
                    <button
                      className="operation-submit"
                      disabled={pending}
                      type="submit"
                    >
                      {pending ? "Guardando…" : "Guardar seguimiento"}
                    </button>
                  </form>
                </details>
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
