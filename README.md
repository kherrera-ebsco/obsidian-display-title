# Display Title

An [Obsidian](https://obsidian.md) plugin that shows a frontmatter value instead of the filename. It works in tabs, the window title, the file explorer, backlinks, canvas cards, the graph view (global and local) and the `[[` link suggestions. Desktop only.

- Properties are tried in order; the first one with a value wins. Arrays use their first non-empty item. Links show their display text. With no value, the normal filename shows.
- Settings: an ordered property list (default `title`) and an on/off toggle per location.
- Display only: the plugin never writes to or renames your notes.

## Install

No build tools are needed.

1. Download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/kherrera-ebsco/obsidian-display-title/releases/latest).
2. Put them in `<your vault>/.obsidian/plugins/display-title/` (create the folder).
3. In Obsidian, open **Settings → Community plugins**. If Restricted mode is on, turn it off. Then reload the list and enable **Display Title**.

Or install with [BRAT](https://github.com/TfTHacker/obsidian42-brat): add `kherrera-ebsco/obsidian-display-title`. BRAT can also install a `-dev` pre-release of a branch under test; see [CONTRIBUTING.md](CONTRIBUTING.md).

## Settings

Open **Settings → Display Title**. Drag the grip to reorder properties, click a name to rename it, and toggle each location on or off.

## Known limitations

The plugin uses undocumented Obsidian internals (verified against Obsidian 1.15.1). An Obsidian update can silently stop one location from working; the others keep working.

- The explorer sorts by filename, not by displayed title.
- The tab-list dropdown keeps filenames: fixing it would mean patching the view, which feeds Obsidian's rename inputs (see `src/adapters/tabs.ts`).
- A malformed `data.json` loads the built-in defaults (`title` only) and the next settings save overwrites it; Obsidian does not report the parse error to the plugin.
- Backlink and canvas rows are matched to notes by their filename text (`getFirstLinkpathDest`), so duplicate basenames in different folders may resolve to the wrong note.
- Backlink and canvas rewriting only covers the main window, not popout windows.
- Graph labels are redrawn on title changes only; node positions and sorting are unaffected.
- Link suggestions (`[[`): notes with a display title are searched by title only (not filename); the second line shows the folder and filename. Choosing a titled note inserts `[[filename|Title]]` (the link target stays the real filename; `#`/`^` and titles containing `[`, `]` or `|` insert the plain link). The same applies to the popup when typing `[[` in a property value; the canvas card picker is unchanged. After typing `|` (`[[note|`) the popup also offers the note's display title, first, alongside its aliases, even when it has none.
- Other places that show a note name (search results, hover previews) are not changed.

## Development

```sh
npm ci          # see docs/dependencies.md for the dependency age/CVE rules
npm test
npm run build   # writes dist/main.js, dist/manifest.json, dist/styles.css
```

To try a build, symlink `dist/` to `<vault>/.obsidian/plugins/display-title` and reload Obsidian. Contributions follow the branch and release flow in [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
