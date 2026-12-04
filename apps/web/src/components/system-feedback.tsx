"use client";
import { useEffect, useRef, useState, useTransition, Suspense } from "react";
import { usePathname, useSearchParams, useRouter } from "next/navigation";
import { Brand } from "./brand";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { AcademicLoading, AcademicLoadingCard } from "./academic-loading";
let resolveConfirmation: ((value: boolean) => void) | undefined;
export function confirmAction(message: string): Promise<boolean> {
  resolveConfirmation?.(false);
  return new Promise((resolve) => {
    resolveConfirmation = resolve;
    window.dispatchEvent(new CustomEvent("iber:confirm", { detail: message }));
  });
}
type GradePublication = { mode: string; count: number };
export function beginGradePublication(publication: GradePublication) {
  window.dispatchEvent(new CustomEvent("iber:grade-publication-start", { detail: publication }));
}
export function endGradePublication() {
  window.dispatchEvent(new Event("iber:grade-publication-end"));
}
export function successAction(message: string) { window.dispatchEvent(new CustomEvent("iber:success", { detail: message })); }
export function isSuccessfulOperation(message: string) { return /^(Cuenta y ficha creadas\.|Datos personales guardados\.|Cuenta guardada\.|Cuenta desactivada\.|Docente y acceso reactivados\.|Docente y acceso desactivados\.|Registro guardado correctamente\.|Estudiante (?:activado|desactivado) correctamente\.)/i.test(message); }
function Feedback() {
  const [message, setMessage] = useState(""),
    [invalid, setInvalid] = useState<{
      text: string;
      x: number;
      y: number;
    } | null>(null),
    [historyLoading, setHistoryLoading] = useState<string | null>(null);
  const [navigationPending, startNavigation] = useTransition();
  const [success, setSuccess] = useState("");
  const successDialog = useRef<HTMLDialogElement>(null);
  const publicationDialog = useRef<HTMLDialogElement>(null);
  const [publication, setPublication] = useState<GradePublication | undefined>();
  const dialog = useRef<HTMLDialogElement>(null),
    dirty = useRef(false),
    router = useRouter();
  const pathname = usePathname(),
    params = useSearchParams(),
    key = pathname + "?" + params.toString();
  useEffect(() => {
    if (!historyLoading) return;
    // Browser back/forward is handled by Next; this is only a recovery
    // timeout for a history event that never commits (not a normal navigation).
    const timer = setTimeout(() => setHistoryLoading(null), 30000);
    return () => clearTimeout(timer);
  }, [historyLoading]);
  useEffect(() => {
    setHistoryLoading(null);
  }, [key]);
  useEffect(() => {
    const ask = (e: Event) => {
      setMessage((e as CustomEvent<string>).detail);
      dialog.current?.showModal();
    };
    const showSuccess = (e: Event) => { setSuccess((e as CustomEvent<string>).detail); successDialog.current?.showModal(); };
    const showPublication = (e: Event) => {
      setPublication((e as CustomEvent<GradePublication>).detail);
      if (publicationDialog.current && !publicationDialog.current.open) publicationDialog.current.showModal();
    };
    const hidePublication = () => {
      publicationDialog.current?.close();
      setPublication(undefined);
    };
    window.addEventListener("iber:grade-publication-start", showPublication);
    window.addEventListener("iber:grade-publication-end", hidePublication);
    window.addEventListener("iber:success", showSuccess);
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
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
      const a = e.target instanceof Element ? e.target.closest("a") : null;
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download") || !a.href) return;
      const u = new URL(a.href);
      if (
        u.origin !== location.origin ||
        u.pathname + u.search === location.pathname + location.search
      )
        return;
      // Route handlers return files rather than React pages. Do not intercept them.
      const workspacePage = (u.pathname === "/panel" || u.pathname.startsWith("/panel/") || u.pathname === "/demo" || u.pathname.startsWith("/demo/")) && u.pathname !== "/panel/informes/csv";
      if (u.pathname === "/panel/informes/csv") return;
      const navigate = () => router.push(u.pathname + u.search + u.hash);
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
        if (workspacePage) startNavigation(navigate);
        else navigate();
      } else if (workspacePage) {
        // Do not stop propagation: the Link's onClick may close the mobile menu.
        // Next Link honors defaultPrevented and will not start a second navigation.
        e.preventDefault();
        startNavigation(navigate);
      }
    };
    const historyChanged = () => {
      clear();
      const path = window.location.pathname;
      const nextKey = path + "?" + new URLSearchParams(window.location.search).toString();
      if ((path === "/panel" || path.startsWith("/panel/") || path === "/demo" || path.startsWith("/demo/")) && nextKey !== key) {
        setHistoryLoading(key);
      } else {
        setHistoryLoading(null);
      }
    };
    window.addEventListener("iber:dirty", changed);
    window.addEventListener("iber:confirm", ask);
    document.addEventListener("invalid", validate, true);
    document.addEventListener("input", clear, true);
    document.addEventListener("click", click, true);
    window.addEventListener("popstate", historyChanged);
    return () => {
      window.removeEventListener("iber:dirty", changed);
      window.removeEventListener("iber:confirm", ask);
      window.removeEventListener("iber:grade-publication-start", showPublication);
      window.removeEventListener("iber:grade-publication-end", hidePublication);
      window.removeEventListener("iber:success", showSuccess);
      document.removeEventListener("invalid", validate, true);
      document.removeEventListener("input", clear, true);
      document.removeEventListener("click", click, true);
      window.removeEventListener("popstate", historyChanged);
    };
  }, [key, router, startNavigation]);
  useEffect(() => {
    if (params.get("guardado") !== "1") return;
    setSuccess("Los cambios se guardaron en el sistema."); successDialog.current?.showModal();
    const url = new URL(window.location.href); url.searchParams.delete("guardado"); window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  }, [key, params]);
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
      <dialog
        ref={publicationDialog}
        className="grade-publication-dialog"
        aria-label="Guardando calificaciones"
        onCancel={(e) => e.preventDefault()}
      >
        <AcademicLoadingCard publication={publication ?? { mode: "registrar", count: 0 }} />
      </dialog>
      <dialog ref={successDialog} className="iber-dialog iber-success-dialog" aria-labelledby="iber-success-title" onCancel={() => successDialog.current?.close()}>
        <Brand dark/><div className="iber-success-icon"><CheckCircle2 size={39}/></div><p className="iber-success-eyebrow">Operación exitosa</p><h2 id="iber-success-title">Cambios guardados correctamente</h2><p>{success}</p><button type="button" className="operation-submit" autoFocus onClick={() => successDialog.current?.close()}>Aceptar</button><small><ShieldCheck size={16}/> Acceso seguro según tu perfil</small>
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
      {(navigationPending || historyLoading === key) && <AcademicLoading />}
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
