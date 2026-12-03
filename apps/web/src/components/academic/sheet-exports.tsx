"use client";
import { useState } from "react";
import { safeCell, type SheetExport } from "@/lib/institutional-sheets";
export function SheetExports({ sheet }: { sheet: SheetExport }) {
  const [busy, setBusy] = useState(""),
    [message, setMessage] = useState("");
  async function download(format: string) {
    setBusy(format);
    setMessage("");
    try {
      const name =
        "IberAcad_" +
        sheet.title.replace(/[^a-zA-Z0-9]/g, "_").slice(0, 60) +
        "." +
        format;
      let blob: Blob;
      const date = new Date().toLocaleString("es-BO", {
        timeZone: "America/La_Paz",
      });
      if (format === "csv") {
        const lines = [
          [sheet.title],
          ...sheet.meta.map(([a, b]) => [a, b]),
          ["Generado (Bolivia)", date],
          sheet.headers,
          ...sheet.rows,
        ];
        blob = new Blob(
          [
            "\ufeff" +
              lines
                .map((row) =>
                  row
                    .map((v) => '"' + safeCell(v).replaceAll('"', '""') + '"')
                    .join(";"),
                )
                .join("\r\n"),
          ],
          { type: "text/csv;charset=utf-8" },
        );
      } else if (format === "xlsx") {
        const Excel = await import("exceljs");
        const workbook = new Excel.Workbook();
        const ws = workbook.addWorksheet("Registro");
        const columns = sheet.headers.length;
        ws.addRow([sheet.title]);
        ws.mergeCells(1, 1, 1, columns);
        for (const [a, b] of sheet.meta) ws.addRow([a, b]);
        ws.addRow(["Generado (Bolivia)", date]);
        ws.addRow([]);
        if (sheet.groups) {
          const row = ws.addRow([]);
          let col = 1;
          for (const g of sheet.groups) {
            row.getCell(col).value = g.label;
            if (g.span > 1)
              ws.mergeCells(row.number, col, row.number, col + g.span - 1);
            col += g.span;
          }
        }
        const head = ws.addRow(sheet.headers);
        head.font = { bold: true, color: { argb: "FFFFFF" } };
        head.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "176B86" },
        };
        head.height = 60;
        for (const row of sheet.rows)
          ws.addRow(row.map((v) => (typeof v === "number" ? v : safeCell(v))));
        ws.eachRow((r) =>
          r.eachCell((c) => {
            c.alignment = { vertical: "middle", wrapText: true };
            c.border = {
              top: { style: "thin", color: { argb: "BED8E0" } },
              bottom: { style: "thin", color: { argb: "BED8E0" } },
              left: { style: "thin", color: { argb: "BED8E0" } },
              right: { style: "thin", color: { argb: "BED8E0" } },
            };
          }),
        );
        ws.columns.forEach((c, i) => {
          c.width =
            i === 1
              ? 35
              : i === 0
                ? 6
                : sheet.title.includes("ASISTENCIA")
                  ? 5
                  : 14;
        });
        ws.views = [{ state: "frozen", xSplit: 2, ySplit: head.number }];
        ws.autoFilter = {
          from: { row: head.number, column: 1 },
          to: { row: head.number, column: columns },
        };
        ws.pageSetup = {
          orientation: "landscape",
          paperSize: 9,
          fitToPage: true,
          fitToWidth: 1,
          fitToHeight: 0,
          printTitlesRow: `1:${head.number}`,
        };
        blob = new Blob([(await workbook.xlsx.writeBuffer()) as ArrayBuffer], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        });
      } else if (format === "docx") {
        const w = await import("docx");
        const pageWidth = sheet.headers.length > 20 ? 22811 : 15838;
        const columnWidths = sheet.headers.map((_, i) =>
          i === 0
            ? 500
            : i === 1
              ? 3600
              : Math.floor((pageWidth - 4100) / (sheet.headers.length - 2)),
        );
        const cell = (v: unknown, header = false, span = 1, index = 0) =>
          new w.TableCell({
            width: {
              size: columnWidths
                .slice(index, index + span)
                .reduce((a, b) => a + b, 0),
              type: w.WidthType.DXA,
            },
            columnSpan: span,
            shading: header ? { fill: "E3F1F5" } : undefined,
            children: [
              new w.Paragraph({
                children: [
                  new w.TextRun({
                    text: String(v ?? ""),
                    bold: header,
                    font: "Arial",
                    size: sheet.headers.length > 20 ? 14 : 18,
                  }),
                ],
              }),
            ],
          });
        const rows = [
          ...(sheet.groups
            ? [
                new w.TableRow({
                  tableHeader: true,
                  children: sheet.groups.map((g, i) =>
                    cell(
                      g.label,
                      true,
                      g.span,
                      sheet.groups!.slice(0, i).reduce((n, x) => n + x.span, 0),
                    ),
                  ),
                }),
              ]
            : []),
          new w.TableRow({
            tableHeader: true,
            children: sheet.headers.map((v, i) => cell(v, true, 1, i)),
          }),
          ...sheet.rows.map(
            (r) =>
              new w.TableRow({
                cantSplit: true,
                children: r.map((v, i) => cell(v, false, 1, i)),
              }),
          ),
        ];
        const doc = new w.Document({
          styles: {
            default: {
              document: {
                run: { font: "Arial", size: 18 },
                paragraph: { spacing: { after: 80 } },
              },
            },
          },
          sections: [
            {
              properties: {
                page: {
                  size: {
                    orientation: w.PageOrientation.LANDSCAPE,
                    width: sheet.headers.length > 20 ? 16838 : 11906,
                    height: sheet.headers.length > 20 ? 23811 : 16838,
                  },
                  margin: { top: 500, bottom: 500, left: 500, right: 500 },
                },
              },
              children: [
                new w.Paragraph({
                  text: sheet.title,
                  heading: w.HeadingLevel.HEADING_1,
                }),
                ...sheet.meta.map(
                  ([a, b]) =>
                    new w.Paragraph({
                      children: [
                        new w.TextRun({ text: a + ": ", bold: true }),
                        new w.TextRun(b),
                      ],
                    }),
                ),
                new w.Paragraph("Generado (Bolivia): " + date),
                new w.Table({
                  width: { size: pageWidth, type: w.WidthType.DXA },
                  columnWidths,
                  layout: w.TableLayoutType.FIXED,
                  rows,
                }),
              ],
            },
          ],
        });
        blob = await w.Packer.toBlob(doc);
      } else {
        const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
        const doc = await PDFDocument.create();
        const font = await doc.embedFont(StandardFonts.Helvetica);
        const bold = await doc.embedFont(StandardFonts.HelveticaBold);
        const width = sheet.headers.length > 20 ? 1191 : 842,
          height = sheet.headers.length > 20 ? 842 : 595,
          margin = 28;
        const total = sheet.headers.length;
        const widths = sheet.headers.map((_, i) =>
          i === 1
            ? 180
            : i === 0
              ? 28
              : (width - 2 * margin - 208) / (total - 2),
        );
        const clean = (s: unknown) =>
          String(s ?? "").replace(/[^\x20-\x7E\u00A0-\u00FF]/g, "-");
        const wrap = (s: unknown, w: number, size: number) => {
          const words = clean(s)
            .split(/\s+/)
            .flatMap((word) => {
              const parts: string[] = [];
              let part = "";
              for (const ch of word) {
                if (part && font.widthOfTextAtSize(part + ch, size) > w - 8) {
                  parts.push(part);
                  part = "";
                }
                part += ch;
              }
              if (part) parts.push(part);
              return parts;
            });
          const out: string[] = [];
          let line = "";
          for (const word of words) {
            if (
              font.widthOfTextAtSize(line + " " + word, size) > w - 8 &&
              line
            ) {
              out.push(line);
              line = word;
            } else line += (line ? " " : "") + word;
          }
          out.push(line);
          return out;
        };
        let page = doc.addPage([width, height]),
          y = height - margin;
        const text = (s: string, size = 10, weight = false) => {
          page.drawText(clean(s), {
            x: margin,
            y: y - size,
            size,
            font: weight ? bold : font,
          });
          y -= size + 6;
        };
        const drawRow = (values: unknown[], header = false) => {
          const size = total > 25 ? 7 : 9;
          const lines = values.map((v, i) => wrap(v, widths[i], size));
          const rh = Math.max(
            25,
            ...lines.map((x) => x.length * (size + 3) + 10),
          );
          let x = margin;
          for (let i = 0; i < values.length; i++) {
            page.drawRectangle({
              x,
              y: y - rh,
              width: widths[i],
              height: rh,
              borderWidth: 0.4,
              borderColor: rgb(0.65, 0.77, 0.82),
              color: header ? rgb(0.87, 0.94, 0.96) : rgb(1, 1, 1),
            });
            lines[i].forEach((line, j) =>
              page.drawText(line, {
                x: x + 4,
                y: y - 10 - j * (size + 3),
                size,
                font: header ? bold : font,
              }),
            );
            x += widths[i];
          }
          y -= rh;
        };
        const heading = () => {
          text(sheet.title, 15, true);
          for (const line of wrap(
            sheet.meta.map(([a, b]) => a + ": " + b).join(" · "),
            width - 2 * margin,
            9,
          ))
            text(line, 9);
          text("Generado (Bolivia): " + date, 8);
          if (sheet.groups) {
            let x = margin,
              col = 0;
            for (const g of sheet.groups) {
              const w = widths
                .slice(col, col + g.span)
                .reduce((s, n) => s + n, 0);
              page.drawRectangle({
                x,
                y: y - 22,
                width: w,
                height: 22,
                borderWidth: 0.4,
                borderColor: rgb(0.5, 0.7, 0.8),
                color: rgb(0.85, 0.93, 0.96),
              });
              page.drawText(clean(g.label), {
                x: x + 4,
                y: y - 14,
                size: 8,
                font: bold,
              });
              x += w;
              col += g.span;
            }
            y -= 22;
          }
          drawRow(sheet.headers, true);
        };
        heading();
        for (const r of sheet.rows) {
          const h = Math.max(
            25,
            ...r.map(
              (v, i) =>
                wrap(v, widths[i], total > 25 ? 7 : 9).length *
                  ((total > 25 ? 7 : 9) + 3) +
                10,
            ),
          );
          if (y - h < margin) {
            page = doc.addPage([width, height]);
            y = height - margin;
            heading();
          }
          drawRow(r);
        }
        doc
          .getPages()
          .forEach((p, i) =>
            p.drawText(`${i + 1} / ${doc.getPageCount()}`, {
              x: width - 75,
              y: 12,
              size: 8,
              font,
            }),
          );
        blob = new Blob([(await doc.save()) as Uint8Array<ArrayBuffer>], {
          type: "application/pdf",
        });
      }
      if (window.ReactNativeWebView) {
        const reader = new FileReader();
        reader.onload = () =>
          window.ReactNativeWebView?.postMessage(
            JSON.stringify({
              type: "iberacad.file",
              name,
              mime: blob.type,
              data: String(reader.result).split(",")[1],
            }),
          );
        reader.readAsDataURL(blob);
        setMessage("Preparando archivo para compartir desde la app.");
      } else {
        const href = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = href;
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(href), 1000);
        setMessage("Archivo generado.");
      }
    } catch {
      setMessage("No se pudo generar el archivo. Inténtalo de nuevo.");
    } finally {
      setBusy("");
    }
  }
  return (
    <div className="sheet-exports">
      <span>Exportar planilla</span>
      {["docx", "xlsx", "pdf", "csv"].map((f) => (
        <button
          type="button"
          disabled={!!busy}
          key={f}
          onClick={() => download(f)}
        >
          {busy === f
            ? "Generando…"
            : { docx: "Word", xlsx: "Excel", pdf: "PDF", csv: "CSV" }[f]}
        </button>
      ))}
      {message && <small role="status">{message}</small>}
    </div>
  );
}
