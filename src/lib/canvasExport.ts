import type { CanvasDocument } from './canvasCrypto';

function getBoardBounds(doc: CanvasDocument) {
  if (doc.nodes.length === 0 && doc.strokes.length === 0) {
    return { minX: 0, minY: 0, width: 1200, height: 800 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const n of doc.nodes) {
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x + n.width);
    maxY = Math.max(maxY, n.y + n.height);
  }
  for (const st of doc.strokes) {
    for (const p of st.points) {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
    }
  }

  const pad = 60;
  return {
    minX: Math.floor(minX - pad),
    minY: Math.floor(minY - pad),
    width: Math.max(800, Math.ceil(maxX - minX + pad * 2)),
    height: Math.max(600, Math.ceil(maxY - minY + pad * 2)),
  };
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number) {
  const words = text.split(/\s+/);
  let line = '';
  let curY = y;
  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && i > 0) {
      ctx.fillText(line, x, curY);
      line = words[i];
      curY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) ctx.fillText(line, x, curY);
}

async function renderBoardToCanvas(doc: CanvasDocument): Promise<HTMLCanvasElement> {
  const bounds = getBoardBounds(doc);
  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = bounds.width * scale;
  canvas.height = bounds.height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  ctx.scale(scale, scale);
  ctx.fillStyle = '#FAF8F5';
  ctx.fillRect(0, 0, bounds.width, bounds.height);

  ctx.translate(-bounds.minX, -bounds.minY);

  // Draw connectors
  for (const conn of doc.connectors) {
    const from = doc.nodes.find((n) => n.id === conn.fromId);
    const to = doc.nodes.find((n) => n.id === conn.toId);
    if (!from || !to) continue;
    const x1 = from.x + from.width / 2;
    const y1 = from.y + from.height / 2;
    const x2 = to.x + to.width / 2;
    const y2 = to.y + to.height / 2;
    ctx.save();
    ctx.strokeStyle = conn.color || '#334155';
    ctx.lineWidth = 2;
    if (conn.style === 'dashed') ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  // Draw strokes
  for (const st of doc.strokes) {
    if (st.points.length < 2) continue;
    ctx.save();
    ctx.strokeStyle = st.color;
    ctx.lineWidth = st.width;
    ctx.globalAlpha = st.opacity ?? 1;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(st.points[0].x, st.points[0].y);
    for (let i = 1; i < st.points.length; i++) {
      ctx.lineTo(st.points[i].x, st.points[i].y);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Draw nodes (frames first, then foreground)
  const ordered = [...doc.nodes].sort((a, b) => {
    const aFrame = a.kind === 'frame' || a.kind === 'kanban_column' ? 0 : 1;
    const bFrame = b.kind === 'frame' || b.kind === 'kanban_column' ? 0 : 1;
    return aFrame - bFrame;
  });

  for (const n of ordered) {
    ctx.save();
    const radius = n.kind === 'circle' || n.kind === 'pill' ? Math.min(n.width, n.height) / 2 : 14;
    ctx.fillStyle = n.fillColor === 'transparent' ? '#FFFFFF' : n.fillColor;
    ctx.strokeStyle = n.strokeColor === 'transparent' ? '#E5E7EB' : n.strokeColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(n.x, n.y, n.width, n.height, radius);
    if (n.fillColor !== 'transparent') ctx.fill();
    if (n.strokeColor !== 'transparent') ctx.stroke();

    ctx.fillStyle = n.textColor || '#111111';
    let textY = n.y + 22;
    if (n.title) {
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(n.title, n.x + 12, textY, n.width - 24);
      textY += 20;
    }
    if (n.text) {
      ctx.font = `${n.bold ? 'bold ' : ''}12px sans-serif`;
      wrapText(ctx, n.text, n.x + 12, textY, n.width - 24, 16);
    }
    ctx.restore();
  }

  return canvas;
}

export async function exportCanvasAsPng(doc: CanvasDocument): Promise<void> {
  const canvas = await renderBoardToCanvas(doc);
  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = `${doc.title.replace(/[^a-z0-9_-]+/gi, '_')}.png`;
  a.click();
}

export async function exportCanvasAsPdf(doc: CanvasDocument): Promise<void> {
  const canvas = await renderBoardToCanvas(doc);
  const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.92);
  const base64 = jpegDataUrl.split(',')[1];
  const raw = atob(base64);
  const imgBytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) imgBytes[i] = raw.charCodeAt(i);

  // Landscape A4-like page in points scaled to image aspect
  const pageW = 842;
  const pageH = Math.max(400, Math.round((canvas.height / canvas.width) * pageW));

  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let byteLen = 0;

  const pushStr = (s: string) => {
    const b = encoder.encode(s);
    chunks.push(b);
    byteLen += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    byteLen += b.length;
  };

  pushStr('%PDF-1.4\n');
  offsets.push(byteLen);
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  offsets.push(byteLen);
  pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');
  offsets.push(byteLen);
  pushStr(`3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`);
  offsets.push(byteLen);
  pushStr(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imgBytes.length} >>\nstream\n`);
  pushBytes(imgBytes);
  pushStr('\nendstream\nendobj\n');

  const contentStream = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Im0 Do\nQ\n`;
  offsets.push(byteLen);
  pushStr(`5 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`);

  const xrefPos = byteLen;
  pushStr(`xref\n0 6\n0000000000 65535 f \n`);
  for (let i = 1; i <= 5; i++) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);

  const blob = new Blob(chunks as BlobPart[], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${doc.title.replace(/[^a-z0-9_-]+/gi, '_')}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportCanvasAsSvg(doc: CanvasDocument): void {
  const bounds = getBoardBounds(doc);
  const escapeXml = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${bounds.minX} ${bounds.minY} ${bounds.width} ${bounds.height}" style="background:#FAF8F5;font-family:sans-serif">`,
  ];

  for (const conn of doc.connectors) {
    const from = doc.nodes.find((n) => n.id === conn.fromId);
    const to = doc.nodes.find((n) => n.id === conn.toId);
    if (!from || !to) continue;
    parts.push(
      `<line x1="${from.x + from.width / 2}" y1="${from.y + from.height / 2}" x2="${to.x + to.width / 2}" y2="${to.y + to.height / 2}" stroke="${escapeXml(conn.color || '#334155')}" stroke-width="2" />`
    );
  }

  for (const st of doc.strokes) {
    if (st.points.length < 2) continue;
    const d = st.points.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
    parts.push(
      `<path d="${d}" fill="none" stroke="${escapeXml(st.color)}" stroke-width="${st.width}" stroke-opacity="${st.opacity ?? 1}" stroke-linecap="round" />`
    );
  }

  for (const n of doc.nodes) {
    const fill = n.fillColor === 'transparent' ? 'none' : escapeXml(n.fillColor);
    const stroke = n.strokeColor === 'transparent' ? 'none' : escapeXml(n.strokeColor);
    parts.push(
      `<rect x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" rx="12" fill="${fill}" stroke="${stroke}" stroke-width="2" />`
    );
    if (n.title) {
      parts.push(
        `<text x="${n.x + 12}" y="${n.y + 22}" font-size="13" font-weight="bold" fill="${escapeXml(n.textColor || '#111111')}">${escapeXml(n.title)}</text>`
      );
    }
    if (n.text) {
      parts.push(
        `<text x="${n.x + 12}" y="${n.y + (n.title ? 42 : 24)}" font-size="12" fill="${escapeXml(n.textColor || '#111111')}">${escapeXml(n.text)}</text>`
      );
    }
  }

  parts.push('</svg>');
  const blob = new Blob([parts.join('\n')], { type: 'image/svg+xml' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${doc.title.replace(/[^a-z0-9_-]+/gi, '_')}.svg`;
  a.click();
  URL.revokeObjectURL(url);
}
