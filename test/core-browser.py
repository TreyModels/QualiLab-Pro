"""Standalone offline core integration suite. python test/core-browser.py dist/QualiLab-Pro.html qa.json"""

from pathlib import Path
from playwright.sync_api import sync_playwright
import os, sys, json, time, csv, struct, traceback, io

import xml.etree.ElementTree as XML

APP = Path(sys.argv[1] if len(sys.argv) > 1 else "dist/QualiLab-Pro.html").resolve().as_uri()
OUT = Path(sys.argv[2] if len(sys.argv) > 2 else "qa.json")

TESTS = []


def test(fn):
    TESTS.append(fn)
    return fn


def start(p):
    p.set_default_timeout(40000)
    p.on("dialog", lambda d: d.accept())
    p.on("pageerror", lambda e: errors.append(e.stack.splitlines()[:3]))
    p.goto(APP, wait_until="domcontentloaded", timeout=20000)
    p.wait_for_selector("#source-list button", state="attached")
    p.wait_for_selector("#active-project-name")
    return p


def workspace(p):
    p.wait_for_function('document.getElementById("status")?.textContent!=="Saving…"')
    w = p.evaluate("""()=>new Promise((resolve,reject)=>{
     const req=indexedDB.open('QualiLabProDB')
     req.onsuccess=()=>{
       const db=req.result
       const get=db.transaction('workspaces').objectStore('workspaces').get('main-v6')
       get.onsuccess=()=>{db.close();resolve(get.result)}
       get.onerror=()=>reject(get.error)
     };req.onerror=()=>reject(req.error)
    })""")
    if w:
        return w
    raw = json.loads(download(p, 0))
    return dict(activeProjectId=raw["id"], projects=[raw])


def project(p):
    w = workspace(p)
    return next(q for q in w["projects"] if q["id"] == w["activeProjectId"])


def ok(condition, message):
    if not condition:
        raise AssertionError(message)


def click(p, *sels):
    for s in sels:
        p.locator(s).first.evaluate("e=>e.click()")
        p.wait_for_timeout(30)


def add(p, title="Example", text="Text"):
    click(p, "#btn-open-import")
    p.fill("#import-title", title)
    p.fill("#import-content", text)
    click(p, "#form-import-source button[type=submit]")


def files(p, files):
    click(p, "#btn-open-import")
    p.set_input_files(
        "#import-file-input",
        [
            dict(name=name, mimeType="text/plain", buffer=text.encode())
            for name, text in files.items()
        ],
    )
    p.wait_for_selector("#confirm-import,#import-error,#import-title:not(:placeholder-shown)")


def backup(p, obj):
    files(p, {"test.json": json.dumps(obj)})
    if p.locator("#confirm-import").count():
        click(p, "#confirm-import")


def download(p, n):
    click(p, "#exports")
    with p.expect_download() as dl:
        click(p, '[data-option="%s"]' % n)
    return dl.value.path().read_text("utf-8-sig")


def memo(p, ref):
    click(p, "#right-tab-memos", "#new-memo")
    p.fill("#memo-title", "Notes")
    p.fill("#memo-body", "Important")
    p.select_option("#memo-link", ref)
    click(p, "#memo button[type=submit]")


def select(p, i, j):
    p.evaluate(
        """([i,j])=>{const xs=[...document.querySelectorAll('#transcript-container [data-start]')];const at=n=>xs.findLast(e=>+e.dataset.start<=n);const a=at(i),b=at(j);window.getSelection().setBaseAndExtent(a.firstChild,i-a.dataset.start,b.firstChild,j-b.dataset.start);document.querySelector('#transcript-container').dispatchEvent(new MouseEvent('mouseup',{bubbles:true}));}""",
        [i, j],
    )


def make(n=1, f=3):
    codes = [
        dict(
            id="c" + str(i),
            name="Code " + str(i),
            parentId=None,
            color="#223344",
            desc="code " + str(i),
        )
        for i in range(f)
    ]
    text = "P01: field transcript with naïve emphasis.\n\nAnother sentence & note. " * max(1, f)
    docs = [
        dict(
            id="d" + str(i),
            title="Source " + str(i),
            content=text,
            role="all",
            mode="test",
            tenure="test",
        )
        for i in range(n)
    ]
    spans = [
        dict(id=f"s{i}_{j}", docId=d["id"], codeId=c["id"], start=j * 50, end=j * 50 + 12)
        for i, d in enumerate(docs)
        for j, c in enumerate(codes)
    ]
    return dict(name="Synthetic", docs=docs, codes=codes, spans=spans)


