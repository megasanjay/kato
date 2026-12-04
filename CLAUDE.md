# Kato

## Comments

Comments explain what the code can't: why it's written this way, what it guards against, or what would break if it changed. If a comment only repeats the code or the file name, delete it.

- **File header**: one `//` comment at the top (inside `<script setup>` in a `.vue` file), only when the file has context its name doesn't give, such as a constraint, a non-obvious behaviour or how it fits with another file. Skip it otherwise. "Login page with a sign-in form" adds nothing.
- **`/** */`** only on exported things other files use (functions, constants, types, type fields, a composable's returned members), so the text shows on hover. Keep it to one line when you can.
- **`//`** for everything else: local helpers, constants, and notes inside function bodies. Put it on the line above, or at the end of the line for a short note.
- **Sections** in long files: `// ---- Name ----` in scripts and `<!-- Name -->` in templates. Leave out a template label when the block's own heading or modal title already says it.
- **No commented-out code.** Git keeps the history.
- Write full sentences ending in a full stop, and keep them short. Use `e.g.` for examples, and name settings the way the UI does (Settings > Wallpaper).
