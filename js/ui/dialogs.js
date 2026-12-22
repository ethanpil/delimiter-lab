/* Dialogs: operation picker, download, saved workflows, help. */
(function (root) {
  'use strict';
  var DL = root.DL;
  var U = DL.util;
  var D = DL.dialogs = {};

  // True when the name already ends with an extension that this application writes. A generic
  // test for a short tail after a dot takes the "2" of "Q4 report v1.2" for an extension, and the
  // file then goes out with no extension at all.
  function hasKnownExtension(name) {
    var lower = name.toLowerCase();
    return DL.outputFormats.some(function (f) {
      return f.extension && lower.slice(-f.extension.length) === f.extension;
    });
  }


  var CATEGORY_ORDER = ['Text', 'Dates', 'Rows', 'Columns', 'Quality', 'Advanced', 'Other'];

  /* ---------- Operation picker ---------- */
  D.pickOperation = function (opts, onPick) {
    var search = U.el('input', { type: 'search', class: 'form-control', placeholder: DL.t('picker.search'), autofocus: true });
    var list = U.el('div');
    var m;
    function build(q) {
      U.empty(list);
      q = (q || '').trim().toLowerCase();
      var groups = {};
      DL.ops.forEach(function (op) {
        var hay = (op.name + ' ' + op.description + ' ' + op.category + ' ' + (op.keywords || '')).toLowerCase();
        if (q && hay.indexOf(q) < 0) return;
        (groups[op.category] = groups[op.category] || []).push(op);
      });
      var rank = function (c) { var i = CATEGORY_ORDER.indexOf(c); return i < 0 ? CATEGORY_ORDER.length : i; }; // unknown groups go last
      var cats = Object.keys(groups).sort(function (a, b) { return rank(a) - rank(b) || a.localeCompare(b); });
      if (!cats.length) list.appendChild(U.el('div', { class: 'text-secondary p-3 text-center', text: DL.t('picker.noMatch', { q: q }) }));
      cats.forEach(function (cat) {
        list.appendChild(U.el('div', { class: 'op-category', text: cat }));
        var grid = U.el('div', { class: 'op-grid' });
        groups[cat].forEach(function (op) {
          grid.appendChild(U.el('button', { type: 'button', class: 'op-card', onclick: function () { m.close(); onPick(op.id); } }, [
            U.el('i', { class: 'bi ' + op.icon }),
            U.el('div', {}, [U.el('div', { class: 'op-name', text: op.name }), U.el('div', { class: 'op-desc', text: op.description })])
          ]));
        });
        list.appendChild(grid);
      });
    }
    build('');
    search.addEventListener('input', function () { build(search.value); });
    search.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { var first = list.querySelector('.op-card'); if (first) first.click(); }
      if (e.key === 'ArrowDown') { var f = list.querySelector('.op-card'); if (f) { e.preventDefault(); f.focus(); } }
    });
    // The arrow keys move between the cards; ArrowUp on the first card goes back to the search box.
    list.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      var cards = Array.prototype.slice.call(list.querySelectorAll('.op-card'));
      var at = cards.indexOf(document.activeElement);
      if (at < 0) return;
      e.preventDefault();
      var next = at + (e.key === 'ArrowDown' ? 1 : -1);
      if (next < 0) search.focus(); else if (next < cards.length) cards[next].focus();
    });
    m = U.modal({
      title: opts && opts.title ? opts.title : DL.t('dialog.pickOperation'),
      size: 'lg',
      scrollable: true,
      body: [search, U.el('div', { class: 'mt-2' }, [list])]
    });
  };

  /* ---------- Download ---------- */
  D.download = function (opts, onDownload) {
    var formats = DL.outputFormats;
    var current = DL.outputFormatById(opts.lastFormat) || formats[0];
    var values = {};
    formats.forEach(function (f) { values[f.id] = Object.assign(DL.defaultFormatOptions(f), opts.lastOptions && opts.lastOptions[f.id] || {}); });
    var many = !!opts.files; // True when the workflow applies to many files. The name is then the name of the zip file.
    // opts.nameLater: a promise of the name that a File Name step gives, or of '' to use opts.baseName.
    // Until it comes, the box shows a spinner and the button waits. The user can write a name at any time, and
    // that name stays.
    var pending = !!opts.nameLater;
    var suggested = ''; // with no extension
    var name = U.el('input', { type: 'text', class: 'form-control' });
    var spinner = U.el('span', { class: 'name-spinner spinner-border spinner-border-sm text-secondary', role: 'status', hidden: !pending },
      [U.el('span', { class: 'visually-hidden', text: DL.t('dialog.namePending') })]);
    var suggest = function (base) {
      suggested = base;
      if (!name.value.trim()) name.value = base + (many ? '.zip' : current.extension);
    };
    if (!pending) suggest(opts.baseName);
    var go; // the main button
    var updatePending = function () {
      go.disabled = pending && !name.value.trim();
      spinner.hidden = !pending || !!name.value; // text of the user takes the place of the spinner
    };
    name.addEventListener('input', updatePending);
    var optionsBox = U.el('div');
    var fmt = U.select(formats.map(function (f) { return { value: f.id, label: f.label }; }), current.id, function (v) {
      var prev = current;
      current = DL.outputFormatById(v);
      if (!many && name.value) name.value = name.value.replace(new RegExp(DL.escapeRegExp(prev.extension) + '$', 'i'), '') + current.extension;
      renderOptions();
    }, { class: 'form-select' });
    function renderOptions() {
      U.empty(optionsBox);
      var rendered = DL.fields.renderAll(current.options, values[current.id], { columns: null, compact: true }, function (key, value) {
        values[current.id][key] = value;
      });
      rendered.grid.classList.add('mt-1');
      optionsBox.appendChild(rendered.grid);
    }
    renderOptions();
    var fileList = many ? U.el('ul', { class: 'file-list' }, opts.files.map(function (f) {
      return U.el('li', {}, [U.el('span', { text: f.name }), U.el('span', { class: 'text-secondary', text: U.fmtBytes(f.size) })]);
    })) : null;
    var body = U.el('div', { class: 'd-flex flex-column gap-3' }, [
      opts.note ? U.el('div', { class: 'alert py-2 mb-0 ' + (opts.warn ? 'alert-warning' : 'alert-info'), text: opts.note }) : null,
      fileList,
      U.el('div', {}, [U.el('label', { class: 'form-label mb-1', text: DL.t('dialog.format') }), fmt]),
      U.el('div', {}, [U.el('label', { class: 'form-label mb-1', text: DL.t('dialog.fileName') }), U.el('div', { class: 'position-relative' }, [name, spinner])]),
      optionsBox
    ]);
    go = U.el('button', { type: 'button', class: 'btn btn-primary', disabled: pending, onclick: function () {
      var problems = [];
      current.options.forEach(function (p) { problems = problems.concat(DL.paramTypes[p.type].validate(values[current.id][p.key], p, null)); });
      if (problems.length) { U.toast(problems[0], 'warning'); return; }
      m.close();
      var fileName = U.safeFileName(name.value.trim() || suggested + (many ? '.zip' : current.extension));
      if (!many && !hasKnownExtension(fileName)) fileName += current.extension;
      if (many && !/\.zip$/i.test(fileName)) fileName += '.zip';
      onDownload(Object.assign({ format: current.id }, values[current.id]), fileName, values);
    } }, [U.el('i', { class: 'bi bi-download' }), ' ' + DL.t(many ? 'dialog.applyDownload' : 'dialog.download')]);
    var m = U.modal({
      title: many ? DL.t('dialog.batch', { files: DL.pluralize(opts.files.length, 'file') }) : DL.t('dialog.download'),
      enterSubmits: true,
      body: body,
      footer: [
        U.el('button', { type: 'button', class: 'btn btn-outline-secondary', 'data-bs-dismiss': 'modal', text: DL.t('common.cancel') }),
        go
      ]
    });
    if (pending) {
      opts.nameLater.catch(function () { return ''; }).then(function (base) {
        pending = false;
        suggest(base || opts.baseName);
        updatePending();
      });
    }
  };

  // Shows what happened to each file of a batch: the result, the error and the notes.
  D.batchReport = function (items) {
    var failed = items.filter(function (it) { return it.error; });
    U.modal({
      title: failed.length ? DL.t('dialog.batchFailed', { failed: DL.pluralize(failed.length, 'file'), total: items.length }) : DL.t('dialog.batchDone', { files: DL.pluralize(items.length, 'file') }),
      scrollable: true,
      body: U.el('ul', { class: 'file-list report-list' }, items.map(function (it) {
        var icon = it.error ? 'bi-x-circle text-danger' : it.notes && it.notes.length ? 'bi-exclamation-triangle text-warning' : 'bi-check-circle text-success';
        return U.el('li', {}, [
          U.el('div', { class: 'd-flex gap-2' }, [
            U.el('i', { class: 'bi ' + icon }),
            U.el('span', { class: 'fw-semibold', text: it.name }),
            U.el('span', { class: 'text-secondary ms-auto', text: it.error ? '' : DL.pluralize(it.rowCount, 'row') })
          ]),
          it.error ? U.el('div', { class: 'small text-danger', text: (it.step ? DL.t('dialog.stepPrefix', { n: it.step }) : '') + it.error }) : null,
          it.notes && it.notes.length ? U.el('ul', { class: 'notes-list small text-secondary' }, it.notes.map(function (n) { return U.el('li', { text: n }); })) : null
        ]);
      })),
      footer: [U.el('button', { type: 'button', class: 'btn btn-primary', 'data-bs-dismiss': 'modal', text: DL.t('common.close') })]
    });
  };

  /* ---------- Paste data ---------- */
  // A box for text that the user pastes. onText(text) runs when the text is not empty.
  // opts.adding says that the source has files, so the text goes into that source. opts.editing with
  // opts.text opens the text of a pasted file, so the user can change it.
  D.paste = function (opts, onText) {
    var title = DL.t(opts.editing ? 'dialog.pasteEditTitle' : 'dialog.pasteTitle');
    // The lines do not wrap, so each row of the data takes one line of the box.
    var box = U.el('textarea', {
      class: 'form-control font-monospace paste-box', rows: '18', wrap: 'off', spellcheck: 'false', autofocus: true,
      placeholder: DL.t('dialog.pastePlaceholder'), 'aria-label': title
    });
    box.value = opts.text || '';
    var m;
    var submit = function () {
      if (!box.value.trim()) { box.classList.add('is-invalid'); box.focus(); return; }
      var text = box.value;
      m.closeThen(function () { onText(text); });
    };
    box.addEventListener('input', function () { box.classList.remove('is-invalid'); });
    m = U.modal({
      title: title,
      size: 'lg',
      body: [U.el('p', { class: 'small text-secondary', text: DL.t(opts.editing ? 'dialog.pasteEditHelp' : 'dialog.pasteHelp') }), box],
      // The box opens at the first row. A box that keeps its text puts the caret at the end, and the
      // user then sees the last rows of the data.
      onShown: function () { box.setSelectionRange(0, 0); box.scrollTop = 0; },
      footer: [
        U.el('button', { type: 'button', class: 'btn btn-outline-secondary', 'data-bs-dismiss': 'modal', text: DL.t('common.cancel') }),
        U.el('button', { type: 'button', class: 'btn btn-primary', onclick: submit }, [
          U.el('i', { class: 'bi ' + (opts.editing ? 'bi-check-lg' : 'bi-clipboard-plus') + ' me-1' }),
          DL.t(opts.editing ? 'dialog.pasteSave' : opts.adding ? 'dialog.pasteAdd' : 'dialog.pasteOpen')
        ])
      ]
    });
  };

  // A link opens the page only on a web server. The desktop application and a file have no address
  // that a link can reach.
  function linksWork() { return /^https?:$/.test(location.protocol); }

  // The name that a copy starts with: "<name> (copy)". A name that is taken gets a number.
  // A name is at most 80 characters, which is the limit of the box. A long name gives its end to
  // the words that say what the record is. A cut never leaves half a character.
  function copyName(name, taken) {
    var LIMIT = 80;
    var full = DL.t('wf.copyName', { name: name });
    if (full.length > LIMIT) full = DL.t('wf.copyName', { name: cut(name, name.length - (full.length - LIMIT)) });
    var out = DL.uniqueName(taken, full.trim());
    return out.length > LIMIT ? cut(out, LIMIT) : out;
  }

  function cut(text, length) {
    var out = text.slice(0, Math.max(0, length));
    var last = out.charCodeAt(out.length - 1);
    return last >= 0xD800 && last <= 0xDBFF ? out.slice(0, -1) : out;
  }

  /* ---------- Saved workflows ---------- */
  D.workflows = function (opts, actions) {
    // opts: { currentColumns, currentId }, actions: { apply(wf), importFile(file), quickRun(wf, files),
    // copy(wf, name), renamed(id, name), removed(id), backup(), restore(file) }
    var search = U.el('input', { type: 'search', class: 'form-control', placeholder: DL.t('wf.search'), autofocus: true });
    var list = U.el('div', { class: 'mt-3' });
    var m;
    var importInput = U.el('input', { type: 'file', accept: '.json,application/json', hidden: true });
    importInput.addEventListener('change', function () {
      if (importInput.files[0]) { actions.importFile(importInput.files[0]); m.close(); }
    });
    // Full Restore reads one backup file. The question about it comes after this dialog is gone.
    var restoreInput = U.el('input', { type: 'file', accept: '.json,application/json', hidden: true });
    restoreInput.addEventListener('change', function () {
      var file = restoreInput.files[0];
      restoreInput.value = '';
      if (file) m.closeThen(function () { actions.restore(file); });
    });
    // One file input for "Run a file". runWf holds the workflow that the user chose.
    var runWf = null;
    var runInput = U.el('input', { type: 'file', accept: DL.acceptedExtensions().join(','), multiple: true, hidden: true });
    runInput.addEventListener('change', function () {
      var files = Array.prototype.slice.call(runInput.files);
      var w = runWf;
      runInput.value = '';
      if (files.length && w) m.closeThen(function () { actions.quickRun(w, files); });
    });
    var canLink = linksWork();
    // Copies the address that opens a workflow. The clipboard of the browser needs a secure page, so
    // a page on a plain http server uses the older copy command. The dialog keeps the focus, so the
    // text for that command goes inside the dialog.
    function copyLink(slug) {
      var link = location.origin + location.pathname + '#workflow=' + encodeURIComponent(slug);
      U.copyText(link, m.el).then(function (ok) {
        U.toast(DL.t(ok ? 'wf.linkCopied' : 'wf.linkNotCopied', { link: link }), ok ? 'success' : 'danger');
      });
    }
    function build() {
      U.empty(list);
      var q = search.value.trim().toLowerCase();
      var all = DL.workflows.list();
      var items = all.filter(function (w) { return !q || (w.name + ' ' + w.steps.map(function (s) { var op = DL.getOp(s.opId); return op ? op.name : ''; }).join(' ')).toLowerCase().indexOf(q) >= 0; });
      var levels = {};
      items.forEach(function (w) { levels[w.id] = DL.workflows.matchLevel(w, opts.currentColumns); });
      var level = function (w) { return levels[w.id]; };
      var rank = { full: 0, partial: 1, unknown: 2, none: 3 };
      items.sort(function (a, b) {
        var d = rank[level(a)] - rank[level(b)];
        return d !== 0 ? d : (b.lastUsedAt || b.updatedAt) - (a.lastUsedAt || a.updatedAt);
      });
      if (!all.length) {
        list.appendChild(U.el('div', { class: 'text-center text-secondary p-4' }, [
          U.el('i', { class: 'bi bi-collection d-block fs-2 mb-2' }),
          DL.t('wf.empty')
        ]));
        return;
      }
      if (!items.length) list.appendChild(U.el('div', { class: 'text-secondary p-3 text-center', text: DL.t('wf.noMatch') }));
      items.forEach(function (w) {
        var lv = level(w);
        var badge = lv === 'full' ? U.el('span', { class: 'badge text-bg-success', text: DL.t('wf.fits') })
          : lv === 'partial' ? U.el('span', { class: 'badge text-bg-warning', text: DL.t('wf.someMissing') })
          : lv === 'none' ? U.el('span', { class: 'badge text-bg-light text-secondary', text: DL.t('wf.differentColumns') }) : null;
        var opsText = w.steps.map(function (s) { var op = DL.getOp(s.opId); return op ? op.name : s.opId; }).join(' → ');
        var meta = [
          w.createdAt ? DL.t('wf.created', { when: DL.formatDate(w.createdAt, 'D MMM YYYY') }) : '',
          w.updatedAt ? DL.t('wf.savedMeta', { when: U.fmtTime(w.updatedAt) }) : '',
          w.lastUsedAt ? DL.t('wf.lastUsed', { when: U.fmtTime(w.lastUsedAt) }) : DL.t('wf.neverUsed')
        ].filter(Boolean).join(' · ');
        var slug = DL.workflowSlug(w.name);
        var item = U.el('div', { class: 'wf-item flex-wrap' + (lv === 'full' ? ' is-match' : '') }, [
          U.el('div', { class: 'flex-grow-1', style: 'min-width:0' }, [
            U.el('div', { class: 'd-flex align-items-center gap-2 flex-wrap' }, [
              U.el('span', { class: 'wf-name', text: w.name }),
              U.el('span', { class: 'badge text-bg-light text-secondary', text: DL.pluralize(w.steps.length, 'step') }),
              badge,
              w.id === opts.currentId ? U.el('span', { class: 'badge text-bg-primary', text: DL.t('wf.openNow') }) : null
            ]),
            U.el('div', { class: 'wf-meta', title: opsText, text: meta }),
            slug && canLink ? U.el('div', { class: 'wf-meta' }, [DL.t('wf.linkName') + ' ', U.el('code', { text: slug })]) : null
          ]),
          U.el('div', { class: 'btn-group btn-group-sm' }, [
            U.el('button', { type: 'button', class: 'btn btn-primary', title: DL.t('dialog.useWorkflow'), onclick: function () { m.closeThen(function () { actions.apply(w); }); } }, [U.el('i', { class: 'bi bi-play-fill' }), ' ' + DL.t('common.use')]),
            U.el('button', { type: 'button', class: 'btn btn-success', title: DL.t('dialog.runFileTitle'), onclick: function () {
              runWf = w;
              runInput.click();
            } }, [U.el('i', { class: 'bi bi-lightning-charge' }), ' ' + DL.t('wf.runFile')]),
            slug && canLink ? U.el('button', { type: 'button', class: 'btn btn-outline-secondary', title: DL.t('wf.copyLinkTitle'), onclick: function () { copyLink(slug); } },
              [U.el('i', { class: 'bi bi-link-45deg' }), ' ' + DL.t('wf.copyLink')]) : null,
            U.el('button', { type: 'button', class: 'btn btn-outline-secondary', title: DL.t('common.rename'), onclick: function () {
              // One dialog at a time: the list opens again after the prompt.
              m.closeThen(function () {
                U.prompt({ title: DL.t('dialog.renameWorkflow'), value: w.name }, function (v) { DL.workflows.rename(w.id, v); if (actions.renamed) actions.renamed(w.id, v); D.workflows(opts, actions); }, function () { D.workflows(opts, actions); });
              });
            } }, [U.el('i', { class: 'bi bi-pencil' }), ' ' + DL.t('common.rename')]),
            U.el('button', { type: 'button', class: 'btn btn-outline-secondary', title: DL.t('wf.copyTitle'), onclick: function () {
              var names = all.map(function (r) { return r.name; });
              m.closeThen(function () {
                U.prompt({ title: DL.t('dialog.copyWorkflow'), message: DL.t('wf.copyMessage'), value: copyName(w.name, names), yes: DL.t('wf.copy') },
                  function (v) { actions.copy(w, v); },
                  function () { D.workflows(opts, actions); });
              });
            } }, [U.el('i', { class: 'bi bi-copy' }), ' ' + DL.t('wf.copy')]),
            U.el('button', { type: 'button', class: 'btn btn-outline-secondary', title: DL.t('dialog.exportWorkflow'), onclick: function () {
              U.downloadBlob(new Blob([DL.workflows.toJSON(w)], { type: 'application/json' }), U.safeFileName(w.name) + '.workflow.json');
            } }, [U.el('i', { class: 'bi bi-download' }), ' ' + DL.t('wf.exportFile')]),
            U.el('button', { type: 'button', class: 'btn btn-outline-danger', title: DL.t('common.delete'), onclick: function () {
              m.closeThen(function () {
                U.confirm({ title: DL.t('dialog.deleteWorkflow'), message: DL.t('dialog.deleteConfirm', { name: w.name }), yes: DL.t('common.delete'), danger: true }, function () { DL.workflows.remove(w.id); if (actions.removed) actions.removed(w.id); D.workflows(opts, actions); }, function () { D.workflows(opts, actions); });
              });
            } }, [U.el('i', { class: 'bi bi-trash' })])
          ])
        ]);
        list.appendChild(item);
      });
    }
    search.addEventListener('input', build);
    search.addEventListener('keydown', function (e) { if (e.key === 'Enter') { var b = list.querySelector('.btn-primary'); if (b) b.click(); } });
    build();
    m = U.modal({
      title: DL.t('dialog.savedWorkflows'),
      size: 'lg',
      scrollable: true,
      headerTools: [
        U.el('button', { type: 'button', class: 'btn btn-sm btn-outline-secondary text-nowrap', title: DL.t('backup.buttonTitle'), onclick: function () { actions.backup(); } },
          [U.el('i', { class: 'bi bi-box-arrow-down' }), ' ' + DL.t('backup.button')]),
        U.el('button', { type: 'button', class: 'btn btn-sm btn-outline-danger text-nowrap', title: DL.t('backup.restoreTitle'), onclick: function () { restoreInput.click(); } },
          [U.el('i', { class: 'bi bi-box-arrow-up' }), ' ' + DL.t('backup.restore')])
      ],
      body: [
        U.el('div', { class: 'd-flex gap-2' }, [search, U.el('button', { type: 'button', class: 'btn btn-outline-secondary text-nowrap', onclick: function () { importInput.click(); } }, [U.el('i', { class: 'bi bi-upload' }), ' ' + DL.t('wf.importFile')]), importInput, runInput, restoreInput]),
        U.el('div', { class: 'form-text', text: DL.t('wf.kept') }),
        list
      ]
    });
  };

  /* ---------- Help ---------- */
  D.help = function () {
    function shortcut(keys, what) {
      return U.el('tr', {}, [U.el('td', {}, [U.el('kbd', { text: keys })]), U.el('td', { text: what })]);
    }
    function list(tag, texts) {
      return U.el(tag, { class: 'mb-0 ps-3' }, texts.map(function (t) { return U.el('li', { text: t }); }));
    }
    // Two columns on a wide screen, so the help needs little scrolling.
    var left = U.el('div', { class: 'col-lg-6' }, [
      U.el('h6', { text: DL.t('help.howItWorks') }),
      list('ol', [DL.t('help.step1'), DL.t('help.step2'), DL.t('help.step3'), DL.t('help.step4')]),
      U.el('h6', { class: 'mt-3', text: DL.t('help.shortcuts') }),
      U.el('table', { class: 'table table-sm mb-0' }, [
        U.el('tbody', {}, [
          shortcut('Ctrl+Z / Ctrl+Y', DL.t('help.undoRedo')),
          shortcut('Ctrl+S', DL.t('help.saveWorkflow')),
          shortcut('Ctrl+D', DL.t('help.downloadStep')),
          shortcut('Ctrl+O', DL.t('help.openFile')),
          shortcut('Ctrl+F', DL.t('help.find')),
          shortcut('Insert', DL.t('help.addStep')),
          shortcut('Delete', DL.t('help.deleteStep')),
          shortcut('Alt+↑ / Alt+↓', DL.t('help.prevNextStep'))
        ])
      ])
    ]);
    var right = U.el('div', { class: 'col-lg-6' }, [
      U.el('h6', { class: 'mt-3 mt-lg-0', text: DL.t('help.tips') }),
      list('ul', [DL.t('help.tip1'), DL.t('help.tip2'), DL.t('help.tip3'), DL.t('help.tip4'), DL.t('help.tip5'), DL.t('help.tip6'), DL.t('help.tip7'), DL.t('help.tip8'), DL.t('help.tip9'), DL.t('help.tip10')].concat(linksWork() ? [DL.t('help.tip11')] : []))
    ]);
    function link(href, text) {
      return U.el('a', { href: href, target: '_blank', rel: 'noopener noreferrer', text: text });
    }
    var about = U.el('p', { class: 'text-secondary small mb-1' }, [
      U.el('span', { text: DL.t('help.project') }), ' ',
      link('https://github.com/ethanpil/delimiter-lab', 'github.com/ethanpil/delimiter-lab')
    ]);
    // The icon of the application comes from another author. The licence asks for these names, which
    // stay in one sentence, so that another language can put them in its own order.
    var credit = U.el('p', { class: 'text-secondary small mb-0' }, [
      U.el('span', { text: DL.t('help.iconCredit') }), ' ',
      link('https://www.svgrepo.com/collection/iconpark-duotone-icons/', DL.t('help.iconCollectionLink')), ' · ',
      link('https://www.svgrepo.com/author/bytedance/', DL.t('help.iconAuthorLink')), ' · ',
      link('https://www.svgrepo.com/page/licensing/#Apache', DL.t('help.iconLicenceLink'))
    ]);
    var body = U.el('div', {}, [
      U.el('div', { class: 'row g-4' }, [left, right]),
      U.el('hr', { class: 'mt-4 mb-3' }),
      U.el('p', { class: 'text-secondary small mb-1', text: DL.t('help.local') }),
      about,
      credit
    ]);
    U.modal({ title: DL.t('dialog.help'), body: body, size: 'xl', scrollable: true });
  };

  // Tutorials that an option of a step can open (the tutorial of a field).
  D.tutorials = {
    regex: function () {
      function code(text) { return U.el('code', { text: text, style: 'white-space:pre' }); }
      function table(head, rows) {
        var parts = head ? [U.el('thead', {}, [U.el('tr', {}, head.map(function (h) { return U.el('th', { text: h }); }))])] : [];
        parts.push(U.el('tbody', {}, rows.map(function (r) {
          return U.el('tr', {}, r.map(function (c) { return U.el('td', {}, [c]); }));
        })));
        return U.el('div', { class: 'table-responsive' }, [U.el('table', { class: 'table table-sm mb-0' }, parts)]);
      }
      var pieces = table(null, [
        [code('.'), DL.t('regex.anyChar')],
        [code('\\d'), DL.t('regex.digit')],
        [code('\\s'), DL.t('regex.space')],
        [code('\\w'), DL.t('regex.word')],
        [code('[abc]'), DL.t('regex.oneOf')],
        [code('[^abc]'), DL.t('regex.noneOf')],
        [code('[0-9]'), DL.t('regex.range')],
        [code('*'), DL.t('regex.zeroOrMore')],
        [code('+'), DL.t('regex.oneOrMore')],
        [code('?'), DL.t('regex.optional')],
        [code('{2,4}'), DL.t('regex.count')],
        [code('^'), DL.t('regex.start')],
        [code('$'), DL.t('regex.end')],
        [code('a|b'), DL.t('regex.or')],
        [code('( )'), DL.t('regex.group')],
        [code('\\.'), DL.t('regex.escape')]
      ]);
      var replacing = table(null, [
        [code('$1 $2'), DL.t('regex.captured')],
        [code('$&'), DL.t('regex.whole')],
        [code('$$'), DL.t('regex.dollar')],
        [code('\\t \\n'), DL.t('regex.tabLine')]
      ]);
      var examples = table([DL.t('regex.colWhat'), DL.t('regex.colFind'), DL.t('regex.colReplace'), DL.t('regex.colBefore'), DL.t('regex.colAfter')], [
        [DL.t('regex.ex1'), code('\\s+'), code(' '), code('a    b'), code('a b')],
        [DL.t('regex.ex2'), code('^(\\w+), (\\w+)$'), code('$2 $1'), code('Smith, John'), code('John Smith')],
        [DL.t('regex.ex3'), code('[^0-9]'), code(''), code('(555) 123-4567'), code('5551234567')],
        [DL.t('regex.ex4'), code('^(\\d{3})(\\d{3})(\\d{4})$'), code('($1) $2-$3'), code('5551234567'), code('(555) 123-4567')],
        [DL.t('regex.ex5'), code('^0+'), code(''), code('007'), code('7')],
        [DL.t('regex.ex6'), code('colou?r'), code('color'), code('colour'), code('color')],
        [DL.t('regex.ex7'), code('(\\d{2})/(\\d{2})/(\\d{4})'), code('$3-$2-$1'), code('31/01/2024'), code('2024-01-31')]
      ]);
      var notes = U.el('ul', { class: 'mb-0 ps-3' }, ['regex.note1', 'regex.note2', 'regex.note3', 'regex.note4'].map(function (k) { return U.el('li', { text: DL.t(k) }); }));
      var body = U.el('div', {}, [
        U.el('p', { text: DL.t('regex.intro') }),
        U.el('div', { class: 'row g-4' }, [
          U.el('div', { class: 'col-lg-6' }, [U.el('h6', { text: DL.t('regex.piecesTitle') }), pieces]),
          U.el('div', { class: 'col-lg-6' }, [
            U.el('h6', { text: DL.t('regex.replaceTitle') }), replacing,
            U.el('h6', { class: 'mt-4', text: DL.t('regex.notesTitle') }), notes
          ])
        ]),
        U.el('h6', { class: 'mt-4', text: DL.t('regex.examplesTitle') }),
        examples
      ]);
      U.modal({ title: DL.t('dialog.regexHelp'), body: body, size: 'xl', scrollable: true });
    }
  };
})(typeof self !== 'undefined' ? self : this);
