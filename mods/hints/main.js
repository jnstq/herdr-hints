// Lists the paths and links on the focused terminal's screen, each with a letter.
// letter: open · shift+letter: open the folder · ctrl+letter: copy

import { View, div } from "gpui-kit";
import { v_flex, h_flex, ScrollHandle } from "gpui-base";
import { checking, closeOverlay, exec, focused, home, notify, panes, props, spaces, terminalRows, terminals, theme } from "herdr";
import { find, labels, resolve } from "./find.js";

// The last pick in each terminal, kept until Herdr restarts.
const picked = new Map();

const MAX = 196;
const BATCH = 500;
const EXISTS = 'for p; do if [ -d "$p" ]; then echo d; elif [ -e "$p" ]; then echo f; else echo -; fi; done';

function screen(terminal, scroll) {
  const total = terminalRows(terminal, 0, 0)?.total;
  if (!total) return null;
  const from = scroll ? scroll.offset : Math.max(0, total - 128);
  const read = terminalRows(terminal, from, Math.min(128, scroll ? scroll.len : total));
  if (!read) return null;
  const width = Math.max(0, ...read.rows.map((r) => r.cells.reduce((n, c) => n + (c.wide ? 2 : 1), 0)));
  const rows = read.rows.map((r) => {
    const text = r.cells.map((c) => c.text || " ").join("");
    return { text: r.wrapped ? text : text.trimEnd(), wrapped: r.wrapped };
  });
  return { rows, width };
}

export default class Hints extends View {
  init(_props, cx) {
    this.handle = cx.focus_handle();
    this.handle.focus();
    this.scroll = ScrollHandle.new();
    this.items = null;
    this.typed = "";
    this.at = 0;
    if (checking()) return;
    cx.spawn(async (cx) => {
      try {
        this.items = await this.load();
        this.at = Math.max(0, this.items.findIndex((i) => i.target === picked.get(this.terminal)));
        this.scroll.scroll_to_item(this.at);
      } catch (e) {
        this.items = [];
        this.error = String(e?.message ?? e);
      }
      cx.notify();
    });
  }

  async load() {
    const f = focused();
    const pane = panes().find((p) => (f?.pane ? p.pane === f.pane : p.focused));
    const terminal = f?.shown ?? f?.terminal ?? pane?.terminal;
    if (!terminal) return [];
    this.terminal = terminal;
    const own = pane?.terminal === terminal;
    const machine = spaces().find((s) => terminal.startsWith(`${s.machine}/`))?.machine ?? null;
    this.machine = machine;

    const seen = screen(terminal, own ? pane.scroll : null);
    if (!seen) return [];
    const cwd = (own ? pane.cwd : f?.cwd) ?? terminals().find((t) => t.address === terminal)?.cwd;
    const root = machine ? (await exec("sh", ["-c", 'printf %s "$HOME"'], { on: machine })).stdout : home();

    const found = find(seen.rows, seen.width);
    const kinds = new Map();
    const look = async (paths) => {
      const ask = [...new Set(paths)].filter((p) => p && !kinds.has(p));
      for (let i = 0; i < ask.length; i += BATCH) {
        const part = ask.slice(i, i + BATCH);
        const { stdout } = await exec("sh", ["-c", EXISTS, "sh", ...part], { on: machine });
        stdout.trim().split("\n").forEach((kind, n) => kinds.set(part[n], kind));
      }
    };
    const pick = (paths) => paths.map((p) => resolve(p, cwd, root)).find((p) => p && "df".includes(kinds.get(p) ?? "-"));

    const paths = found.filter((x) => x.kind === "path");
    await look(paths.flatMap((x) => x.candidates).map((p) => resolve(p, cwd, root)));
    for (const x of paths) x.path = pick(x.candidates);
    const missing = paths.filter((x) => !x.path);
    await look(missing.flatMap((x) => x.spaced).map((p) => resolve(p, cwd, root)));
    for (const x of missing) x.path = pick(x.spaced);

    // The newest is at the bottom of the screen and comes first here.
    const items = new Map();
    for (const x of found.reverse()) {
      if (x.kind === "url") items.set(x.text, { kind: "url", target: x.text });
      else if (x.path) items.set(x.path, { kind: kinds.get(x.path) === "d" ? "folder" : "file", target: x.path });
      else if (x.text.includes("/") && /^[~/.]/.test(x.text)) {
        const target = resolve(x.text, cwd, root);
        if (target) items.set(target, { kind: "missing", target });
      }
    }
    const list = [...items.values()];
    const sorted = [...list.filter((i) => i.kind !== "missing"), ...list.filter((i) => i.kind === "missing")].slice(0, MAX);
    const names = labels(sorted.length);
    return sorted.map((item, i) => ({ ...item, label: names[i], show: root && item.target.startsWith(`${root}/`) ? `~${item.target.slice(root.length)}` : item.target }));
  }

  close() {
    closeOverlay(props().overlay);
  }

