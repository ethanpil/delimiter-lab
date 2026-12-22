# Delimiter Lab

Delimiter Lab changes delimited data files step by step, without code. It runs fully in the browser. No data leaves the computer.

Use it here: **https://ethanpil.github.io/delimiter-lab/**

## Features

- Reads CSV, TSV, text files with any separator, and Excel workbooks (with sheet selection).
- Detects the encoding and the column separator automatically. You can change both.
- Skips rows at the top of a file, for example a title and a date. The column names then come from the top row, the first row after the skipped rows.
- Says where a file has faults. A note gives the line and the character of a value with bad quotes. It also gives the lines of rows with more or fewer values than the header.
- Reads the numbers of a file by the separator that file uses. A file that writes 1.234,56 gives 1000 for 1.000, and a file that writes 1,234.56 gives 1. The reader says when it finds a comma file.
- Builds a chain of steps. Each step reads the output of the step before it.
- Download in the header takes the final result of the workflow: the data after the last step that is on, whatever step the preview shows.
- Shows a preview of each step. Download and Copy beside the preview take the data that it shows, at any step. When that is not the final step, they ask first. A download is named `[workflow name]-processed-YYYY-MM-DD__HH-MM-SS`, unless a File Name step gives the name.
- Copies the preview to the clipboard, to paste it into a spreadsheet. The Copy button in the toolbar of the preview copies the result of the step. A right click on a cell copies its value, its row or its column. A right click on a row number copies that row. A right click on a column name copies that column with its name, and the profile of a column has a Copy button too. A copy takes at most 1,000,000 cells.
- Shows a profile of a column (type, empty cells, different values, smallest and largest, most common values) when you click its name.
- Marks the cells that a step changed (the "Changes" button). The marks follow moved rows and renamed columns.
- Shows the rows that failed a Verify rule when you click the rule in the result.
- Saves workflows in the browser and as files, so you can apply them again to new files. Autosave writes each change of the steps to the open workflow.
- Runs a saved workflow on a file from the workflow list, and downloads the result. You do not need to build the steps again.
- Keeps a note on each step. Write why the step is there or what to check. The note goes into the saved workflow and the workflow file. It does not change the data.
- Makes a full backup of everything that Delimiter Lab keeps in the browser, and restores it. See "Full backup and restore".
- Copies a saved workflow under a new name. "Copy" in the workflow list saves the copy and opens it, so you can change it. The first workflow does not change.
- Opens a saved workflow and data from a link: `#workflow=<link name>&source=<data in base64>`. See "Open from a link".
- Reads many files as one Data Source. "Many files" is at stack at the start, and you can add files at any time. The columns go by name, and a column that a file does not have is empty for the rows of that file.
- Takes pasted data: the text of a CSV or TSV file, or cells that you copied from a spreadsheet. Click "Paste data" beside the files of the source. The data becomes a file of the source. The pencil button of that file opens the data again, so you can change it. The button opens files
  of at most 5 MB that hold UTF-8 text.
- Lists the files of the source with the size, the rows and the columns of each. You can change their order, take one out, or remove all of them. "Clear Data" above the steps removes all of them too. The steps stay.
- Keeps the workspace in the browser. After a reload, or after the power goes off, the steps are there again, and the file too when it is smaller than 100 MB.
- Applies the steps to many files at once. Put "Many files" at batch, drop the files and choose the output format. The result is a zip file.
- Undo and redo of every change to the steps.
- Asks one question when you switch workflows with data open: continue with the data, or clear it. With no data, the workflow opens at once.
- Shows a light or a dark theme. The theme follows the system setting until you change it.
- A timing panel shows the time of each step and the memory that the results hold.
- You can translate the user interface (see "Add a language").
- A Cancel button stops a slow run before its next step. The steps that ran keep their results.
- Works with large files. The file size limit depends on the memory of the computer.

## Operations

| Group | Operations |
| --- | --- |
| Text | Change Case, Combine Columns, Split Column, Split Name, Find & Replace, Substitute Values, Pad / Trim, Extract Text, Clean Text |
| Dates | Format Dates, Date Math |
| Rows | Remove Duplicates, Filter Rows, Sort Rows, Find Outliers, Unique Values, Pivot, Unpivot |
| Columns | Rename Columns, Reorder Columns, Remove Columns, Add Column, Duplicate Column, Fill Empty Values, Calculate, Format Numbers |
| Quality | Verify Values |
| Advanced | Custom JavaScript Column, JavaScript Row Edit |
| Other | File Name |

### File Name

This step sets the name that Download suggests. You can still change the name in the dialog. The data
goes through the step as it is. Write text, and put placeholders in it:

