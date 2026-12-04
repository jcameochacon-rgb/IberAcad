"use client";
import type { PanelModel } from "@/lib/data/model";
import { Download, LoaderCircle } from "lucide-react";
import { useState } from "react";
import { createSummaryPdf } from "@/lib/summary-pdf";

export function SummaryExport({ model }: { model: PanelModel }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function download() {
    setBusy(true); setMessage("");
    try {
      const logo = await fetch("/colegio/iberdrola_escudo.jpg")
        .then(r => r.ok ? r.arrayBuffer() : undefined).catch(() => undefined);
      const blob = await createSummaryPdf(model, new Date(), logo);
      const name = `IberAcad_Resumen_${model.year ?? "Sin_gestion"}.pdf`;
      if (window.ReactNativeWebView) {
        const data = await new Promise<string>((resolve,reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result).split(",")[1]);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        window.ReactNativeWebView.postMessage(JSON.stringify({type:"iberacad.file",name,mime:blob.type,data}));
        setMessage("PDF preparado para compartir o guardar en la aplicación.");
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a"); a.href=url; a.download=name;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(()=>URL.revokeObjectURL(url), 3000);
        setMessage("PDF generado correctamente.");
      }
    } catch { setMessage("No se pudo generar el PDF. Intenta nuevamente."); }
    finally { setBusy(false); }
  }
  return <div>
    <button type="button" className="summary-export portal-button disabled:opacity-60" disabled={busy} onClick={download}>
      {busy ? <LoaderCircle size={17} className="animate-spin"/> : <Download size={17}/>}
      {busy ? "Generando PDF…" : "Generar PDF del resumen"}
    </button>
    {message && <p role="status" className="mb-4 text-sm text-slate-600">{message}</p>}
  </div>;
}
