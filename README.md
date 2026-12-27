# Hints for Herdr

Open the paths and links on your terminal's screen without the mouse. Press `Alt+S`, then a letter.

![Hints](preview.png)

A mod for the [Herdr](https://herdr.dev) desktop app on Linux, inspired by the URL mode in the foot terminal.

## Keys

| Key | Does |
|---|---|
| letter | opens the file, folder or link |
| `Shift` + letter | opens the folder the file is in |
| `Ctrl` + letter | copies the path or link |
| arrows, `Enter` | picks from the list instead |
| `Backspace` | takes back the first of two letters |
| `Esc` | closes |

## What it finds

- Absolute, relative and `~` paths, with or without a line number, and names with spaces.
- Links with any scheme. One that no program opens, such as `chrome://`, is copied instead.
- Paths and links broken over several rows, by the terminal or by the program that printed them.

Paths that don't exist come last, in grey, and can only be copied.

## Install

You need `xdg-open`, `xdg-mime`, `setsid` and `wl-copy` (from `wl-clipboard`, so Wayland).

```sh
git clone https://github.com/jnstq/herdr-hints
cp -r herdr-hints/mods/hints ~/.config/herdr-app/mods/
herdr-app check ~/.config/herdr-app/mods/hints
```

Then add the key to `"global"` in `~/.config/herdr-app/keys.json`:

```json
"alt-s": "mod.open:hints"
```

## What it runs

The mod makes no network requests of its own. It runs `sh` to see which paths exist, `xdg-open` to open and `wl-copy` to copy. In a terminal on another machine the paths are checked there, over Herdr's own connection.

## Limits

- Files on another machine can only be copied as paths, not opened. Links open on your own computer.
- It reads at most 128 rows and lists at most 196 hits.
- Letters are shown in a list, not on top of the text: Herdr doesn't tell mods where text is on screen.

## Tests

```sh
npm test
```

## License

MIT
