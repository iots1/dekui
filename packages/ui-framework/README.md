# The CSS framework

Desktop-style components (menu bar, floating windows and workspaces, dock and desktop icons, forms, tables,
dialogs) for keyboard-first web applications. No JavaScript is required to style a page, and
nothing here knows about any application.

## Use

```html
<link rel="stylesheet" href="dist/themes/default-theme.css">
<link rel="stylesheet" href="dist/framework.css">
```

For another theme add its file and set `<html data-theme="dark-theme">`.
Build with `pnpm build`.

In a workspace or from npm the same things have names: `@dekui/ui-framework/framework.css`,
`/themes/<file>.json`, `/theme` (switches themes from JavaScript), and for Sass
`@use 'pkg:@dekui/ui-framework'` with `sass --pkg-importer=node`.

## Layers

| Folder | Holds |
|---|---|
| `themes/*.json` | every colour, size, space and font: the only place for values |
| `styles/` | components that read those variables |
| the application's own styles | what only one application needs |

A component never states a colour (a test checks it) and takes spacing from `--space-*`,
type from `--text-*` and widths from `--size-*`.
What more than two rules write is a token, or a variable or mixin of `_mixins.scss`, which an
application takes with `@use 'pkg:@dekui/ui-framework/mixins'` (`pnpm check` reports a repeat). The one compile-time setting is the narrow
breakpoint: `@use 'pkg:@dekui/ui-framework' with ($breakpoint: 48rem);`. `.window__body` is a size container,
so layouts respond to their window with `@container`, not to the screen.

## Components

| File | Classes |
|---|---|
| `_base` | reset, focus ring, pointer cursor, `.num`, `.sr-only` |
| `_shell` | `.shell`, `.menubar`, `.spaces`, `.windows`, `.window`, `.page`, `.statusbar` |
| `_controls` | `.btn`, `.btn--primary`, `.btn--accent`, `.select`, text inputs, `kbd` |
| `_form` | `.form`, `.form__section`, `.form__grid`, `.field[data-span]` |
| `_listbox` | `.listbox`, `.listbox--popup`, `.combobox` |
| `_overlay` | `.dialog`, `.menu`, `.keys` |
| `_feedback` | `.toast`, `.notice`, `.badge`, `.alert`, `.tag`, `.empty`, `.skeleton` |
| `_data` | `.grid`, `.data-grid`, `.pager`, `.toolbar`, `.records`, `.stats`, `.preview` |
| `_navigation` | `.segmented`, `.steps` |
| `_layout` | `.panel`, `.list-page`, `.record` (header and side navigation), `.banner`, `.login` |
| `_desktop` | `.space`, `.desktop`, `.icons`, `.icon`, `.tile__mark`, `.dock` |

States use attributes where HTML has them: `aria-selected`, `aria-current`, `aria-pressed`,
`aria-disabled`, and `aria-sort` on a `.grid` header whose cell holds a button.

## Licence

MIT, as the rest of the repository. Bundled assets keep their own licences: the icons are
[Tabler Icons](https://tabler.io/icons) (MIT, `assets/icons.LICENSE`) and the font is Sarabun
(SIL Open Font License, `assets/fonts/LICENSE`).