@test
def stale_tab(p):
    add(p, "Initial common source")
    workspace(p)
    other = start(p.context.new_page())
    add(p, "Sole unexported document")
    p.wait_for_timeout(100)
    ok(len(project(p)["docs"]) == 6, "Insert failed")
    click(other, "[data-source=doc_2]")
    add(other, "Stale tab insertion")
    other.wait_for_function(
        'document.getElementById("status").textContent.toLowerCase().includes("conflict")'
    )
    other.wait_for_timeout(100)
    p.reload()
    p.wait_for_timeout(300)
    ok(
        project(p)["docs"][-1]["title"] == "Sole unexported document",
        "Stale tab overwrote saved data",
    )


@test
def snapshots_independent(p):
    add(p)
    click(p, "#projects", "#btn-create-snapshot", "[data-close-modal=modal-projects]")
    ok(len(project(p)["snapshots"]) == 1, "No snapshot")
    click(p, "#btn-undo")
    ok(
        len(project(p)["snapshots"]) == 1,
        "Undo of prior document import also removed a later recovery snapshot",
    )


@test
def csv_unquoted(p):
    files(
        p,
        {
            "input.csv": "title,role,mode,tenure,content\nP5,Research,Remote,Lead,First half,second half"
        },
    )
    ok(p.locator("#import-error").count() == 1, "Malformed CSV accepted without warning")


@test
def legacy_reset(p):
    w = workspace(p)
    p1, p2 = w["projects"][0], make(1)
    p1["id"] = "proj_default"
    p2.update(
        id="p2",
        snapshots=[],
        memos=[],
        mediaRegions=[],
        mediaTranscript=[],
        imageRegions=[],
        relationships=[],
        coderB={},
        nodePositions={},
    )
    w["projects"] = [p1, p2]
    w["activeProjectId"] = p2["id"]
    w["activeDocId"] = "d0"
    c = p.context.browser.new_context(offline=True)
    try:
        page = c.new_page()
        page.add_init_script(
            'localStorage.setItem("qualilab_pro_workspace_v3",JSON.stringify(' + json.dumps(w) + "))"
        )
        start(page)
        ok(page.inner_text("#active-project-name") == "Synthetic", "Legacy restore failed")
        click(page, "#projects", "[data-switch-proj=proj_default]")
        ok(
            page.evaluate("JSON.parse(localStorage.qualilab_pro_workspace_v3).activeProjectId")
            == "p2",
            "Legacy data overwritten",
        )
    finally:
        c.close()


@test
def code_memo_rename(p):
    memo(p, "code:c_deepwork")
    click(p, "#right-tab-codebook", '[data-code="c_deepwork"]', "#edit-code")
    p.fill("#code-name", "Renamed code")
    click(p, "#code-form button[type=submit]")
    click(p, "#right-tab-memos")
    ok(
        "Renamed code" in p.locator("#panel-memos article").first.inner_text(),
        "Memo still points to old code label after rename. No saved codeId.",
    )


@test
def doc_memo_edit(p):
    memo(p, "doc:doc_1")
    before = project(p)["memos"][0]
    click(p, "[data-edit-memo]")
    p.fill("#memo-body", "Expanded")
    click(p, "#memo button[type=submit]")
    after = project(p)["memos"][0]
    ok(
        after["linkLabel"] == before["linkLabel"],
        f"Editing document memo changed link label to {after['linkLabel']} even though no passage selected",
    )


@test
def csv_multiline(p):
    files(
        p,
        {
            "input.csv": 'title,role,mode,tenure,content\r\nP5,Research,Remote,Lead,"First,\r\n""second"" half"'
        },
    )
    click(p, "#confirm-import,#form-import-source button[type=submit]")
    ok(
        project(p)["docs"][-1]["content"].replace("\r\n", "\n") == 'First,\n"second" half',
        "Wrong CSV field",
    )


@test
def crlf_backup(p):
    data = make()
    data["docs"][0]["content"] = "A\r\nB\r\nCC"
    data["spans"] = [dict(id="s1", docId="d0", codeId="c0", start=6, end=8)]
    backup(p, data)
    saved = project(p)
    s = saved["spans"][0]
    text = saved["docs"][0]["content"]
    ok(
        text.replace("\r\n", "\n") == "A\nB\nCC" and text[s["start"] : s["end"]] == "CC",
        f"CRLF import changed linebreaks {text!r}",
    )


