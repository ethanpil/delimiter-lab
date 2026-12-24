# Changelog

The numbers below 1.0 are the history of the development before 1.0.

## 1.1 (in development)

- Change: "Clear Data" in the question of a workflow switch opens the new workflow at Source Data (4779ef4).
- Change: the Download dialog shows a spinner until the name of a File Name step is ready. With "Many files" at batch, the step says that it does not name the zip file (f14ffa4).
- Change: without a File Name step, a download is named [workflow name]-processed-YYYY-MM-DD__HH-MM-SS. With the step, the Download dialog always shows the name that it gives (40de7b2).
- Add: the step File Name sets the name that Download suggests, from text and placeholders: the file, the workflow, the date, the time, the counts, the sheet and values of the data (fa90f22).
- Change: a workflow opens with no question when no data is open. With data, one question asks to continue with the data or to clear it. The questions about the steps are gone, and undo brings the steps back (d8656c4).
- Add: "Clear Data" above the steps takes every file out of the source. The steps stay (d8656c4).
- Add: Download in the header takes the final result of the workflow, whatever step the preview shows (ef05e9a).
- Add: the step Duplicate Column copies a column into a new column with the name that you choose (ecf5478).
- Fix: a no-break space typed in Find & Replace finds only no-break spaces again, as in 1.0. Find in preview finds the spaces that Find & Replace finds. The copy menu keeps the step that it opened on, and its arrow keys work. A step that is off after the last step that is on counts as final. Download stays on a narrow screen (e67e9ff, 175539c, 3171aab, 64255b0, 383312d).
- Add: a right click on a cell copies its value (a4c79f9).
- Change: the name of a download is the workflow name, the file name and the time, for example clean-contacts-orders-2026-09-18-14-05.csv (3e6b211).
- Fix: after a deploy, a browser could mix new and old files for ten minutes, and a button showed the key of its text. The files of one deploy now load together (1e4a677).
- Change: Download is beside Copy in the preview. Copy and Download ask first when the preview does not show the final step (d131777).
- Add: Clean Text can reduce 2 or more spaces in a row to 1 space. Its list of options takes the rest of the row beside Columns (42eac90, 30a4d79, 41638d4).
- Add: Copy puts the preview on the clipboard, to paste into a spreadsheet. A right click on a row number or a column name copies that row or column (cf09a77, 79acbcd, 01e560a, 4afefbf).
- Fix: a space in Find & Replace also finds a no-break space, as many exports write it. Before, some cells changed and others did not (6439db1).
- Change: "First row holds the column names" is now "Top row holds the column names", after "Skip rows at the top". The names come from the first row after the skipped rows, as before (ca51658).
- Fix: a new width of a column moves the cells below the name, not only the name (3939ca5).
- Add: "Full Backup" and "Full Restore" in the Saved workflows dialog. A backup holds every saved workflow, the open steps and the settings (3c5fc77, b59979c, e2620be, d85e045, 8b4f8bf).
- Add: each step has a note, for text about the step. The note goes into the saved workflow and the workflow file (58f9c89, d559cd4, 6528ed0).
- Add: the pencil button of pasted data opens the data again, so you can change it (4a16a53, aa72cae).
- Change: the paste box uses a smaller monospace font, and its lines do not wrap (f03fbca).
- Add: "Copy" in the workflow list saves a workflow under a new name and opens the copy. A copy of the open workflow takes the changes that are not saved (a63368b, 3ea6490).
- Change: "Many files" is above the list of files, and it is there before a file is open (823e56f).
- Change: "Many files" is at stack at the start (d47e977).
- Change: the source panel lists its files on the left, with the size, the rows and the columns of each. The drop zone takes the right side. The list is there for one file too (d6756dc).
- Add: "Remove all" takes every file out of the source. The steps stay (d6756dc).
- Change: a file that "Add more files" puts beside another one sets "Many files" to stack, because the two files make one stack (8df57c7).
- Add: a link opens a saved workflow and data: `#workflow=<link name>&source=<data in base64>`. The page asks before it clears the workspace (ba01872, 8597133, 2531449, 1242a36, 849eda9, 97382e7).
- Add: the Workflows list shows the link name of each workflow, and "Copy link" copies its link (a8c9b5d, fda29ee).
- Change: the notes about a CSV file give the line and the character of each value with bad quotes, and the lines of ragged rows (bc1ead6, 0a6319b, 28574b6).
- Change: a value with bad quotes counts once. Each file of a source has its own note about ragged rows (bc1ead6).
- Fix: an error inside the reader stops the read with a message. Before, the table ended early with no word (ae6ca8d).
- Fix: a click on a question while it opens runs that choice once, after the question has opened. Before, a later click or a Cancel ran it again (fca99af, 4f80023).
- Add: "Paste data" takes the text of a CSV or TSV file, or cells from a spreadsheet. The data becomes a file of the source (2b0a391, 161cf4b, 76284aa).
- Add: JavaScript Row Edit runs code for each row. The code can change values or remove the row, and the step saves with the workflow (38e7a36, db21c56, c15f7d7).
- Change: the step Custom JavaScript is now Custom JavaScript Column. Saved workflows do not change (38e7a36).
- Add: Find & Replace has a list "More to find and replace". Its pairs run in order after the first pair, with the same options. Saved steps do not change (a9f6eb9).
- Change: in Find & Replace, "Replace with" and the list go under "Find" in one column, and the options go down in the column beside them (58e748e, f94bd8e).
- Change: Find & Replace shows all pairs as one list, with the headings Find and Replace with. The button of the first row empties it. Saved steps do not change (f77b5cc, dd97863).
- Add: "Use regular expression" has a "How to use" link to a tutorial with the parts of a pattern and examples (f77b5cc, dd97863).

