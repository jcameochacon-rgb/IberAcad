
"use client";

import { useActionState, useState } from "react";
import { Save, ClipboardCheck, LoaderCircle } from "lucide-react";
import { saveAttendance } from "@/app/panel/asistencia/registro/actions";
import {
  attendanceLabels,
  type AttendanceMark,
  type AttendanceSheet,
} from "@/lib/attendance-validation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";

export function AttendanceForm({
  sheet,
  fecha,
  message,
}: {
  sheet: AttendanceSheet;
  fecha: string;
  message?: string;
}) {
  const [rows, setRows] = useState(sheet.filas);
  const [note, setNote] = useState(
    sheet.jornada?.observacion || ""
  );

  const [state, action, pending] = useActionState(
    saveAttendance,
    {}
  );

  const published = sheet.jornada?.estado === "PUBLICADO";
  const locked = !!sheet.bloqueo;

  const missing = rows.filter(
    (r) => r.estado === null
  ).length;

  const dirty =
    JSON.stringify(rows) !== JSON.stringify(sheet.filas) ||
    note !== (sheet.jornada?.observacion || "");

  const disabled = pending || locked || published;

  // CONTADORES DE ASISTENCIA
  const counts = Object.entries(attendanceLabels).map(
    ([key, label]) => ({
      key,
      label,
      count: rows.filter((r) => r.estado === key).length,
    })
  );

  const summary = [
    ...counts,
    {
      key: "pendiente",
      label: "Sin marcar",
      count: missing,
    },
  ];

  // DATOS PARA GUARDAR
  const payload = rows.map(
    ({
      matricula_id,
      matricula_version,
      estado,
      observacion,
      asistencia_version,
    }) => ({
      matricula_id,
      matricula_version,
      estado,
      observacion,
      asistencia_version,
    })
  );

  return (
    <form
      action={action}
      onReset={(event) => event.preventDefault()}
      className="space-y-6"
    >
      {message && !dirty && !pending && !state.error && (
        <p
          role="status"
          className="rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm"
        >
          {message}
        </p>
      )}

      <input
        type="hidden"
        name="curso"
        value={sheet.curso.id}
      />

      <input
        type="hidden"
        name="fecha"
        value={fecha}
      />

      <input
        type="hidden"
        name="jornada"
        value={sheet.jornada?.id || ""}
      />

      <input
        type="hidden"
        name="version"
        value={sheet.jornada?.updated_at || ""}
      />

      <input
        type="hidden"
        name="filas"
        value={JSON.stringify(payload)}
      />

      {/* RESUMEN DE ASISTENCIA */}

      <div
        className="grid grid-cols-2 gap-3 sm:grid-cols-5"
        aria-label="Resumen de asistencia"
      >
        {summary.map((item) => (
          <Card
            key={item.key}
            className="min-h-[96px] rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <p className="text-sm text-slate-500">
              {item.label}
            </p>

            <p className="mt-1 text-2xl font-semibold text-slate-900">
              {item.count}
            </p>
          </Card>
        ))}
      </div>

      {/* ERRORES */}

      {state.error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {state.error} Tus marcas se mantienen. Si pide
          recargar, revisa los cambios antes de reemplazarlas.
        </div>
      )}

      {/* AVISO DE LA JORNADA */}

      {sheet.bloqueo && (
        <div
          role="status"
          className="rounded-xl border border-slate-200 bg-[#eef2fa] px-5 py-4 text-sm text-slate-800"
        >
          {sheet.bloqueo}
        </div>
      )}

      
      {/* LISTA DE ESTUDIANTES */}
      <Card className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-0 shadow-sm">

        {/* ENCABEZADO */}
        <div className="flex flex-col gap-4 border-b border-slate-200 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Lista del curso{" "}
              <span className="text-blue-600">
                · {rows.length} estudiantes
              </span>
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Matrículas vigentes en la fecha seleccionada.
              Cada marca queda en borrador hasta publicar.
            </p>
          </div>

          {!published && !locked && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="shrink-0"
              disabled={pending || missing === 0}
              onClick={() =>
                setRows((current) =>
                  current.map((r) =>
                    r.estado === null
                      ? { ...r, estado: "A" }
                      : r
                  )
                )
              }
            >
              Marcar pendientes como presentes
            </Button>
          )}
        </div>

        {/* TABLA DE ESTUDIANTES */}
        <div className="w-full">
          <table
            className="w-full table-fixed border-collapse text-left"
            aria-label="Registro de asistencia de estudiantes"
          >
            <colgroup>
              <col style={{ width: "34%" }} />
              <col style={{ width: "30%" }} />
              <col style={{ width: "36%" }} />
            </colgroup>

            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                <th className="px-2 py-3 text-left text-[10px] font-bold uppercase tracking-wide text-slate-500 sm:px-4 sm:text-xs">
                  Estudiante
                </th>

                <th className="px-2 py-3 text-left text-[10px] font-bold uppercase tracking-wide text-slate-500 sm:px-4 sm:text-xs">
                  Marca de asistencia
                </th>

                <th className="px-2 py-3 text-left text-[10px] font-bold uppercase tracking-wide text-slate-500 sm:px-4 sm:text-xs">
                  Observación
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {rows.map((r, index) => (
                <tr
                  key={r.matricula_id}
                  className="transition-colors hover:bg-slate-50"
                >
                  {/* ESTUDIANTE */}
                  <td className="px-2 py-3 align-middle sm:px-4 sm:py-4">
                    <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600 sm:size-9 sm:text-sm">
                        {String(index + 1).padStart(2, "0")}
                      </span>

                      <span className="min-w-0 break-words text-xs font-semibold leading-5 text-slate-900 sm:text-sm">
                        {r.nombre}
                      </span>
                    </div>
                  </td>

                  {/* MARCA DE ASISTENCIA */}
                  <td className="px-2 py-3 align-middle sm:px-4 sm:py-4">
                    <select
                      id={`mark-${r.matricula_id}`}
                      aria-label={`Marca de asistencia de ${r.nombre}`}
                      value={r.estado || ""}
                      disabled={disabled}
                      onChange={(e) => {
                        const value = e.target.value;

                        setRows((current) =>
                          current.map((x) =>
                            x.matricula_id === r.matricula_id
                              ? {
                                  ...x,
                                  estado: (
                                    value || null
                                  ) as AttendanceMark | null,
                                }
                              : x
                          )
                        );
                      }}
                      className="h-10 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-1.5 text-xs text-slate-800 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 disabled:opacity-70 sm:h-11 sm:px-3 sm:text-sm"
                    >
                      <option value="">Sin marcar</option>

                      {Object.entries(attendanceLabels).map(
                        ([id, label]) => (
                          <option key={id} value={id}>
                            {id} · {label}
                          </option>
                        )
                      )}
                    </select>
                  </td>

                  {/* OBSERVACIÓN */}
                  <td className="px-2 py-3 align-middle sm:px-4 sm:py-4">
                    <Input
                      id={`note-${r.matricula_id}`}
                      aria-label={`Observación de ${r.nombre}`}
                      value={r.observacion}
                      maxLength={500}
                      disabled={disabled}
                      placeholder="Añadir..."
                      onChange={(e) => {
                        const value = e.target.value;

                        setRows((current) =>
                          current.map((x) =>
                            x.matricula_id === r.matricula_id
                              ? {
                                  ...x,
                                  observacion: value,
                                }
                              : x
                          )
                        );
                      }}
                      className="h-10 w-full min-w-0 px-2 text-xs sm:h-11 sm:px-3 sm:text-sm"
                    />
                  </td>
                </tr>
              ))}

              {!rows.length && (
                <tr>
                  <td
                    colSpan={3}
                    className="px-5 py-10 text-center text-sm text-slate-500"
                  >
                    No hay matrículas vigentes para esta fecha.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* OBSERVACIÓN GENERAL */}

      <Card className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">

        <label
          htmlFor="day-note"
          className="mb-3 block text-sm font-semibold text-slate-800"
        >
          Observación de la jornada
        </label>

        <textarea
          id="day-note"
          name="observacion"
          value={note}
          disabled={disabled}
          onChange={(e) => setNote(e.target.value)}
          maxLength={1000}
          rows={3}
          className="w-full rounded-xl border border-slate-200 bg-white p-4 text-sm outline-none focus:border-blue-400 disabled:opacity-70"
        />

        {/* BOTONES */}

        <div className="mt-6 flex flex-wrap gap-3">

          {!published && (
            <Button
              type="submit"
              name="intent"
              value="guardar"
              disabled={pending || locked || !rows.length}
            >
              {pending ? (
                <LoaderCircle className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}

              Guardar borrador
            </Button>
          )}

          {!published && sheet.jornada && (
            <Button
              type="submit"
              variant="outline"
              name="intent"
              value="publicar"
              disabled={
                pending ||
                locked ||
                missing > 0 ||
                dirty ||
                !rows.length
              }
            >
              <ClipboardCheck className="size-4" />
              Publicar jornada
            </Button>
          )}

          {published && (
            <Button
              type="submit"
              variant="outline"
              name="intent"
              value="despublicar"
              disabled={pending || locked}
            >
              Despublicar para corregir
            </Button>
          )}

        </div>

        <p className="mt-4 text-xs leading-6 text-slate-500">
          {published
            ? "La jornada publicada está disponible para la familia autorizada. Despublica antes de corregir; las correcciones quedan en borrador hasta volver a publicar."
            : dirty
              ? "Hay cambios sin guardar. Guarda el borrador antes de publicar o cambiar de curso y fecha."
              : missing
                ? `Faltan ${missing} marcas. Puedes guardar el borrador y completarlo después.`
                : "Guarda el borrador y publica la jornada para que la familia autorizada pueda consultar las marcas."}
        </p>

      </Card>

    </form>
  );
}
