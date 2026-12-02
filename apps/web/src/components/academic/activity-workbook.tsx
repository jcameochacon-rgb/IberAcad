"use client";
import { useState, useTransition, useEffect, useRef } from "react";
import type {
  Workbook,
  GradeRow,
  GradeAssignment,
  GradeContext,
} from "@/lib/academic-workspace";
import { normalized } from "@/lib/academic-workspace";
import { SelectFilter } from "./filter-controls";
import { Plus, ChevronDown, BookOpen } from "lucide-react";
import { isGradeScore, updateGradeInput } from "@/lib/grades-validation";
import { SER_CRITERIA } from "@/lib/grade-criteria";
import { confirmAction, successAction, beginGradePublication, endGradePublication } from "@/components/system-feedback";
import {
  addColumn,
  prepareSer,
  saveActivities,
} from "@/app/panel/informes/planillas/actions";
import { getWorkbook } from "@/app/panel/calificaciones/planilla-actions";
import { GradeHeading } from "./grade-heading";
import { GradeHistory, HistoryButton } from "./grade-history";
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
  history,
  excel,
  year,
}: {
  initial: Workbook;
  assignment: GradeAssignment;
  term: GradeContext["terms"][number];
  mode: string;
  role: string;
  history: boolean;
  excel: boolean;
  year: number | string;
  onDirty: (v: boolean) => void;
}) {
  const [data, setData] = useState(initial),
    [draft, setDraft] = useState<Record<string, Draft>>({}),
    [q, setQ] = useState(""),
    [status, setStatus] = useState(""),
    [situation, setSituation] = useState(""),
    [min, setMin] = useState(""),
    [max, setMax] = useState(""),
    [message, setMessage] = useState(""),
    [reason, setReason] = useState(""),
    [dim, setDim] = useState(""),
    [column, setColumn] = useState("");
  const [pending, start] = useTransition();
  const publishing = useRef(false);
  const [historyRow, setHistoryRow] = useState<GradeRow | null>(null);
  const criteria = data.criteria || [];
  const missingSer = SER_CRITERIA.some(name => !criteria.some(k => k.dimension === "SER" && k.nombre === name));
  const legacySer = criteria.some(k => k.dimension === "SER" && !SER_CRITERIA.some(name => name === k.nombre));
  const hasGrades = data.rows.some(r => r.gradeId);
  const setupAttempted = useRef(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const activityDialog = useRef<HTMLDialogElement>(null);
  const openActivity = (dimension: string) => { setDim(dimension); setColumn(""); activityDialog.current?.showModal(); };
  const hasChanged = (r: GradeRow) => {
    const v = draft[r.id];
    if (!v) return false;
    const equal = (a: string, b: string) => a === b || (a.trim() !== "" && b.trim() !== "" && Number.isFinite(Number(a)) && Number(a) === Number(b));
    return criteria.some(k => !equal(v.notes[k.id] ?? "", String(r.notes?.find(n => n.criterio_id === k.id)?.puntaje ?? ""))) || !equal(v.auto, String(r.auto ?? "")) || !equal(v.extra, String(r.extra)) || v.reason !== (r.reason || "");
  };
  const changedCount = data.rows.filter(hasChanged).length;
  useEffect(() => { onDirty(changedCount > 0); }, [changedCount, onDirty]);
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
    if (!hasChanged(r)) {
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
        ks.some((k) => !isGradeScore(v.notes[k.id] ?? "", k.puntaje_maximo))
        ? null
        : Math.round(
            ks.reduce((s, k) => s + Number(v.notes[k.id]), 0) / ks.length,
          );
    });
    const subtotal = averages.some((x) => x === null)
      ? null
      : averages.reduce<number>((s, n) => s + (n ?? 0), 0);
    const total =
      subtotal === null || !isGradeScore(v.auto, 5) || !isGradeScore(v.extra, 100)
        ? null
        : Math.min(
            100,
            Math.round(subtotal + Number(v.auto) + Number(v.extra)),
          );
    return { averages, subtotal, total };
  };
  const allowed = (r: GradeRow) =>
    writable && !missingSer && (mode === "registrar" ? r.status !== "PUBLICADO" : !!r.gradeId);
  const patch = (r: GradeRow, change: Partial<Draft>) => {
    setMessage("");
    setDraft(prev => ({ ...prev, [r.id]: { ...(prev[r.id] || values(r)), ...change } }));
  };
  const rows = data.rows.filter((r) => {
    const n = calc(r).total;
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
  const detailPage = Math.min(page, Math.max(0, Math.ceil(rows.length / 10) - 1));
  const refresh = async () => {
    const result = await getWorkbook(assignment.id, term.id);
    if (result.error) throw Error(result.error);
    if (result.data) setData(result.data);
    setDraft({});
    onDirty(false);
  };
  const save = async () => {
    if (pending || publishing.current) return;
    const targets = data.rows.filter(
      (r) => hasChanged(r) && allowed(r),
    );
    if (!targets.length) {
      setMessage("No hay modificaciones para guardar.");
      return;
    }
    if (mode === "editar" && (reason.trim().length < 5 || reason.length > 500)) {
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
              !isGradeScore(v.notes[k.id] ?? "", k.puntaje_maximo),
          ) ||
          !isGradeScore(v.auto, 5) ||
          !isGradeScore(v.extra, 100) ||
          v.reason.length > 500 ||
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
    if (publishing.current) return;
    publishing.current = true;
    setMessage("");
    beginGradePublication({ mode, count: targets.length });
    start(async () => {
      let successMessage: string | undefined;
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
        try { await refresh(); } catch { setData(d => ({...d, locked:true})); setDraft({}); onDirty(false); setMessage("Guardado correctamente. Recarga la página para obtener las versiones nuevas."); }
        successMessage = `${result.count} calificaciones guardadas y publicadas.`;
      } catch {
        setMessage(
          "No se pudo confirmar el guardado. Tus cambios se conservan; verifica la conexión y vuelve a intentarlo.",
        );
      } finally {
        publishing.current = false;
        endGradePublication();
        if (successMessage) successAction(successMessage);
      }
    });
  };
  const initialize = async (confirm: boolean) => {
    if (changedCount) { setMessage("Guarda los cambios antes de preparar los criterios."); return; }
    if (confirm && !(await confirmAction("¿Preparar los tres criterios de SER? Las notas existentes se conservan; si hay notas publicadas pasarán a borrador para completar las nuevas actividades."))) return;
    start(async () => {
      try { const result = await prepareSer(assignment.id, term.id); if (result.error) setMessage(result.error); else { await refresh(); setMessage(""); } }
      catch { setMessage("No se pudo preparar SER. Reintenta."); }
    });
  };
  useEffect(() => {
    if (writable && missingSer && !hasGrades && !legacySer && !setupAttempted.current) { setupAttempted.current = true; void initialize(false); }
    // Only initialize once for this assignment/trimestre; historical data requires confirmation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [writable, missingSer, hasGrades, legacySer]);
  const addActivity = async () => {
    if (changedCount) { setMessage("Guarda tus cambios antes de añadir una actividad."); activityDialog.current?.close(); return; }
    if (!column.trim() || !["SABER", "HACER"].includes(dim)) return;
    activityDialog.current?.close();
    if (!(await confirmAction("¿Añadir esta actividad? Las notas publicadas de la materia pasarán a borrador hasta completar la nueva columna."))) return;
    start(async () => { try { const r = await addColumn(assignment.id, term.id, dim, column.trim()); if (r.error) setMessage(r.error); else { try { await refresh(); setColumn(""); setMessage("Actividad añadida. Completa las notas pendientes."); } catch { setData(d => ({...d, locked:true})); setMessage("Actividad añadida. Recarga la página para ver las columnas nuevas."); } } } catch { setMessage("No se pudo añadir la actividad. Reintenta."); } });
  };
  const plus = (dimension: string) => <button type="button" className="grade-add-activity" disabled={pending || changedCount > 0} title={`Añadir actividad de ${dimension}`} aria-label={`Añadir actividad de ${dimension}`} onClick={() => openActivity(dimension)}><Plus size={19}/></button>;
  const groups = [
    { label: "Estudiantes", span: 2 },
    ...dims.map((d) => ({
      label: `${d.key} /${d.max}`,
      span: criteria.filter((k) => k.dimension === d.key).length + 1 + Number(writable && d.key !== "SER"),
    })),
    { label: "Resultados", span: 6 },
  ];
  const headers = [
    "N°",
    "Apellidos y nombres",
    ...dims.flatMap((d) => [
      ...criteria.filter((k) => k.dimension === d.key).map((k) => k.nombre),
      ...(writable && d.key !== "SER" ? ["Añadir " + d.key] : []),
      "Promedio " + d.key,
    ]),
    "Total /95",
    "Autoevaluación /5",
    "Trimestral",
    "Puntos extra",
    "Final /100",
    "Situación",
  ];
  return (
    <section className="institutional-sheet grade-sheet">
      <GradeHeading assignment={assignment} term={term} year={year} />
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
              onChange={(e) => updateGradeInput(e.currentTarget, min, 100, setMin)}
            />
          </label>
          <label>
            Nota máxima
            <input
              type="number"
              min="0"
              max="100"
              value={max}
              onChange={(e) => updateGradeInput(e.currentTarget, max, 100, setMax)}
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
      {data.locked && (
        <p role="status" className="operation-feedback">
          Carga de notas cerrada por estado, fechas o vigencia académica. Se
          conservan las consultas.
        </p>
      )}
      {writable && missingSer && <div className="grade-setup"><p>Los criterios institucionales de SER son: {SER_CRITERIA.join(" · ")}. {hasGrades || legacySer ? "Esta planilla tiene datos anteriores; confirma la incorporación de los criterios sin eliminar el historial." : "Preparando criterios institucionales."}</p><button type="button" disabled={pending || changedCount > 0} onClick={() => initialize(true)}>Preparar criterios SER</button></div>}
      {legacySer && <p className="academic-help">Esta planilla contiene criterios SER históricos. Se conservan sus notas y participan en el promedio hasta que la institución decida cómo migrarlos.</p>}
      <dialog ref={activityDialog} className="iber-dialog" onCancel={() => activityDialog.current?.close()}><form onSubmit={e => { e.preventDefault(); void addActivity(); }}><h2>Nueva actividad · {dim}</h2><p>Máximo {dim === "SABER" ? 45 : 40} puntos por actividad.</p><label className="grade-activity-label">Nombre de la actividad<input required maxLength={120} value={column} onChange={e => setColumn(e.target.value)} placeholder="Ej.: Identifica las vocales" autoFocus/></label><div className="iber-dialog-actions"><button type="button" onClick={() => activityDialog.current?.close()}>Cancelar</button><button className="operation-submit" disabled={pending || !column.trim()}>Añadir actividad</button></div></form></dialog>
      {excel ? (
      <div className="sheet-scroll grade-sheet-scroll" tabIndex={0} role="region" aria-label="Planilla de calificaciones; desplazamiento horizontal">
        <table className={`institutional-grid grade-sheet-grid ${history ? "has-history" : ""}`} style={{width: `calc(var(--grade-num) + var(--grade-name) + ${criteria.length + 3 + 4 + (writable ? 2 : 0)} * var(--grade-cell) + var(--grade-final) + var(--grade-situation)${history ? " + var(--grade-history)" : ""})`}}>
          <colgroup><col className="grade-col-num"/><col className="grade-col-name"/>{Array.from({length: criteria.length + 7 + (writable ? 2 : 0)}, (_, i) => <col className="grade-col-cell" key={i}/>)}<col className="grade-col-final"/><col className="grade-col-situation"/>{history && <col className="grade-col-history"/>}</colgroup>
          <thead>
            <tr>
              {groups.slice(0, -1).map((g, i) => <th colSpan={g.span} key={i} className={i === 0 ? "grade-pin-students" : ""}>{g.label}</th>)}
              <th colSpan={4} aria-label="Resultados parciales" className="grade-results-bridge" />
              <th colSpan={2 + Number(history)} className="grade-pin-results">Resultados</th>
            </tr>
            <tr>
              {headers.map((h, i) => (
                <th key={i} className={i === 0 ? "grade-pin-num" : i === 1 ? "grade-pin-name" : h === "Final /100" ? "grade-pin-final" : h === "Situación" ? "grade-pin-situation" : ""}>{h === "Añadir SABER" || h === "Añadir HACER" ? plus(h.slice(7)) : h}</th>
              ))}
              {history && <th className="grade-pin-history">Registro</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const v = values(r),
                c = calc(r),
                enabled = allowed(r);
              return (
                <tr key={r.id}>
                  <td className="grade-pin-num">{i + 1}</td>
                  <th scope="row" className="sheet-name grade-pin-name">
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
                                  updateGradeInput(e.currentTarget, v.notes[k.id] ?? "", k.puntaje_maximo, note =>
                                    patch(r, { notes: { ...v.notes, [k.id]: note } })
                                  )
                                }
                              />
                            ) : (
                              v.notes[k.id] || "—"
                            )}
                          </td>
                        ))}
                      {writable && d.key !== "SER" && <td className="grade-add-placeholder" aria-hidden="true"/>}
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
                        onChange={(e) => updateGradeInput(e.currentTarget, v.auto, 5, auto => patch(r, { auto }))}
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
                          onChange={(e) => updateGradeInput(e.currentTarget, v.extra, 100, extra => patch(r, { extra }))}
                        />
                        {Number(v.extra) > 0 && (
                          <input
                            aria-label={`${r.name} · Motivo extra`}
                            value={v.reason}
                            maxLength={500}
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
                  <td className={`sheet-final grade-pin-final ${c.total === null ? "grade-pending" : c.total >= 51 ? "grade-pass" : "grade-fail"}`}>{c.total ?? "—"}</td>
                  <td className="grade-pin-situation">
                    {c.total === null
                      ? "PENDIENTE"
                      : c.total! >= 51
                        ? "APROBADO"
                        : "REPROBADO"}
                  </td>
                  {history && <td className="grade-pin-history"><HistoryButton row={r} onOpen={setHistoryRow}/></td>}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      ) : (
        <div className="grade-detail-view">
          <div className="grade-detail-stats"><div><small>Estudiantes</small><strong>{rows.length}</strong></div><div><small>Publicados</small><strong>{rows.filter(r => r.status === "PUBLICADO").length}</strong></div><div><small>Aprobados</small><strong>{rows.filter(r => (calc(r).total ?? -1) >= 51).length}</strong></div><div><small>Actividades</small><strong>{criteria.length}</strong></div></div>
          <div className="grade-detail-caption"><div><h3>Evaluación individual</h3><p>Despliega una ficha para consultar o calificar cada actividad, su avance y los promedios calculados.</p></div>{writable && <div className="grade-detail-actions">{["SABER","HACER"].map(d => <span key={d}>{plus(d)} {d}</span>)}</div>}</div>
          {rows.slice(detailPage * 10, (detailPage + 1) * 10).map(r => {
            const v = values(r), c = calc(r), enabled = allowed(r), open = expanded === r.id;
            const filled = criteria.filter(k => v.notes[k.id] !== undefined && v.notes[k.id] !== "").length;
            return <article className="grade-detail-card" key={r.id}><header><button className="grade-detail-expand" type="button" aria-expanded={open} onClick={() => setExpanded(open ? null : r.id)}><span className="grade-detail-avatar"><BookOpen size={21}/></span><span><strong>{r.name}</strong><small>{r.status} · {filled}/{criteria.length} actividades calificadas{hasChanged(r) ? " · Sin guardar" : ""}</small></span><ChevronDown size={19} className={open ? "is-open" : ""}/></button><div className="grade-detail-score"><strong className={c.total === null ? "grade-pending" : c.total >= 51 ? "grade-pass" : "grade-fail"}>{c.total ?? "—"}<small>/100</small></strong>{history && <HistoryButton row={r} onOpen={setHistoryRow}/>}</div></header>
            <div className="grade-detail-metrics">{dims.map((d,i) => <div key={d.key}><span>{d.key}<b>{c.averages[i] ?? "—"}/{d.max}</b></span><progress max={d.max} value={c.averages[i] ?? 0}/></div>)}<div><span>Autoevaluación<b>{v.auto || "—"}/5</b></span><progress max={5} value={Number(v.auto) || 0}/></div></div>
            {open && <div className="grade-detail-body">{r.source === "PLANILLA" && <p className="academic-help">Nota histórica por dimensiones. Los promedios nuevos se calculan al completar las actividades; no se inventan notas anteriores.</p>}{dims.map((d,i) => <section className="grade-dimension-card" key={d.key}><header><h4>{d.key} · Evaluación /{d.max}</h4><span>Promedio: <b>{c.averages[i] ?? "—"}</b></span></header>{criteria.filter(k => k.dimension === d.key).map(k => <label className="grade-activity-row" key={k.id}><span>{k.nombre}</span><span className="grade-activity-value">{enabled ? <input aria-label={`${r.name} · ${k.nombre}`} type="number" min={0} max={k.puntaje_maximo} step="0.01" value={v.notes[k.id] ?? ""} disabled={pending} onChange={e => updateGradeInput(e.currentTarget, v.notes[k.id] ?? "", k.puntaje_maximo, note => patch(r,{notes:{...v.notes,[k.id]:note}}))}/> : <b>{v.notes[k.id] || "—"}</b>} /{k.puntaje_maximo}</span></label>)}{!criteria.some(k => k.dimension === d.key) && <p>Sin actividades configuradas.</p>}</section>)}<section className="grade-dimension-card grade-detail-extra"><header><h4>Resultados y complemento</h4><span>{c.total === null ? "Pendiente" : c.total >= 51 ? "Aprobado" : "Reprobado"}</span></header><div className="grade-detail-inputs"><label>Autoevaluación /5<input type="number" min={0} max={5} step="0.01" value={v.auto} readOnly={!enabled} disabled={pending} onChange={e => updateGradeInput(e.currentTarget, v.auto, 5, auto => patch(r,{auto}))}/></label><label>Puntos extra<input type="number" min={0} max={100} step="0.01" value={v.extra} readOnly={!enabled} disabled={pending} onChange={e => updateGradeInput(e.currentTarget, v.extra, 100, extra => patch(r,{extra}))}/></label><label>Motivo de puntos extra<input value={v.reason} maxLength={500} readOnly={!enabled} disabled={pending} onChange={e => patch(r,{reason:e.target.value})}/></label></div><p>Total docente: <b>{c.subtotal ?? "—"}/95</b> · Calificación trimestral: <b>{c.subtotal === null || v.auto === "" ? "—" : c.subtotal + Number(v.auto)}</b> · Final: <b>{c.total ?? "—"}/100</b></p></section></div>}
            </article>;
          })}
          {!rows.length && <p className="academic-empty">No hay estudiantes con estos filtros.</p>}
          {rows.length > 10 && <div className="grade-detail-pager"><button type="button" disabled={detailPage === 0} onClick={() => setPage(detailPage-1)}>Anterior</button><span>Página {detailPage+1} de {Math.ceil(rows.length/10)}</span><button type="button" disabled={detailPage >= Math.ceil(rows.length/10)-1} onClick={() => setPage(detailPage+1)}>Siguiente</button></div>}
        </div>
      )}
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
            className="operation-submit"
            disabled={pending || !changedCount || missingSer}
            onClick={save}
          >
            {pending
              ? "Guardando…"
              : `${mode === "editar" ? "Actualizar" : "Registrar"} y publicar${changedCount ? ` (${changedCount})` : ""}`}
          </button>
        </div>
      )}

      {history && historyRow && <GradeHistory key={historyRow.id} row={historyRow} context={`${assignment.level}° ${assignment.parallel} · ${assignment.subject} · Trimestre ${term.numero}`} onClose={() => setHistoryRow(null)}/>}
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
