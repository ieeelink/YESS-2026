import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import QRCode from "qrcode";
import { CONFIG } from "../src/content/config.ts";
import { buildGraph } from "../src/venues/graph.ts";
import { campus, floors } from "./load-venue-data.ts";

interface QrPoint { qrId: string; nodeId: string; label: string }
const preview = process.argv.includes("--preview");
const siteUrl = preview ? "http://localhost:5173" : CONFIG.SITE_URL;
if (!siteUrl) throw new Error("Set CONFIG.SITE_URL in src/content/config.ts before generating production QR codes.");
const base = new URL(siteUrl);
if (!["http:", "https:"].includes(base.protocol) || base.search || base.hash) throw new Error("SITE_URL must be an HTTP(S) site URL without a query or fragment.");
const points = JSON.parse(await readFile("src/venues/data/qr-points.json", "utf8")) as QrPoint[];
const nodes = new Set(buildGraph(floors, campus).nodes.map(n => n.id));
if (new Set(points.map(p => p.qrId)).size !== points.length) throw new Error("Duplicate QR ID.");
for (const p of points) if (!/^[a-z0-9-]+$/.test(p.qrId) || !p.label || !nodes.has(p.nodeId)) throw new Error(`Invalid QR point ${p.qrId}: ${p.nodeId}`);
const output = resolve(preview ? "tmp/venue-qr-preview" : "docs/venue-qr");
await mkdir(output, { recursive: true });
const safeXml = (s: string) => s.replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&apos;" }[c]!));
const pdfText = (s: string) => s.replace(/[^\x20-\x7e]/g, "?").replace(/[\\()]/g, c => `\\${c}`);
const matrices: { label: string; size: number; data: Uint8Array }[] = [];
for (const p of points) {
  const url = `${base.href.replace(/\/$/, "")}/venues?from=${encodeURIComponent(p.nodeId)}`;
  const options = { errorCorrectionLevel: "Q" as const, margin: 4 };
  const code = QRCode.create(url, options);
  matrices.push({ label: p.label, size: code.modules.size, data: code.modules.data });
  await writeFile(join(output, `${p.qrId}.svg`), await QRCode.toString(url, { ...options, type: "svg", width: 360 }));
  await writeFile(join(output, `${p.qrId}.png`), await QRCode.toBuffer(url, { ...options, type: "png", width: 720 }));
}

// Each A4 page contains six vector QR codes, including a four-module quiet zone.
const pages: string[] = [];
for (let page = 0; page < Math.ceil(matrices.length / 6); page++) {
  const title = preview ? "LOCAL PREVIEW - DO NOT PRINT" : "IEEE YESS 2026 - Venue map QR codes";
  const svg: string[] = [`<rect width="210" height="297" fill="white"/><text x="105" y="12" text-anchor="middle" font-family="Arial" font-size="5">${safeXml(title)}</text>`];
  const pdf: string[] = [`BT /F1 13 Tf 110 805 Td (${pdfText(title)}) Tj ET`];
  for (let i = 0; i < 6; i++) {
    const item = matrices[page * 6 + i]; if (!item) break;
    const x = i % 2 ? 111 : 21, y = 23 + Math.floor(i / 2) * 90, width = 78;
    const scale = width / (item.size + 8);
    let path = "";
    for (let row = 0; row < item.size; row++) for (let col = 0; col < item.size; col++) {
      if (!item.data[row * item.size + col]) continue;
      const xx = x + (col + 4) * scale, yy = y + (row + 4) * scale;
      path += `M${xx.toFixed(3)} ${yy.toFixed(3)}h${scale.toFixed(3)}v${scale.toFixed(3)}h-${scale.toFixed(3)}z`;
      const mm = 72 / 25.4;
      pdf.push(`${(xx*mm).toFixed(3)} ${((297-yy-scale)*mm).toFixed(3)} ${(scale*mm).toFixed(3)} ${(scale*mm).toFixed(3)} re`);
    }
    svg.push(`<path d="${path}" fill="black"/><text x="${x+width/2}" y="${y+width+5}" text-anchor="middle" font-family="Arial" font-size="4">${safeXml(item.label)}</text>`);
    pdf.push("f");
    const labelX = (x + width/2) * 72/25.4 - item.label.length * 2.4;
    pdf.push(`BT /F1 10 Tf ${labelX.toFixed(2)} ${((297-y-width-5)*72/25.4).toFixed(2)} Td (${pdfText(item.label)}) Tj ET`);
  }
  const number = String(page + 1).padStart(2, "0");
  await writeFile(join(output, `printable-a4-${number}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 210 297">${svg.join("")}</svg>`);
  pages.push(pdf.join("\n"));
}
// Minimal PDF with A4 pages and an embedded vector drawing stream per page.
const objects: string[] = ["<< /Type /Catalog /Pages 2 0 R >>", "", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
const pageIds: number[] = [];
for (const content of pages) {
  const id = objects.length + 1; pageIds.push(id);
  objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /Font << /F1 3 0 R >> >> /Contents ${id+1} 0 R >>`);
  objects.push(`<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`);
}
objects[1] = `<< /Type /Pages /Count ${pages.length} /Kids [${pageIds.map(id => `${id} 0 R`).join(" ")}] >>`;
let pdf = "%PDF-1.4\n"; const offsets = [0];
for (let i = 0; i < objects.length; i++) { offsets.push(Buffer.byteLength(pdf)); pdf += `${i+1} 0 obj\n${objects[i]}\nendobj\n`; }
const xref = Buffer.byteLength(pdf);
pdf += `xref\n0 ${offsets.length}\n0000000000 65535 f \n` + offsets.slice(1).map(n => `${String(n).padStart(10,"0")} 00000 n \n`).join("") +
  `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
await writeFile(join(output, "printable-a4.pdf"), pdf);
console.log(`Generated ${points.length} QR codes and ${pages.length} A4 pages in ${output}.`);
