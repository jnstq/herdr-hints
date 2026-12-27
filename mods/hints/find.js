// Finds paths and links in terminal rows. Pure, so it runs under node too.

const PATH = /(?:(?:~|[\p{L}\p{N}_.@+-]+)?(?:\/(?:[\p{L}\p{N}_.@+-]*[\p{L}\p{N}_@+-]|\.\.?)?)+|[\p{L}\p{N}_@+-][\p{L}\p{N}_.@+-]*\.\p{L}[\p{L}\p{N}]*)(?::\d+)*/gu;
const URL = /(?:\b[a-z][a-z0-9+.-]*:\/\/|mailto:|www\.)[^\s<>"'`│]+/g;
const RUN = 10;

// A closing bracket belongs to the link only when it was opened in it.
function trimUrl(url) {
  for (;;) {
    const last = url.at(-1);
    const open = { ")": "(", "]": "[", "}": "{" }[last];
    if (/[.,;:!?*]/.test(last) || (open && url.split(open).length < url.split(last).length)) url = url.slice(0, -1);
    else return url;
  }
}

// Programs break a long link themselves too. The rows it goes on in are blanked, so their
// parts aren't found again. unsure: text follows the last part, so it may not be the link's.
function joinUrl(lines, n, raw, at, width) {
  let whole = raw;
  let unsure = false;
  let end = at + raw.length === lines[n].text.trimEnd().length;
  while (end && lines[n].last >= width - 2 && lines[n + 1]) {
    const next = lines[++n];
    const [, indent, part] = /^(\s*)([^\s<>"'`│]*)/.exec(next.text);
    if (!part || /^([-*•●]|\d+[.)])$/.test(part) || /^[a-z][a-z0-9+.-]*:\/\//.test(part)) break;
    whole += part;
    end = indent.length + part.length === next.text.trimEnd().length;
    unsure = !end;
    next.text = " ".repeat(indent.length + part.length) + next.text.slice(indent.length + part.length);
  }
  return { whole, unsure };
}

const trimRun = (run) => run.replace(/^[`'"(<[]+/, "").replace(/[\]`'",.;:!?)>]+$/, "");

// rows: [{ text, wrapped }], where wrapped rows go on in the next one.
export function find(rows, width) {
  const lines = [];
  let open = false;
  for (const row of rows) {
    if (open) lines[lines.length - 1].text += row.text;
    else lines.push({ text: row.text });
    lines[lines.length - 1].last = row.text.trimEnd().length;
    open = row.wrapped;
  }

  const found = [];
  lines.forEach((line, n) => {
    const text = line.text.replace(URL, (raw, at) => {
      const { whole, unsure } = joinUrl(lines, n, raw, at, width);
      found.push({ kind: "url", line: n, text: trimUrl(whole) });
      if (unsure) found.push({ kind: "url", line: n, text: trimUrl(raw) });
      return " ".repeat(raw.length);
    });

    for (const match of text.matchAll(PATH)) {
      if (/^[/.]+$/.test(match[0])) continue;
      const candidates = [];

      // Programs break a long path themselves, with an indent on the next row.
      const end = match.index + match[0].length;
      if (end === text.trimEnd().length && line.last >= width - 2) {
        let joined = match[0];
        for (let next = n + 1; next < lines.length; next++) {
          const word = /^\s*(\S+)/.exec(lines[next].text);
          if (!word) break;
          joined += word[1];
          const whole = joined.match(PATH)?.[0];
          if (whole) candidates.unshift(whole);
          if (word[0].length < lines[next].text.trimEnd().length || lines[next].last < width - 2) break;
        }
      }
      candidates.push(match[0]);
      found.push({ kind: "path", line: n, text: match[0], candidates, spaced: spaced(text, match.index, end) });
    }
  });
  return found;
}

// A name with spaces is cut at the first one: every run of words around the match, longest first.
function spaced(text, start, end) {
  const words = [...text.matchAll(/\S+/g)];
  const at = words.findIndex((w) => w.index <= start && w.index + w[0].length >= end);
  const runs = new Set();
  for (let a = Math.max(0, at - RUN + 1); a <= at; a++)
    for (let b = at; b < Math.min(words.length, at + RUN); b++)
      if (a !== b) runs.add(trimRun(text.slice(words[a].index, words[b].index + words[b][0].length)));
  return [...runs].filter((run) => run.length < 250).sort((a, b) => b.length - a.length);
}

export function resolve(path, cwd, home) {
  path = path.replace(/(?::\d+)+$/, "");
  if (home && /^~(\/|$)/.test(path)) path = home + path.slice(1);
  if (!path.startsWith("/")) {
    if (!cwd || path.startsWith("~")) return null;
    path = `${cwd}/${path}`;
  }
  const parts = [];
  for (const part of path.split("/")) {
    if (part === "..") parts.pop();
    else if (part && part !== ".") parts.push(part);
  }
  return `/${parts.join("/")}`;
}

// As few letters as reach every row, in foot's order.
export function labels(count) {
  const letters = [..."sadfjklewcmpgh"];
  if (count <= letters.length) return letters.slice(0, count);
  return letters.flatMap((a) => letters.map((b) => a + b)).slice(0, count);
}
