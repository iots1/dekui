# dekui

Keyboard-first desktop UI kit for the web. Fork it and vibe code your app.

Windows, workspaces, a dock, a command palette, data grids and forms, all usable without a mouse.
Thai and English, with a mock backend that answers like a JSON:API server.
Plain HTML, SCSS and TypeScript: no framework, no runtime dependency, no bundler. Storybook, a tool
for working on the kit, brings its own.

**Demo:** <https://iots1.github.io/dekui/> — a small hotel front desk with made-up data, kept in
your browser.

**Storybook:** <https://iots1.github.io/dekui/storybook/> — the widgets one by one.

## Start

Needs Node 22.18 or later and pnpm 12.

```sh
pnpm install
pnpm dev        # the demo on http://localhost:5180, Storybook on http://localhost:6006
```

| Key | Does |
|---|---|
| `F1` | every shortcut that works here |
| `Ctrl/⌘+K` | command palette |
| `Alt+O` | window menu: maximise, snap, move, resize, workspaces |

## Make it yours

Open the repository in your AI coding tool and ask for what you need, such as *"add a housekeeper
list page"*. [AGENTS.md](AGENTS.md) tells it how, and `pnpm check` and `pnpm test` tell you whether
it did.

By hand:

```sh
pnpm gen page housekeepers --title "Housekeepers" --title-th "แม่บ้าน"
pnpm gen app my-app                                 # an empty application
```

The demo in `apps/demo-hotel` is only an example. Delete the folder when you no longer need it,
after `pnpm gen app`, and change `APP` in `.github/workflows/ci.yml`.

## Layout

| Folder | Holds |
|---|---|
| `apps/demo-hotel` | guests, reservations, check-in and a room plan |
| `apps/storybook` | the widgets one by one, in every theme and both languages |
| `packages/desktop-shell` | windows, keymap, command palette, widgets |
| `packages/ui-framework` | CSS framework, themes as JSON, theme switching |
| `packages/tooling` | check, dev server, static build, generator |
| `docs` | [developer guide](docs/guide.md), recipes and the [hotel schema](docs/design/hotel-schema.md) |

## Commands

`pnpm dev`, `pnpm storybook`, `pnpm build`, `pnpm preview`, `pnpm check`, `pnpm test`, `pnpm lint`,
`pnpm format`, `pnpm gen --help`. A commit is refused while `pnpm check` or `pnpm test` fails.

## License

[MIT](LICENSE). The bundled icons are [Tabler Icons](https://tabler.io/icons) (MIT) and the font
is Sarabun (SIL Open Font License); their licences are beside them in `packages/ui-framework/assets`.
