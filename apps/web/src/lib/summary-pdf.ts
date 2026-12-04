import type { Listing, PanelModel } from "./data/model";
import type { PDFFont, PDFPage, PDFImage } from "pdf-lib";

// The same authorized data as the dashboard, without its navigation or CSS.
export function summaryIndicators(model: PanelModel): [string, number][] {
  return [
    [model.role === "PADRE" ? "Hijos vinculados" : model.role === "ESTUDIANTE" ? "Ficha personal" : "Estudiantes visibles", model.studentCount],
    ["Calificaciones publicadas", model.publishedGrades],
    ["Registros de asistencia", model.attendanceCount],
    [model.role === "PADRE" || model.role === "ESTUDIANTE" ? "Cursos vinculados" : "Cursos visibles", model.courseCount],
  ];
}
export function summaryListings(model: PanelModel): Listing[] {
  const keys = model.role === "PADRE" || model.role === "ESTUDIANTE"
    ? (["calificaciones", "asistencia", "horarios"] as const)
    : (["asistencia", "calificaciones", "horarios"] as const);
  return keys.map(key => model.listings[key]);
}

// Standard PDF fonts support Latin-1. Keep Spanish accents and use an explicit
// fallback for unsupported characters instead of failing to generate the file.
function safeText(value: unknown): string {
  return String(value ?? "Sin dato").normalize("NFC")
    .replace(/[\u2010-\u2015]/g, "-").replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"').replace(/\u2026/g, "...")
    .replace(/[\r\n\t]+/g, " ").replace(/[^\x20-\x7e\xa0-\xff]/g, "?");
}
export function wrapSummaryText(value: unknown, width: number, size: number, font: Pick<PDFFont, "widthOfTextAtSize">): string[] {
  const result: string[] = [];
  let line = "";
  const fits = (text: string) => font.widthOfTextAtSize(text, size) <= width;
  for (const word of safeText(value).split(/\s+/).filter(Boolean)) {
    if (line && fits(`${line} ${word}`)) { line += ` ${word}`; continue; }
    if (line) { result.push(line); line = ""; }
    for (const char of word) {
      if (line && !fits(line + char)) { result.push(line); line = ""; }
      line += char;
    }
  }
  if (line) result.push(line);
  return result.length ? result : ["-"];
}

