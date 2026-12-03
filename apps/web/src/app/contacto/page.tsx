import { ContactLinks } from "@/components/contact-links";
import { ContactMessage } from "@/components/contact-message";
import { VisualMotion } from "@/components/visual-motion";
import { ScrollExperience } from "@/components/scroll-experience";
import { ArrowUpRight, MapPin, Phone, MessageCircle } from "lucide-react";
import { school } from "@/lib/school";
import { PublicNav } from "@/components/public-nav";

export const metadata = { title: "Contacto y ubicación" };

export default function Page() {
  return (
    <>
      <PublicNav />
      <main className="contact-page public-detail-page">
        <ScrollExperience scene="contacto" title="Contacto y ubicación" />
        <h1 className="sr-only">Contacto y ubicación</h1>
        <VisualMotion>
        <section id="contacto" className="contact-content">
          <header className="contact-intro" data-reveal>
            <p className="eyebrow">CANALES DE ATENCIÓN</p>
            <h2 className="contact-main-heading">Estamos en <span>El Alto.</span></h2>
            <p>Para consultas sobre inscripciones o la vida escolar, escríbenos o llámanos. Prepara tu mensaje y envíalo por el canal que prefieras.</p>
          </header>
          <div className="contact-grid">
            <div className="contact-channels">
              <article className="contact-card" data-reveal>
                <div className="contact-icon"><MapPin aria-hidden="true" /></div>
                <p className="contact-label">Visítanos</p>
                <h2>{school.address}</h2>
                <p>El Alto, La Paz, Bolivia</p>
                <a className="contact-link" href={school.mapUrl} target="_blank" rel="noopener noreferrer">Buscar la dirección en Maps <ArrowUpRight size={16} aria-hidden="true" /></a>
              </article>
              <article className="contact-card" data-reveal>
                <div className="contact-icon"><Phone aria-hidden="true" /></div>
                <p className="contact-label">Llámanos</p>
                <h2>+591 {school.phone}</h2>
                <p>Canal de contacto facilitado por la institución.</p>
                <a className="contact-button" href={`tel:+591${school.phone}`}>Llamar</a>
              </article>
              <article className="contact-card" data-reveal>
                <div className="contact-icon"><MessageCircle aria-hidden="true" /></div>
                <p className="contact-label">Otros canales</p>
                <h2>Sigamos en contacto</h2>
                <ContactLinks />
              </article>
            </div>
            <ContactMessage />
          </div>
          <section className="contact-map" aria-labelledby="contact-map-title">
            <h2 id="contact-map-title">Encuentra nuestra unidad educativa</h2>
            <p>Consulta la ubicación en Google Maps y planifica tu visita.</p>
          <iframe
            title="Ubicación de la Unidad Educativa Iberdrola"
            src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d1760.1110592138716!2d-68.19010401041183!3d-16.592206156533436!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x915ed8e22c2f0f37%3A0xb3afc238749ed936!2sUnidad%20Educativa%20Iberdrola%2C%20El%20Alto!5e0!3m2!1ses!2sbo!4v1795480647407!5m2!1ses!2sbo"
            width="600"
            height="450"
            style={{ border: 0, width: "100%", borderRadius: 24 }}
            allowFullScreen
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
          />
          </section>
        </section>
      </VisualMotion>
      </main>
    </>
  );
}
