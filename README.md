# Display Title

Private Obsidian plugin (not for distribution). Shows a frontmatter value instead of the filename in tabs, the window title, the file explorer, backlinks, canvas cards, the graph view (global and local) and the `[[` link suggestions.

- Properties are tried in order; the first with a value wins. Arrays use their first non-empty item. Links show their display text. No value: the normal filename shows.
- Settings: ordered property list (built-in default is `title`) and an on/off toggle per location.
- Display only: never writes to or renames notes.

## Develop

```sh
npm install   # see docs/dependencies.md for the dependency age/CVE rules
npm test
npm run build
scripts/install.sh [vault]   # builds, symlinks dist/ into the vault, enables the plugin, seeds data.json
                             # (quit Obsidian first if the plugin is not yet enabled; the script refuses otherwise)
```

## Known limitations

Built against Obsidian 1.15.1 using undocumented internals (see `docs/superpowers/specs`). An Obsidian update can silently stop a location from working; the others keep working.

- The explorer sorts by filename, not by displayed title.
- The tab-list dropdown keeps filenames: fixing it would mean patching the view, which feeds Obsidian's rename inputs (see `src/adapters/tabs.ts`).
- A malformed `data.json` loads the built-in defaults (`title` only) and the next settings save overwrites it; Obsidian does not report the parse error to the plugin.
- Backlink and canvas rows are matched to notes by their filename text (`getFirstLinkpathDest`), so duplicate basenames in different folders may resolve to the wrong note.
- Backlink and canvas rewriting only covers the main window, not popout windows.
- Graph labels are redrawn on title changes only; node positions and sorting are unaffected.
- Link suggestions (`[[`): notes with a display title are searched by title only (not filename); the second line shows the folder and filename. Choosing a titled note inserts `[[filename|Title]]` (the link target stays the real filename; `#`/`^` and titles containing `[`, `]` or `|` insert the plain link). The same applies to the popup when typing `[[` in a property value; the canvas card picker is unchanged. After typing `|` (`[[note|`) the popup also offers the note's display title, first, alongside its aliases, even when it has none.
- Other places that show a note name (search results, hover previews) are not changed.
