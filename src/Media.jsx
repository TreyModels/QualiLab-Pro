import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  FileUp,
  Download,
  Play,
  Pause,
  Square,
  SkipBack,
  SkipForward,
  Mic,
  Pencil,
  Trash2,
  Plus,
  X,
  ImagePlus,
  AudioLines,
  Image as Photo,
  ZoomIn,
  ZoomOut,
  Scissors,
  Repeat2,
} from "lucide-react";
import { csv, uid } from "./model";
import "./media.css";

const clamp = (x, min = 0, max = 1) => Math.max(min, Math.min(max, x));
const pad = (n) => String(n).padStart(2, "0");
const round = (n) => Math.round(1000 * n) / 1000;
function time(t, full = false) {
  const ms = Math.max(0, Math.round((t || 0) * 1000));
  return (
    (ms >= 3600000 || full ? pad(Math.floor(ms / 3600000)) + ":" : "") +
    pad(Math.floor(ms / 60000) % 60) +
    ":" +
    pad(Math.floor(ms / 1000) % 60) +
    "." +
    String(ms % 1000)
      .padStart(3, "0")
      .slice(0, full ? 3 : 1)
  );
}
function download(data, name, type) {
  const link = document.createElement("a");
  link.download = name;
  link.href = URL.createObjectURL(
    data instanceof Blob ? data : new Blob([data], { type }),
  );
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
function parseCaptions(text) {
  const cues = [];
  const toSec = (t) => {
    const [sec, min, h = 0] = t
      .replace(",", ".")
      .split(":")
      .reverse()
      .map(Number);
    if (sec >= 60 || min >= 60) return NaN;
    return round(h * 3600 + min * 60 + sec);
  };
  for (const block of text
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .trim()
    .split(/\n[ \t]*\n+/)) {
    if (/^(WEBVTT|NOTE|STYLE|REGION)\b/.test(block)) continue;
    const lines = block.trim().split("\n");
    const i = lines.findIndex((line) => line.includes("-->"));
    const stamps = lines[i]?.match(
      /^\s*((?:\d+:)?\d+:\d+[.,]\d{1,3})\s+-->\s+((?:\d+:)?\d+:\d+[.,]\d{1,3})(?:\s.*)?$/,
    );
    if (!stamps || i > 1)
      throw Error(
        "Invalid subtitle block " + (cues.length + 1) + ". No cues imported.",
      );
    const start = toSec(stamps[1]),
      end = toSec(stamps[2]);
    const raw = lines
      .slice(i + 1)
      .join("\n")
      .trim();
    const who = raw.match(/^<v(?:\.[\w.-]+)?\s+([^>]+)>/i);
    const value = raw
      .replace(/<\/?(?:v|b|i|u|c|ruby|rt|lang)\b[^>]*>/gi, "")
      .replace(/&gt;/g, ">")
      .replace(/&lt;/g, "<")
      .replace(/&amp;/g, "&")
      .trim();
    if (
      !value ||
      !(end > start) ||
      !Number.isFinite(end) ||
      raw.includes("-->")
    )
      throw Error(
        "Invalid subtitle timing or text at cue " + (cues.length + 1) + ".",
      );
    cues.push({
      id: uid("mt"),
      time: start,
      end,
      speaker:
        who?.[1]
          ?.replace(/&gt;/g, ">")
          .replace(/&lt;/g, "<")
          .replace(/&amp;/g, "&") || "",
      text: value,
    });
  }
  if (!cues.length) throw Error("No SRT or WebVTT cues found.");
  return cues;
}
function writeCaptions(cues, duration) {
  const encode = (s) =>
    String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replace(/\n{2,}/g, "\n");
  const blocks = cues.map((c, i) => {
    const end =
      c.end > c.time
        ? c.end
        : Math.max(
            c.time + 0.001,
            Math.min(duration, c.time + 4, cues[i + 1]?.time ?? Infinity),
          );
    const who = c.speaker ? "<v " + encode(c.speaker) + ">" : "";
    return (
      time(c.time, true) +
      " --> " +
      time(end, true) +
      "\n" +
      who +
      encode(c.text)
    );
  });
  download(
    "WEBVTT\n\n" + blocks.join("\n\n") + "\n",
    "transcript.vtt",
    "text/vtt",
  );
}
function FilePicker({ id, accept, label, load, primary = false }) {
  const ref = useRef();
  return (
    <>
      <input
        ref={ref}
        hidden
        type="file"
        accept={accept}
        id={id}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) load(file);
        }}
      />
      <button
        type="button"
        className={"btn " + (primary ? "primary" : "")}
        onClick={() => ref.current.click()}
      >
        {id === "image-file-input" ? <ImagePlus /> : <FileUp />}
        {label}
      </button>
    </>
  );
}
function CodeSelect({ p, codeId, selectCode, id }) {
  return (
    <select
      aria-label="Code for selection"
      id={id}
      className="field ma-code"
      value={codeId || ""}
      onChange={(e) => selectCode(e.target.value)}
    >
      {!p.codes.length ? (
        <option value="">Create a code first</option>
      ) : (
        p.codes.map((c) => (
          <option value={c.id} key={c.id}>
            {c.name}
          </option>
        ))
      )}
    </select>
  );
}
function Icon({ title, children, ...props }) {
  return (
    <button
      type="button"
      className="ico"
      aria-label={title}
      title={title}
      {...props}
    >
      {children}
    </button>
  );
}
function Editor({ p, data, kind, commit, onClose, duration }) {
  const ref = useRef(null),
    cue = kind === "mediaTranscript",
    image = kind === "imageRegions";
  const [code, setCode] = useState(data.codeId);
  const [error, setError] = useState("");
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  const submit = (e) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const item = { ...data };
    if (!image) {
      const start = Number(form.get("start")),
        end = form.get("end") ? Number(form.get("end")) : null;
      if (
        start < 0 ||
        start >= duration ||
        (end != null && (!(end > start) || end > duration)) ||
        (!cue && end == null)
      ) {
        setError(
          "Use a start within the recording and a later end within its duration.",
        );
        return;
      }
      item[cue ? "time" : "start"] = start;
      if (end != null) item.end = end;
      else delete item.end;
    }
    if (cue) {
      item.speaker = form.get("speaker").trim();
      item.text = form.get("text").trim();
      if (!item.text) {
        setError("Enter a transcript line.");
        return;
      }
      if (!item.id) item.id = uid("mt");
    } else {
      item.note = form.get("note").trim();
      item.codeId = code;
      if (!p.codes.some((c) => c.id === code)) {
        setError("Select a code before saving.");
        return;
      }
      if (
        !image &&
        p.mediaRegions.some(
          (r) =>
            r.id !== item.id &&
            r.start === item.start &&
            r.end === item.end &&
            r.codeId === code,
        )
      ) {
        setError("This interval already has that code.");
        return;
      }
    }
    commit(
      (d) => {
        const i = d[kind].findIndex((row) => row.id === item.id);
        if (i !== -1) d[kind][i] = item;
        else d[kind].push(item);
      },
      cue ? "Transcript saved" : "Region saved",
    );
    onClose();
  };
  return (
    <dialog
      className="ma-editor"
      ref={ref}
      onCancel={onClose}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <form onSubmit={submit}>
        <div className="line">
          <h2>{cue ? "Transcript line" : "Edit region"}</h2>
          <Icon title="Close editor" onClick={onClose}>
            <X />
          </Icon>
        </div>
        {!image && (
          <div className="ma-times">
            <label>
              Start (seconds)
              <input
                className="field"
                name="start"
                type="number"
                min="0"
                max={duration}
                step="any"
                required
                defaultValue={data.time ?? data.start}
              />
            </label>
            <label>
              End (seconds)
              <input
                className="field"
                name="end"
                type="number"
                min="0"
                max={duration}
                step="any"
                required={!cue}
                placeholder={cue ? "Optional" : ""}
                defaultValue={data.end ?? ""}
              />
            </label>
          </div>
        )}
        {cue ? (
          <>
            <label>
              Speaker
              <input
                className="field"
                name="speaker"
                defaultValue={data.speaker}
              />
            </label>
            <label>
              Transcript
              <textarea
                autoFocus
                required
                name="text"
                className="field"
                rows={4}
                defaultValue={data.text}
              />
            </label>
          </>
        ) : (
          <>
            <label>
              Code
              <CodeSelect p={p} codeId={code} selectCode={setCode} />
            </label>
            <label>
              Notes
              <textarea
                autoFocus
                name="note"
                className="field"
                rows={4}
                defaultValue={data.note}
              />
            </label>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <button type="submit" className="btn primary">
          Save changes
        </button>
      </form>
    </dialog>
  );
}
function RegionList({ p, kind, commit, choose, edit, selected }) {
  const image = kind === "imageRegions",
    cue = kind === "mediaTranscript",
    key = cue ? "time" : "start";
  const rows = useMemo(
    () => (image ? p[kind] : [...p[kind]].sort((a, b) => a[key] - b[key])),
    [image, p, kind, key],
  );
  const onDelete = (id) =>
    commit(
      (d) => {
        d[kind] = d[kind].filter((r) => r.id !== id);
      },
      cue ? "Removed transcript line" : "Removed region",
    );
  return (
    <div
      id={
        image
          ? "image-regions-list"
          : cue
            ? "media-transcript-list"
            : "media-regions-list"
      }
      className="ma-list"
    >
      {!rows.length && (
        <p className="muted">
          {cue
            ? "Add a timestamped line or import subtitles."
            : image
              ? "Drag a box on the image to apply the selected code."
              : "Select an interval and choose Code segment."}
        </p>
      )}
      {rows.map((r, index) => {
        const c = cue ? null : p.codes.find((k) => k.id === r.codeId);
        const title = cue
          ? [time(r.time), r.speaker].filter(Boolean).join(" · ")
          : image
            ? index + 1 + ". " + c?.name
            : c?.name;
        const sub = cue
          ? r.text
          : image
            ? r.note ||
              Math.round(r.w * 100) + "% × " + Math.round(r.h * 100) + "%"
            : r.note;
        const attrs = cue
          ? { "data-del-mt": r.id }
          : image
            ? { "data-del-ir": r.id }
            : { "data-del-mr": r.id };
        return (
          <div
            className={"ma-item" + (selected === r.id ? " is-active" : "")}
            key={r.id}
            style={{ "--tag": c?.color || "#8aada7" }}
          >
            <button
              className="ma-open"
              data-seek={image ? undefined : r[key]}
              onClick={() => choose(r)}
            >
              <strong>{title}</strong>
              {!image && !cue && (
                <time>
                  {time(r.start)} to {time(r.end)}
                </time>
              )}
              {sub && <span>{sub}</span>}
            </button>
            <Icon
              title={cue ? "Edit line" : "Edit region"}
              onClick={() => edit(r)}
            >
              <Pencil />
            </Icon>
            <Icon
              title={cue ? "Delete line" : "Delete region"}
              {...attrs}
              onClick={() => onDelete(r.id)}
            >
              <Trash2 />
            </Icon>
          </div>
        );
      })}
    </div>
  );
}
// Keep original files in memory only, enabling tab changes without embedding media in JSON.
const attachments = new Map();
const sessionKey = (p) => JSON.stringify([p.id, p.mediaKey]);
function remember(cacheKey, entry) {
  attachments.delete(cacheKey);
  attachments.set(cacheKey, entry);
  while (attachments.size > 8)
    attachments.delete(attachments.keys().next().value);
}
async function getPeaks(file, duration) {
  if (file.size > 60000000 || duration > 1200 || !window.AudioContext)
    return null;
  const context = new AudioContext({ sampleRate: 12000 });
  try {
    const buffer = await context.decodeAudioData(await file.arrayBuffer());
    const levels = Array(720).fill(0);
    for (let c = 0; c < buffer.numberOfChannels; c++) {
      const channel = buffer.getChannelData(c);
      for (let i = 0; i < channel.length; i++) {
        const bin = Math.floor((i / channel.length) * levels.length);
        levels[bin] = Math.max(levels[bin], Math.abs(channel[i]));
      }
    }
    const max = Math.max(0.00001, ...levels);
    return levels.map((v) => v / max);
  } finally {
    await context.close();
  }
}
function probe(file) {
  return new Promise((resolve, reject) => {
    const el = document.createElement("video");
    const url = URL.createObjectURL(file);
    const stop = () => {
      el.onloadedmetadata = el.onerror = null;
      clearTimeout(timer);
      URL.revokeObjectURL(url);
      el.removeAttribute("src");
      el.load();
    };
    const fail = () => {
      stop();
      reject(
        Error(
          "Cannot read this recording. Try a playable audio or video file with a known duration.",
        ),
      );
    };
    const timer = setTimeout(fail, 15000);
    el.preload = "metadata";
    el.playsInline = true;
    el.onloadedmetadata = () => {
      if (!Number.isFinite(el.duration) || el.duration <= 0) return fail();
      resolve({ duration: el.duration, video: !!el.videoWidth });
      stop();
    };
    el.onerror = fail;
    el.src = url;
  });
}
function useSurface(ref, draw) {
  const [size, setSize] = useState(0);
  useLayoutEffect(() => {
    let frame;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setSize((t) => t + 1));
    });
    observer.observe(ref.current);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [ref]);
  useLayoutEffect(() => {
    const el = ref.current,
      w = el.clientWidth,
      h = el.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio || 1, 2, 4096 / Math.max(w, h));
    const px = Math.max(1, Math.round(w * dpr)),
      py = Math.max(1, Math.round(h * dpr));
    if (el.width !== px || el.height !== py) {
      el.width = px;
      el.height = py;
    }
    const ctx = el.getContext("2d");
    ctx.setTransform(px / w, 0, 0, py / h, 0, 0);
    ctx.clearRect(0, 0, w, h);
    draw(ctx, w, h);
  }, [draw, size, ref]);
}
function point(e) {
  const rect = e.currentTarget.getBoundingClientRect();
  return {
    x: clamp((e.clientX - rect.left) / rect.width),
    y: clamp((e.clientY - rect.top) / rect.height),
  };
}
function Wave({
  p,
  duration,
  peaks,
  position,
  selection,
  setSelection,
  seek,
  disabled,
}) {
  const ref = useRef(),
    anchor = useRef(null);
  useSurface(ref, (ctx, w, h) => {
    const x = (t) => clamp(t / duration) * w;
    for (const r of p.mediaRegions) {
      const c = p.codes.find((code) => code.id === r.codeId);
      ctx.fillStyle = c?.color || "#357b71";
      ctx.globalAlpha = 0.14;
      ctx.fillRect(x(r.start), 0, x(r.end) - x(r.start), h);
      ctx.globalAlpha = 1;
      ctx.fillRect(x(r.start), 0, x(r.end) - x(r.start), 4);
    }
    ctx.strokeStyle = "#d7e4e0";
    ctx.lineWidth = 1;
    for (let i = 0; i <= 8; i++) {
      ctx.beginPath();
      ctx.moveTo((w * i) / 8, 5);
      ctx.lineTo((w * i) / 8, h);
      ctx.stroke();
    }
    if (peaks) {
      const n = Math.max(1, Math.min(peaks.length, Math.floor(w / 3))),
        bar = w / n;
      for (let i = 0; i < n; i++) {
        const amp = Math.max(
          ...peaks.slice(
            Math.floor((i * peaks.length) / n),
            Math.floor(((i + 1) * peaks.length) / n),
          ),
        );
        const height = Math.max(1.5, amp * (h - 18));
        ctx.fillStyle = i * bar < x(position) ? "#0c7c65" : "#6b908e";
        ctx.fillRect(i * bar, (h - height) / 2, Math.max(1, bar - 1), height);
      }
    } else {
      ctx.fillStyle = "#a7bfbc";
      ctx.fillRect(0, h / 2, w, 1);
      ctx.textAlign = "center";
      ctx.font = "12px system-ui";
      ctx.fillStyle = "#536e70";
      ctx.fillText(
        disabled ? "Load a recording to begin" : "Time selection",
        w / 2,
        h / 2 - 10,
      );
    }
    if (selection) {
      ctx.fillStyle = "rgba(235,169,64,.32)";
      ctx.fillRect(x(selection[0]), 0, x(selection[1]) - x(selection[0]), h);
      ctx.fillStyle = "#ad6305";
      for (const t of selection) ctx.fillRect(x(t) - 1, 0, 2, h);
    }
    if (!disabled) {
      ctx.fillStyle = "#c23d55";
      ctx.fillRect(x(position) - 1, 0, 2, h);
    }
  });
  const drag = (e, done) => {
    if (anchor.current?.id !== e.pointerId) return;
    const a = anchor.current.t,
      b = point(e).x * duration;
    if ((Math.abs(b - a) * e.currentTarget.clientWidth) / duration > 2)
      setSelection([Math.min(a, b), Math.max(a, b)]);
    else setSelection(null);
    if (done) anchor.current = null;
  };
  return (
    <>
      <canvas
        id="waveform-canvas"
        aria-label="Drag to select an interval"
        ref={ref}
        onPointerDown={(e) => {
          if (disabled || !e.isPrimary || e.button !== 0) return;
          const t = point(e).x * duration;
          anchor.current = { id: e.pointerId, t };
          e.currentTarget.setPointerCapture(e.pointerId);
          setSelection(null);
          seek(t);
        }}
        onPointerMove={(e) => drag(e, false)}
        onPointerUp={(e) => drag(e, true)}
        onPointerCancel={() => {
          anchor.current = null;
          setSelection(null);
        }}
      />
      <div className="ma-axis">
        {[0, 0.25, 0.5, 0.75, 1].map((v) => (
          <span key={v}>{time(v * duration).slice(0, -2)}</span>
        ))}
      </div>
    </>
  );
}
function AudioPane({ p, codeId, selectCode, commit, toast }) {
  const id = sessionKey(p);
  const [, setVersion] = useState(0);
  const entry = attachments.get(id);
  const player = useRef(),
    loading = useRef(0),
    speech = useRef(),
    loopTarget = useRef();
  const [position, setPosition] = useState(0),
    [playing, setPlaying] = useState(false),
    [speed, setSpeed] = useState(1),
    [selection, setSelection] = useState(null);
  const [repeat, setRepeat] = useState(false),
    [edit, setEdit] = useState(null),
    [listening, setListening] = useState(false);
  const code = p.codes.find((c) => c.id === codeId) || p.codes[0];
  const cues = useMemo(
    () => [...p.mediaTranscript].sort((a, b) => a.time - b.time),
    [p.mediaTranscript],
  );
  const maxTime = useMemo(
    () =>
      cues.reduce(
        (t, c) => Math.max(t, c.end || c.time + 4),
        p.mediaRegions.reduce((t, r) => Math.max(t, r.end), 0),
      ),
    [cues, p.mediaRegions],
  );
  const silent =
    !p.mediaName &&
    (!!p.mediaRegions.length ||
      !!cues.length ||
      p.docs.some((d) => d.id === "doc_1"));
  const duration = entry?.duration || p.duration || Math.max(30, maxTime),
    available = Boolean(entry || silent || p.duration);
  const demoPeaks = useMemo(
    () =>
      Array.from(
        { length: 220 },
        (_, i) =>
          0.09 +
          0.84 *
            Math.abs(
              Math.sin(i * 0.337) * Math.cos(i * 0.085) * Math.cos(i * 0.748),
            ),
      ),
    [],
  );
  const [from, to] = selection || [position, Math.min(duration, position + 4)];
  const [busy, setBusy] = useState(false);
  const request = useRef(null);
  useEffect(() => {
    const el = player.current;
    if (!entry) return;
    const url = URL.createObjectURL(entry.file);
    el.src = url;
    el.playbackRate = speed;
    el.load();
    let unmounted = false;
    if (entry.peaks === undefined) {
      entry.pending ??= getPeaks(entry.file, entry.duration).catch(() => null);
      entry.pending.then((peaks) => {
        entry.peaks = peaks;
        if (!unmounted) setVersion((x) => x + 1);
      });
    }
    return () => {
      unmounted = true;
      el.pause();
      el.removeAttribute("src");
      el.load();
      URL.revokeObjectURL(url);
    };
  }, [entry]);
  useEffect(
    () => () => {
      loading.current++;
      speech.current?.abort();
      request.current = null;
    },
    [],
  );
  useEffect(() => {
    if (!playing) return;
    let timer,
      prev = performance.now(),
      current = loopTarget.current?.[0] ?? position;
    const tick = () => {
      const now = performance.now();
      if (entry) current = player.current.currentTime;
      else current += ((now - prev) / 1000) * speed;
      prev = now;
      if (loopTarget.current && current >= loopTarget.current[1]) {
        if (repeat) {
          current = loopTarget.current[0];
          if (entry) {
            player.current.currentTime = current;
            if (player.current.paused)
              player.current.play().catch(() => setPlaying(false));
          }
        } else {
          current = loopTarget.current[1];
          loopTarget.current = null;
          player.current.pause();
          setPlaying(false);
        }
      } else if (current >= duration || (entry && player.current.ended)) {
        current = duration;
        setPlaying(false);
      }
      setPosition(current);
    };
    timer = setInterval(tick, 65);
    return () => clearInterval(timer);
  }, [playing, entry, duration, speed, repeat]);
  const pause = () => {
    player.current?.pause();
    setPlaying(false);
    loopTarget.current = null;
  };
  const seek = (t) => {
    pause();
    const x = clamp(t, 0, duration);
    setPosition(x);
    if (entry) player.current.currentTime = x;
  };
  const play = async () => {
    if (playing) {
      pause();
      return;
    }
    if (!available) return;
    if (selection) {
      if (to <= from) return toast("Set an end time after the start.");
      seek(from);
      loopTarget.current = [from, to];
    } else if (position >= duration - 0.001) seek(0);
    try {
      if (entry) {
        player.current.playbackRate = speed;
        await player.current.play();
      }
      setPlaying(true);
    } catch {
      toast("Playback unavailable. Reattach the original recording.");
    }
  };
  const attach = async (file) => {
    const seq = ++loading.current;
    pause();
    setBusy(true);
    try {
      const info = await probe(file);
      if (seq !== loading.current) return;
      const mediaKey = file.name + "|" + file.size;
      const same =
        mediaKey === p.mediaKey &&
        (!p.duration || Math.abs(p.duration - info.duration) < 0.1);
      let retain = same;
      if (!same && (p.mediaRegions.length || cues.length)) {
        if (
          !p.mediaRegions.some((r) => r.id === "mr1") &&
          info.duration >= maxTime
        )
          retain = confirm(
            "Keep the existing transcript and coded regions on this recording?",
          );
        if (
          !retain &&
          !confirm(
            "Replace the timeline? Existing segments and transcript lines will be cleared. This can be undone.",
          )
        )
          return;
      }
      const record = { file, ...info, peaks: undefined };
      remember(JSON.stringify([p.id, mediaKey]), record);
      if (!same)
        commit((d) => {
          d.mediaKey = mediaKey;
          d.duration = info.duration;
          d.mediaName = file.name;
          if (!retain) {
            d.mediaTranscript = [];
            d.mediaRegions = [];
          }
        }, "Recording attached");
      setVersion((x) => x + 1);
      setPosition(0);
      setSelection(null);
      setBusy(false);
    } catch (e) {
      if (seq === loading.current) toast(e.message);
    } finally {
      if (seq === loading.current) setBusy(false);
    }
  };
  const choose = (r) => {
    seek(r.time ?? r.start);
    setSelection(r.end > 0 ? [r.time ?? r.start, r.end] : null);
    if (r.codeId) selectCode(r.codeId);
  };
  const add = () => {
    if (!code) return toast("Create a code first.");
    const start = round(from),
      end = Math.min(duration, round(to));
    if (!available || !(end > start))
      return toast("Select an interval before coding.");
    if (
      p.mediaRegions.some(
        (r) => r.codeId === code.id && r.start === start && r.end === end,
      )
    )
      return toast("That interval already has this code.");
    pause();
    commit((d) => {
      d.mediaRegions.push({
        id: uid("mr"),
        start,
        end,
        codeId: code.id,
        note: "",
      });
    }, "Segment coded");
  };
  const openEditor = (kind, data) => {
    pause();
    setEdit({ kind, data });
  };
  const newLine = () => {
    if (position >= duration)
      return toast("Choose a point before the end of the timeline.");
    openEditor("mediaTranscript", {
      time: Math.min(round(position), duration - 0.001),
      speaker: "Researcher",
      text: "",
    });
  };
  const dictate = () => {
    const Recognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) return toast("Dictation is unavailable in this browser.");
    if (listening) {
      speech.current?.stop();
      return;
    }
    if (
      !confirm(
        "Your browser may send microphone audio to an online speech service. Continue?",
      )
    )
      return;
    pause();
    try {
      const rec = new Recognition();
      speech.current = rec;
      rec.lang = navigator.language || "en-US";
      rec.onresult = (e) => {
        const text = e.results?.[0]?.[0]?.transcript;
        if (text && speech.current === rec)
          openEditor("mediaTranscript", {
            time: Math.min(round(position), duration - 0.001),
            speaker: "Dictated",
            text,
          });
      };
      rec.onend = () => {
        if (speech.current === rec) {
          speech.current = null;
          setListening(false);
        }
      };
      rec.onerror = (e) => {
        if (e.error !== "aborted")
          toast(
            "Dictation stopped. Check microphone permissions and connectivity.",
          );
      };
      rec.start();
      setListening(true);
    } catch {
      toast("Unable to start dictation.");
    }
  };
  const loadCaptions = async (file) => {
    const token = {};
    request.current = token;
    try {
      const rows = parseCaptions(await file.text());
      if (request.current !== token) return;
      if (p.duration && rows.some((c) => c.end > duration))
        throw Error(
          "A subtitle extends past the recording. Check its timecodes.",
        );
      const exists = new Set(
        cues.map((c) => JSON.stringify([c.time, c.end, c.speaker, c.text])),
      );
      const added = rows.filter(
        (c) => !exists.has(JSON.stringify([c.time, c.end, c.speaker, c.text])),
      );
      if (!added.length) return toast("All cues already exist.");
      if (
        cues.length &&
        !confirm("Append " + added.length + " new cues to this transcript?")
      )
        return;
      commit(
        (d) => {
          d.mediaTranscript = d.mediaTranscript.concat(added);
        },
        "Imported " + added.length + " subtitle cues",
      );
    } catch (e) {
      if (request.current === token) toast(e.message);
    }
  };
  const exportCodes = () => {
    const rows = p.mediaRegions.map((r) => [
      p.mediaName || "Timeline",
      p.codes.find((c) => c.id === r.codeId)?.name || "",
      r.start,
      r.end,
      r.note || "",
    ]);
    download(
      csv([["Recording", "Code", "Start (s)", "End (s)", "Note"], ...rows]),
      "media-regions.csv",
      "text/csv",
    );
  };
  const heading =
    entry?.file.name ||
    p.mediaName ||
    (silent ? "Silent timeline" : "No recording");
  return (
    <section
      className="ma-root scroll"
      id="studio-mode-media"
      aria-label="Audio and video coding"
    >
      <div className="ma-top">
        <div>
          <h2>
            <AudioLines />
            Audio &amp; video
          </h2>
          <p className="muted" id="media-source-label">
            {heading}
          </p>
        </div>
        <FilePicker
          primary
          label={
            busy ? "Opening…" : p.mediaName && !entry ? "Reattach" : "Load file"
          }
          id="media-file-input"
          accept="audio/*,video/*"
          load={attach}
        />
      </div>
      <div className="ma-section">
        <video
          ref={player}
          hidden={!entry?.video}
          playsInline
          preload="metadata"
          onError={() => {
            if (player.current?.getAttribute("src")) {
              pause();
              toast("This recording could not be played.");
            }
          }}
        />
        <div className="ma-controls">
          <Icon
            title="Back five seconds"
            disabled={!available}
            onClick={() => {
              setSelection(null);
              seek(position - 5);
            }}
          >
            <SkipBack />
          </Icon>
          <Icon
            id="btn-media-play"
            title={playing ? "Pause" : selection ? "Play interval" : "Play"}
            disabled={!entry && !silent}
            onClick={play}
          >
            {playing ? <Pause /> : <Play />}
          </Icon>
          <Icon
            id="btn-media-stop"
            title="Stop"
            disabled={!available}
            onClick={() => {
              seek(0);
              setSelection(null);
            }}
          >
            <Square />
          </Icon>
          <Icon
            title="Forward five seconds"
            disabled={!available}
            onClick={() => {
              setSelection(null);
              seek(position + 5);
            }}
          >
            <SkipForward />
          </Icon>
          <div className="ma-counter">
            <b id="media-time-current">{time(position)}</b> /{" "}
            <span id="media-time-total">
              {available ? time(duration) : "–"}
            </span>
          </div>
          <select
            aria-label="Playback speed"
            value={speed}
            onChange={(e) => {
              setSpeed(+e.target.value);
              player.current.playbackRate = +e.target.value;
            }}
          >
            {[0.5, 0.75, 1, 1.25, 1.5, 2].map((s) => (
              <option key={s} value={s}>
                {s}×
              </option>
            ))}
          </select>
          <Icon
            title="Loop interval"
            aria-pressed={repeat}
            onClick={() => setRepeat(!repeat)}
          >
            <Repeat2 />
          </Icon>
        </div>
        <Wave
          p={p}
          duration={duration}
          position={position}
          peaks={
            entry
              ? entry.peaks
              : p.mediaRegions.some((r) => r.id === "mr1")
                ? demoPeaks
                : null
          }
          disabled={!available}
          selection={selection}
          setSelection={setSelection}
          seek={seek}
        />
        <div className="ma-limits">
          <span id="waveform-selection-label">
            {selection ? "Selected interval" : "Next interval"}
          </span>
          <label>
            From
            <input
              aria-label="Selection start in seconds"
              type="number"
              step="any"
              min="0"
              max={duration}
              disabled={!available}
              value={round(from)}
              onChange={(e) => {
                const a = clamp(+e.target.value, 0, duration);
                seek(a);
                setSelection([a, to]);
              }}
            />
          </label>
          <label>
            To
            <input
              aria-label="Selection end in seconds"
              type="number"
              step="any"
              min="0"
              max={duration}
              disabled={!available}
              value={round(to)}
              onChange={(e) => {
                pause();
                setSelection([from, clamp(+e.target.value, 0, duration)]);
              }}
            />
          </label>
          <span>sec</span>
          {selection && (
            <Icon
              title="Clear interval"
              onClick={() => {
                pause();
                setSelection(null);
              }}
            >
              <X />
            </Icon>
          )}
        </div>
        <div className="ma-actions">
          <CodeSelect
            p={p}
            codeId={code?.id}
            selectCode={selectCode}
            id="media-code-select"
          />
          <button
            id="btn-tag-media-region"
            disabled={!available || !code || to <= from}
            className="btn primary"
            onClick={add}
          >
            <Scissors />
            Code segment
          </button>
        </div>
        <p className="muted ma-tip">
          {entry
            ? "Drag to select. Reattach the file after reopening."
            : p.mediaName
              ? "Reattach the original file to play this timeline."
              : silent
                ? "Silent timeline. Drag to select or attach the original recording."
                : "Choose audio, video or a subtitle file."}{" "}
          {entry?.peaks === null ? "Waveform unavailable. Use timecodes." : ""}
        </p>
      </div>
      <div className="ma-section">
        <div className="ma-top">
          <h3>
            Segments <small>{p.mediaRegions.length}</small>
          </h3>
          <button
            className="btn"
            disabled={!p.mediaRegions.length}
            onClick={exportCodes}
          >
            <Download />
            CSV
          </button>
        </div>
        <RegionList
          kind="mediaRegions"
          p={p}
          commit={commit}
          choose={choose}
          edit={(r) => openEditor("mediaRegions", r)}
          selected={
            p.mediaRegions.find(
              (r) => r.start === from && r.end === to && r.codeId === code?.id,
            )?.id
          }
        />
      </div>
      <div className="ma-section">
        <div className="ma-top">
          <h3>
            Transcript <small>{cues.length}</small>
          </h3>
          <div className="ma-actions">
            <Icon
              id="btn-dictate"
              title={listening ? "Stop dictation" : "Dictate a line"}
              aria-pressed={listening}
              disabled={!available}
              onClick={dictate}
            >
              <Mic />
            </Icon>
            <FilePicker
              label="SRT / VTT"
              id="caption-file-input"
              accept=".srt,.vtt"
              load={loadCaptions}
            />
            <Icon
              title="Export WebVTT"
              disabled={!cues.length}
              onClick={() => writeCaptions(cues, duration)}
            >
              <Download />
            </Icon>
            <button
              id="btn-add-transcript-line"
              className="btn"
              disabled={!available}
              onClick={newLine}
            >
              <Plus />
              Add line
            </button>
          </div>
        </div>
        <RegionList
          kind="mediaTranscript"
          p={p}
          commit={commit}
          choose={choose}
          edit={(r) => openEditor("mediaTranscript", r)}
        />
      </div>
      {edit && (
        <Editor
          p={p}
          {...edit}
          duration={duration}
          commit={commit}
          onClose={() => setEdit(null)}
        />
      )}
    </section>
  );
}
function drawPicture(ctx, w, h, p, pic, active, draft) {
  ctx.fillStyle = "#f0f5f4";
  ctx.fillRect(0, 0, w, h);
  if (pic) ctx.drawImage(pic, 0, 0, w, h);
  else {
    ctx.strokeStyle = "#d9e2e2";
    for (let y = 0; y < h; y += 24)
      for (let x = 0; x < w; x += 24) ctx.strokeRect(x, y, 24, 24);
    const block = (x, y, b, d, title, sub) => {
      ctx.fillStyle = "#fff";
      ctx.fillRect(x * w, y * h, w * b, h * d);
      ctx.strokeRect(x * w, y * h, w * b, h * d);
      ctx.fillStyle = "#254347";
      ctx.font = "600 " + clamp(w * 0.023, 11, 26) + "px system-ui";
      ctx.fillText(title, (x + 0.045) * w, (y + d * 0.47) * h, w * (b - 0.09));
      ctx.fillStyle = "#52666a";
      ctx.font = clamp(w * 0.02, 10, 22) + "px system-ui";
      ctx.fillText(sub, (x + 0.045) * w, (y + d * 0.68) * h, w * (b - 0.09));
    };
    block(0.06, 0.13, 0.4, 0.4, "Home office", "Focus time · 9 to 11 am");
    block(0.52, 0.13, 0.42, 0.4, "Async rituals", "Decision log & review");
    block(
      0.24,
      0.57,
      0.52,
      0.32,
      "Evening notifications",
      "Slack · 8 to 10 pm",
    );
  }
  const codes = new Map(p.codes.map((c) => [c.id, c]));
  for (const [idx, r] of p.imageRegions.entries()) {
    const code = codes.get(r.codeId),
      x = r.x * w,
      y = r.y * h,
      b = r.w * w,
      d = r.h * h;
    const color = code?.color || "#087864";
    ctx.globalAlpha = r.id === active ? 0.27 : 0.14;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, b, d);
    ctx.globalAlpha = 1;
    ctx.lineWidth = r.id === active ? 3 : 1.6;
    ctx.strokeStyle = color;
    ctx.strokeRect(x, y, b, d);
    const fs = clamp(Math.round(w / 50), 11, 22);
    ctx.font = "600 " + fs + "px system-ui";
    const label = idx + 1 + " · " + code?.name;
    const width = Math.min(
      w,
      b > 80 ? Math.max(b, 100) : 40,
      ctx.measureText(label).width + 14,
    );
    const lx = Math.min(x, w - width),
      ly = Math.max(0, y - fs - 9);
    ctx.fillStyle = "#152c31";
    ctx.fillRect(lx, ly, width, fs + 9);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(
      b > 80 ? label : String(idx + 1),
      lx + 6,
      ly + fs + 2,
      width - 12,
    );
  }
  if (draft) {
    ctx.save();
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = "#dd831e";
    ctx.lineWidth = 2;
    ctx.strokeRect(draft.x * w, draft.y * h, draft.w * w, draft.h * h);
    ctx.restore();
  }
}
function ImagePane({ p, codeId, selectCode, commit, toast }) {
  const ref = useRef(),
    anchor = useRef(),
    loading = useRef(0);
  const [pic, setPic] = useState(null),
    [draft, setDraft] = useState(null),
    [zoom, setZoom] = useState(1),
    [active, setActive] = useState(null),
    [edit, setEdit] = useState(null);
  const code = p.codes.find((c) => c.id === codeId) || p.codes[0];
  const source = p.customImageDataUrl;
  const sample =
    !source &&
    (p.imageRegions.length > 0 || p.docs.some((d) => d.id === "doc_1"));
  const ready = !!pic || sample;
  useEffect(() => {
    setPic(null);
    if (!source) return;
    const img = new Image();
    let cancelled = false;
    img.onload = () => {
      if (!cancelled) setPic(img);
    };
    img.onerror = () => {
      if (!cancelled) toast("The stored image could not be opened.");
    };
    img.src = source;
    return () => {
      cancelled = true;
    };
  }, [source]);
  useEffect(
    () => () => {
      loading.current++;
    },
    [],
  );
  const upload = async (file) => {
    const token = ++loading.current;
    if (
      (p.imageRegions.length || source) &&
      !confirm(
        "Replace this image and clear its coded regions? You can undo this.",
      )
    )
      return;
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      if (token !== loading.current) return;
      if (!img.naturalWidth || !img.naturalHeight) throw Error();
      const scale = Math.min(
          1,
          2048 / Math.max(img.naturalWidth, img.naturalHeight),
        ),
        cv = document.createElement("canvas");
      cv.width = Math.max(1, Math.round(img.naturalWidth * scale));
      cv.height = Math.max(1, Math.round(img.naturalHeight * scale));
      cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
      const data = cv.toDataURL(
        file.type === "image/png" ? "image/png" : "image/webp",
        0.92,
      );
      if (!data.startsWith("data:image/")) throw Error();
      commit((d) => {
        d.imageRegions = [];
        d.customImageDataUrl = data;
        d.imageName = file.name;
      }, "Image attached");
    } catch {
      toast(
        "The selected image cannot be opened. Choose a PNG, JPEG or WebP file.",
      );
    } finally {
      URL.revokeObjectURL(url);
    }
  };
  useSurface(ref, (ctx, w, h) => {
    if (ready) drawPicture(ctx, w, h, p, pic, active, draft);
  });
  const pointer = (e, done) => {
    const prev = anchor.current;
    if (!prev || e.pointerId !== prev.id) return;
    const { x, y } = point(e);
    const region = {
      x: Math.min(x, prev.x),
      y: Math.min(y, prev.y),
      w: Math.abs(x - prev.x),
      h: Math.abs(y - prev.y),
    };
    if (!done) {
      setDraft(region);
      return;
    }
    anchor.current = null;
    setDraft(null);
    if (
      region.w * ref.current.clientWidth < 4 ||
      region.h * ref.current.clientHeight < 4
    ) {
      const match = [...p.imageRegions]
        .reverse()
        .find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
      setActive(match?.id ?? null);
      return;
    }
    if (!code) return toast("Create a code first.");
    const id = uid("ir");
    commit((d) => {
      d.imageRegions.push({ ...region, id, codeId: code.id, note: "" });
    }, "Image region coded");
    setActive(id);
  };
  const exportPicture = () => {
    const cv = document.createElement("canvas");
    cv.width = pic?.naturalWidth || 1400;
    cv.height = pic?.naturalHeight || 840;
    drawPicture(cv.getContext("2d"), cv.width, cv.height, p, pic, null, null);
    cv.toBlob((blob) =>
      blob
        ? download(blob, "coded-image.png")
        : toast("Could not export image."),
    );
  };
  const choose = (r) => {
    selectCode(r.codeId);
    setActive(r.id);
    ref.current.scrollIntoView({ block: "nearest" });
  };
  const clear = () => {
    if (confirm("Remove all coded regions from this image?"))
      commit((d) => {
        d.imageRegions = [];
      }, "Removed all image regions");
  };
  return (
    <section
      className="ma-root scroll"
      id="studio-mode-image"
      aria-label="Image coding"
    >
      <div className="ma-top">
        <div>
          <h2>
            <Photo />
            Image regions
          </h2>
          <p className="muted">
            {source
              ? p.imageName || "Project image"
              : sample
                ? "Sample field notes"
                : "Add a photo or a screenshot"}
          </p>
        </div>
        <FilePicker
          id="image-file-input"
          primary
          label="Load image"
          accept="image/png,image/jpeg,image/webp"
          load={upload}
        />
      </div>
      <div className="ma-section">
        <div className="ma-actions">
          <CodeSelect
            id="image-code-select"
            p={p}
            codeId={code?.id}
            selectCode={selectCode}
          />
          <Icon
            title="Zoom out"
            disabled={!ready || zoom <= 1}
            onClick={() => setZoom((z) => z - 0.5)}
          >
            <ZoomOut />
          </Icon>
          <button
            type="button"
            className="ma-scale"
            title="Fit image"
            onClick={() => setZoom(1)}
          >
            {Math.round(zoom * 100)}%
          </button>
          <Icon
            title="Zoom in"
            disabled={!ready || zoom >= 3}
            onClick={() => setZoom((z) => z + 0.5)}
          >
            <ZoomIn />
          </Icon>
          <Icon
            title="Export annotated PNG"
            disabled={!ready}
            onClick={exportPicture}
          >
            <Download />
          </Icon>
        </div>
        <div className="ma-photo">
          {!ready && (
            <div className="ma-placeholder">
              <ImagePlus />
              {source ? "Opening image…" : "Load an image to start coding."}
            </div>
          )}
          <canvas
            aria-label="Drag a box to apply a code"
            id="image-coding-canvas"
            hidden={!ready}
            ref={ref}
            style={{
              width: 100 * zoom + "%",
              aspectRatio: pic
                ? pic.naturalWidth + " / " + pic.naturalHeight
                : "5 / 3",
            }}
            onPointerDown={(e) => {
              if (!ready || !e.isPrimary || e.button !== 0) return;
              anchor.current = { ...point(e), id: e.pointerId };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => pointer(e, false)}
            onPointerUp={(e) => pointer(e, true)}
            onPointerCancel={() => {
              anchor.current = null;
              setDraft(null);
            }}
          />
        </div>
        <p className="muted ma-tip">
          Drag a rectangle to apply the selected code. A copy up to 2,048 pixels
          on its longest side is saved in the project.
        </p>
      </div>
      <div className="ma-section">
        <div className="ma-top">
          <h3>
            Regions <small>{p.imageRegions.length}</small>
          </h3>
          <button
            id="btn-clear-image-boxes"
            className="btn"
            disabled={!p.imageRegions.length}
            onClick={clear}
          >
            Clear regions
          </button>
        </div>
        <RegionList
          p={p}
          kind="imageRegions"
          choose={choose}
          selected={active}
          edit={setEdit}
          commit={commit}
        />
      </div>
      {edit && (
        <Editor
          p={p}
          data={edit}
          kind="imageRegions"
          commit={commit}
          onClose={() => setEdit(null)}
        />
      )}
    </section>
  );
}
export default function Media(props) {
  const { mode, p } = props;
  return mode === "image" ? (
    <ImagePane
      {...props}
      key={p.imageName + "-" + (p.customImageDataUrl?.length || 0)}
    />
  ) : (
    <AudioPane {...props} key={sessionKey(p)} />
  );
}
