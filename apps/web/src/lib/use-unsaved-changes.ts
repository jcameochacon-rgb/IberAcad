"use client";
import { useEffect } from "react";
export function useUnsavedChanges(dirty: boolean) {
  useEffect(() => {
    window.dispatchEvent(new CustomEvent("iber:dirty", { detail: dirty }));
    if (!dirty) return;
    const unload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", unload);
    return () => {
      window.dispatchEvent(new CustomEvent("iber:dirty", { detail: false }));
      window.removeEventListener("beforeunload", unload);
    };
  }, [dirty]);
}
