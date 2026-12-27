import { test } from "node:test";
import assert from "node:assert/strict";
import { find, labels, resolve } from "../mods/hints/find.js";

const rows = (texts) => texts.map((text) => ({ text, wrapped: false }));
const urls = (texts, width) => find(rows(texts), width).filter((x) => x.kind === "url").map((x) => x.text);
const paths = (list, width) => find(list, width).filter((x) => x.kind === "path");

const long = `https://login.example.com/auth?client_id=12345.apps.example.com&redirect_uri=http%3A%2F%2Flocalhost%3A9999%2F&scope=${"https%3A%2F%2Fwww.example.com%2Fauth%2Falpha.email+".repeat(6)}&state=EXAMPLE`;

test("joins a link broken over several rows, and finds nothing else in it", () => {
  const broken = long.match(/.{1,138}/g).map((part) => `  ${part}`);
  assert.ok(broken.length > 2);
  assert.deepEqual(find(rows(["Open:", "", ...broken, "", "Done"]), 140).map((x) => x.text), [long]);
});

test("leaves punctuation after a link out", () => {
  assert.deepEqual(urls(["see https://x.se/a, ok", "more"], 80), ["https://x.se/a"]);
});

test("keeps brackets that were opened in the link", () => {
  assert.deepEqual(urls(["(https://x.se/a_(b))."], 80), ["https://x.se/a_(b)"]);
});

test("keeps list items that fill the row apart", () => {
  assert.deepEqual(urls(["- https://x.se/aaaa", "- https://x.se/bbbb"], 19), ["https://x.se/aaaa", "https://x.se/bbbb"]);
});

test("offers both links when text follows the last part", () => {
  assert.deepEqual(urls(["https://x.se/aaaa", "bbb and more"], 17), ["https://x.se/aaaabbb", "https://x.se/aaaa"]);
});

test("finds links with any scheme", () => {
  assert.deepEqual(urls(["chrome://inspect/#remote-debugging (vscode://file/tmp/x), postgres://localhost/db."], 100), [
    "chrome://inspect/#remote-debugging",
    "vscode://file/tmp/x",
    "postgres://localhost/db",
  ]);
});

test("takes no link from text without a scheme", () => {
  assert.deepEqual(urls(["Done: yes, a:b //comment"], 80), []);
});

test("finds a path with a line number", () => {
  assert.deepEqual(paths(rows(["see app/models/horse.rb:12, ok"]), 80).map((x) => x.text), ["app/models/horse.rb:12"]);
});

test("joins a path broken by the program", () => {
  const [first] = paths(rows(["  open /home/me/Work/dot", "  files/bin/foot-path now"]), 24);
  assert.equal(first.candidates[0], "/home/me/Work/dotfiles/bin/foot-path");
});

test("joins a path wrapped by the terminal", () => {
  const found = paths([{ text: "/home/me/Wo", wrapped: true }, { text: "rk/dotfiles", wrapped: false }], 11);
  assert.deepEqual(found.map((x) => x.text), ["/home/me/Work/dotfiles"]);
});

test("offers names with spaces", () => {
  const found = paths(rows(['Saved "My report 2026.pdf" in the folder.']), 80);
  assert.ok(found.some((x) => x.spaced.includes("My report 2026.pdf")));
});

test("resolves against the folder and the home folder", () => {
  assert.equal(resolve("../../tmp/x:12", "/a/b/c", "/h"), "/a/tmp/x");
  assert.equal(resolve("~/x", "/a", "/h"), "/h/x");
});

test("uses two letters when one is not enough", () => {
  assert.equal(labels(14).at(-1), "h");
  assert.deepEqual(labels(15).slice(0, 2), ["ss", "sa"]);
});
