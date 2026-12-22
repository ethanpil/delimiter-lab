/* File Name: the name of the download, made from a text with placeholders.
 *
 * The data goes through this step as it is. The step only holds the text, for example
 * {file}-{date}. The name is made when a download starts and not when the step runs, because it
 * can hold the time and the name of the workflow. DL.makeFileName() makes it from the data at the
 * place of the step, so a value of a column that a later step removes can go into the name.
 */
import { DL } from '../dl.js';

/* The placeholders. needs: nothing, a date format that can be absent, a column, or a row and a
 * column. The page makes a button of each one that needs no column. */
DL.FILE_NAME_TOKENS = [
  { id: 'file', label: 'Original file name' },
  { id: 'workflow', label: 'Workflow name' },
  { id: 'date', label: 'Date', format: 'YYYY-MM-DD' },
  { id: 'time', label: 'Time', format: 'HH-mm' },
  { id: 'rows', label: 'Row count' },
  { id: 'columns', label: 'Column count' },
  { id: 'files', label: 'Number of files' },
  { id: 'sheet', label: 'Sheet name' },
  { id: 'row', label: 'Value in row number', needs: 'row' },
  { id: 'last', label: 'Value in the last row', needs: 'column' },
  { id: 'min', label: 'Smallest value', needs: 'column' },
  { id: 'max', label: 'Largest value', needs: 'column' }
];

// The longest name that DL.makeFileName() gives, in characters. An extension and a number such as
// " (12)" still fit in the 100 characters that the page keeps.
var MAX_NAME = 85;

// A name of a column can hold "}" or a line break, which a box of one line does not keep. They stand
// in the placeholder as "}}" and "\n", and a backslash then stands as "\\".
var PLACEHOLDER = /\{([a-z]+)(?::((?:[^}]|\}\})*))?\}/gi;

// The placeholder for a column, for example {min:Order Date} or {row:1:Customer}.
DL.fileNameToken = function (id, column, row) {
  return '{' + id + ':' + (id === 'row' ? row + ':' : '') + String(column).replace(/[\\\n\r}]/g, function (c) { return ESCAPES[c]; }) + '}';
};

var ESCAPES = { '\\': '\\\\', '\n': '\\n', '\r': '\\r', '}': '}}' };

function unescapeColumn(s) {
  return s.replace(/\\([\\nr])|\}\}/g, function (all, c) { return !c ? '}' : c === 'n' ? '\n' : c === 'r' ? '\r' : '\\'; });
}

// Reads the text. Gives { parts, problems }. A part is { text } or { id, column, row, format, source }.
DL.parseFileName = function (text) {
  text = String(text == null ? '' : text);
  var parts = [];
  var problems = [];
  var addText = function (s) {
    if (!s) return;
    if (/[{}]/.test(s)) problems.push('"' + s.trim() + '" has a "{" or a "}" that is not part of a placeholder.');
    parts.push({ text: s });
  };
  var at = 0;
  text.replace(PLACEHOLDER, function (all, name, arg, index) {
    addText(text.slice(at, index));
    at = index + all.length;
    var id = name.toLowerCase();
    var def = DL.FILE_NAME_TOKENS.filter(function (t) { return t.id === id; })[0];
    var part: any = { id: id, source: all };
    if (!def) { problems.push('There is no placeholder ' + all + '.'); return all; }
    if (def.format) part.format = (arg || '').trim() ? arg : def.format;
    else if (def.needs) {
      var rest = arg || '';
      if (def.needs === 'row') {
        var m = /^\s*(\d+)\s*:([\s\S]*)$/.exec(rest);
        if (!m || Number(m[1]) < 1) { problems.push(all + ' needs a row number from 1 and a column, for example {row:1:Name}.'); return all; }
        part.row = Number(m[1]);
        rest = m[2];
      }
      part.column = unescapeColumn(rest);
      if (!part.column) { problems.push(all + ' needs a column, for example {' + id + ':Name}.'); return all; }
    } else if (arg != null) { problems.push(all + ' takes nothing after its name. Write {' + id + '}.'); return all; }
    parts.push(part);
    return all;
  });
  addText(text.slice(at));
  return { parts: parts, problems: problems };
};

function columnsOf(text) {
  return DL.parseFileName(text).parts.map(function (p) { return p.column; }).filter(function (c) { return c != null; });
}

DL.registerParamType('fileName', {
  empty: function (p) { return p && p.default != null ? String(p.default) : ''; },
  coerce: function (v, p) { return typeof v === 'string' ? v : this.empty(p); },
  validate: function (v, p, cols) {
    if (!String(v == null ? '' : v).trim()) return ['Fill in "' + p.label + '".'];
    var out = DL.parseFileName(v).problems;
    columnsOf(v).forEach(function (c) {
      if (cols && cols.indexOf(c) < 0 && out.indexOf(DL.columnMissing(c)) < 0) out.push(DL.columnMissing(c));
    });
    return out;
  },
  columnsUsed: function (v) { return columnsOf(v); }
});

