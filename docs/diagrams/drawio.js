// Editable draw.io copy of the diagrams. build_diagrams.js records one cell for
// each shape it draws, and this file turns the cells into draw.io (mxGraph) XML.
'use strict';
const zlib = require('zlib');

const INK = '#1f2933';
const SNAP = 4; // how close a line end must be to a shape to connect to it

const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// draw.io labels are HTML: escape the text, then keep line breaks and double spaces.
const html = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/ {2}/g, ' &nbsp;').replace(/\n/g, '<br>');
const num = (n) => Math.round(n * 10000) / 10000;
const color = (c) => (c === '#fff' ? '#ffffff' : c);

// Closest place on a polyline to point p: distance, the place, and its fraction t of the length.
function project(points, p) {
  let walked = 0;
  let best = null;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1];
    const [bx, by] = points[i];
    const len = Math.hypot(bx - ax, by - ay);
    const u = len ? Math.max(0, Math.min(1, ((p[0] - ax) * (bx - ax) + (p[1] - ay) * (by - ay)) / (len * len))) : 0;
    const place = [ax + (bx - ax) * u, ay + (by - ay) * u];
    const distance = Math.hypot(p[0] - place[0], p[1] - place[1]);
    if (!best || distance < best.distance) best = { distance, place, at: walked + len * u };
    walked += len;
  }
  return { ...best, t: walked ? best.at / walked : 0 };
}

// Distance from a point to the outline of a shape.
function gap(v, [px, py]) {
  const dx = px - (v.x + v.w / 2);
  const dy = py - (v.y + v.h / 2);
  const half = Math.min(v.w, v.h) / 2;
  if (v.outline === 'ellipse') return Math.abs(Math.hypot(dx / (v.w / 2), dy / (v.h / 2)) - 1) * half;
  if (v.outline === 'rhombus') return Math.abs(Math.abs(dx) / (v.w / 2) + Math.abs(dy) / (v.h / 2) - 1) * half;
  const outX = Math.max(v.x - px, 0, px - v.x - v.w);
  const outY = Math.max(v.y - py, 0, py - v.y - v.h);
  if (outX || outY) return Math.hypot(outX, outY);
  return Math.min(px - v.x, v.x + v.w - px, py - v.y, v.y + v.h - py);
}

class Drawing {
  constructor() {
    this.cells = [];
    this.muted = 0;
    this.count = 1; // ids "0" and "1" are the draw.io root and layer
    this.lastEdge = null;
  }

  // x, y, w, h are page coordinates, or relative to `parent` for a child shape.
  vertex(fields) {
    const cell = { type: 'vertex', id: `c${++this.count}`, value: '', outline: 'rect', attach: true, merge: true, parent: null, ...fields };
    this.cells.push(cell);
    return cell;
  }

  child(parent, x, y, w, h, value, style) {
    return this.vertex({ parent, x, y, w, h, value, style, attach: false, merge: false });
  }

  // `from` and `to` force the connected shapes; `free` stops any connection.
  edge(fields) {
    const cell = { type: 'edge', id: `c${++this.count}`, labels: [], parent: null, ...fields };
    this.cells.push(cell);
    if (!cell.parent) this.lastEdge = cell;
    return cell;
  }

  // Text becomes a line label (o.on), the label of the shape it is centred on, or free text.
  text(x, y, str, o) {
    const lines = String(str).split('\n');
    const width = Math.max(...lines.map((t) => t.length * o.size * (o.bold ? 0.57 : 0.52)));
    const height = lines.length * o.size * 1.3;
    const anchor = o.anchor || 'middle';
    const centre = anchor === 'start' ? x + width / 2 : anchor === 'end' ? x - width / 2 : x;
    const font = `fontSize=${o.size};fontColor=${INK};fontStyle=${(o.bold ? 1 : 0) + (o.italic ? 2 : 0)};`;

    const edge = o.on === true ? this.lastEdge : o.on === 'near' ? this.nearest([x, y], 30) : null;
    if (edge) {
      edge.labels.push({ at: [centre, y], value: html(str), style: `${font}labelBackgroundColor=${o.bg ? '#ffffff' : 'none'};` });
      return;
    }
    if (anchor === 'middle') {
      const box = [...this.cells].reverse().find((c) => c.type === 'vertex' && c.merge && !c.parent && !c.value
        && Math.abs(c.x + c.w / 2 - x) < 3 && Math.abs(c.y + c.h / 2 - y) < 3);
      if (box) {
        box.value = html(str);
        box.style += font;
        return;
      }
    }
    const align = anchor === 'start' ? 'left' : anchor === 'end' ? 'right' : 'center';
    const left = anchor === 'start' ? x - 2 : anchor === 'end' ? x - width - 14 : x - width / 2 - 4;
    this.vertex({
      x: left, y: y - height / 2, w: width + (anchor === 'middle' ? 8 : 16), h: height, value: html(str),
      style: `text;html=1;align=${align};verticalAlign=middle;${font}`, attach: false, merge: false,
    });
  }

