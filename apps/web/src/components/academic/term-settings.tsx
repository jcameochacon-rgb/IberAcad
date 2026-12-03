"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { GradeContext } from "@/lib/academic-workspace";
import { confirmAction } from "@/components/system-feedback";
import { reopenTerm } from "@/app/panel/informes/planillas/actions";
export function TermSettings({
  term,
  onUpdated,
}: {
  term: GradeContext["terms"][number];
  onUpdated: () => void;
}) {
  const [until, setUntil] = useState(""),
    [grace, setGrace] = useState(term.dias_gracia ?? 7),
    [emergency, setEmergency] = useState(""),
    [message, setMessage] = useState(""),
    [pending, start] = useTransition();
  const router = useRouter();
  return (
    <>
      {" "}
      <details className="sheet-tools">
        <summary>
          Opciones avanzadas · Plazos y reapertura de emergencia
        </summary>
        <p>
          Fin del trimestre: {term.fecha_fin}. Plazo adicional:{" "}
          {term.dias_gracia ?? 7} días. Toda reapertura queda auditada y vence
          automáticamente.
        </p>
        <div className="academic-filter-row">
          <label>
            Días adicionales
            <input
              type="number"
              min={0}
              max={30}
              value={grace}
              onChange={(e) => setGrace(Number(e.target.value))}
            />
          </label>
          <label>
            Reabrir hasta (hora de Bolivia)
            <input
              type="datetime-local"
              value={until}
              onChange={(e) => setUntil(e.target.value)}
            />
          </label>
          <label>
            Motivo obligatorio
            <input
              value={emergency}
              maxLength={500}
              onChange={(e) => setEmergency(e.target.value)}
            />
          </label>
          <button
            type="button"
            disabled={pending || emergency.trim().length < 10}
            onClick={async () => {
              if (
                !(await confirmAction(
                  "¿Actualizar el plazo de carga de notas de este trimestre?",
                ))
              )
                return;
              start(async () => {
                const r = await reopenTerm(term.id, grace, until, emergency);
                if (r.error) setMessage(r.error);
                else {
                  onUpdated();
                  router.refresh();
                  setMessage("Plazo actualizado.");
                }
              });
            }}
          >
            Aplicar plazo
          </button>
        </div>
      </details>
      {message && (
        <p role="status" className="operation-feedback">
          {message}
        </p>
      )}
    </>
  );
}