  act(item, how, cx) {
    const { kind, target } = item;
    picked.set(this.terminal, target);
    if (how === "copy") {
      this.launch(["sh", "-c", 'printf %s "$1" | wl-copy >/dev/null 2>&1', "sh", target], cx, { title: "Copied", body: target });
      return;
    }
    if (kind === "missing") return this.say("File not found", target);
    if (kind !== "url" && this.machine) return this.say(`On ${this.machine}: only copying works`, target);
    if (kind === "url") return this.openUrl(target.startsWith("www.") ? `https://${target}` : target, cx);
    const path = how === "folder" && kind === "file" ? target.slice(0, target.lastIndexOf("/")) || "/" : target;
    this.launch(["setsid", "-f", "xdg-open", path], cx);
  }

  // chrome:// and the like have no program to open them: Chrome takes them only in its address bar.
  openUrl(url, cx) {
    cx.spawn(async (cx) => {
      const scheme = url.slice(0, url.indexOf(":"));
      const known = await exec("xdg-mime", ["query", "default", `x-scheme-handler/${scheme}`]).then((r) => r.stdout.trim(), () => "");
      if (known || scheme === "file") this.launch(["setsid", "-f", "xdg-open", url], cx);
      else this.launch(["sh", "-c", 'printf %s "$1" | wl-copy >/dev/null 2>&1', "sh", url], cx, { title: `Copied: nothing opens ${scheme}://`, body: "Paste it in the browser's address bar" });
    });
  }

  say(title, body) {
    notify({ title, body, level: "warning" });
    this.close();
  }

  launch([command, ...args], cx, done) {
    cx.spawn(async () => {
      try {
        const r = await exec(command, args);
        if (r.code !== 0) notify({ title: "Failed", body: r.stderr || command, level: "error" });
        else if (done) notify({ ...done, level: "success", timeout: 2000 });
      } catch (e) {
        notify({ title: "Failed", body: String(e?.message ?? e), level: "error" });
      }
      this.close();
    });
  }

  key(e, cx) {
    const items = this.items ?? [];
    const how = e.modifiers.control ? "copy" : e.modifiers.shift ? "folder" : "open";
    if (e.key === "escape") {
      if (!this.typed) return this.close();
      this.typed = "";
    } else if (e.key === "backspace") this.typed = this.typed.slice(0, -1);
    else if (e.key === "down" || e.key === "up") {
      if (!items.length) return;
      this.at = (this.at + (e.key === "down" ? 1 : items.length - 1)) % items.length;
      this.scroll.scroll_to_item(this.at);
    } else if (e.key === "enter") {
      if (items[this.at]) this.act(items[this.at], how, cx);
    } else if (/^[a-z]$/i.test(e.key) && !e.modifiers.alt) {
      const typed = this.typed + e.key.toLowerCase();
      const hit = items.find((i) => i.label === typed);
      if (hit) this.act(hit, how, cx);
      else if (items.some((i) => i.label.startsWith(typed))) this.typed = typed;
    } else return;
    cx.stop_propagation();
    cx.notify();
  }

  render() {
    const t = theme();
    const items = this.items;
    const empty = !items ? "Reading the screen…" : this.error ?? "No paths or links on screen";
    const row = (item, i) =>
      h_flex()
        .id(`hint-${item.label}`)
        .flex_none()
        .h(30)
        .px(8)
        .gap(10)
        .items_center()
        .rounded(7)
        .cursor_pointer()
        .when(i === this.at, (el) => el.bg(t.hover))
        .when(!item.label.startsWith(this.typed), (el) => el.opacity(0.3))
        .hover((s) => s.bg(t.hover))
        .on_click((_e, cx) => this.act(item, "open", cx))
        .child(h_flex().w(30).h(20).flex_none().items_center().justify_center().rounded(5).bg(t.accent).text_color(t.accent_foreground).font_semibold().text_size(12).child(item.label))
        .child(div().flex_1().min_w(0).truncate().text_color(item.kind === "missing" ? t.dim : t.foreground).child(item.show))
        .child(div().flex_none().text_size(11).text_color(t.dim).child(item.kind === "url" ? "link" : item.kind));
    return v_flex()
      .id("hints")
      .track_focus(this.handle)
      .on_key_down((e, cx) => this.key(e, cx))
      .w_full()
      .min_h(0)
      .p(14)
      .gap(10)
      .bg(t.popover)
      .text_size(13)
      .child(
        h_flex().gap(14).text_size(11).text_color(t.dim)
          .child(div().flex_1().text_size(15).font_semibold().text_color(t.foreground).child("Open…"))
          .child("letter: open").child("shift: folder").child("ctrl: copy").child("esc"),
      )
      .child(
        items?.length
          ? v_flex().id("hints-list").min_h(0).max_h(560).overflow_y_scroll().track_scroll(this.scroll).children(items.map(row))
          : div().py(8).text_color(t.dim).child(empty),
      );
  }
}
