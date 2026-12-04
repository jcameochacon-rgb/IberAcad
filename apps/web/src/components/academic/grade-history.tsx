"use client";
import { useEffect, useRef, useState } from "react";
import { History, X } from "lucide-react";
import { getGradeHistory } from "@/app/panel/calificaciones/planilla-actions";
import type { GradeRow, GradeHistoryEvent } from "@/lib/academic-workspace";
export function HistoryButton({ row, onOpen }: { row: GradeRow; onOpen: (row: GradeRow) => void }) {
  return <button type="button" className="grade-history-button" title={`Historial de ${row.name}`} aria-label={`Historial de ${row.name}`} onClick={() => onOpen(row)}><History size={19} /></button>;
}
export function GradeHistory({ row, context, onClose }: { row: GradeRow; context: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [events, setEvents] = useState<GradeHistoryEvent[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { dialog.current?.showModal(); }, []);
  useEffect(() => {
    let active = true;
    if (!row.gradeId) { setEvents([]); return; }
    getGradeHistory(row.gradeId).then(r => { if (active) { setError(r.error || ""); setEvents(r.events || []); } }).catch(() => { if (active) { setError("No se pudo cargar el historial. Vuelve a abrirlo para reintentar."); setEvents([]); } });
    return () => { active = false; };
  }, [row.gradeId]);
  return <dialog ref={dialog} className="grade-history-dialog" aria-labelledby="grade-history-title" onCancel={onClose} onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
    <section><header><div><h3 id="grade-history-title">Historial · {row.name}</h3><p>{context}</p></div><button type="button" aria-label="Cerrar historial" onClick={onClose}><X size={20}/></button></header>
    {error ? <p role="alert">{error}</p> : events === null ? <p role="status">Cargando historial…</p> : !events.length ? <p>No hay movimientos registrados para esta calificación.</p> : <ol>{events.map(e => <li key={e.id}><strong>{e.title}</strong>{e.detail && <span>{e.detail}</span>}<small>{e.actor} · {new Date(e.fecha).toLocaleString("es-BO", {timeZone:"America/La_Paz", dateStyle:"medium", timeStyle:"short"})}</small></li>)}</ol>}
    </section>
  </dialog>;
}
