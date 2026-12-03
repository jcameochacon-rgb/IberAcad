"use client";

import { StyledSelect } from "@/components/ui/styled-select";
import Link from "next/link";
import { useActionState, useState } from "react";
import { saveSchedule } from "@/app/panel/horarios/semana/actions";
import {
  weekdays,
  formatLoad,
  type TeacherLoad,
  type ScheduleSheet,
  type SchedulePeriod,
  type ScheduleBlock,
} from "@/lib/schedule-validation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
const selectClass =
  "h-12 w-full rounded-lg border border-input bg-background px-3 text-sm";
export function PeriodForm({
  period,
  course,
  disabled,
}: {
  period: SchedulePeriod;
  course: string;
  disabled: boolean;
}) {
  const [state, action, pending] = useActionState(saveSchedule, {});
  const [start, setStart] = useState(period.hora_inicio?.slice(0, 5) || ""),
    [end, setEnd] = useState(period.hora_fin?.slice(0, 5) || ""),
    [confirm, setConfirm] = useState(false);
  return (
    <form
      action={action}
      onReset={(e) => e.preventDefault()}
      className="space-y-3 rounded-lg border p-4"
    >
      <input type="hidden" name="tipo" value="periodo" />
      <input type="hidden" name="curso" value={course} />
      <input type="hidden" name="id" value={period.id} />
      <input type="hidden" name="version" value={period.updated_at} />
      <h3 className="font-semibold">Periodo {period.numero}</h3>
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <div>
          <label htmlFor={`inicio-${period.id}`} className="mb-2 block text-sm">
            Inicio del periodo {period.numero}
          </label>
          <Input
            id={`inicio-${period.id}`}
            name="inicio"
            type="time"
            min="14:00"
            max="17:25"
            step={60}
            value={start}
            onChange={(e) => setStart(e.target.value)}
            required
            disabled={disabled || pending}
          />
        </div>
        <div>
          <label htmlFor={`fin-${period.id}`} className="mb-2 block text-sm">
            Fin del periodo {period.numero}
          </label>
          <Input
            id={`fin-${period.id}`}
            name="fin"
            type="time"
            min="14:40"
            max="18:05"
            step={60}
            value={end}
            onChange={(e) => setEnd(e.target.value)}
            required
            disabled={disabled || pending}
          />
        </div>
        <Button className="self-end" disabled={disabled || pending}>
          Guardar periodo {period.numero}
        </Button>
      </div>
      <label className="flex items-start gap-2 text-xs leading-5">
        <input
          className="mt-1"
          type="checkbox"
          name="confirmar"
          checked={confirm}
          onChange={(e) => setConfirm(e.target.checked)}
          required
          disabled={disabled || pending}
        />
        Confirmo estas horas para todos los cursos de la gestión.
      </label>
      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
    </form>
  );
}
function TeacherAvailability({
  sheet,
  load,
  assignment,
  block,
  day,
  period,
}: {
  sheet: ScheduleSheet;
  load: TeacherLoad;
  assignment: string;
  block?: ScheduleBlock;
  day: string;
  period: string;
}) {
  if (load.unavailable) return <p role="status" className="rounded-lg border p-4 text-sm text-muted-foreground">No se pudo consultar la disponibilidad. La base de datos comprobará los cruces al guardar.</p>;
  const teacher = load.docentes[assignment];
  const info = sheet.asignaciones.find((a) => a.id === assignment);
  if (!assignment || !teacher)
    return (
      <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
        Elige la materia y el docente para ver en qué días y periodos ya está
        ocupado.
      </p>
    );
  // Al editar, el bloque actual no cuenta como ocupado: se está moviendo.
  const busy = load.slots.filter(
    (s) => s.docente_id === teacher && s.horario_id !== block?.id,
  );
  const courseBusy = sheet.horarios.filter((h) => h.id !== block?.id);
  const taken = (d: number, p: string) =>
    busy.find((s) => s.dia_semana === d && s.periodo_id === p);
  const courseTaken = (d: number, p: string) =>
    courseBusy.find((h) => h.dia_semana === d && h.periodo_id === p);
  const chosen =
    period && day ? taken(Number(day), period) || null : null;
  const chosenCourse =
    period && day && !chosen ? courseTaken(Number(day), period) : null;
  const perDay = weekdays.map(
    (_, i) => busy.filter((s) => s.dia_semana === i + 1).length,
  );
  return (
    <section aria-label="Disponibilidad del docente" className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-semibold">
          {info?.docente || "Docente"} · ocupación semanal
        </h3>
        <p className="text-sm">
          Carga horaria:{" "}
          <strong>
            {busy.length} {busy.length === 1 ? "periodo" : "periodos"} ·{" "}
            {formatLoad(busy.length)}
          </strong>{" "}
          por semana
        </p>
      </div>
      {(chosen || chosenCourse) && (
        <p
          role="status"
          className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
        >
          {chosen
            ? `No se puede añadir: el docente ya tiene clase ese día y periodo en ${chosen.curso}.`
            : "No se puede añadir: este curso ya tiene otra materia en ese día y periodo."}
        </p>
      )}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[34rem] border-separate border-spacing-1 text-xs">
          <thead>
            <tr>
              <th className="p-1 text-left font-medium text-muted-foreground">
                Periodo
              </th>
              {weekdays.map((d, i) => (
                <th key={d} className="p-1 text-left font-medium">
                  {d}
                  <span className="block font-normal text-muted-foreground">
                    {perDay[i]} {perDay[i] === 1 ? "clase" : "clases"}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sheet.periodos.map((p) => (
              <tr key={p.id}>
                <th scope="row" className="p-1 text-left font-medium">
                  {p.numero}
                  <span className="block font-normal text-muted-foreground">
                    {p.hora_inicio
                      ? `${p.hora_inicio.slice(0, 5)}–${p.hora_fin?.slice(0, 5)}`
                      : "Sin hora"}
                  </span>
                </th>
                {weekdays.map((d, i) => {
                  const t = taken(i + 1, p.id),
                    c = !t && courseTaken(i + 1, p.id),
                    selected = period === p.id && Number(day) === i + 1;
                  return (
                    <td
                      key={d}
                      className={`rounded-md p-2 align-top ${
                        t
                          ? "bg-destructive/10 text-destructive"
                          : c
                            ? "bg-muted text-muted-foreground"
                            : "bg-emerald-50 text-emerald-800"
                      } ${selected ? "outline outline-2 outline-primary" : ""}`}
                    >
                      {t ? (
                        <>
                          <strong>Ocupado</strong>
                          <span className="block">{t.curso}</span>
                        </>
                      ) : c ? (
                        "Curso ocupado"
                      ) : (
                        "Libre"
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">
        Rojo: el docente da clase en otro curso. Gris: este curso ya tiene otra
        materia. En ambos casos no se puede añadir el bloque.
      </p>
    </section>
  );
}
export function ScheduleForm({
  sheet,
  block,
  load,
}: {
  sheet: ScheduleSheet;
  block?: ScheduleBlock;
  load: TeacherLoad;
}) {
  const [state, action, pending] = useActionState(saveSchedule, {});
  const [assignment, setAssignment] = useState(
      block?.asignacion_docente_id || "",
    ),
    [period, setPeriod] = useState(block?.periodo_id || ""),
    [day, setDay] = useState(String(block?.dia_semana || 1));
  const a = sheet.asignaciones.find((a) => a.id === assignment),
    p = sheet.periodos.find((p) => p.id === period);
  const disabled = !!sheet.bloqueo || pending || !sheet.puede_editar;
  const teacher = load.docentes[assignment];
  const conflict = Boolean(period && (load.slots.some(s => s.docente_id === teacher && s.horario_id !== block?.id && s.dia_semana === Number(day) && s.periodo_id === period) || sheet.horarios.some(h => h.id !== block?.id && h.dia_semana === Number(day) && h.periodo_id === period)));
  return (
    <form
      action={action}
      onReset={(e) => e.preventDefault()}
      className="space-y-4"
    >
      <input type="hidden" name="tipo" value="bloque" />
      <input type="hidden" name="curso" value={sheet.curso.id} />
      <input type="hidden" name="id" value={block?.id || ""} />
      <input type="hidden" name="version" value={block?.updated_at || ""} />
      <input
        type="hidden"
        name="asignacion_version"
        value={a?.updated_at || ""}
      />
      <input type="hidden" name="periodo_version" value={p?.updated_at || ""} />
      <div>
        <label htmlFor="schedule-subject" className="mb-2 block text-sm">
          Materia y docente
        </label>
        <StyledSelect
          id="schedule-subject"
          name="asignacion"
          className={selectClass}
          value={assignment}
          onChange={(e) => setAssignment(e.target.value)}
          required
          disabled={disabled}
        >
          <option value="">Selecciona una asignación</option>
          {sheet.asignaciones.map((a) => (
            <option key={a.id} value={a.id} disabled={!a.activo}>
              {a.nombre} · {a.docente || "Docente"}
              {!a.activo ? " · Inactiva" : ""}
            </option>
          ))}
        </StyledSelect>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="schedule-day" className="mb-2 block text-sm">
            Día de clase
          </label>
          <StyledSelect
            id="schedule-day"
            name="dia"
            className={selectClass}
            value={day}
            onChange={(e) => setDay(e.target.value)}
            disabled={disabled}
          >
            {weekdays.map((d, i) => (
              <option key={d} value={i + 1}>
                {d}
              </option>
            ))}
          </StyledSelect>
        </div>
        <div>
          <label htmlFor="schedule-period" className="mb-2 block text-sm">
            Periodo de clase
          </label>
          <StyledSelect
            id="schedule-period"
            name="periodo"
            className={selectClass}
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            disabled={disabled}
            required
          >
            <option value="">Selecciona un periodo</option>
            {sheet.periodos.map((p) => {
              const teacher = load.docentes[assignment],
                other =
                  teacher &&
                  load.slots.some(
                    (s) =>
                      s.docente_id === teacher &&
                      s.horario_id !== block?.id &&
                      s.dia_semana === Number(day) &&
                      s.periodo_id === p.id,
                  ),
                own = sheet.horarios.some(
                  (h) =>
                    h.id !== block?.id &&
                    h.dia_semana === Number(day) &&
                    h.periodo_id === p.id,
                );
              return (
                <option key={p.id} value={p.id} disabled={!p.hora_inicio || Boolean(other || own)}>
                  Periodo {p.numero} ·{" "}
                  {p.hora_inicio
                    ? `${p.hora_inicio.slice(0, 5)}–${p.hora_fin?.slice(0, 5)}`
                    : "Sin configurar"}
                  {other ? " · Docente ocupado" : own ? " · Curso ocupado" : ""}
                </option>
              );
            })}
          </StyledSelect>
        </div>
      </div>
      <TeacherAvailability
        sheet={sheet}
        load={load}
        assignment={assignment}
        block={block}
        day={day}
        period={period}
      />
      {state.error && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 p-3 text-sm text-destructive"
        >
          {state.error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button disabled={disabled || conflict || !assignment || !period}>
          {pending
            ? "Guardando…"
            : block
              ? "Guardar cambios del bloque"
              : "Añadir bloque"}
        </Button>
        {block && (
          <Button asChild variant="outline">
            <Link href={`/panel/horarios/semana?accion=editar&curso=${sheet.curso.id}`}>
              Cancelar edición
            </Link>
          </Button>
        )}
      </div>
      <p className="text-xs leading-6 text-muted-foreground">
        Los cambios se ven inmediatamente en el horario autorizado. No hay
        borradores ni publicación adicional. Guarda antes de cambiar de curso o
        editar otro bloque.
      </p>
    </form>
  );
}

export function RemoveScheduleForm({
  block,
  course,
}: {
  block: ScheduleBlock;
  course: string;
}) {
  const [state, action, pending] = useActionState(saveSchedule, {}),
    [confirm, setConfirm] = useState(false);
  return (
    <form
      action={action}
      onReset={(e) => e.preventDefault()}
      className="mt-6 space-y-3 border-t pt-5"
    >
      <input type="hidden" name="tipo" value="retirar" />
      <input type="hidden" name="curso" value={course} />
      <input type="hidden" name="id" value={block.id} />
      <input type="hidden" name="version" value={block.updated_at} />
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          className="mt-1"
          name="confirmar"
          checked={confirm}
          onChange={(e) => setConfirm(e.target.checked)}
          required
          disabled={pending}
        />
        Confirmo retirar este bloque. Se elimina del horario actual; queda
        constancia en auditoría.
      </label>
      <Button variant="outline" disabled={pending}>
        Retirar bloque
      </Button>
      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
    </form>
  );
}
