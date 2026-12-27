# Hints

Press one key and every path and link on the focused terminal's screen is listed, each with a letter. Type the letter to open it. With Shift the folder opens, with Ctrl it is copied.

![Hints](preview.png)

To install the finished mod instead of building it, see [Install](https://github.com/jnstq/herdr-hints#install).

## What you see

A popup at the top of the window, 820px wide and at most 80% of its height, 40px from the top edge, on the theme's `popover` color with 14px padding.

- **Header:** "Open…" at 15px semibold on the left. On the right, at 11px in `dim`: "letter: open", "shift: folder", "ctrl: copy", "esc".
- **List:** 30px rows with 7px corners, scrolling after 560px. Each has a 30×20px badge in `accent` with the letter at 12px semibold, the path or link on one line (cut when too long, the home folder as `~`), and its kind at 11px in `dim`: `file`, `folder`, `link` or `missing`.
- The selected row and the hovered one have the `hover` color. Missing paths are in `dim`.
- **Empty:** "Reading the screen…" while it loads, "No paths or links on screen" when there are none, or the error.

## How it behaves

- The newest hit, the one lowest on the screen, comes first. Missing paths come last.
- Up to 14 hits get one letter, in the order `sadfjklewcmpgh`. More get two; after the first, rows that don't match fade to 30%.
- Letter opens, Shift+letter opens the containing folder, Ctrl+letter copies. Up, Down and Enter work with the same modifiers. A click opens.
- Backspace takes back a letter. Esc clears a typed letter, or closes.
- The last pick in each terminal is selected when the list opens again, until Herdr restarts.
- A link whose scheme has no program (`chrome://`) is copied, with a notice.
- In a scrolled terminal it reads the rows that are shown.
- On another machine, files can only be copied. Links open locally.
- Agent statuses are not shown.

## Built from

- `mods/hints/mod.json`: a `popup` overlay with `"place": "none"` and a palette entry, "Open path or link on screen".
- `mods/hints/find.js`: pure functions that find paths and links in rows, resolve paths and make the letters. Runs under node; tests in `test/`.
- `mods/hints/main.js`: the view. Uses `terminalRows`, `focused`, `panes`, `spaces`, `terminals`, `exec`, `home`, `notify`, `closeOverlay`, `props`, `theme` and `checking` from `herdr`.
- `keys.json`: `alt-s` runs `mod.open:hints`.
- Programs: `sh`, `setsid`, `xdg-open`, `xdg-mime`, `wl-copy`.

## Watch out

- Programs such as coding agents break long links themselves, so the rows aren't marked as wrapped. Join them when a row is full to within 2 cells, and stop at a list marker or a new scheme.
- When text follows the last part of a joined link, it may not belong to it. Offer both.
- A name with spaces can't be told from the text around it. Try the runs of words around the match, longest first, and keep one that exists.
- Check that paths exist in batches of 500, with the paths as arguments and never inside the script.
- `wl-copy` stays running and holds its output open: send that to `/dev/null` or `exec` waits for it.
- Herdr gives no position for text on screen, so letters can't be drawn on top of it.
- Limits: 128 rows read, 196 hits listed.
- Assumes Linux with Wayland.

## Done when

- `npm test` passes and `herdr-app check mods/hints` passes.
- A path and a link printed in a terminal are both listed after `Alt+S`.
- A link broken over three rows is listed once, whole.
- A printed path that doesn't exist is listed last, in grey.