## 1.0

- Add: a desktop application for macOS and Windows. It is the page in a window of its own, with no browser and no server (3509b4b, 3429880, 1d00ec7, 09024f1, 03f1aad).
- Add: a release carries the page as a zip, for a copy on your own web server (8f02163, 05a9f97, b66c5a1, a85fe66).
- Add: the release and the check on a push start the desktop application once. A run of the release by hand with publish off writes nothing to the releases page (b66c5a1, 1e8e6f8, dc7fb5a, 295a6f6).
- Fix: the page said "Another tab has this workspace open" at every new start that came after a saved session (60bb775).
- Fix: a second desktop application on the same workspace lost its work. One runs at a time (3429880).
- Change: Pad / Trim leaves an empty value empty. It made a value the file does not hold, such as 00000 for a missing postcode (d0f3d68).
- Change: the numbers of a file are read by the separator that file uses. A file that writes 1.234,56 gives 1000 for 1.000 (e2a915e).
- Change: an Excel file holds a number as a number, so SUM works. A value such as 007 stays text (e2a915e).
- Change: an output separator of more than one character is refused. Such a file read back with more columns than it was written with (e2a915e).
- Change: the dl command refuses a workflow with a Custom JavaScript step. --allow-code lets one run (8a1a026).
- Add: Sort and Filter have the day-first setting that Format Dates has (d0f3d68).
- Add: the page works on a narrow screen. Below 760 pixels the header takes two lines (8a1a026).
- Fix: a damaged store of saved workflows no longer loses every workflow at the next save (96713f9).
- Fix: a preview, a profile and a download no longer show data that the settings of today do not make (8b7052a).
- Fix: a batch keeps the column with the name of the file, as the dl command does (8b7052a).
- Fix: an empty header row no longer takes the first row of data as the header (e2a915e).
- Fix: a second batch no longer takes away the one that runs (cd25a04).
- Fix: a tick on one column no longer takes away a column that the file does not have (cd25a04).
- Fix: the workspace database is made again when it is broken (96713f9).
- Fix: an undo of a step no longer takes away the source settings (96713f9).
- Add: the dl command runs a workflow on files from a terminal (d89b7c9).
- Add: a release gives the dl command for Linux, macOS and Windows, with deb, rpm and apk packages (5660420, d8ded69, 9df4a20).
- Change: the engine is TypeScript in packages/engine. One build serves the page, the worker and the command, so no platform has its own copy (b6b97c1, ed36ff6, 69a9bbe).
- Change: sort takes the English order on every machine. Before, the order came from the machine (b551c3b).
- Fix: a batch of large files makes a zip again. The zip held every file in memory at one time (b551c3b).
- Fix: the dl command took the memory limit of a browser, and refused files that the page reads (d7302f5).
- Fix: on Windows the dl command wrote the whole path in the Source file column in place of the name (d7302f5).
- Fix: dl --validate said "ok" for a step whose columns it never saw (d7302f5).
- Fix: dl stops quietly when a reader such as head closes the pipe (d7302f5).
- Fix: the list of checksums of a release held a line for itself, so the check of a download always failed (9df4a20).
- Add: "Many files" in the source settings, with the answers batch and stack (02b9d92, c2736f4, d02e4bc).
- Add: a drag on a file in the source list changes the order of the files (4fc2762).
- Add: a step card gives the time that the step took, when that time is 400 ms or more (90c1ce1).
- Add: a column with the name of the file that gave each row, for a source that stacks (061a575).
- Change: files that write one column name in different ways make one column (061a575).
- Change: the progress bar names the file that it reads, and it goes forward through the list (e20678d).
- Add: the source panel lists its files, and it can add one or take one out (615ad5a).
- Add: "Skip rows at the bottom" in the source settings (843e481).
- Add: a drag on the right of a column name changes its width (c3c20de).
- Change: the first step is now called Source Data (db6c6cd).
- Fix: the cell limit counts the table that stacking makes, not each file on its own (97b4858).
- Fix: the sheet of a workbook stays when a file goes in or out of the source (076120d).
- Fix: every file of one source must have the same format (076120d).
- Fix: a download of many files gave the error "zipName is not defined" in place of the message (4410533).
- Fix: a workbook opens again at the same sheet. Before, it opened at the first sheet, and the steps ran on the wrong data (b898ff5).
- Fix: a write that fails no longer leaves the file of the last time in the workspace (f6bfc55).
- Fix: a file that does not open goes out of the workspace, so the application does not start with the same error at each reload (7228384).
- Fix: the workspace opens its file again only when the name agrees with the steps. A second tab wrote its own file there (6b4b262).
- Fix: New waits while a batch runs, and it stops the work that waits without a red message (f2db7d4, 0959e1b).
- Fix: New gives no undo, because undo cannot bring the file back (b548994).
- Fix: the questions that New asks name the file that it closes (135f6f6).
- Fix: a message tells you when a file is too large for the workspace to keep (c4c0305).
- Fix: the file store holds one connection and closes it when a transaction fails (397ecd9).
- Fix: the session holds the name of the file as soon as the file changes (f351723).
- Change: the workspace does not write its file again at each reload (78fb383).