const roles: Record<PanelModel["role"], string> = {
  DIRECTOR: "Dirección", SECRETARIA: "Secretaría", DOCENTE: "Docente", PADRE: "Padre / tutor", ESTUDIANTE: "Estudiante",
};
export async function createSummaryPdf(model: PanelModel, now = new Date(), logoBytes?: ArrayBuffer): Promise<Blob> {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  doc.setTitle("IberAcad - Resumen académico");
  doc.setAuthor("Unidad Educativa Iberdrola A");
  const normal = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const C = { navy: rgb(.063,.176,.29), blue: rgb(.075,.31,.52), teal: rgb(.065,.48,.55), pale: rgb(.91,.95,.98), zebra: rgb(.96,.98,.99), line: rgb(.81,.86,.9), text: rgb(.12,.20,.30), muted: rgb(.32,.39,.46), white: rgb(1,1,1), green: rgb(.10,.40,.26), red: rgb(.68,.15,.18), amber: rgb(.52,.34,.06) };
  const W = 841.89, H = 595.28, M = 32, U = W-2*M, floor = 55;
  let emblem: PDFImage | undefined;
  if (logoBytes) { try { emblem = await doc.embedJpg(logoBytes); } catch { /* a missing logo must not block the report */ } }
  const stamp = new Intl.DateTimeFormat("es-BO", {timeZone:"America/La_Paz", day:"2-digit", month:"2-digit", year:"numeric", hour:"2-digit", minute:"2-digit", hourCycle:"h23"}).format(now);
  const year = model.year ?? "Sin configurar";
  let page!: PDFPage;
  let y = 0;
  const text = (value: unknown, x: number, baseline: number, size = 10, font = normal, color = C.text) => page.drawText(safeText(value), {x, y:baseline, font, size, color});
  const lines = (value: unknown, x: number, top: number, width: number, size: number, font = normal, color = C.text) => {
    const list = wrapSummaryText(value, width, size, font);
    list.forEach((line, i) => text(line, x, top-size-i*(size+3),size,font,color));
    return list.length*(size+3);
  };
  const newPage = () => {
    page = doc.addPage([W,H]);
    page.drawRectangle({x:0,y:H-83,width:W,height:83,color:C.navy});
    page.drawRectangle({x:0,y:H-87,width:W,height:4,color:C.teal});
    let x = M;
    if (emblem) {
      const scale = Math.min(48/emblem.width,48/emblem.height);
      page.drawRectangle({x:M,y:H-65,width:54,height:54,color:C.white});
      page.drawImage(emblem,{x:M+(54-emblem.width*scale)/2,y:H-65+(54-emblem.height*scale)/2,width:emblem.width*scale,height:emblem.height*scale}); x+=68;
    }
    text("UNIDAD EDUCATIVA IBERDROLA A",x,H-25,10,bold,C.white);
    text("Resumen académico",x,H-52,23,bold,C.white);
    text("IBERACAD  /  " + (model.demo ? "DEMOSTRACIÓN" : "GESTIÓN " + year),W-M-218,H-31,11,bold,C.white);
    text("Generado: "+stamp,W-M-218,H-49,9,normal,C.white);
    y=H-105;
  };
  newPage();
  const meta = lines(`Cuenta: ${model.name}  |  Rol: ${roles[model.role]}  |  Gestión: ${year}`,M,y,U,10,bold,C.blue);
  y-=meta+13;
  const gap=10, cardW=(U-gap*3)/4;
  summaryIndicators(model).forEach(([label,value],i)=>{
    const x=M+i*(cardW+gap);
    page.drawRectangle({x,y:y-70,width:cardW,height:70,color:C.pale,borderColor:C.line,borderWidth:.6});
    page.drawRectangle({x,y:y-70,width:3,height:70,color:C.teal});
    lines(label,x+12,y-9,cardW-24,10,bold,C.blue);
    text(value.toLocaleString("es-BO"),x+12,y-54,25,bold,C.navy);
  });
  y-=83;
  if (model.terms.length) {
    y-=lines("Trimestres: "+model.terms.map(t=>`${t.number} - ${t.state}`).join("   |   "),M,y,U,10,normal,C.muted)+8;
  }
  y-=lines("El documento contiene todos los registros cargados en el resumen de esta cuenta. Los totales pueden incluir más registros; para consultar el historial completo, utiliza cada módulo.",M,y,U,9,normal,C.muted)+14;
  for (const listing of summaryListings(model)) {
    const columns = listing.columns;
    if (!columns.length) continue;
    const weights=columns.map(c=>c.key==="student"||c.key==="name"?2.7:c.key==="subject"||c.key==="teacher"?2:c.key==="grade"||c.key==="term"||c.key==="period"?0.85:c.key==="date"||c.key==="time"?1.25:1.15);
    const sum=weights.reduce((a,b)=>a+b,0), widths=weights.map(w=>w/sum*U);
    const headerLines=columns.map((c,i)=>wrapSummaryText(c.label,widths[i]-12,9,bold));
    const headerH=Math.max(27,Math.max(...headerLines.map(l=>l.length))*12+10);
    const sectionHeader=(continued=false)=>{
      text(listing.title+(continued?" (continuación)":""),M,y-15,16,bold,C.navy);y-=23;
      const detail=`${listing.rows.length} registros incluidos de ${listing.total} visibles`;
      y-=lines(detail,M,y,U,9,normal,C.muted)+6;
      page.drawRectangle({x:M,y:y-headerH,width:U,height:headerH,color:C.blue});
      let x=M;
      headerLines.forEach((ls,i)=>{ls.forEach((l,j)=>text(l,x+6,y-13-j*12,9,bold,C.white));x+=widths[i];});
      y-=headerH;
    };
    if(y-floor<100+headerH)newPage();
    sectionHeader();
    if(!listing.rows.length){
      page.drawRectangle({x:M,y:y-27,width:U,height:27,color:C.zebra,borderColor:C.line,borderWidth:.5});
      text("No hay registros disponibles para esta cuenta.",M+8,y-17,10,normal,C.muted);y-=27;
    }
    listing.rows.forEach((row,index)=>{
      const cells=columns.map((c,i)=>wrapSummaryText(row.cells[c.key] ?? "-",widths[i]-12,9,normal));
      const lineCount=Math.max(...cells.map(c=>c.length));
      let start=0;
      // Split exceptionally long rows without dropping text or overlapping the footer.
      while(start<lineCount){
        if(y-floor<24){newPage();sectionHeader(true);}
        const available=Math.max(1,Math.floor((y-floor-10)/12));
        const count=Math.min(available,lineCount-start), height=Math.max(23,count*12+10);
        if(y-height<floor){newPage();sectionHeader(true);continue;}
        page.drawRectangle({x:M,y:y-height,width:U,height,color:index%2?C.zebra:C.white,borderColor:C.line,borderWidth:.45});
        let x=M;
        cells.forEach((cell,i)=>{
          const c=columns[i];
          const semantic=c.key==="status"||c.key==="state"||c.key==="grade";
          const ink=semantic&&row.tone?row.tone==="success"?C.green:row.tone==="danger"?C.red:C.amber:C.text;
          cell.slice(start,start+count).forEach((l,j)=>text(l,x+6,y-13-j*12,9,normal,ink));
          x+=widths[i];
        });
        y-=height;start+=count;
        if(start<lineCount){newPage();sectionHeader(true);}
      }
    });
    y-=20;
  }
  const pages=doc.getPages();
  pages.forEach((p,index)=>{
    page=p;
    page.drawLine({start:{x:M,y:42},end:{x:W-M,y:42},thickness:.6,color:C.line});
    text("Documento de consulta académica - No sustituye una libreta oficial.",M,27,8,normal,C.muted);
    const number=`Página ${index+1} de ${pages.length}`;
    text(number,W-M-normal.widthOfTextAtSize(number,9),27,9,normal,C.muted);
  });
  return new Blob([(await doc.save()) as Uint8Array<ArrayBuffer>],{type:"application/pdf"});
}
