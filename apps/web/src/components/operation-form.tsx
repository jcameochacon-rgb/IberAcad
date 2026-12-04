"use client";
import { confirmAction, successAction, isSuccessfulOperation } from "./system-feedback";
import { useActionState, useRef } from "react";
export function OperationForm({
  action,
  children,
  label = "Guardar",
  danger = false,
  confirmMessage = "¿Confirmas esta eliminación? La operación puede ser rechazada si existen registros relacionados.",
}: {
  action: (state: string, form: FormData) => Promise<string>;
  children: React.ReactNode;
  label?: string;
  danger?: boolean;
  confirmMessage?: string;
}) {
  const [message, submit, pending] = useActionState(async (previous: string, form: FormData) => { const result = await action(previous, form); if (isSuccessfulOperation(result)) successAction(result); return result; }, "");
  const approved = useRef(false);
  return (
    <form
      action={submit}
      onSubmit={async (e) => {
        if (!danger || approved.current) { approved.current=false; return; }
        e.preventDefault(); const form=e.currentTarget;
        if(await confirmAction(confirmMessage)){approved.current=true;form.requestSubmit();}
      }}
      className={`operation-form ${danger ? "is-danger" : ""}`}
    >
      {children}
      <button
        disabled={pending}
        className="operation-submit disabled:opacity-50"
      >
        {pending ? "Procesando…" : label}
      </button>
      {message && (
        <p role="status" className="operation-feedback">
          {message}
        </p>
      )}
    </form>
  );
}
