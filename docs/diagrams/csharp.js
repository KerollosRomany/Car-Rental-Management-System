// Reads the backend C# sources and returns every type with its attributes and
// operations, so the class models always match the code. It covers the C# that
// this project uses; it is not a full C# parser.
'use strict';
const fs = require('fs');
const path = require('path');

const MODIFIERS = ['public', 'private', 'protected', 'internal', 'static', 'readonly', 'const', 'async', 'override', 'virtual', 'abstract', 'sealed', 'new', 'partial', 'required', 'extern'];
const VISIBILITY = { public: '+', private: '-', protected: '#', internal: '~' };

function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return ['bin', 'obj', 'Properties'].includes(entry.name) ? [] : files(full);
    return entry.name.endsWith('.cs') ? [full] : [];
  }).sort();
}

// Removes comments and the contents of strings, so braces inside them do not count.
function clean(code) {
  const token = /\/\/[^\n]*|\/\*[\s\S]*?\*\/|(?:\$@|@\$|@)"(?:""|[^"])*"|\$?"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])'/g;
  return code.replace(/\r/g, '').replace(token, (t) => (t.startsWith('/') ? ' ' : t.startsWith("'") ? "' '" : '""')).replace(/^\s*#.*$/gm, '');
}

// Index of the bracket that closes the one at `open`.
function closing(text, open) {
  const pairs = { '{': '}', '(': ')', '[': ']', '<': '>' };
  const a = text[open];
  const b = pairs[a];
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === a) depth++;
    else if (text[i] === b && --depth === 0) return i;
  }
  throw new Error(`No closing ${b}`);
}

// Splits at commas that are not inside brackets or generic arguments.
function splitList(text) {
  const parts = [];
  let depth = 0;
  let part = '';
  for (const c of text) {
    if ('(<[{'.includes(c)) depth++;
    if (')>]}'.includes(c)) depth--;
    if (c === ',' && !depth) { parts.push(part); part = ''; } else part += c;
  }
  parts.push(part);
  return parts.map((p) => p.trim()).filter(Boolean);
}

// Attributes such as [Required] or [FromBody] are not part of a class model.
const stripAttributes = (text) => {
  let out = text;
  for (let i = 0; i < out.length; i++) {
    if (out[i] !== '[') continue;
    const before = out.slice(0, i).trimEnd();
    if (before && !'{};](,'.includes(before[before.length - 1])) continue;
    out = out.slice(0, i) + out.slice(closing(out, i) + 1);
    i--;
  }
  return out;
};

// "Type name = value" -> { name, type }
function typed(text) {
  const t = text.split(/=(?!>)/)[0].replace(/^\s*(this|params|ref|out|in)\s+/, '').trim();
  const at = t.search(/\s[A-Za-z_]\w*$/);
  return { name: t.slice(at).trim(), type: t.slice(0, at).trim() };
}

// One member declaration (without its body or value).
function addMember(type, header) {
  let text = header.replace(/\s+/g, ' ').trim().replace(/\)\s*:\s*(base|this)\s*\(.*$/, ')');
  if (!text) return;
  const modifiers = [];
  for (let m = text.match(/^(\w+)\s+/); m && MODIFIERS.includes(m[1]); m = text.match(/^(\w+)\s+/)) {
    modifiers.push(m[1]);
    text = text.slice(m[0].length);
  }
  if (/^(class|record|struct|interface|enum)\b/.test(text)) return; // nested type, read on its own
  const vis = VISIBILITY[modifiers.find((m) => VISIBILITY[m])] || (type.kind === 'interface' ? '+' : '-');
  const isStatic = modifiers.includes('static') || modifiers.includes('const');

  if (text.endsWith(')')) {
    let depth = 0;
    let open = text.length - 1;
    for (; open >= 0; open--) {
      if (text[open] === ')') depth++;
      else if (text[open] === '(' && --depth === 0) break;
    }
    const head = text.slice(0, open).trim();
    const params = splitList(text.slice(open + 1, -1)).map(typed);
    const name = head.match(/[A-Za-z_]\w*(<[^<>]*>)?$/)[0];
    const returns = head.slice(0, -name.length).trim();
    type.operations.push({ vis, name, params, returns, isStatic, isConstructor: !returns });
  } else {
    const { name, type: of } = typed(text);
    if (name && of) type.attributes.push({ vis, name, type: of, isStatic });
  }
}