@test
def three_level_markdown(p):
    data = make()
    data["codes"][1]["parentId"] = "c0"
    data["codes"][2]["parentId"] = "c1"
    backup(p, data)
    out = download(p, 3)
    ok("Code 2" in out, "Markdown codebook drops grandchild code")


@test
def malformed_backup(p):
    for mod in ["parent", "range", "duplicate", "orphan", "color"]:
        data = make()
        if mod == "parent":
            data["codes"][0]["parentId"] = "c0"
        elif mod == "range":
            data["spans"][0]["end"] = 999999
        elif mod == "duplicate":
            data["codes"][1]["id"] = "c0"
        elif mod == "orphan":
            data["spans"][1]["docId"] = "d999"
        elif mod == "color":
            data["codes"][0]["color"] = "#####"
        backup(p, data)
        ok(p.locator("#import-error").count() > 0, "Malformed backup accepted: " + mod)
        click(p, "[data-close-modal=modal-import]")


@test
def unicode_selection(p):
    text = "Interviewer: あいうえお.\n\nP01: 🦋👩‍💻é. دوافع 汉字 & more.\n\nSecond turn."
    add(p, "UTF-16", text)
    ok(p.locator("#transcript-container").text_content() == text, "Rendered content mismatch")
    i, j = 12, len(text.encode("utf-16-le")) // 2 - 4
    select(p, i, j)
    click(p, "[data-code=c_flex]")
    s = project(p)["spans"][-1]
    ok(s["start"] == i + 1 and s["end"] == j, "UTF16 selection offset mismatch")
    out = list(csv.reader(io.StringIO(download(p, 1))))
    expected = text.encode("utf-16-le")[(i + 1) * 2 : j * 2].decode("utf-16-le")
    ok(
        out[-1][out[0].index("Passage")] == expected,
        "Exported passage differs " + repr((out[-1], expected)),
    )


@test
def stale_selected_source(p):
    base = project(p)
    select(p, 13, 24)
    click(p, "[data-source=doc_2]", "[data-code=c_deepwork]")
    ok(
        len(project(p)["spans"]) == len(base["spans"]),
        "Code applied to different source using stale selection",
    )


@test
def restore_reload(p):
    click(p, "#projects", "#btn-create-snapshot", "[data-close-modal=modal-projects]")
    add(p)
    click(p, "#projects", "[data-restore-snap]")
    workspace(p)
    p.reload()
    p.wait_for_selector("#active-project-name")
    ok(len(project(p)["docs"]) == 4, "Restore not saved")


@test
def delete_undo(p):
    a = project(p)
    click(p, "#edit-doc", "#remove")
    b = project(p)
    ok(len(b["docs"]) == 3 and not any(x["docId"] == "doc_1" for x in b["spans"]), "Dangling passage")
    click(p, "#btn-undo")
    c = project(p)
    ok(a["spans"] == c["spans"] and a["docs"] == c["docs"], "Undo failed")


@test
def export_round_trip(p):
    data = make(80, 35)
    backup(p, data)
    imported = project(p)
    ok(imported["name"] == "Synthetic", "Import failed")
    out = json.loads(download(p, 0))
    ok(
        all(
            all(
                all(saved.get(key) == v for key, v in original.items())
                for saved, original in zip(out[k], data[k])
            )
            and len(out[k]) == len(data[k])
            for k in ["spans", "docs", "codes"]
        ),
        "Data changed",
    )
    backup(p, out)
    ok(len(workspace(p)["projects"]) == 3, "Import replaced a project")
    matches = list(csv.reader(io.StringIO(download(p, 1))))
    ok(len(matches) == 2801, "Wrong CSV length")
    for row, s in zip(matches[1:], data["spans"]):
        ok(
            row[matches[0].index("Passage")]
            == data["docs"][int(s["docId"][1:])]["content"][s["start"] : s["end"]],
            "Content mismatch",
        )


@test
def qdc_export(p):
    x = XML.fromstring(download(p, 4))
    y = XML.fromstring(download(p, 4))
    ok(len(x.findall(".//{*}Code")) == 10, "Wrong QDC code count")
    ok(
        [c.get("guid") for c in x.findall(".//{*}Code")]
        == [c.get("guid") for c in y.findall(".//{*}Code")],
        "QDC GUID changes on every export",
    )


