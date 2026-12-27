# Hints for Herdr

Open the paths and links on your terminal's screen without the mouse. Press `Alt+S`, then a letter.

![Hints](preview.png)

A mod for the [Herdr](https://herdr.dev) desktop app on Linux, inspired by the URL mode in the foot terminal.

## Install

**With your agent.** Ask the coding agent you run in Herdr:

> Install the Herdr mod from https://github.com/jnstq/herdr-hints

**By hand.**

1. Copy the mod to Herdr's folder:

   ```sh
   git clone https://github.com/jnstq/herdr-hints
   mkdir -p ~/.config/herdr-app/mods
   cp -r herdr-hints/mods/hints ~/.config/herdr-app/mods/
   ```

2. Add the key to the `"global"` section of `~/.config/herdr-app/keys.json`, next to the keys already there:

   ```json
   "alt-s": "mod.open:hints",
   ```

3. Check that the mod loads:

   ```sh
   herdr-app check ~/.config/herdr-app/mods/hints
   ```

Herdr picks it up without a restart. Press `Alt+S` in a terminal that shows a path or a link.

**Needs** Linux with Wayland, `wl-copy` (package `wl-clipboard`), and `xdg-open` and `xdg-mime` (package `xdg-utils`).

**To remove it,** delete `~/.config/herdr-app/mods/hints` and the line in `keys.json`.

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
