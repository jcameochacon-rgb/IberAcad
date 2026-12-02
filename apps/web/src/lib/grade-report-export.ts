import type { GradePlan, PlanCell } from "./grade-report-layout";
const mime = {xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",pdf:"application/pdf"};
export async function exportGradePlan(plan: GradePlan, format: "xlsx"|"docx"|"pdf"): Promise<Blob> {
  const {widths,headers,rows,heights} = plan;
  if (format === "xlsx") {
    const Excel = await import("exceljs"); const wb = new Excel.Workbook(); const ws = wb.addWorksheet("Calificaciones");
    ws.columns = widths.map(w=>({width:w/6.1}));
    const border = {style:"thin" as const,color:{argb:"FF000000"}};
    [...headers,...rows].forEach((cells,i)=>{
      const r=ws.getRow(i+1);r.height=i<heights.length?heights[i]:15;let col=1;
      for(const c of cells){if(c.covered){col+=c.span;continue;}if(c.span>1 || (c.rowSpan || 1)>1)ws.mergeCells(i+1,col,i+(c.rowSpan||1),col+c.span-1);const v=r.getCell(col);v.value=c.text;v.font={name:"Arial Narrow",size:i===0?14:i===1?11:8,bold:c.bold,color:{argb:c.red?"FFFF0000":"FF000000"}};v.alignment={horizontal:c.left?"left":"center",vertical:"middle",wrapText:true,textRotation:c.vertical?90:0};v.fill={type:"pattern",pattern:"solid",fgColor:{argb:"FF"+c.color}};for(let j=0;j<c.span;j++)r.getCell(col+j).border={top:border,bottom:border,left:border,right:border};col+=c.span;}
    });
    ws.views=[{state:"frozen",xSplit:2,ySplit:headers.length}];ws.pageSetup={orientation:"landscape",paperSize:undefined,fitToPage:true,fitToWidth:1,fitToHeight:0,printTitlesRow:`1:${headers.length}`,margins:{left:.2,right:.2,top:.25,bottom:.25,header:.1,footer:.1}};
    return new Blob([(await wb.xlsx.writeBuffer()) as ArrayBuffer],{type:mime.xlsx});
  }
  if (format === "docx") {
    const w=await import("docx");const usable=15240;const sum=widths.reduce((s,v)=>s+v,0);const ww=widths.map(v=>Math.floor(v/sum*usable));const tableWidth=ww.reduce((s,v)=>s+v,0);
    const tr=[...headers,...rows].map((cells,i)=>{let col=0;return new w.TableRow({tableHeader:i<headers.length,cantSplit:true,height:{value:(i<heights.length?heights[i]:15)*20,rule:w.HeightRule.ATLEAST},children:cells.flatMap(c=>{const width=ww.slice(col,col+c.span).reduce((s,v)=>s+v,0);col+=c.span;if(c.covered)return [];return [new w.TableCell({rowSpan:c.rowSpan,columnSpan:c.span,width:{size:width,type:w.WidthType.DXA},shading:{fill:c.color},verticalAlign:w.VerticalAlign.CENTER,textDirection:c.vertical?w.TextDirection.BOTTOM_TO_TOP_LEFT_TO_RIGHT:undefined,margins:{top:15,bottom:15,left:25,right:25},children:[new w.Paragraph({alignment:c.left?w.AlignmentType.LEFT:w.AlignmentType.CENTER,spacing:{after:0,before:0},children:[new w.TextRun({text:String(c.text),font:"Arial Narrow",size:i===0?24:i===1?18:16,bold:c.bold,color:c.red?"FF0000":"000000"})]})]})];})});});
    const doc=new w.Document({sections:[{properties:{page:{size:{width:12240,height:15840,orientation:w.PageOrientation.LANDSCAPE},margin:{top:300,bottom:300,left:300,right:300}}},children:[new w.Table({width:{size:tableWidth,type:w.WidthType.DXA},columnWidths:ww,layout:w.TableLayoutType.FIXED,rows:tr})]}]});
    return w.Packer.toBlob(doc);
  }
  const {PDFDocument,StandardFonts,rgb,degrees}=await import("pdf-lib");const doc=await PDFDocument.create();const regular=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold);const W=792,H=612,M=14;const sum=widths.reduce((s,v)=>s+v,0),ww=widths.map(v=>v/sum*(W-M*2));
  const color=(hex:string)=>rgb(parseInt(hex.slice(0,2),16)/255,parseInt(hex.slice(2,4),16)/255,parseInt(hex.slice(4,6),16)/255);const clean=(s:string)=>s.replace(/[^\x20-\x7e\xa0-\xff]/g,"-");
  let page=doc.addPage([W,H]),y=H-M;
  const row=(cells:PlanCell[],height:number,index:number)=>{let x=M,col=0;for(const c of cells){const cw=ww.slice(col,col+c.span).reduce((s,v)=>s+v,0);if(c.covered){x+=cw;col+=c.span;continue;}const ch=c.rowSpan?heights.slice(index,index+c.rowSpan).reduce((s,v)=>s+v,0):height;page.drawRectangle({x,y:y-ch,width:cw,height:ch,color:color(c.color),borderColor:rgb(0,0,0),borderWidth:.35});const f=c.bold?bold:regular;const value=clean(String(c.text));const limit=(c.vertical?ch:cw)-4;const size=Math.max(3,Math.min(index===0?12:index===1?9:7,limit/Math.max(f.widthOfTextAtSize(value,1),.01)));if(value){const textWidth=f.widthOfTextAtSize(value,size);if(c.vertical)page.drawText(value,{x:x+cw/2+size/3,y:y-ch+(ch-textWidth)/2,font:f,size,rotate:degrees(90),color:c.red?rgb(1,0,0):rgb(0,0,0)});else page.drawText(value,{x:c.left?x+2:x+(cw-textWidth)/2,y:y-ch/2-size/3,font:f,size,color:c.red?rgb(1,0,0):rgb(0,0,0)});}x+=cw;col+=c.span;}y-=height;};
  const heading=()=>headers.forEach((r,i)=>row(r,heights[i],i));heading();rows.forEach(r=>{if(y-15<M){page=doc.addPage([W,H]);y=H-M;heading();}row(r,15,headers.length);});return new Blob([(await doc.save()) as Uint8Array<ArrayBuffer>],{type:mime.pdf});
}
