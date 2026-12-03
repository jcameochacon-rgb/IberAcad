"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

export function LoginMotion() {
  const frame = useRef<HTMLIFrameElement>(null);
  const visible = useRef(true);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(preference.matches);
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const iframe = frame.current;
    if (!iframe) return;
    const sync = () => iframe.contentWindow?.postMessage({
      type: "iberacad.login-motion",
      paused: paused || reduced,
      visible: visible.current,
    }, "*");
    const observer = new IntersectionObserver(([entry]) => {
      visible.current = entry.isIntersecting;
      sync();
    });
    observer.observe(iframe);
    iframe.addEventListener("load", sync);
    sync();
    return () => {
      observer.disconnect();
      iframe.removeEventListener("load", sync);
    };
  }, [paused, reduced]);

  return (
    <>
      <div className="login-motion-background" aria-hidden="true">
        <iframe ref={frame} title="Paisaje animado de El Alto" src="/experiencias/login-el-alto.html" sandbox="allow-scripts" tabIndex={-1} />
      </div>
      {!reduced && (
        <button type="button" className="login-motion-toggle" onClick={() => setPaused((value) => !value)}>
          {paused ? <Play size={15} aria-hidden="true" /> : <Pause size={15} aria-hidden="true" />}
          {paused ? "Reproducir fondo" : "Pausar fondo"}
        </button>
      )}
    </>
  );
}
