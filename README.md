# QualiLab Pro 6.0

Open `dist/QualiLab-Pro.html` in a current desktop browser with JavaScript enabled. The bundled React application runs from disk. The same bytes are used for the updated workbench under its original filename. Choose **Try practice data** or open **Guide** to create a separate practice project with four fictional interviews. A separate searchable and printable copy is in `dist/QualiLab-Guide.html`. The comparison with NVivo opens separately in `dist/QualiLab-Audit.html`.

## Using an existing project

1. Before moving an earlier file or changing browsers, export each active project as a JSON backup. Keep the original recording with it.
2. Open the new workbench at the same file location and in the same browser profile when possible. It looks for v6, v5, v4 and then v3 data. The first saved change writes the separate v6 store. Browser rules for local file storage vary.
3. New visitors start with an empty project. To restore a study, use **Import** and choose the earlier JSON backup. Each imported project gets its own identity. Check source counts, coded passages and the code hierarchy before continuing.
4. A status of **Conflict** or **Unsaved** means you should export your current project before reloading. Import that export as a separate project and compare it with the last saved version. There is no automatic merge.

## Try the new tools

1. In **Guide**, create a practice study to work through four fictional interviews. The checklist tracks your actual coding, a saved query, two different evidence positions and a JSON download. When you return to the original study, the practice data remains separate. Selecting a different project resets the undo stack.
2. In **Studio**, choose a coverage percentage to view uncoded gaps. Adjust a reference by grapheme, sentence or paragraph. Reuse recent codes by pressing 1 to 4 while text is selected. Coverage counts the union of selected ranges, including any spaces and speaker labels. Units are UTF-16.
3. In **Queries → Intersections**, compare two direct codes. Shared sources counts distinct files. Overlapping text counts sources with strictly intersecting passages. Shared cases counts distinct cases, optionally restricted by a case attribute and value. Two different interviews in one case can provide the two codes. Each diagonal cell counts the units containing one code. Select a cell to see one matching example per unit.
4. Choose **Add to finding** on a coded passage or intersection result. Classify the quotation as support, challenge or context, then explain why. Use **Findings → Add evidence** to filter uncited passages by code, phrase, source, case or set.
5. Use **Check coverage** to temporarily omit one source. Counts reflect distinct source files and each can appear on both sides. This exercise checks dependence on one account. It cannot determine whether a claim is true or establish how many participants were represented.
6. Export a single finding to an offline HTML review or a CSV evidence table. The HTML reader can repeat the exclusion exercise and filter by position. Numbered labels replace source titles only. Names can still appear in the finding, quotations, code names and analysis notes.

Changing a code path, source title or quotation can flag manually saved evidence. Review the saved copy against the current passage before accepting an update. Removing a code can leave a flagged quotation. Deleting a source also removes its saved citations from active findings. Earlier snapshots, backups, logs, memos and exported files may retain material.

## Using the software

- In **Studio**, select text and choose a code, create an in vivo code, or choose several codes. Use the source details menu to code an entire source. Tap to code applies the chosen code to a sentence.
- **Cases** groups whole sources into cases and sets. A case can span several sources and one source can belong to more than one case. Custom attributes are strings.
- **Queries** supports scope selection and named settings. Strict overlap requires intersecting ranges. NEAR compares the gap between different ranges in UTF-16 code units. Source-level agreement and character-level agreement have different denominators. The latter uses aligned text from a second project.
- **Reports** supports source or case summaries by code or theme. CSV downloads contain evidence. **Visuals** includes a code network, hierarchy, comparison, clustering and word cloud.
- JSON is the project backup format. QDC exchanges a hierarchy of code definitions and identifiers up to 100 levels. Code sets and non-codable restrictions are omitted after a warning. QDC carries no coded passages. Full QDPX, native NVivo projects and page-based PDF coding are outside this build.
- Keep the original media. Each project can use one recording timeline and one picture. Recordings need reattachment after reopening. Dictation is optional and may send audio to a speech service provided by the browser. Check your research permissions before using it.
- The project database and downloaded JSON files are unencrypted. Keep sensitive material in an appropriately protected environment. Snapshots share the local data store. Export independent copies regularly.

## Rebuild

The source includes the lockfile, React components, offline bundler, synthetic fixtures and audit inputs. The tested build used Node 24, Python 3.12.16 and offline Chromium 133.0.6943.0. Dependency installation requires a network connection or package cache.

```sh
npm ci
npm run build
npm test
```

The build embeds the JavaScript, styles, icons, font and dependency notices in a single HTML file. The Node suites include 18 fixed model cases, 300 randomized Boolean comparisons 500 additional synthetic datasets for intersections and source exclusions, and 1,000 comparisons of interval unions against a per-unit implementation, as well as agreement fixtures.

## Repeat browser tests

Run from this directory. Set `CHROMIUM` to an executable path to override Playwright's browser. Otherwise the scripts use `/tmp/chromium` when present or the installed Playwright browser.

```sh
python -m pip install -r requirements.txt
python -m playwright install chromium
python test/core-browser.py dist/QualiLab-Pro.html core-tests.json
python test/react-checks.py
python test/repeat.py
python test/workflows.py
python test/migration.py
python test/v5-migration.py
python test/studio.py
python test/guide.py
python test/findings.py
python audit/render.py
python test/audit.py
```

The 225 application checks cover 21 core scenarios, 43 analysis assertions, 22 scope and screen checks, 24 coding and exchange checks, seven v4 migration checks, four v5 migration checks, 36 Studio checks, 21 Guide checks and 47 findings, manual and intersections checks. The audit has separate interface tests. Some assertions share a workflow. Tests use disposable offline browser contexts.

The v4 migration uses local storage and the v5 upgrade uses IndexedDB. Each real migration started with an earlier build in a temporary location and replaced that copy with v6. The fixtures in `test` allow repetition without older executables. Set `V4_HTML` and `V5_HTML` to the corresponding older files to regenerate the synthetic fixtures.

Running `bash verify-release.sh` in a working copy rebuilds the workbench and manual, runs all application tests, and refreshes the release evidence after successful completion. To re-render the comparison and verify the report interface, run `python audit/render.py` and `python test/audit.py`. The renderer checks release totals and includes the digest of the tested application. If you add checks or change the assessment, also revise the report template, generator and audit assertions.

## Evidence and limits

- The `evidence` directory holds baseline v4 results and the final v6 results. Fresh test runs write their JSON outputs to the package root so you can compare them with the release evidence. The report generator reads the evidence directory. Its assertions guard the published totals.
- `audit/nvivo.tsv` contains 248 capability assessments in 19 categories, each linked to an official source. The audit is independent of Lumivero. Availability depends on edition, operating system, license and services. The status applies to the task in that row.
- The tests cover synthetic data, offline Chromium and simulated phone dimensions and touch. Physical devices, additional browser engines, live dictation, native NVivo import and every audio or video codec remain unverified. Optional online services are not bundled.
- The v4 baseline had 22 failed checks out of 61. They include multiple symptoms of the same defect. Interface-specific selectors and some expected results changed when the query operators and charts changed. The evidence preserves both versions.