@test
def over_quota_local(p):
    d = make()
    d["docs"][0]["content"] += "$" * (6 * 1024 * 1024)
    backup(p, d)
    p.wait_for_function('document.querySelector("#status").textContent.includes("Saved")')
    p.reload()
    p.wait_for_function('document.querySelector("#active-project-name")?.textContent==="Synthetic"')
    ok(
        len(p.locator("#transcript-container").text_content()) > 6000000,
        "Large doc missing after reload",
    )


@test
def codebook_remove(p):
    click(p, "[data-code=c_async]", "#edit-code", "#remove")
    after = project(p)
    ok(
        not any(k.endswith("|c_async") for k in after["coderB"]),
        "Deleted code retains old coderB ratings",
    )


@test
def media_roundtrip(p):
    import wave
    import math

    stream = io.BytesIO()
    with wave.open(stream, "wb") as wavefile:
        wavefile.setparams((1, 2, 16000, 0, "NONE", "not compressed"))
        wavefile.writeframes(
            b"".join(
                struct.pack("<h", int(2500 * math.sin(2 * math.pi * 220 * i / 16000)))
                for i in range(32000)
            )
        )
    click(p, '[data-mode="media"]')
    p.set_input_files(
        "#media-file-input",
        dict(name="synthetic.wav", mimeType="audio/wav", buffer=stream.getvalue()),
    )
    p.wait_for_function(
        'document.querySelector("#media-source-label")?.textContent==="synthetic.wav"'
    )
    drag(p, "#waveform-canvas", 0.95, 0.5, 0.2, 0.5)
    click(p, "#btn-tag-media-region", "#btn-tag-media-region")
    r = project(p)["mediaRegions"]
    ok(
        len(r) == 1 and 0.35 < r[0]["start"] < 0.45 and 1.8 < r[0]["end"] < 1.97,
        "Reverse drag, duplicate check or timing failed",
    )
    click(p, '#media-regions-list [title="Edit region"]')
    p.fill("dialog textarea", "Segment note")
    click(p, "dialog button[type=submit]")
    ok(project(p)["mediaRegions"][0]["note"] == "Segment note", "Region note not saved")
    p.set_input_files(
        "#caption-file-input",
        dict(
            name="short.srt",
            mimeType="text/plain",
            buffer=b"1\n00:00:00,000 --> 00:00:00,450\nHello\n\n2\n00:00:00,900 --> 00:00:01,950\nTiming.",
        ),
    )
    p.wait_for_selector("#media-transcript-list [data-del-mt]")
    ok(len(project(p)["mediaTranscript"]) == 2, "Incorrect transcript cue count")
    with p.expect_download() as dl:
        click(p, '[title="Export WebVTT"]')
    vtt = dl.value.path().read_text(encoding="utf-8")
    ok("00:00:00.900 --> 00:00:01.950" in vtt and "Timing." in vtt, "Subtitle data changed")
    p.reload()
    p.wait_for_selector("#active-project-name")
    click(p, '[data-mode="media"]')
    ok(p.locator("#btn-media-play").is_disabled(), "Detached media played")
    p.set_input_files(
        "#media-file-input",
        dict(name="synthetic.wav", mimeType="audio/wav", buffer=stream.getvalue()),
    )
    p.wait_for_selector("#btn-media-play:enabled")
    ok(
        len(project(p)["mediaTranscript"]) == 2 and len(project(p)["mediaRegions"]) == 1,
        "Reattaching removed annotations",
    )


def drag(p, selector, x, y, xx, yy):
    el = p.locator(selector)
    el.scroll_into_view_if_needed()
    r = el.bounding_box()
    p.mouse.move(r["x"] + x * r["width"], r["y"] + y * r["height"])
    p.mouse.down()
    p.mouse.move(r["x"] + xx * r["width"], r["y"] + yy * r["height"], steps=4)
    p.mouse.up()