  nearest(point, limit) {
    let best = null;
    let distance = limit;
    for (const c of this.cells) {
      if (c.type !== 'edge' || c.parent) continue;
      const d = project(c.points, point).distance;
      if (d <= distance) { best = c; distance = d; }
    }
    return best;
  }

  shapeAt(point) {
    let best = null;
    let distance = SNAP;
    for (const c of this.cells) {
      if (c.type !== 'vertex' || !c.attach || c.parent) continue;
      const d = gap(c, point);
      if (d <= distance) { best = c; distance = d; }
    }
    return best;
  }

  cellXml(c) {
    const parent = c.parent ? c.parent.id : '1';
    if (c.type === 'vertex') {
      return `<mxCell id="${c.id}" value="${xml(c.value)}" style="${xml(c.style)}" vertex="1" parent="${parent}">`
        + `<mxGeometry x="${num(c.x)}" y="${num(c.y)}" width="${num(c.w)}" height="${num(c.h)}" as="geometry"/></mxCell>`;
    }
    const first = c.points[0];
    const last = c.points[c.points.length - 1];
    const loose = c.free || c.parent;
    const from = c.from || (loose ? null : this.shapeAt(first));
    const to = c.to || (loose ? null : this.shapeAt(last));
    // Pin each connected end to the exact place the picture uses.
    const pin = (name, v, [px, py]) => (v ? `${name}X=${num((px - v.x) / v.w)};${name}Y=${num((py - v.y) / v.h)};${name}Dx=0;${name}Dy=0;${name}Perimeter=0;` : '');
    const style = c.style + pin('exit', from, first) + pin('entry', to, last);
    const point = ([px, py], as) => `<mxPoint x="${num(px)}" y="${num(py)}"${as ? ` as="${as}"` : ''}/>`;
    const middle = c.points.slice(1, -1);
    const out = [`<mxCell id="${c.id}" style="${xml(style)}" edge="1" parent="${parent}"${from ? ` source="${from.id}"` : ''}${to ? ` target="${to.id}"` : ''}>`
      + `<mxGeometry relative="1" as="geometry">${point(first, 'sourcePoint')}${point(last, 'targetPoint')}`
      + `${middle.length ? `<Array as="points">${middle.map((p) => point(p)).join('')}</Array>` : ''}</mxGeometry></mxCell>`];
    c.labels.forEach((label, i) => {
      const hit = project(c.points, label.at);
      out.push(`<mxCell id="${c.id}-${i}" value="${xml(label.value)}" style="edgeLabel;html=1;align=center;verticalAlign=middle;resizable=0;points=[];${xml(label.style)}" vertex="1" connectable="0" parent="${c.id}">`
        + `<mxGeometry x="${num(hit.t * 2 - 1)}" relative="1" as="geometry">${point([label.at[0] - hit.place[0], label.at[1] - hit.place[1]], 'offset')}</mxGeometry></mxCell>`);
    });
    return out.join('\n');
  }

  page(id, name, w, h) {
    return `<diagram id="${id}" name="${xml(name)}">\n<mxGraphModel grid="0" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="${w}" pageHeight="${h}" background="#ffffff" math="0" shadow="0">\n`
      + `<root>\n<mxCell id="0"/>\n<mxCell id="1" parent="0"/>\n${this.cells.map((c) => this.cellXml(c)).join('\n')}\n</root>\n</mxGraphModel>\n</diagram>`;
  }
}

const mxfile = (pages) => `<mxfile host="app.diagrams.net">\n${pages.join('\n')}\n</mxfile>\n`;

// The diagram travels inside the part after "#", which the browser does not send to any server.
const link = (name, content) => `https://app.diagrams.net/?title=${encodeURIComponent(name)}#R${
  encodeURIComponent(zlib.deflateRawSync(Buffer.from(encodeURIComponent(content))).toString('base64'))}`;

function linksPage(entries) {
  const items = entries.map((e) => `<li><a href="${xml(e.url)}" target="_blank" rel="noopener">${xml(e.title)}</a></li>`).join('\n');
  return `<!DOCTYPE html>
<html lang="en">
<meta charset="utf-8">
<title>Wayfare diagrams in draw.io</title>
<style>body{font:16px/1.7 Arial,Helvetica,sans-serif;max-width:640px;margin:40px auto;padding:0 20px;color:${INK}}</style>
<h1>Wayfare diagrams in draw.io</h1>
<p>Each link opens an editable copy in draw.io. The diagram is stored in the link itself, so changes are not saved back to it. Save your edits from draw.io.</p>
<ul>
${items}
</ul>
</html>
`;
}

module.exports = { Drawing, html, color, mxfile, link, linksPage };
