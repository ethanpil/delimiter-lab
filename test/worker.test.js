/* Worker tests. Run: node test/worker.test.js
   The worker runs in this process with a fake File, the real PapaParse and the real SheetJS. */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');
const zlib = require('zlib');

const root = path.join(__dirname, '..');
global.self = global;
global.location = { search: '' };
global.importScripts = function () {
  for (const f of arguments) {
    if (/manifest/.test(f)) { vm.runInThisContext(fs.readFileSync(path.join(root, 'js/manifest.js'), 'utf8')); continue; }
    if (/papaparse/.test(f)) { global.Papa = require(path.join(root, 'vendor/papaparse.min.js')); continue; }
    if (/xlsx/.test(f)) { global.XLSX = require(path.join(root, 'vendor/xlsx.full.min.js')); continue; }
    let text = fs.readFileSync(path.join(root, f.replace(/^\.\.\/\.\.\//, '')), 'utf8');
    if (/engine\.global/.test(f)) {
      // A small slice lets a test send a character across the edge of two slices. The name must
      // point at one place only: a hook that lands on other code leaves the reader untested
      // and the test passes while proving nothing.
      const hits = text.split('var SLICE = 8 * 1024 * 1024;').length - 1;
      if (hits !== 1) throw new Error('The reader slice size must appear once in the engine build, not ' + hits + '.');
      text = text.replace('var SLICE = 8 * 1024 * 1024;', 'var SLICE = globalThis.SLICE_OVERRIDE || 8 * 1024 * 1024;');
    }
    vm.runInThisContext(text, { filename: f });
  }
};
class FakeFile extends Blob {
  constructor(buf, name) { buf = Buffer.isBuffer(buf) ? buf : Buffer.from(buf); super([buf]); this.buf = buf; this.name = name || 'a.csv'; this.lastModified = 1; }
  slice(a, b) { return new FakeFile(this.buf.subarray(a, b), this.name); }
}
global.FileReaderSync = function () {};
FileReaderSync.prototype.readAsArrayBuffer = function (f) {
  if (f instanceof FakeFile) return f.buf.buffer.slice(f.buf.byteOffset, f.buf.byteOffset + f.buf.length);
  throw new Error('readAsArrayBuffer on ' + (f && f.constructor.name));
};
const posted = [];
global.postMessage = (m) => posted.push(m);
let src = fs.readFileSync(path.join(root, 'js/engine/worker.js'), 'utf8');
src = src.replace(/importScripts\.apply\(self[\s\S]*?\}\)\);/, "importScripts.apply(self, ['../../vendor/papaparse.min.js'].concat(DL.FILES.engine, DL.FILES.ops));");
vm.runInThisContext(src, { filename: 'worker.js' });

let passed = 0, failed = 0;
const pending = [];
// Runs one test. A test that gives a promise is awaited; its result counts when it settles.
function test(name, fn) {
  const fail = (e) => { failed++; console.error('FAIL ' + name + '\n  ' + (e.stack || e.message)); };
  try {
    const r = fn();
    if (r && typeof r.then === 'function') { const p = r.then(() => { passed++; }, fail); pending.push(p); return p; }
    passed++;
  } catch (e) { fail(e); }
}
let nextId = 1;
// Sends one message and gives the reply. A run is asynchronous: drain the timers first.
function send(m) {
  m.requestId = nextId++;
  onmessage({ data: m });
  return posted.filter((p) => p.requestId === m.requestId)[0];
}
function flushTimers() {
  // The run loop uses setTimeout(fn, 0); Node runs those on the next turn. Spin until the reply exists.
  return new Promise((resolve) => setImmediate(resolve));
}
async function run(steps, protect) {
  const m = { type: 'run', steps, protect: protect || [], requestId: nextId++ };
  onmessage({ data: m });
  for (let i = 0; i < 1000; i++) {
    const r = posted.filter((p) => p.requestId === m.requestId)[0];
    if (r) return r;
    await flushTimers();
  }
  throw new Error('no run reply');
}
const rows = (data) => data.rows;
async function blobText(b) { return Buffer.from(await b.arrayBuffer()).toString('utf8'); }

(async () => {
  send({ type: 'config', maxCells: 8e6 });

  await (async () => {
    const file = new FakeFile('a,b\n1,2\n3,4\r\n5,6\r\n', 'mixed.csv');
    test('mixed line endings leave no CR in the last column', () => {
      const r = send({ type: 'load', file, options: {} });
      assert.strictEqual(r.type, 'loaded');
      const s = send({ type: 'slice', stepId: 'source', start: 0, count: 5 });
      assert.deepStrictEqual(JSON.stringify(rows(s.data)), JSON.stringify([['1', '2'], ['3', '4'], ['5', '6']]));
    });
  })();

  test('the cell limit counts the table that stacking makes, not the files on their own', () => {
    // Two files, each small on its own, whose columns have no name in common. The stacked table is
    // twice as wide as either file, so it holds twice the cells that the two files hold.
    const rows = 300;
    const make = (h1, h2, name) => {
      let text = h1 + ',' + h2 + "\n";
      for (let i = 0; i < rows; i++) text += 'x,y\n';
      return new FakeFile(text, name);
    };
    const a = make('a1', 'a2', 'a.csv');
    const b = make('b1', 'b2', 'b.csv');

    send({ type: 'config', maxCells: 1500 });
    // Each file is 600 cells, so the sum is 1200 and passes. The stacked table is 600 x 4 = 2400.
    const r = send({ type: 'load', files: [a, b], options: {} });
    assert.strictEqual(r.type, 'error', 'a stacked table above the limit must be refused');
    assert.ok(r.tooLarge, 'the refusal must say that the table is too large');

    // The same two files pass when the limit has room for the stacked table.
    send({ type: 'config', maxCells: 8e6 });
    const ok = send({ type: 'load', files: [a, b], options: {} });
    assert.strictEqual(ok.type, 'loaded');
    assert.deepStrictEqual(ok.info.columns, ['a1', 'a2', 'b1', 'b2']);
    assert.strictEqual(ok.info.rowCount, rows * 2);
  });

  test('a character that crosses the edge of two slices stays whole', () => {
    // The reader takes the bytes in slices and decodes them with one decoder that carries its
    // state from slice to slice. Without that, a character of several bytes on the edge
    // comes out as two broken characters.
    const name = 'Zo\u00eb Ma\u00f1ana \u65e5\u672c\u8a9e';
    let text = 'a,b\n';
    for (let i = 0; i < 400; i++) text += name + i + ',' + name + i + '\n';
    globalThis.SLICE_OVERRIDE = 64;   // many slices, and most edges fall inside a character
    try {
      const r = send({ type: 'load', file: new FakeFile(text, 'wide.csv'), options: {} });
      assert.strictEqual(r.type, 'loaded');
      assert.strictEqual(r.info.rowCount, 400);
      const got = rows(send({ type: 'slice', stepId: 'source', start: 0, count: 400 }).data);
      for (let i = 0; i < 400; i++) {
        assert.strictEqual(got[i][0], name + i, 'row ' + i + ' came back broken');
      }
      assert.ok(!JSON.stringify(got).includes('\ufffd'), 'no value may hold a replacement character');
    } finally {
      globalThis.SLICE_OVERRIDE = 0;
    }
  });

  test('load stacks many files into one source', () => {
    const one = new FakeFile('name,city\nAda,London\nAlan,Cambridge\n', 'one.csv');
    const two = new FakeFile('name,city\nGrace,New York\n', 'two.csv');
    const three = new FakeFile('name,age\nKay,31\n', 'three.csv');

    let r = send({ type: 'load', files: [one, two], options: {} });
    assert.strictEqual(r.info.rowCount, 3);
    assert.deepStrictEqual(r.info.columns, ['name', 'city']);
    assert.deepStrictEqual(r.info.files.map((f) => f.name), ['one.csv', 'two.csv']);
    assert.deepStrictEqual(r.info.files.map((f) => f.rowCount), [2, 1]);
    assert.strictEqual(r.info.fileName, 'one.csv');
    let got = rows(send({ type: 'slice', stepId: 'source', start: 0, count: 10 }).data);
    assert.deepStrictEqual(got, [['Ada', 'London'], ['Alan', 'Cambridge'], ['Grace', 'New York']]);

    // A file with another column widens the result, and a note names each file that lacks one.
    r = send({ type: 'load', files: [one, three], options: {} });
    assert.deepStrictEqual(r.info.columns, ['name', 'city', 'age']);
    assert.strictEqual(r.info.rowCount, 3);
    got = rows(send({ type: 'slice', stepId: 'source', start: 0, count: 10 }).data);
    assert.deepStrictEqual(got, [['Ada', 'London', ''], ['Alan', 'Cambridge', ''], ['Kay', '', '31']]);
    assert.strictEqual(r.info.notes.filter((n) => n.indexOf('does not have') > 0).length, 2);

    // One file in the list behaves as one file on its own, and the older message still works.
    r = send({ type: 'load', files: [two], options: {} });
    assert.strictEqual(r.info.rowCount, 1);
    assert.deepStrictEqual(r.info.files.map((f) => f.name), ['two.csv']);
    r = send({ type: 'load', file: two, options: {} });
    assert.strictEqual(r.info.rowCount, 1);
  });

  test('a blank line kept on request is not a ragged row', () => {
    const r = send({ type: 'load', file: new FakeFile('a,b\n1,2\n\n3,4\n', 'blank.csv'), options: { skipEmptyLines: false } });
    assert.strictEqual(r.info.rowCount, 3);
    assert.ok(!r.info.notes.some((n) => /different number/.test(n)), r.info.notes.join('; '));
  });

  test('UTF-16 without a byte order mark is read in both byte orders', () => {
    const le = Buffer.from('a,b\n1,2\n', 'utf16le');
    const be = Buffer.alloc(le.length);
    for (let i = 0; i < le.length; i += 2) { be[i] = le[i + 1]; be[i + 1] = le[i]; }
    const r1 = send({ type: 'load', file: new FakeFile(le, 'le.csv'), options: {} });
    assert.strictEqual(r1.info.encoding, 'utf-16le');
    const r2 = send({ type: 'load', file: new FakeFile(be, 'be.csv'), options: {} });
    assert.strictEqual(r2.info.encoding, 'utf-16be');
    assert.deepStrictEqual(r2.info.columns, ['a', 'b']);
  });

  test('a file with CR line endings finds its separator', () => {
    const r = send({ type: 'load', file: new FakeFile('title\ra;b\r1;2\r', 'cr.csv'), options: { skipRows: 1 } });
    assert.strictEqual(r.info.delimiter, ';');
    assert.deepStrictEqual(r.info.columns, ['a', 'b']);
  });

  // PapaParse catches an error that the chunk function throws, stops, and drops the rows that
  // follow. The read must stop with that error, and not give a short table with no sign.
  test('an error inside the reader stops the read', () => {
    const add = DL.TableBuilder.prototype.add;
    const breakAt = (bad) => function (row) { if (row[0] === bad) throw new Error('broken row ' + bad); return add.call(this, row); };
    try {
      DL.TableBuilder.prototype.add = breakAt('3');
      let r = send({ type: 'load', file: new FakeFile('a,b\n1,2\n3,4\n5,6\n', 'e.csv'), options: {} });
      assert.strictEqual(r.type, 'error', JSON.stringify(r));
      assert.strictEqual(r.message, 'broken row 3');
      // The last row of a file with no line break at the end comes in the final flush.
      DL.TableBuilder.prototype.add = breakAt('5');
      r = send({ type: 'load', file: new FakeFile('a,b\n1,2\n3,4\n5,6', 'e.csv'), options: {} });
      assert.strictEqual(r.type, 'error', JSON.stringify(r));
      assert.strictEqual(r.message, 'broken row 5');
    } finally {
      DL.TableBuilder.prototype.add = add;
    }
  });

  // The notes say where a fault of the data is: the line, and for a quote the character. A value in
  // quotes can hold line ends, so a row is not always one line. Each case runs with slices of many
  // sizes, so that faults and line ends also fall on the edge of two slices.
  const faultsOf = (text, options, sizes) => {
    let first = null;
    (sizes || [0, 1, 2, 5, 11]).forEach((size) => {
      globalThis.SLICE_OVERRIDE = size;
      try {
        const r = send({ type: 'load', file: new FakeFile(text, 'f.csv'), options: Object.assign({ delimiter: ',' }, options) });
        assert.strictEqual(r.type, 'loaded', JSON.stringify(r));
        const got = JSON.stringify(r.info.problems);
        if (first === null) first = got;
        assert.strictEqual(got, first, 'slices of ' + size + ' bytes gave other places');
        r.info.problems.forEach((p) => assert.ok(r.info.notes.indexOf(p) >= 0, 'a fault is a note too'));
      } finally {
        globalThis.SLICE_OVERRIDE = 0;
      }
    });
    return JSON.parse(first);
  };
  const RAGGED_END = '. Missing values were left empty and extra values were kept in new columns.';

  test('the note names the lines of rows with a different number of values', () => {
    assert.deepStrictEqual(faultsOf('a,b\n1,2\n3\n4,5,6\n7,8\n'), ['2 rows had a different number of values than the header (lines 3 and 4)' + RAGGED_END]);
    // A value in quotes that holds line ends takes more than one line.
    const multi = 'a,b\n1,"x\ny\nz"\n2\n"p\nq",r\n4,5,6\n';
    assert.deepStrictEqual(faultsOf(multi), ['2 rows had a different number of values than the header (lines 5 and 8)' + RAGGED_END]);
    assert.deepStrictEqual(faultsOf(multi.replace(/\n/g, '\r\n')), faultsOf(multi), 'CRLF gives the same lines');
    // PapaParse guesses the line end once, from the first slice, so that slice must hold a line end.
    // A real slice holds 8 MB.
    assert.deepStrictEqual(faultsOf('a,b\r1,2\r3\r4,5\r', {}, [0, 5, 6, 11]), ['1 row had a different number of values than the header (line 3)' + RAGGED_END]);
    // A CRLF in a CR file is one line end, also when the edge of two slices falls in it.
    assert.deepStrictEqual(faultsOf('a,b\r1,2\r\n3,4\r5\r6,7\r', {}, [0, 4, 8, 9]), ['1 row had a different number of values than the header (line 4)' + RAGGED_END]);
    // In a CR file, the row after a CRLF starts at its LF. The LF is not a line of its own.
    assert.deepStrictEqual(faultsOf('a,b\r1,"x\ry"\r1,2\r\n3\r4,5\r', {}, [0, 4, 7, 11]), ['1 row had a different number of values than the header (line 5)' + RAGGED_END]);
    // With CRLF, PapaParse drops a lone LF after a closing quote. An editor shows a line there.
    assert.deepStrictEqual(faultsOf('a,b\r\n"z"\n,w\r\n5\r\n', {}, [0, 5, 6, 11]), ['1 row had a different number of values than the header (line 4)' + RAGGED_END]);
    // The decoder removes one byte order mark. A second one stays in the text, and the places must
    // not move.
    const twoBoms = Buffer.concat([Buffer.from([0xEF, 0xBB, 0xBF, 0xEF, 0xBB, 0xBF]), Buffer.from('a,b\r\n"z"\n,w\r\n5\r\n')]);
    assert.deepStrictEqual(faultsOf(twoBoms, {}, [0, 11, 12]), ['1 row had a different number of values than the header (line 4)' + RAGGED_END]);
    // Five places, and a count of the rest.
    assert.deepStrictEqual(faultsOf('a,b\n' + '1\n'.repeat(7)), ['7 rows had a different number of values than the header (lines 2, 3, 4, 5 and 6, and 2 more)' + RAGGED_END]);
    // A totals row that "Skip rows at the bottom" removes is still named: its values can make columns.
    assert.deepStrictEqual(faultsOf('a,b\n1,2\n3,4\ntotal\n', { skipRowsBottom: 1 }), ['1 row had a different number of values than the header (line 4)' + RAGGED_END]);
    assert.deepStrictEqual(faultsOf('a,b\n1,2\n3,4\n'), []);
  });

  test('the note names the line and the character of a value with bad quotes', () => {
    assert.deepStrictEqual(faultsOf('a,b\n1,"be"ta,x"\n2,3\n'), ['1 value had unbalanced quotes (line 2, character 3). Check the text delimiter setting if data looks wrong.']);
    assert.deepStrictEqual(faultsOf('a,b\n1,2\n3,"open\n4,5\n'), ['The quoted value at line 3, character 3 has no end quote. The rest of the file is in that value.']);
    // The character counts an emoji as one.
    assert.deepStrictEqual(faultsOf('a,b\n\u{1F600}x,"q"z\n'), ['The quoted value at line 2, character 4 has no end quote. The rest of the file is in that value.']);
    const malformed = fs.readFileSync(path.join(root, 'test/data/malformed.csv'));
    assert.deepStrictEqual(faultsOf(malformed), ['1 value had unbalanced quotes (line 3, character 3). Check the text delimiter setting if data looks wrong.']);
  });

  test('each file of a source has its own note, with its name', () => {
    const r = send({ type: 'load', files: [new FakeFile('x,y\n1\n', 'a.csv'), new FakeFile('x,y\n1,2\n1,2,3\n', 'b.csv')], options: { delimiter: ',' } });
    assert.deepStrictEqual(r.info.problems, [
      '"a.csv": 1 row had a different number of values than the header (line 2)' + RAGGED_END,
      '"b.csv": 1 row had a different number of values than the header (line 3)' + RAGGED_END
    ]);
  });

  await (async () => {
    const lines = ['id,name'];
    for (let i = 0; i < 300; i++) lines.push(i + ',n' + (i % 7));
    send({ type: 'load', file: new FakeFile(lines.join('\n'), 'chain.csv'), options: {} });
    const steps = [
      { id: 's1', opId: 'case', params: { columns: ['name'], mode: 'upper' } },
      { id: 's2', opId: 'sort', params: { keys: [{ column: 'name', type: 'text', dir: 'asc' }], emptyLast: true } },
      { id: 's3', opId: 'addColumn', params: { name: 'X', kind: 'value', value: 'x', position: 'end' } }
    ];
    const r = await run(steps);
    test('a chain runs and every step has a table', () => {
      assert.deepStrictEqual(r.results.map((x) => x.status), ['ok', 'ok', 'ok']);
    });
    test('an evicted step is computed again on demand', () => {
      send({ type: 'config', maxCells: 100 }); // a budget of 300 cells: the chain does not fit
      state.cache.forEach((e) => { e.table = null; });
      const s = send({ type: 'slice', stepId: 's3', start: 0, count: 2 });
      assert.strictEqual(s.type, 'slice', JSON.stringify(s));
      assert.strictEqual(s.data.total, 300);
      assert.strictEqual(s.data.columns[2], 'X');
      send({ type: 'config', maxCells: 8e6 });
    });
    test('the Changes view follows a sort and marks a new column', () => {
      const d = send({ type: 'diffSummary', stepId: 's2' }).summary;
      assert.strictEqual(d.sameRows, true);
      assert.deepStrictEqual(d.columns.map((c) => c.changed), [0, 0]);
      const d3 = send({ type: 'diffSummary', stepId: 's3' }).summary;
      assert.strictEqual(d3.columns[2].isNew, true);
    });
    test('the profile is kept per column name', () => {
      const a = send({ type: 'columnStats', stepId: 's2', col: 1 }).stats;
      const b = send({ type: 'columnStats', stepId: 's1', col: 1 }).stats;
      assert.strictEqual(a.distinct, 7);
      assert.strictEqual(b.distinct, 7);
      assert.strictEqual(send({ type: 'columnStats', stepId: 's1', col: 1 }).stats, b, 'the second request comes from the memo');
    });
    await test('a cancelled run keeps the cached steps and blocks the rest', async () => {
      const slow = steps.concat([
        { id: 's4', opId: 'javascript', params: { code: 'var x = 0; for (var i = 0; i < 2e6; i++) x += i; return String(x);', output: 'J', mode: 'add' } },
        { id: 's5', opId: 'addColumn', params: { name: 'Y', kind: 'value', value: 'y', position: 'end' } }
      ]);
      const m = { type: 'run', steps: slow, protect: [], requestId: nextId++ };
      onmessage({ data: m });
      onmessage({ data: { type: 'cancel', requestId: nextId++ } });
      let reply;
      for (let i = 0; i < 1000 && !reply; i++) { reply = posted.filter((p) => p.requestId === m.requestId)[0]; await flushTimers(); }
      assert.ok(reply.cancelled);
      assert.deepStrictEqual(reply.results.map((x) => x.status), ['ok', 'ok', 'ok', 'ok', 'blocked']);
      const s = send({ type: 'slice', stepId: 's5', start: 0, count: 1 });
      assert.strictEqual(s.data.total, 0, 'a cancelled step is not computed on demand');
    });
  })();

  await test('the CSV writer quotes like PapaParse and the JSON writer keeps every column name', () => {
    send({ type: 'load', file: new FakeFile('__proto__,b\n"x,y","he said ""hi"""\n lead,trail \n', 'q.csv'), options: {} });
    const csv = send({ type: 'export', stepId: 'source', options: { format: 'csv', bom: false, newline: 'lf' } });
    assert.strictEqual(csv && csv.type, 'exported', 'busy=' + busy + ' queue=' + queue.length + ' reply=' + JSON.stringify(csv));
    return blobText(csv.blob).then((t) => {
      assert.strictEqual(t, '__proto__,b\n"x,y","he said ""hi"""\n" lead","trail "\n');
    }).then(() => {
      const json = send({ type: 'export', stepId: 'source', options: { format: 'json' } });
      return blobText(json.blob);
    }).then((t) => {
      const parsed = JSON.parse(t);
      assert.strictEqual(Object.keys(parsed[0]).length, 2);
      assert.strictEqual(parsed[0].b, 'he said "hi"');
    });
  });
  await flushTimers();

  test('the output separator cannot be a quote', () => {
    const r = send({ type: 'export', stepId: 'source', options: { format: 'delimited', delimiter: '"' } });
    assert.strictEqual(r.type, 'error');
  });

  test('the Excel writer refuses cells and sheet names that Excel cannot hold', () => {
    const bad = send({ type: 'export', stepId: 'source', options: { format: 'xlsx', sheetName: "'History'" } });
    assert.strictEqual(bad.type, 'exported');
    send({ type: 'load', file: new FakeFile('a\n' + 'x'.repeat(40000) + '\n', 'long.csv'), options: {} });
    const r = send({ type: 'export', stepId: 'source', options: { format: 'xlsx' } });
    assert.strictEqual(r.type, 'error');
    assert.ok(/32,767/.test(r.message));
  });

  test('a spreadsheet cell with a time only becomes a time', () => {
    const ws = XLSX.utils.aoa_to_sheet([['t', 'd'], [{ t: 'n', v: 0.5, z: 'hh:mm' }, { t: 'n', v: 45321, z: 'yyyy-mm-dd' }]]);
    ws.A2 = { t: 'n', v: 0.5, z: 'hh:mm' }; ws.B2 = { t: 'n', v: 45321, z: 'yyyy-mm-dd' };
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'S');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx', cellDates: true });
    const r = send({ type: 'load', file: new FakeFile(buf, 'w.xlsx'), options: {} });
    assert.strictEqual(r.type, 'loaded', JSON.stringify(r));
    const s = send({ type: 'slice', stepId: 'source', start: 0, count: 1 });
    assert.strictEqual(s.data.rows[0][0], '12:00:00');
    assert.strictEqual(s.data.rows[0][1], '2024-01-30');
  });

  await test('the zip holds the files and refers to their blobs', async () => {
    const z = send({ type: 'zip', entries: [{ name: 'a.csv', blob: new FakeFile('x,y\n') }, { name: 'süß.csv', blob: new FakeFile('hello') }] });
    assert.strictEqual(z.type, 'zip');
    const bytes = Buffer.from(await z.blob.arrayBuffer());
    assert.strictEqual(bytes.readUInt32LE(0), 0x04034b50);
    const crc = zlib.crc32 ? zlib.crc32(Buffer.from('hello')) : null;
    if (crc !== null) assert.ok(bytes.indexOf(Buffer.from([crc & 255, (crc >> 8) & 255, (crc >> 16) & 255, (crc >>> 24) & 255])) > 0);
  });
  await flushTimers();

  // The header row comes before the drop of empty rows. Before, an empty header row went, the
  // first row of data became the header, and one row of the file was lost.
  test('an empty header row does not take the first row of data', () => {
    const r = send({ type: 'load', file: new FakeFile(',,\nAda,30,London\nAlan,41,Cambridge\n', 'h.csv'), options: {} });
    assert.strictEqual(r.type, 'loaded');
    assert.deepStrictEqual(r.info.columns, ['Column 1', 'Column 2', 'Column 3']);
    assert.strictEqual(r.info.rowCount, 2);
  });

  // A "\r" at the end of the last value is only left over when the parser took "\n" as the line
  // ending. With "\r\n" it is part of the value, and to remove it takes a character out of the data.
  test('a CR inside a quoted value at the end of a row is kept', () => {
    const r = send({ type: 'load', file: new FakeFile('a,b\r\n1,"ends with CR\r"\r\n', 'cr.csv'), options: {} });
    assert.strictEqual(r.type, 'loaded');
    const s = send({ type: 'slice', stepId: 'source', start: 0, count: 1 });
    assert.strictEqual(s.data.rows[0][1], 'ends with CR\r');
  });

  // Excel holds a number as a number, but a value that does not write back the same, such as 007,
  // must stay text or it loses its characters.
  test('the Excel writer keeps numbers as numbers and 007 as text', () => {
    const t = DL.fromRows(['Item', 'Price', 'Code'], [['Widget', '1234.5', '007']]);
    const out = DL.writeBytes(t, Object.assign(DL.defaultFormatOptions(DL.outputFormatById('xlsx')), { format: 'xlsx' }));
    const bytes = Buffer.concat(out.chunks.map((c) => Buffer.from(c)));
    const ws = XLSX.read(bytes, { type: 'buffer' }).Sheets.Data;
    assert.strictEqual(ws.B2.t, 'n');
    assert.strictEqual(ws.B2.v, 1234.5);
    assert.strictEqual(ws.C2.t, 's');
    assert.strictEqual(ws.C2.v, '007');
  });

  // Quotes keep one character apart from the data. Two characters cannot be kept apart: the file
  // reads back with more columns than it was written with.
  test('a separator of more than one character is refused', () => {
    assert.throws(() => DL.writeBytes(DL.fromRows(['a', 'b'], [['x|', '|y']]), { format: 'delimited', delimiter: '||' }),
      /one character/);
  });

  test('a batch beyond 4 GB is refused before any file is read', () => {
    let read = 0;
    const big = { name: 'a.csv', blob: { size: 5 * 1024 * 1024 * 1024, slice() { read++; return null; } } };
    const r = send({ type: 'zip', entries: [big] });
    assert.strictEqual(r.type, 'error');
    assert.strictEqual(read, 0);
  });

  // A file goes into the zip as a part, so that a batch of large files is never held in memory in
  // full. The bytes of the zip must be the same either way, or the two platforms differ.
  test('a zip of parts holds the same bytes as a zip of bytes', () => {
    const a = Buffer.from('x,y\n1,2\n');
    const b = Buffer.from('hello');
    const byBytes = DL.makeZip([
      { name: 'a.csv', bytes: new Uint8Array(a) },
      { name: 'süß.csv', bytes: new Uint8Array(b) }
    ]);
    const crcOf = (buf) => DL.crcEnd(DL.crcAdd(-1, new Uint8Array(buf)));
    const byParts = DL.makeZip([
      { name: 'a.csv', part: new Uint8Array(a), size: a.length, crc: crcOf(a) },
      { name: 'süß.csv', part: new Uint8Array(b), size: b.length, crc: () => crcOf(b) }
    ]);
    const flat = (out) => Buffer.concat(out.chunks.map((c) => Buffer.from(c instanceof ArrayBuffer ? new Uint8Array(c) : c)));
    assert.deepStrictEqual(flat(byParts), flat(byBytes));
  });

  // The checksum of a part is read in slices, so the answer must match the whole-file checksum.
  test('a checksum made in parts matches one made at once', () => {
    const buf = Buffer.from('The quick brown fox jumps over the lazy dog, twice over.');
    let c = -1;
    for (let at = 0; at < buf.length; at += 7) c = DL.crcAdd(c, new Uint8Array(buf.subarray(at, at + 7)));
    assert.strictEqual(DL.crcEnd(c), DL.crcEnd(DL.crcAdd(-1, new Uint8Array(buf))));
    if (zlib.crc32) assert.strictEqual(DL.crcEnd(c), zlib.crc32(buf));
  });

  // A report often starts with a title and a date, and the column names come after them. The names
  // come from the top row: the first row that "Skip rows at the top" keeps. The form therefore shows
  // the skip before the setting of the names.
  test('the column names come from the first row after the skipped rows, in CSV and in Excel', () => {
    const csv = 'Monthly report;;\n\nName;City;Amount\nAda;London;10\nAlan;Wilmslow;20\n';
    const r = send({ type: 'load', file: new FakeFile(csv, 'report.csv'), options: { skipRows: 2, headers: true } });
    assert.strictEqual(r.type, 'loaded');
    assert.deepStrictEqual(r.info.columns, ['Name', 'City', 'Amount']);
    assert.strictEqual(r.info.rowCount, 2);
    assert.strictEqual(r.info.delimiter, ';', 'the skipped title does not decide the separator');
    const off = send({ type: 'load', file: new FakeFile(csv, 'report.csv'), options: { skipRows: 2, headers: false } });
    assert.deepStrictEqual(off.info.columns, ['Column 1', 'Column 2', 'Column 3']);
    assert.strictEqual(off.info.rowCount, 3, 'with the setting off, the top row is data');
    const X = global.XLSX || require(path.join(root, 'vendor/xlsx.full.min.js'));
    const wb = X.utils.book_new();
    X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([['Monthly report'], ['Exported 2026-09-01'], ['Name', 'City'], ['Ada', 'London']]), 'Report');
    const x = send({ type: 'load', file: new FakeFile(X.write(wb, { type: 'buffer', bookType: 'xlsx' }), 'report.xlsx'), options: { skipRows: 2 } });
    assert.deepStrictEqual(x.info.columns, ['Name', 'City']);
    assert.strictEqual(x.info.rowCount, 1);
    DL.inputFormats.forEach((f) => {
      const keys = f.options.map((o) => o.key);
      assert.ok(keys.indexOf('skipRows') < keys.indexOf('headers'), f.id + ': the skip must come before the names in the form');
    });
  });

  // The page copies a table, a row or a column of any step through the worker.
  test('the worker gives the text of a copy for the table, a row and a column', () => {
    send({ type: 'load', file: new FakeFile('Name,City\nAda,London\nAlan,Wilmslow\n', 'people.csv'), options: {} });
    const copy = (what, index) => send({ type: 'copy', stepId: 'source', what: what, index: index }).result;
    assert.strictEqual(copy('table').text, 'Name\tCity\nAda\tLondon\nAlan\tWilmslow');
    assert.strictEqual(copy('row', 1).text, 'Alan\tWilmslow');
    const col = copy('column', 1);
    assert.strictEqual(col.text, 'City\nLondon\nWilmslow');
    assert.strictEqual(col.name, 'City');
    assert.strictEqual(send({ type: 'copy', stepId: 'no-such-step', what: 'table' }).result.cells, 0);
  });

  const nameSteps = [
    { id: 'n1', opId: 'fileName', params: { name: '{workflow}-{row:1:City}-{rows}-{date}' } },
    { id: 'n2', opId: 'remove', params: { columns: ['City'] } },
    { id: 'n3', opId: 'fileName', params: { name: 'off' }, skip: true }
  ];
  const naming = { workflow: 'People', now: new Date(2026, 0, 31).getTime() };
  await test('the worker makes the name of a File Name step from the data at that step', async () => {
    send({ type: 'load', file: new FakeFile('Name,City\nAda,London\nAlan,Wilmslow\n', 'people.csv'), options: {} });
    await run(nameSteps);
    const ask = (stepId, params) => send(Object.assign({ type: 'fileName', stepId, params }, naming)).name;
    assert.strictEqual(ask('n1', nameSteps[0].params), 'People-London-2-2026-01-31');
    assert.strictEqual(ask('n1', { name: '{file}' }), 'people', 'the settings of the page count');
    assert.strictEqual(ask('gone', { name: '{file}' }), '');
  });
  test('a batch gives the name of the File Name step for each file', () => {
    const batch = (steps) => send(Object.assign({ type: 'batch', file: new FakeFile('Name,City\nBob,Paris\n', 'b.csv'), options: {}, steps, output: { format: 'csv' } }, naming)).result;
    assert.strictEqual(batch(nameSteps).fileName, 'People-Paris-1-2026-01-31');
    assert.strictEqual(batch(nameSteps.slice(1)).fileName, '');
    // The name alone: no output, and a step after the File Name step does not run.
    const only = (steps) => send(Object.assign({ type: 'batch', nameOnly: true, file: new FakeFile('Name,City\nBob,Paris\n', 'b.csv'), options: {}, steps }, naming)).result;
    const broken = { id: 'n4', opId: 'remove', params: { columns: ['Gone'] } };
    assert.deepStrictEqual(only(nameSteps.concat(broken)), { fileName: 'People-Paris-1-2026-01-31' });
    assert.ok(only([broken].concat(nameSteps)).error);
  });

  await Promise.all(pending);
  console.log(passed + ' passed, ' + failed + ' failed');
  process.exitCode = failed ? 1 : 0;
})();