| Placeholder | Gives |
| --- | --- |
| `{file}` | The name of the source file, without its extension. For a stack, the first file. |
| `{workflow}` | The name of the workflow |
| `{date}`, `{time}` | The time of the download, as 2026-01-31 and 09-05. Each takes a format: `{date:YYYY-MM}`. |
| `{rows}`, `{columns}` | The number of rows and of columns |
| `{files}` | The number of files in the source |
| `{sheet}` | The name of the sheet, for an Excel file |
| `{row:1:Customer}` | The value of the column Customer in row 1 |
| `{last:Customer}` | The value in the last row |
| `{min:Order Date}`, `{max:Order Date}` | The smallest and the largest value of a column |

For example, `{workflow} {min:Order Date} to {max:Order Date}` gives
"Clean Orders 2026-01-01 to 2026-01-31". The step shows the name below its settings.

- The counts and the values come from the data at the step. Put the step last to use the final data, or
  before a step that removes a column to use a value of that column.
- With more than one File Name step, the last one before the downloaded data counts.
- A character that a file name cannot hold, such as `/`, becomes `-`. A placeholder with no value
  leaves out the separator after it.
- When the workflow runs on many files, the step does not name the zip file. It names each file in the zip. The
  step and the Download dialog say so.
- The `dl` command does not use the name. It writes to the file that `-o` names.

### JavaScript Row Edit

This step runs your code once for each row. Use it for the rows that need a special change, for
example one wrong value in one file. The code finds those rows, so you can save the step with the
workflow and use it again on the next file.

- `row` holds the values of the row, by column name. Set `row["Column name"]` to change a value.
- `return false` removes the row.
- Return an object to set values by column name, for example `return { Status: "closed" };`.
- Return nothing to keep the row with its changes.
- `index` is the row number, from 0. `num(x)` and `date(x)` turn text into a number or a date.

```js
if (row["Order ID"] === "10342") row["Amount"] = "125.00"; // fix one wrong value
if (row["Email"] === "") return false;                      // remove the rows with no email
```

The step changes only the columns that are there. A name that no column has gives a note. To add a
column, use Custom JavaScript Column. A row that gives an error stays as it was, and a note says so.
The code runs on your data in the browser, so the page asks before it opens a workflow file or a link
with such a step. A workflow that you open from the workflow list does not ask.

## Run

Delimiter Lab is a static site. The published copy runs at https://ethanpil.github.io/delimiter-lab/. To run your own copy, open `index.html` from a web server. Example:

```bash
python -m http.server 8765
```

Then open `http://localhost:8765` in a modern browser (Chrome, Edge, Firefox or Safari).

Note: The Web Worker needs a web server. Most browsers do not start workers from `file://` addresses.

The page runs with no build. A change to the engine needs one, because the page and the worker load
`dist/engine.global.js`, which the build makes from `packages/engine/src`. See "Build and test".

A release carries the page as `delimiter-lab-<version>-web.zip`, for a copy on your own server
without git. The release says how to unpack and serve it.

## Open from a link

A link can open the page with a saved workflow and with data. Put the keys after `#` in the
address:

```
https://ethanpil.github.io/delimiter-lab/#workflow=clean-contacts&source=RnVsbCBOYW1lLEVtYWlsCkFkYSBMb3ZlbGFjZSxBREFARVhBTVBMRS5DT00K
```

This example opens the workflow of "Workflow files" below, with one row of data.

- `workflow` is the link name of a saved workflow. The page makes the link name from the name of
  the workflow. It uses small letters and digits, with one hyphen between words, and Latin letters
  lose their accents. For example, "Clean Contacts (2024)" has the link name `clean-contacts-2024`.
  The Workflows list shows the link name of each workflow, and "Copy link" copies the link.
- `source` is the data of a CSV file, as base64. The page also reads base64url, with `-` and `_`
  and with no `=` at the end.

A link can hold one of the two keys, or both. The page does these steps:

1. When the workspace holds steps or a file, the page asks the two questions of the New button.
   When you stop, nothing changes.
2. The page opens the workflow. When no saved workflow has the link name, the page says so. It asks
   if you want to start a new workflow with that name. Save the new workflow after you add a step.
   The link then opens it.
3. The page reads the data as the Source Data, with the reader settings of the workflow.
4. When the data has faults, a dialog gives the place of each fault: the line, and for a bad quote
   the character. The page uses the data that it can read. The notes under Source Data keep the
   same list.

The page removes the two keys from the address when it reads the link, before the first question.
So a reload does not open the link again, also after you stop. A link that you open while a dialog
is on the screen waits until the dialog closes. When the data holds nothing that the page can read,
the page does not clear the workspace.