// The smallest or the largest value of a column, as the data writes it. Numbers and dates go by
// their value and text goes by the order of the sort. Values of another type do not count.
function edgeValue(table, name, wantMax, dayFirst) {
  var col = DL.col(table, DL.requireCol(table, name));
  var type = DL.detectType(col);
  var read = type === 'number' ? DL.toNumber : type === 'date' ? DL.memoDate(dayFirst) : null;
  var best = '';
  var bestKey: any = null;
  for (var i = 0; i < col.length; i++) {
    var v = col[i];
    if (DL.isBlank(v)) continue;
    var key: any = read ? read(v) : v;
    if (read && isNaN(key)) continue;
    var diff = bestKey === null ? 0 : read ? key - bestKey : DL.compareText(key, bestKey);
    if (bestKey === null || (wantMax ? diff > 0 : diff < 0)) { best = v; bestKey = key; }
  }
  return best;
}

// A value from the data can hold characters that no file system takes, such as "/" in a date.
function clean(s) {
  return String(s).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ');
}

/* Makes the name, with no extension. params are the settings of the step, and table is the data at
 * the place of the step. info says what the data does not: { fileName, files, sheet, workflow, now },
 * where files is the number of files. Gives '' when nothing comes out, and the caller then uses its
 * own name.
 *
 * A placeholder can be empty, for example {sheet} for a CSV file. The separator after it then goes
 * out too, so {file}-{sheet}-{date} gives "orders-2026-01-31" and not "orders--2026-01-31". */
DL.makeFileName = function (params, table, info) {
  var parts = DL.parseFileName(params.name).parts;
  var out = '';
  var gap = false; // the placeholder before this part was empty
  parts.forEach(function (p, i) {
    var s;
    if (p.text != null) {
      s = clean(p.text);
      // The download adds the extension of its format, so an extension at the end goes out.
      if (i === parts.length - 1) {
        DL.outputFormats.some(function (f) {
          if (s.slice(-f.extension.length).toLowerCase() !== f.extension) return false;
          s = s.slice(0, -f.extension.length);
          return true;
        });
      }
      if (gap && (!out || /[-_. ]$/.test(out))) s = s.replace(/^[-_. ]+/, '');
      gap = false;
    } else {
      s = clean(valueOf(p, params, table, info)).trim();
      if (!s) gap = true;
      else gap = false;
    }
    out += s;
  });
  if (gap) out = out.replace(/[-_. ]+$/, '');
  out = Array.from(out.replace(/\s+/g, ' ').trim()).slice(0, MAX_NAME).join('');
  return out.replace(/[. ]+$/, ''); // Windows takes no name that ends with a dot or a space
};

function valueOf(p, params, table, info) {
  switch (p.id) {
    case 'file': return String(info.fileName || '').replace(/\.[^.]+$/, '');
    case 'workflow': return info.workflow || '';
    case 'date': case 'time': return DL.formatDate(info.now, p.format);
    case 'rows': return table.length;
    case 'columns': return table.columns.length;
    case 'files': return info.files || '';
    case 'sheet': return info.sheet || '';
    case 'min': return edgeValue(table, p.column, false, params.dayFirst);
    case 'max': return edgeValue(table, p.column, true, params.dayFirst);
  }
  // row and last
  var row = p.id === 'last' ? table.length : p.row;
  var get = DL.cellGetter(table, DL.requireCol(table, p.column));
  return row >= 1 && row <= table.length ? get(row - 1) : '';
}

// The File Name step that names the data after the step at the index: the last one up to there
// that is on. Gives null when there is none. The steps are the ones of a workflow (enabled) or the
// ones that the engine runs (skip).
DL.fileNameStep = function (steps, index) {
  for (var i = Math.min(index, steps.length - 1); i >= 0; i--) {
    if (steps[i].opId === 'fileName' && steps[i].enabled !== false && !steps[i].skip) return steps[i];
  }
  return null;
};

DL.registerOp({
  id: 'fileName',
  name: 'File Name',
  category: 'Other',
  icon: 'bi-file-earmark-font',
  description: 'Set the name that Download suggests, from text and placeholders such as {file}, {date} and values of the data. The data does not change.',
  keywords: 'filename name download save export placeholder variable template dynamic title',
  params: [
    { key: 'name', label: 'File name', type: 'fileName', default: '{file}-{date}',
      help: 'Write text and put placeholders in it. The download adds the extension. The counts and the values come from the data at this step, so put the step last to use the final data. {date} and {time} take a format, for example {date:YYYY-MM} or {time:HH-mm-ss}.' },
    Object.assign({}, DL.DAY_FIRST, { showIf: function (p) { return DL.parseFileName(p.name).parts.some(function (x) { return x.id === 'min' || x.id === 'max'; }); } })
  ],
  summary: function (p) { return p.name; },
  apply: function (table, p) {
    var notes = [];
    DL.parseFileName(p.name).parts.forEach(function (x) {
      if (x.row > table.length) notes.push('The data has ' + DL.pluralize(table.length, 'row') + ', so ' + x.source + ' is empty.');
    });
    // A table of its own, with no rowMap: the rows of this step are the rows of its input.
    return { table: DL.makeTable(table.columns, table.cols.slice(), table.length), notes: notes, status: notes.length ? 'warning' : 'ok' };
  }
});
