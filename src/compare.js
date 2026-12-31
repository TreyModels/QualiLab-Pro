// Keys combine validated source and code IDs, which cannot contain "|".
function pairOneToOne(a, b, keyA, keyB = keyA) {
  const groups = (items, key) => {
    const group = new Map();
    for (const item of items) {
      const k = key(item);
      if (!group.has(k)) group.set(k, new Map());
      group.get(k).set(item.id, item);
    }
    return group;
  };
  const A = groups(a, keyA),
    B = groups(b, keyB),
    pairs = new Map();
  for (const [k, rows] of A) {
    const matches = B.get(k);
    if (!matches) continue;
    for (const id of rows.keys()) {
      if (matches.has(id)) pairs.set(id, id);
      else if (rows.size === 1 && matches.size === 1)
        pairs.set(id, matches.keys().next().value);
    }
  }
  return pairs;
}
function pathKey(codes) {
  const byId = new Map(codes.map((c) => [c.id, c]));
  return (code) => {
    const path = [];
    for (let c = code; c; c = byId.get(c.parentId)) path.push(c.name);
    return JSON.stringify(path);
  };
}
function spansByKey(spans) {
  const grouped = new Map();
  for (const s of spans) {
    const k = s.docId + "|" + s.codeId;
    if (!grouped.has(k)) grouped.set(k, []);
    grouped.get(k).push([s.start, s.end]);
  }
  return grouped;
}
export function matchRatings(p, other, docs = p.docs) {
  // Scope limits updates, but ambiguity must be tested against the entire project.
  const sourceKey = (d) => JSON.stringify([d.title, d.content]);
  const sources = pairOneToOne(p.docs, other.docs, sourceKey);
  const codes = pairOneToOne(
    p.codes,
    other.codes,
    pathKey(p.codes),
    pathKey(other.codes),
  );
  const hits = spansByKey(other.spans);
  const values = {},
    intervals = {};
  for (const doc of docs) {
    if (!sources.has(doc.id)) continue;
    for (const [id, key] of codes) {
      const k = doc.id + "|" + id,
        regions = hits.get(sources.get(doc.id) + "|" + key) || [];
      values[k] = regions.length > 0;
      intervals[k] = regions;
    }
  }
  return { values, intervals };
}
export function ranges(input, length) {
  const out = [];
  const sorted = [...input].sort((a, b) => a[0] - b[0]);
  for (const [start, end] of sorted) {
    if (start < 0 || start >= end || end > length)
      throw Error("Invalid coding interval.");
    if (out.length && start <= out.at(-1)[1])
      out.at(-1)[1] = Math.max(out.at(-1)[1], end);
    else out.push([start, end]);
  }
  return out;
}
export function intervalCounts(a, b, length) {
  const A = ranges(a, length),
    B = ranges(b, length);
  const size = (list) => list.reduce((n, r) => n + r[1] - r[0], 0);
  let both = 0,
    i = 0,
    j = 0;
  while (i < A.length && j < B.length) {
    both += Math.max(
      0,
      Math.min(A[i][1], B[j][1]) - Math.max(A[i][0], B[j][0]),
    );
    if (A[i][1] < B[j][1]) i++;
    else j++;
  }
  const onlyA = size(A) - both,
    onlyB = size(B) - both;
  return [both, onlyA, onlyB, length - both - onlyA - onlyB];
}
export function statistics([both, onlyA, onlyB, neither]) {
  const n = both + onlyA + onlyB + neither;
  if (!n) return { n: 0, pct: null, kappa: null, alpha: null };
  const disagreements = onlyA + onlyB,
    yesA = both + onlyA,
    yesB = both + onlyB,
    yes = yesA + yesB;
  const expectedDisagreements = (yesA * (n - yesB) + yesB * (n - yesA)) / n;
  const pooledDisagreements = (yes * (2 * n - yes)) / (2 * n - 1);
  return {
    n,
    pct: (100 * (both + neither)) / n,
    kappa: expectedDisagreements
      ? 1 - disagreements / expectedDisagreements
      : null,
    alpha: pooledDisagreements ? 1 - disagreements / pooledDisagreements : null,
  };
}
export function summarize(p, docs, characters) {
  const aByKey = spansByKey(p.spans);
  const total = [0, 0, 0, 0];
  let rated = 0;
  const rows = p.codes.map((c) => {
    const sum = [0, 0, 0, 0];
    const cells = docs.map((d) => {
      const key = d.id + "|" + c.id,
        a = aByKey.get(key) || [],
        b = p.coderB?.[key];
      const regions = p.coderBRanges?.[key];
      let counts = null;
      if (typeof b === "boolean") {
        if (!characters) {
          counts = [0, 0, 0, 0];
          counts[(a.length ? 0 : 2) + (b ? 0 : 1)] = 1;
        } else if (
          d.content.length &&
          Array.isArray(regions) &&
          Boolean(regions.length) === b &&
          regions.every(
            (r) =>
              Array.isArray(r) &&
              r.length === 2 &&
              r.every(Number.isInteger) &&
              r[0] >= 0 &&
              r[1] > r[0] &&
              r[1] <= d.content.length,
          )
        ) {
          counts = intervalCounts(a, regions, d.content.length);
        }
      }
      if (counts) {
        rated++;
        counts.forEach((v, i) => {
          sum[i] += v;
          total[i] += v;
        });
      }
      return { key, a: !!a.length, b, counts };
    });
    return { code: c, cells, ...statistics(sum) };
  });
  return { rows, rated, total, ...statistics(total) };
}
