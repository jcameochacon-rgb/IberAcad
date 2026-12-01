"use client";
import { useEffect, useRef, useState, Suspense } from "react";
import { usePathname, useSearchParams, useRouter } from "next/navigation";
import { AcademicLoading } from "./academic-loading";
let resolveConfirmation: ((value: boolean) => void) | undefined;
export function confirmAction(message: string): Promise<boolean> {
  resolveConfirmation?.(false);
  return new Promise((resolve) => {
    resolveConfirmation = resolve;
    window.dispatchEvent(new CustomEvent("iber:confirm", { detail: message }));
  });
}
function Feedback() {
  const [message, setMessage] = useState(""),
    [invalid, setInvalid] = useState<{
      text: string;
      x: number;
      y: number;
    } | null>(null),
    [loading, setLoading] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null),
    dirty = useRef(false),
    router = useRouter();
  const pathname = usePathname(),
    params = useSearchParams(),
    key = pathname + "?" + params.toString();
  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => setLoading(null), 15000);
    return () => clearTimeout(timer);
  }, [loading]);
  useEffect(() => {
    const ask = (e: Event) => {
      setMessage((e as CustomEvent<string>).detail);
      dialog.current?.showModal();
    };
    const validate = (e: Event) => {
      e.preventDefault();
      const el = e.target as HTMLInputElement;
      el.focus();
      const b = (
        el.closest(".iber-select")?.querySelector("button") || el
      ).getBoundingClientRect();
      setInvalid({
        text: el.validity.valueMissing
          ? "Completa este campo para continuar."
          : el.validity.typeMismatch
            ? "Escribe un correo electrónico válido."
            : el.validationMessage,
        x: Math.max(12, Math.min(b.left, innerWidth - 310)),
        y: Math.min(b.bottom + 8, innerHeight - 100),
      });
    };
    const clear = () => setInvalid(null);
    const changed = (e: Event) => {
      dirty.current = Boolean((e as CustomEvent).detail);
    };
    const click = async (e: MouseEvent) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
      const a = (e.target as Element).closest("a");
      if (!a || a.target || a.download || !a.href) return;
      const u = new URL(a.href);
      if (
        u.origin !== location.origin ||
        u.pathname + u.search === location.pathname + location.search
      )
        return;
      if (dirty.current) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (
          !(await confirmAction(
            "Tienes cambios sin guardar. ¿Descartarlos y continuar?",
          ))
        )
          return;
        dirty.current = false;
        setLoading(key);
        router.push(u.pathname + u.search + u.hash);
      } else if (u.pathname.startsWith("/panel")) setLoading(key);
    };
    window.addEventListener("iber:dirty", changed);
    window.addEventListener("iber:confirm", ask);
    document.addEventListener("invalid", validate, true);
    document.addEventListener("input", clear, true);
    document.addEventListener("click", click, true);
    window.addEventListener("popstate", clear);
    return () => {
      window.removeEventListener("iber:dirty", changed);
      window.removeEventListener("iber:confirm", ask);
      document.removeEventListener("invalid", validate, true);
      document.removeEventListener("input", clear, true);
      document.removeEventListener("click", click, true);
      window.removeEventListener("popstate", clear);
    };
  }, [key, router]);
  const close = (v: boolean) => {
    dialog.current?.close();
    resolveConfirmation?.(v);
    resolveConfirmation = undefined;
  };
  return (
    <>
      <dialog
        ref={dialog}
        className="iber-dialog"
        onCancel={(e) => {
          e.preventDefault();
          close(false);
        }}
      >
        <div className="iber-dialog-icon">✓</div>
        <h2>Confirma tu decisión</h2>
        <p>{message}</p>
        <div className="iber-dialog-actions">
          <button type="button" autoFocus onClick={() => close(false)}>
            Cancelar
          </button>
          <button
            type="button"
            className="operation-submit"
            onClick={() => close(true)}
          >
            Confirmar
          </button>
        </div>
      </dialog>
      {invalid && (
        <div
          className="iber-validation"
          role="alert"
          style={{ left: invalid.x, top: invalid.y }}
        >
          {invalid.text}
          <button
            type="button"
            aria-label="Cerrar mensaje"
            onClick={() => setInvalid(null)}
          >
            ×
          </button>
        </div>
      )}
      {loading === key && <AcademicLoading />}
    </>
  );
}
export function SystemFeedback() {
  return (
    <Suspense fallback={null}>
      <Feedback />
    </Suspense>
  );
}