## 1.7.0

- Add: the workspace comes back after a reload. The steps stay in localStorage and the file stays in IndexedDB. A manual save is still necessary to keep a workflow.
- Add: a logo, from the "Process Line" icon of Iconpark Duotone Icons.
- Add: the help gives the address of the project and the names that the icon licence asks for.
- Change: the New button closes the file as well as the steps.
- Change: "Run a file" names the output [file]-processed-YYYY-MM-DD-HH-mm. A run of many files names the zip file after the workflow.

## 1.6.0

- Add: a New button in the header removes the steps and starts a new workflow. It asks two times.
- Add: "Run a file" in the saved workflows list sends files through a workflow and downloads the result. The steps on the screen stay as they are.
- Change: the Autosave button is green while autosave is on.

## 1.5.0

- Add: an Autosave button in the header writes every change to the saved workflow (09cca9a). It asks for a name first when the workflow has none.
- Add: a dialog offers to save your steps before it opens a different workflow (09cca9a).
- Change: the saved workflows list shows the number of steps as a label (09cca9a). It also shows the dates, and it no longer lists the steps.
- Change: the Rename button shows its name (09cca9a).
- Change: the help dialog is wider and holds two columns (09cca9a).
- Fix: a save keeps the time of the last use of a workflow (09cca9a).

## 1.4.1

- Fix: the column profile stays open. Bootstrap closed it as soon as the statistics arrived, because setContent() shows the panel again and the second show reads the state that the first show left behind.
- Fix: the hover text of a column name does not cover its profile panel.
- Add: the Escape key closes the column profile.

## 1.4.0

