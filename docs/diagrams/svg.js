// SVG shapes that also record the matching editable draw.io cells.
'use strict';
const drawio = require('./drawio');

const FONT = 'Arial, Helvetica, sans-serif';
const INK = '#1f2933';
const FILL = '#ddeffa';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const textWidth = (s, size, bold) => s.length * size * (bold ? 0.57 : 0.52);

// draw.io styles matching the SVG shapes.
const shapeStyle = (o) => `html=1;fillColor=${drawio.color(o.fill || '#fff')};strokeColor=${o.stroke || INK};strokeWidth=${o.sw ?? 1.5};`;
const HEADS = { arrow: ['block', 1, 8], open: ['open', 0, 9], triangle: ['block', 0, 13], diamond: ['diamondThin', 1, 18] };
const edgeStyle = (o) => {
  const head = (side, type) => (type ? `${side}Arrow=${HEADS[type][0]};${side}Fill=${HEADS[type][1]};${side}Size=${HEADS[type][2]};` : `${side}Arrow=none;`);
  return `html=1;rounded=0;strokeColor=${o.stroke || INK};strokeWidth=${o.sw ?? 1.4};${o.dash ? `dashed=1;dashPattern=${o.dash};` : ''}${head('start', o.start)}${head('end', o.end)}`;
};

// Draws SVG and records the matching draw.io cell (this.d) at the same time.
class Svg {
  constructor(w, h) { this.w = w; this.h = h; this.parts = []; this.d = new drawio.Drawing(); }
  add(s) { this.parts.push(s); return this; }

  // Draw without recording, for shapes that record one combined cell themselves.
  quiet(draw) {
    this.d.muted++;
    draw();
    this.d.muted--;
    return this;
  }

  rect(x, y, w, h, o = {}) {
    if (!this.d.muted) {
      const round = o.rx ? `rounded=1;absoluteArcSize=1;arcSize=${o.rx * 2};` : 'rounded=0;';
      this.d.vertex({ x, y, w, h, style: round + shapeStyle(o), attach: o.attach !== false });
    }
    return this.add(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${o.rx || 0}" fill="${o.fill || '#fff'}" stroke="${o.stroke || INK}" stroke-width="${o.sw ?? 1.5}"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}/>`);
  }

  ellipse(cx, cy, rx, ry, o = {}) {
    if (!this.d.muted) this.d.vertex({ x: cx - rx, y: cy - ry, w: rx * 2, h: ry * 2, style: `ellipse;${shapeStyle(o)}`, outline: 'ellipse' });
    return this.add(`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${o.fill || '#fff'}" stroke="${o.stroke || INK}" stroke-width="${o.sw ?? 1.5}"/>`);
  }

  line(x1, y1, x2, y2, o = {}) {
    if (!this.d.muted) this.d.edge({ points: [[x1, y1], [x2, y2]], style: edgeStyle({ ...o, sw: o.sw ?? 1.5 }), from: o.from, to: o.to, free: o.free });
    return this.add(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${o.stroke || INK}" stroke-width="${o.sw ?? 1.5}"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}/>`);
  }

  polygon(points, fill) {
    return this.add(`<polygon points="${points.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' ')}" fill="${fill}" stroke="${INK}" stroke-width="1.5"/>`);
  }

  text(x, y, str, o = {}) {
    const lines = String(str).split('\n');
    const size = o.size || 14;
    const lh = o.lh || size * 1.3;
    const first = y - ((lines.length - 1) * lh) / 2 + size * 0.35;
    if (!this.d.muted) this.d.text(x, y, str, { ...o, size });
    lines.forEach((t, i) => {
      this.add(`<text x="${x}" y="${(first + i * lh).toFixed(1)}" font-family="${FONT}" font-size="${size}" text-anchor="${o.anchor || 'middle'}" fill="${o.fill || INK}"${o.bold ? ' font-weight="bold"' : ''}${o.italic ? ' font-style="italic"' : ''}${o.underline ? ' text-decoration="underline"' : ''}>${esc(t)}</text>`);
    });
    return this;
  }

  // Text on a white patch, for labels that sit on top of a line.
  label(x, y, str, o = {}) {
    const lines = String(str).split('\n');
    const size = o.size || 12;
    const w = Math.max(...lines.map((t) => textWidth(t, size, o.bold))) + 8;
    const h = lines.length * size * 1.3 + 2;
    const left = o.anchor === 'start' ? x - 4 : o.anchor === 'end' ? x - w + 4 : x - w / 2;
    this.add(`<rect x="${(left).toFixed(1)}" y="${(y - h / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="#fff"/>`);
    return this.text(x, y, str, { ...o, size, bg: true });
  }

  head(from, to, type) {
    const a = Math.atan2(to[1] - from[1], to[0] - from[0]);
    const at = (back, side) => [to[0] - back * Math.cos(a) - side * Math.sin(a), to[1] - back * Math.sin(a) + side * Math.cos(a)];
    if (type === 'arrow') return this.polygon([to, at(11, 5), at(11, -5)], INK);
    if (type === 'triangle') return this.polygon([to, at(15, 9), at(15, -9)], '#fff');
    if (type === 'diamond') return this.polygon([to, at(10, 6), at(20, 0), at(10, -6)], INK);
    const p = at(11, 6);
    const q = at(11, -6);
    this.line(p[0], p[1], to[0], to[1]);
    return this.line(q[0], q[1], to[0], to[1]);
  }

  // Polyline with optional heads: end/start = 'arrow' | 'open' | 'triangle' | 'diamond'
  link(points, o = {}) {
    if (!this.d.muted) this.d.edge({ points, style: edgeStyle(o), from: o.from, to: o.to, free: o.free });
    this.add(`<polyline points="${points.map((p) => p.join(',')).join(' ')}" fill="none" stroke="${INK}" stroke-width="${o.sw ?? 1.4}"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}/>`);
    return this.quiet(() => {
      if (o.end) this.head(points[points.length - 2], points[points.length - 1], o.end);
      if (o.start) this.head(points[1], points[0], o.start);
    });
  }

  toString() {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${this.w}" height="${this.h}" viewBox="0 0 ${this.w} ${this.h}">\n<rect width="100%" height="100%" fill="#fff"/>\n${this.parts.join('\n')}\n</svg>\n`;
  }
}

const along = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

module.exports = { FONT, INK, FILL, esc, textWidth, shapeStyle, edgeStyle, Svg, along };
