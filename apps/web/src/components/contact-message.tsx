"use client";

import { useRef, useState } from "react";
import { Copy, Mail, MessageCircle } from "lucide-react";
import { school } from "@/lib/school";

export function ContactMessage() {
  const [name, setName] = useState("");
  const [topic, setTopic] = useState("Inscripción");
  const [body, setBody] = useState("");
  const [status, setStatus] = useState("");
  const preview = useRef<HTMLPreElement>(null);
  const message = `Hola, ${name.trim() ? `soy ${name.trim()}. ` : ""}quisiera consultar sobre: ${topic.toLowerCase()}.${body.trim() ? `\n\n${body.trim()}` : ""}\n\nGracias.`;
  const encoded = encodeURIComponent(message);

  async function copyMessage() {
    try {
      await navigator.clipboard.writeText(message);
      setStatus("Mensaje copiado correctamente.");
    } catch {
      const selection = window.getSelection();
      if (selection && preview.current) {
        const range = document.createRange();
        range.selectNodeContents(preview.current);
        selection.removeAllRanges();
        selection.addRange(range);
        setStatus("Mensaje seleccionado. Puedes copiarlo manualmente.");
      } else {
        setStatus("Selecciona y copia el texto de la vista previa.");
      }
    }
  }

  return (
    <article className="contact-card contact-message">
      <div className="contact-icon"><Mail aria-hidden="true" /></div>
      <p className="contact-label">Escribe tu mensaje</p>
      <h2>Prepara tu consulta</h2>
      <p>Completa los campos para crear un mensaje. Tú decides cuándo y por dónde enviarlo.</p>
      <label htmlFor="contact-name">Tu nombre (opcional)</label>
      <input id="contact-name" autoComplete="name" maxLength={100} placeholder="Ej. María Quispe" value={name} onChange={e => {setName(e.target.value);setStatus("");}} />
      <label htmlFor="contact-topic">Motivo</label>
      <select id="contact-topic" value={topic} onChange={e => {setTopic(e.target.value);setStatus("");}}>
        {["Inscripción", "Atención / consulta", "Vida escolar", "Acceso a IberAcad", "Otro tema"].map(item => <option key={item}>{item}</option>)}
      </select>
      <label htmlFor="contact-body">Mensaje</label>
      <textarea id="contact-body" maxLength={1500} placeholder="Cuéntanos en qué podemos ayudarte" value={body} onChange={e => {setBody(e.target.value);setStatus("");}} />
      <p className="contact-label contact-preview-label">Vista previa</p>
      <pre ref={preview} className="contact-preview">{message}</pre>
      <div className="contact-actions">
        <a className="contact-button" href={`https://wa.me/591${school.phone}?text=${encoded}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} aria-hidden="true" /> Abrir WhatsApp</a>
        <a className="contact-button contact-button-secondary" href={`mailto:${school.email}?subject=${encodeURIComponent(`Consulta: ${topic}`)}&body=${encoded}`}><Mail size={18} aria-hidden="true" /> Correo</a>
        <button type="button" className="contact-button contact-button-secondary" onClick={copyMessage}><Copy size={18} aria-hidden="true" /> Copiar mensaje</button>
      </div>
      <p role="status" className="contact-copy-status">{status}</p>
      <p className="contact-note">No se envían ni guardan datos en IberAcad desde este formulario. Evita incluir contraseñas, documentos de identidad o información académica privada. Confirma con la institución las fechas y requisitos de inscripción.</p>
    </article>
  );
}