// Walks a type body and hands every member declaration to addMember.
function readBody(type, body) {
  // Skips an initializer or expression body: up to the next ";" outside brackets.
  const skip = (from) => {
    for (let i = from; i < body.length; i++) {
      if ('{(['.includes(body[i])) i = closing(body, i);
      else if (body[i] === ';') return i;
    }
    return body.length;
  };
  let header = '';
  let depth = 0;
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c === '(' || c === '[') depth++;
    if (c === ')' || c === ']') depth--;
    if (!depth && c === '{') {
      addMember(type, header);
      header = '';
      i = closing(body, i);
      const value = body.slice(i + 1).match(/^\s*=(?!>)/);
      if (value) i = skip(i + 1 + value[0].length);
    } else if (!depth && (c === ';' || c === '=')) {
      addMember(type, header);
      header = '';
      if (c === '=') i = skip(i + 1);
    } else header += c;
  }
}

function parseProject(root) {
  const types = new Map();
  for (const file of files(root)) {
    const code = clean(fs.readFileSync(file, 'utf8'));
    const declaration = /\b(class|record|struct|interface|enum)\s+([A-Za-z_]\w*)(<[\w, ]+>)?(?=\s*[({:;]|\s*$)/gm;
    for (let m = declaration.exec(code); m; m = declaration.exec(code)) {
      if (/[:,]\s*$/.test(code.slice(0, m.index))) continue; // "where T : class"
      const [, kind, base, generic = ''] = m;
      const name = base + generic;
      let at = m.index + m[0].length;
      let record = '';
      const gap = () => { at += code.slice(at).match(/^\s*/)[0].length; };
      gap();
      if (code[at] === '(') {
        const end = closing(code, at);
        record = code.slice(at + 1, end);
        at = end + 1;
        gap();
      }
      let bases = [];
      if (code[at] === ':') {
        let end = at + 1;
        while (end < code.length && !'{;'.includes(code[end])) end++;
        bases = splitList(code.slice(at + 1, end).split(/\bwhere\b/)[0]).map((b) => b.replace(/\(.*$/, ''));
        at = end;
      }
      const body = code[at] === '{' ? code.slice(at + 1, closing(code, at)) : '';
      // Text before the declaration that belongs to it (attributes and modifiers).
      const lead = code.slice(Math.max(code.lastIndexOf(';', m.index), code.lastIndexOf('{', m.index), code.lastIndexOf('}', m.index)) + 1, m.index);

      if (!types.has(name)) {
        types.set(name, {
          name, kind, bases: [], attributes: [], operations: [], source: '',
          isStatic: /\bstatic\b/.test(lead),
          folder: path.relative(root, path.dirname(file)).split(path.sep)[0],
        });
      }
      const type = types.get(name);
      type.bases.push(...bases.filter((b) => !type.bases.includes(b)));
      type.source += `${lead} ${m[0]} ${record} ${bases.join(' ')} ${body}\n`;

      if (kind === 'enum') {
        type.attributes.push(...splitList(stripAttributes(body)).map((v) => ({ name: v.split('=')[0].trim() })));
      } else {
        splitList(stripAttributes(`(${record}`).slice(1)).map(typed)
          .forEach((p) => type.attributes.push({ vis: '+', name: p.name, type: p.type }));
        readBody(type, stripAttributes(`{${body}`).slice(1));
      }
    }
  }
  return types;
}

module.exports = { parseProject };