- Add: the application is published at https://ethanpil.github.io/delimiter-lab/.
- Add: CONTEXT.md with the design, the conventions, the lessons learned and the pitfalls for developers (159eb16).
- Fix: Clean Text keeps prose with "<"; the unique rule label names its comparison (f1f0b1d).
- Fix: number parsing refuses infinite values, malformed digit groups and "(-5)"; number formatting stays sane for huge values (c0e1d74).
- Fix: date parsing refuses versions, identifiers, year-less month text and "13:04 PM"; years 0 to 999 keep four digits (c0e1d74).
- Fix: Split Name keeps a multi-word last name before a comma; title case keeps contractions (c0e1d74).
- Fix: an evicted step is computed again on demand; the diff summary no longer holds freed tables (8207c5a).
- Fix: mixed line endings, blank lines, big-endian UTF-16 and time-only spreadsheet cells are read correctly (8207c5a).
- Fix: Excel exports refuse cells, columns and sheet names that Excel cannot hold (8207c5a).
- Fix: a session restores its selection and saved state; a workflow import asks before it replaces steps or runs custom code (b0a492e).
- Fix: dialogs own the keyboard; Compare shows the input of the shown step; a batch runs with a copy of the settings (b0a492e).
- Fix: source options keep the focus while the file reloads; one dialog at a time; download names keep their extension (ac95bda).
- Change: CSV and JSON writers are three times faster and keep every column name (8207c5a).
- Change: text sort, the Verify date rule and date filters are several times faster (ab830cf).
- Add: test/worker.test.js runs the worker in Node (8207c5a).

## 1.3.1

- Change: the Export and Import buttons of the saved workflows dialog show a text label (a0529df).

## 1.3.0

- Add: Format Dates, Date Math, Extract Text, Clean Text and Fill Empty Values operations (5a32941).
- Add: Pivot and Unpivot operations (b4d0f1b).
- Add: column profile on a click on a column name (61287f4).
- Add: "Changes" view that marks the cells a step changed (61287f4).
- Add: a click on a Verify result shows the rows that failed the rule (dcc533d).
- Add: apply the steps to many files at once and download a zip file (7db3961).
- Add: Cancel button that stops a run or a batch before the next step or file (31d3558).
- Add: dark theme with a switch in the header (0cf8166).
- Add: timing panel with the time and the memory of each step (c2564ac).
- Add: texts of the user interface in a table, so you can add other languages (b2711c7).
- Fix: the parser reads dates in the years 0 to 99 and YYYYMMDD values; date math refuses results outside the years 0 to 9999 (7007cb7).
- Fix: Pivot keeps its total column for an empty input, has a cell limit and stable names for blank keys (7007cb7).
- Fix: Clean Text keeps letters of other scripts and decodes entities safely (7007cb7).
- Fix: a cancelled run keeps the results in the cache; the Changes view follows moved rows and renamed columns (600f28f).
- Fix: the zip of a batch refers to the files instead of copies; a missing sheet gives a note (600f28f).
- Fix: progress, Cancel and Stop stay correct when a run, a batch, a download or a file load overlap (7597800).
- Fix: a workflow file dropped on the drop zone imports; search hits stay visible in the Changes view (7597800).

## 1.2.0

- Fix: text such as "Room 12" is not read as a date; time zones are read (c55740a).
- Fix: fields that need whole numbers reject decimals (c55740a).
- Fix: sort treats values that differ only in case as equal, so the next sort key applies (c55740a).
- Fix: the file drop overlay disappears after a drop on the drop zone; tooltips hide (c6c0cce).
- Fix: undo history stays correct after undo, redo, rename and save (c6c0cce).
- Add: Stop button for a step that does not finish (c6c0cce).
- Change: the preview shows only the visible columns of wide tables, so scrolling stays quick (c6c0cce).
- Change: the worker keeps the steps on screen in memory and trims the cache while the chain runs (a7ad29d).

## 1.1.0

- Fix: characters that cross a read boundary in large files stay intact (7fdb2f2).
- Fix: rows with empty values group and deduplicate correctly (7fdb2f2).
- Fix: the "None" text delimiter option reads files without quotes (7fdb2f2).
- Fix: steps recover after an earlier step is fixed, moved or removed (7fdb2f2).
- Fix: impossible dates such as 2024-02-30 are not accepted as dates (7fdb2f2).
- Change: the worker checks step settings against the real input columns (7fdb2f2).
- Change: filtered and sorted results share text with their input, which uses much less memory (7fdb2f2).
- Add: field type, input format and output format registries for extensions (7fdb2f2).
- Fix: separator detection in small files, header cells with dates, sort key labels, one-column paste in the lookup list (35fce00).

## 1.0.0

- First release: 20 operations, saved workflows, undo and redo, virtual preview grid (882ebc2, 75ed7b7).