When two workflows have the same link name, the link opens the workflow that you used or saved
last. A link name comes from the name, so after you rename a workflow, its old link does not open
it. Saved workflows and workflow files do not store a link name, so the workflows of 1.0 work as
they are.

To make the base64 text of a file, use one of these commands:

```bash
base64 -w0 data.csv
```

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes('data.csv'))
```

On macOS, use `base64 -i data.csv`.

Use `#` in a link, not `?`. The page also reads `?workflow=…&source=…`, but `#` is better:

- A browser does not send the part after `#` to the server. It sends the part after `?`, so with
  `?` the data leaves your computer.
- GitHub Pages refuses an address that is longer than about 8 KB, with the error "414 URI Too
  Long". With `?`, a link can hold only about 6 KB of data. With `#`, only the browser sets a
  limit. For example, Chrome takes about 2 MB.

A key after `#` has priority over the same key after `?`. Both forms put the data in the history
of the browser. Links work in the web edition only. The desktop application does not get an
address.

## The desktop application

The same page runs in a window of its own on macOS and Windows, without a browser and without a
web server. It is the page inside Electron, so it gives the same answer as the `dl` command. No
data leaves the computer.

Get it from the [releases page](https://github.com/ethanpil/delimiter-lab/releases): a disk
image for each Mac chip, and an installer or a zip for Windows. The application is not signed
with a certificate, so macOS and Windows stop the first start. Each release says what to click.

The source is in `desktop/`, an npm project of its own. To run it from the source:

```bash
cd desktop
npm install
npm start                       # collects the page into dist/web, then opens the window
npm start -- --smoke            # starts, checks the page and the worker, stops with 0 or 1
npm run build                   # makes the files for this platform in desktop/out
```

## The dl command

The same engine runs on a terminal. `dl` takes a workflow file and one or more data files, runs the
steps, and writes the result.

```
dl workflow.json input.csv -o out.csv        # write a file
dl workflow.json input.csv                   # write to standard output
dl workflow.json jan.csv feb.csv -o q1.csv   # many files, one source
dl workflow.json input.csv --dry-run         # run every step, write nothing
dl workflow.json input.csv --validate        # check the workflow against the files
```

| Option | What it does |
| --- | --- |
| `-o`, `--output <file>` | Write here. Without it the result goes to standard output. |
| `--format <id>` | `csv`, `tsv`, `delimited`, `xlsx` or `json`. Without it the format comes from the name of the output file, or `csv`. |
| `--dry-run` | Run every step and write nothing. Says what the result would hold. |
| `--validate` | Check the settings of each step against the columns that the files really have, then stop. |
| `--allow-code` | Let a step with code run: Custom JavaScript Column or JavaScript Row Edit. Such a step is code from the workflow file, and it runs with the rights of this command. Without this the command refuses such a workflow. |
| `-q`, `--quiet` | Say nothing except errors. |
| `-h`, `--help` | Show the options. |
| `-v`, `--version` | Show the version. |
| `--` | Everything after this is a file name, even when it starts with `-`. |

`--output=<file>` and `--format=<id>` say the same as `-o <file>` and `--format <id>`.

Everything that `dl` says about its work goes to standard error, so a pipe carries only data. It
answers 0 when the work is done and 1 when it is not.

The command writes with the default settings of the format: a byte order mark, CRLF line endings,
and a semicolon for `delimited`. A workflow file does not hold the settings of the Download dialog,
so the page and the command give the same bytes at those defaults and not at others.

More than one input file is read as one Data Source, one file after the other, with the settings
that the workflow holds. Columns go by name.

A workflow file comes from the page: open Workflows and use Export.

Binaries for Linux, macOS and Windows, with packages for Debian, Red Hat and Alpine, are on the
[releases page](https://github.com/ethanpil/delimiter-lab/releases). Each release says how to
install them.

## Build and test

The engine is TypeScript in `packages/engine/src`. The page, the worker and the `dl` command all
read what the build makes, so start with:

```bash
npm install
```

```bash
npm run build
```

The build writes `dist/engine.global.js`, which the page and the worker load; `dist/engine.mjs` for
a program that takes the engine as a module; and `dist/dl.mjs`, the `dl` command. Only
`dist/engine.global.js` is in the repository, because GitHub Pages serves the files as they are and
has no build step. A change that leaves it behind stops the check on GitHub.

Run every test:

```bash
npm test
```

That builds first and then runs four sets: the engine tests, the worker tests, the tests of the
build, and the parity tests. The parity tests run one workflow through the worker of the page and
through the `dl` command and compare the bytes, so the page and the command cannot drift apart.

Check the types:

```bash
npm run typecheck
```

Make the test data files (the last argument is the number of rows in the large file):

```bash
node test/make-data.js 300000
```

Run the benchmark:

```bash
node test/bench.js 1200000
```

## Structure

Read `CONTEXT.md` before you change the code. It explains the design, the conventions, the lessons learned and the pitfalls.

```
index.html                       Page shell. Loads the files from the manifest.
js/manifest.js                   Version and the list of application files
css/app.css                      Styles
packages/engine/src/core.ts      Table model, value parsing, field types, operation and format registries
packages/engine/src/io.ts        Readers, writers and the zip
packages/engine/src/run.ts       One step, and a chain of steps
packages/engine/src/workflow.ts  The workflow file format
packages/engine/src/ops/*.ts     Operations (text, rows, columns, dates, reshape, verify)
packages/cli/src/*.ts            The dl command, and what Node gives the engine
scripts/build.mjs                The build: makes dist/ from packages/
scripts/stage-web.mjs            Collects the page and its files into dist/web, for the web edition and the desktop application
dist/engine.global.js            The build that the page and the worker load as self.DL
js/engine/worker.js              Web Worker: the messages of the page, the cache and the slices. It
                                 calls the engine to read, to run and to write.
js/app/*.js                      State store, worker client, saved workflows, texts, helpers
js/i18n/*.js                     Texts of the user interface, one file per language
js/ui/*.js                       Views: steps list, source panel, step form, data grid, dialogs, timing panel
js/main.js                       Application controller
vendor/                          Bootstrap, Bootstrap Icons, PapaParse, SheetJS
test/                            Tests, benchmark and test data
packaging/                       The description that makes the deb, the rpm and the apk
desktop/                         The desktop application: Electron around the staged page. An npm project of its own.
.github/                         The checks on a push, and the build of a release
docs/                            Notes on the design
CONTEXT.md                       The design, the conventions and the pitfalls
```

## Add an operation

1. Make a new file in `packages/engine/src/ops/` or add to an existing file. A new file goes into the list in `packages/engine/src/index.ts`.
2. Call `DL.registerOp` with an `id`, `name`, `category`, `icon`, `description`, `params` and `apply`.
3. Run `npm run build`. The page, the worker and the `dl` command all read the build.

The `params` list makes the form. The field types are `text`, `number`, `code`, `boolean`, `select`, `checkboxes`, `column`, `columns`, `columnOrder`, `renameMap`, `mapping`, `conditions`, `rules` and `sortKeys`. Each type checks and repairs its value. To add a type, register it with `DL.registerParamType` in `packages/engine/src/core.ts`. Then add a renderer for it in `js/ui/fields.js`.

`apply(table, params)` gets a table `{ columns, cols, length }` and returns `{ table, notes }`. Use the helpers in `core.ts`: `DL.col`, `DL.mapColumns`, `DL.addColumn`, `DL.selectRows`, `DL.pickColumns`, `DL.dropColumns`, `DL.groupRows`. Never change the input table.

Add `outputColumns(columns, params)` when the operation changes the columns. Return `null` when the step must run before the columns are known. The user interface uses this to show the correct column names in the steps that follow.

Set `category` to one of Text, Dates, Rows, Columns, Quality, Advanced or Other. The operation picker lists the groups in this order (`CATEGORY_ORDER` in `js/ui/dialogs.js`). A group that is not in the list goes last.

An operation that makes a large result must compare the cell count with `DL.maxCells`. When the result is too large, throw an error with a clear message. An operation that uses the date of today must give `hashExtra(params)` with the date. The cached result then changes with the day.

A result note can be an object `{ text, rows }` instead of a text. The user can then click the note to see the rows it is about. Add `findRows(inputTable, params, rows, limit)` to the operation. It gives `{ matches: [[row, column], ...], total }` for the output table, or `{ removed: true }` when the rows are not in the output.

## Add an input or output format

`DL.inputFormats` (`core.ts`) lists the input formats with their file extensions and options. `DL.outputFormats` lists the output formats with their options. The engine has a reader and a writer for each format id, in `readers` and `writers` (`packages/engine/src/io.ts`). Both the page and the `dl` command use them, so a format that you add is there on every platform. Run `npm run build` after the change.

## Add a language

The texts of the user interface are in `js/i18n/en.js`. To add a language:

1. Copy `js/i18n/en.js` to `js/i18n/xx.js`, where `xx` is the two-letter language code.
2. Change `'en'` in `DL.registerLocale('en', ...)` to `'xx'`.
3. Translate the texts. Keep the `{placeholders}`. A key that you leave out shows the English text.
4. Add `'xx'` to `DL.LOCALES` in `js/manifest.js`.

The page uses the language of the browser. Add `?lang=xx` to the address to force a language.

These texts stay in English, because they come from the engine and the data layer, which the worker also loads:

- The names, the settings and the result notes of the operations.
- The status labels of the steps.
- The plural words in counts, for example "3 rows".
- The relative times in the workflow list.
- The notes and the errors of file reading, and the errors of workflow files.

## Release

Change `DL.VERSION` in `js/manifest.js` and run `npm run build`, so that the page and the engine
carry the same number. Close the changelog section with the hashes. Then push a tag with the same
number and a `v` in front:

```bash
git tag v1.0 && git push origin v1.0
```

The tag starts the release build. It stops when the tag and `js/manifest.js` do not agree, or when
the committed engine is not the build of its source. It builds the `dl` command for Linux, macOS
and Windows and makes the deb, the rpm and the apk for both chips. It builds the desktop application
on a Mac and on a Windows machine, and starts the application on each with `--smoke`. It makes the
zip of the web edition. Then it writes the checksums and puts everything on the releases page with
the instructions to install it.

To try the build without a release, start the workflow by hand from the Actions page. Give the
tag. Give the branch as `ref`. Set `publish` to off. That dry run writes nothing to the releases
page. The files go to the `release-files` artifact, and the notes go to the summary of the run. A
run takes the workflow from the branch that starts it, so start it from the branch when the workflow
changed. A run with `ref` and `publish` on stops at once: a branch is not the tag.

Every file of the page carries `?v=` with the time of the deploy, so a browser takes the files of
one deploy together. `index.html` reads that time from the server (`document.lastModified`) and
writes the tags of `css/app.css` and `js/manifest.js` with it. You change no number in `index.html`
for a release. `index.html` itself carries no stamp: a browser takes it again when its copy is old
enough, which on GitHub Pages is ten minutes.

## Workflow files

Saved workflows are JSON files with this shape:

```json
{
  "format": "delimiter-lab-workflow",
  "version": 1,
  "name": "Clean contacts",
  "columns": ["Full Name", "Email"],
  "steps": [
    { "opId": "case", "params": { "columns": ["Email"], "mode": "lower" }, "enabled": true,
      "note": "The mail system wants lower case." }
  ]
}
```

`note` is optional. It is text of at most 10,000 characters. A step with no note has no `note` key.
Any text can go in a note, because JSON escapes the quotes, the line ends and the control
characters. An older version of Delimiter Lab reads the file too, but it does not keep the notes.

## Full backup and restore

The Saved workflows dialog has two buttons at the top: "Full Backup" and "Full Restore".

- **Full Backup** downloads one file, `delimiter-lab-backup-<date>.json`. It holds all saved
  workflows, the open steps with their notes, and the settings, such as the theme and autosave.
  It does not hold your data files.
- **Full Restore** reads such a file. A question tells you what goes and what comes. When you
  agree, the page removes everything that Delimiter Lab keeps in this browser and puts the backup
  in its place. Then the page loads again, and each other tab of Delimiter Lab loads again too.
  You cannot undo a restore, so make a Full Backup first if you want to keep what you have now.
  A backup that holds steps with code gets a question of its own. Restore such a backup only when
  you trust the person who made it.

The file has this shape:

```json
{
  "format": "delimiter-lab-backup",
  "version": 1,
  "appVersion": "1.1",
  "createdAt": "2026-09-17T10:00:00.000Z",
  "storage": {
    "dl.workflows.v1": "[{\"id\":\"s1\",\"name\":\"Clean contacts\", ...}]",
    "dl.session.v1": "{...}",
    "dl.theme": "dark"
  }
}
```

`storage` holds the text of each browser storage key of Delimiter Lab, as the browser holds it.
Only keys that start with `dl.` go into a backup or come out of it. Other applications on the same
web address keep their keys.

Versions:

- `version` is the version of the backup file. A version of Delimiter Lab reads every backup
  version up to its own. It refuses a backup from a newer version, and nothing changes.
- Each key carries the version of its content, for example `dl.workflows.v1`. A newer version of
  Delimiter Lab reads the old keys and moves them to a new shape when it must. So a backup from an
  older version restores into a newer one.
- A restore checks the whole file before it removes anything. When the browser storage is full
  during the restore, the page puts the keys of before back, and nothing changes. When the storage
  takes neither the backup nor the keys of before, a message says so: your workflows are then in
  the backup file only.
- Full Restore takes a file of at most 32 MB, because the browser storage holds less than that.

## License

MIT