@test
def image_regions(p):
    import base64

    click(p, '[data-mode="image"]')
    png = p.evaluate(
        """()=>{const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');canvas.width=600;canvas.height=350;ctx.fillStyle='#def';ctx.fillRect(0,0,600,350);return canvas.toDataURL().split(',')[1]}"""
    )
    p.set_input_files(
        "#image-file-input",
        dict(name="synthetic.png", mimeType="image/png", buffer=base64.b64decode(png)),
    )
    p.wait_for_selector("#image-coding-canvas")
    p.wait_for_function(
        "document.getElementById('studio-mode-image').textContent.includes('synthetic.png')"
    )
    drag(p, "#image-coding-canvas", 0.3, 0.8, 0.65, 0.2)
    r = project(p)["imageRegions"]
    ok(
        len(r) == 1 and abs(r[0]["w"] - 0.35) < 0.01 and abs(r[0]["h"] - 0.6) < 0.01,
        "Incorrect normalized image coordinates",
    )
    click(p, '[title="Zoom in"]', '#image-regions-list [title="Edit region"]')
    p.fill("dialog textarea", "Example region")
    click(p, "dialog button[type=submit]")
    ok(project(p)["imageRegions"][0]["note"] == "Example region", "Image note not saved")
    with p.expect_download() as dl:
        click(p, '[title="Export annotated PNG"]')
    ok(dl.value.path().read_bytes().startswith(b"\x89PNG"), "Invalid PNG signature")
    click(p, "#btn-clear-image-boxes")
    ok(project(p)["imageRegions"] == [], "Clear regions failed")
    click(p, "#btn-undo")
    ok(
        project(p)["imageRegions"][0]["note"] == "Example region",
        "Undo did not restore image regions",
    )


@test
def groups_many_to_many(p):
    click(p, "[data-tab=groups]", "#gp-seed-start", "dialog button[type=submit]")
    ok(len(project(p)["cases"]) == 4, "One case per source failed")
    click(p, "#gp-new")
    p.fill("#gp-name", "Panel 1")
    click(p, "#gp-add-attr")
    p.fill('[aria-label="Attribute name 1"]', "Site")
    p.fill('[aria-label="Attribute value 1"]', "B")
    click(p, "[data-member=doc_1]", "[data-member=doc_2]", "dialog button[type=submit]")
    ok(len(project(p)["cases"][-1]["docIds"]) == 2, "Case membership failed")
    p.select_option("#gp-filter", "attr:Site")
    p.select_option("#gp-value", "vB")
    ok(p.locator(".gp-table tbody tr").count() == 1, "Case filter failed")
    with p.expect_download() as dl:
        click(p, ".gp-actions button")
    rows = list(csv.reader(io.StringIO(dl.value.path().read_text("utf-8-sig"))))
    ok(
        len(rows) == 3 and rows[1][rows[0].index("Attribute · Site")] == "B",
        "Filtered relationship export failed",
    )
    click(p, "[data-edit-group]", "#remove")
    ok(
        len(project(p)["cases"]) == 4 and len(project(p)["docs"]) == 4,
        "Case deletion should keep linked sources",
    )
    click(p, "[data-group-tab=sets]", "#gp-new")
    p.fill("#gp-name", "Review")
    click(p, "[data-member=doc_1]", "dialog button[type=submit]")
    ok(project(p)["sets"][0]["docIds"] == ["doc_1"], "Set membership failed")
    click(p, "[data-group-tab=docs]", "[data-edit-group=doc_1]")
    p.fill("input[name=role]", "Director")
    click(p, "#gp-add-attr")
    p.fill('[aria-label="Attribute name 1"]', "Site")
    p.fill('[aria-label="Attribute value 1"]', "广州")
    click(p, "dialog button[type=submit]")
    d = project(p)["docs"][0]
    ok(d["role"] == "Director" and d["attrs"] == {"Site": "广州"}, "Custom source attributes failed")
    click(p, "[data-group-tab=sets]", ".gp-links button")
    ok(p.locator("#doc-info h1").inner_text() == "Maya Chen", "Linked source navigation failed")


if __name__ == "__main__":
    results = []
    with sync_playwright() as pw:
        binary = os.getenv("CHROMIUM", "/tmp/chromium")
        browser = pw.chromium.launch(
            executable_path=binary if Path(binary).is_file() else None, args=[]
        )
        for fn in TESTS:
            if os.getenv("ONLY") and fn.__name__ not in os.environ["ONLY"].split(","):
                continue
            t = time.monotonic()
            errors = []
            ctx = browser.new_context(viewport=dict(width=1440, height=900), offline=True)
            try:
                p = start(ctx.new_page())
                fn(p)
                if errors:
                    raise AssertionError(str(errors))
                outcome = "pass"
                info = ""
            except AssertionError as e:
                outcome = "fail"
                info = str(e)
            except Exception as e:
                traceback.print_exc()
                outcome = "error"
                info = str(e)[:200]
            finally:
                ctx.close()
            result = dict(
                case=fn.__name__,
                result=outcome,
                reason=info,
                seconds=round(time.monotonic() - t, 2),
                errors=errors,
            )
            print(result, flush=True)
            results.append(result)
            OUT.write_text(json.dumps(results, indent=2))
        browser.close()
    if not all(row["result"] == "pass" for row in results):
        sys.exit(1)
