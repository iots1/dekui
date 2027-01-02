# dekui

Keyboard-first desktop UI kit for the web. Fork it and vibe code your app.

Windows, workspaces, a dock, a command palette, data grids and forms, all usable without a mouse.
Thai and English, with a mock backend that answers like a JSON:API server.
Plain HTML, SCSS and TypeScript: no framework, no runtime dependency, no bundler. Storybook, a tool
for working on the kit, brings its own.

**Demo:** <https://iots1.github.io/dekui/> — a small hotel front desk with a calendar, a room
timeline and made-up data, kept in your browser. "Sign in as…" in the user menu (`Alt+0`) shows what
each role is offered.

**Storybook:** <https://iots1.github.io/dekui/storybook/> — the widgets one by one.

**Developer guideline:** <https://iots1.github.io/dekui/docs/developer-guideline.html> — for
newcomers, one topic at a time: the parts of a page with real code, exercises, common errors and how to
scale up, in Thai and English.

## Start

Needs Node 22.18 or later and pnpm 12.

```sh
pnpm install    # installs, and turns on the git hooks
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
it did. To do it by hand, use the [generator](#generator-cli).

## Commands

Run these at the root. [Turborepo](https://turborepo.com) runs each one in every workspace that has
it, builds the packages a workspace depends on first, and caches what has not changed.

| Command | Does |
|---|---|
| `pnpm dev` | every dev server and watcher: the demo, Storybook and the packages; a save is checked in its own workspace |
| `pnpm storybook` | Storybook and the packages it uses |
| `pnpm build` | checks, then builds `dist/` of every workspace |
| `pnpm preview` | serves the built demo on <http://localhost:5180>; run `pnpm build` first |
| `pnpm check` | types, lint, style order, format, file names, where interfaces, types and constants stand, repeated style values; changes nothing |
| `pnpm typecheck` | types only |
| `pnpm test` | the tests |
| `pnpm smoke` | builds the demo, then does a few of its tasks by keyboard in a real browser ([install it once](docs/guide.md#browser-flows)) |
| `pnpm lint` | ESLint, **rewriting files** to fix what it can |
| `pnpm format` | Prettier, then Stylelint for the order of style declarations, **rewriting files** |
| `pnpm gen` | the [generator](#generator-cli) |

### One workspace

The names are `demo-hotel`, `@dekui/storybook`, `@dekui/desktop-shell`, `@dekui/ui-framework` and
`@dekui/tooling`. Each bounded context of the application is one too, such as `@demo-hotel/guest-bc`, so a change is
checked and tested only where it reaches. The `...` after a name takes the packages it depends on along; before
a name, those that depend on it.

```sh
pnpm turbo run dev --filter=demo-hotel...           # the demo without Storybook
pnpm turbo run test --filter=@dekui/desktop-shell   # one package's tests
pnpm turbo run test --filter=...@demo-hotel/guest-bc  # a context, and all that use it
pnpm turbo run build --force                        # ignore the cache
PORT=5181 pnpm dev                                  # another port for the application
```

## Generator CLI

```sh
pnpm gen <what> <name> [options]
```

| What | Makes |
|---|---|
| `app <name>` | a new, empty application in `apps/<name>` |
| `page <module>[/<page>]` | a working list page with add and edit, its repository, sample data and test, wired in; a new module is `<context>-bc/<module>` |
| `component <module>/<name>` | a part of a module's screen, in `view/components/` |

| Option | Means |
|---|---|
| `--app <name>` | the application, when there is more than one |
| `--title <text>` | the title on screen; from the name if left out |
| `--title-th <text>` | the title in Thai; the English one if left out |
| `--record <name>` | one row of the page, when it is not the singular of its name |
| `--blank` | a page without a table of its own: only its view and presenter |
| `--dry-run` | show what would be written, and write nothing |
| `--help` | the help text |

```sh
pnpm gen page housekeeping-bc/housekeepers --title "Housekeepers" --title-th "แม่บ้าน"
pnpm gen page housekeepers/staff --record staff-member   # a page inside a module
pnpm gen component guests/guest-card
pnpm gen app front-desk                                  # then: pnpm install
```

See [add a page](docs/recipes/add-a-page.md) for what a generated page holds.

The demo in `apps/demo-hotel` is only an example. Once you have an application of your own, delete
the folder, and point `APP` in `.github/workflows/ci.yml` and the `preview` script in
`package.json` at yours. The [browser flows](docs/guide.md#browser-flows) are the demo's: write yours
before you delete it, or remove their two steps from `ci.yml` and `smoke` from `package.json`.

## Project structure

A pnpm workspace run by Turborepo.

```text
dekui/
├── apps/
│   ├── demo-hotel/             the example application
│   │   ├── src/
│   │   │   ├── main.entry.ts       starts the desktop
│   │   │   ├── registry.config.ts  the list of modules
│   │   │   ├── modules/            a workspace for each bounded context: its modules, mock tables and tests
│   │   │   ├── operations/         facades: work that needs two contexts
│   │   │   └── shared/             what more than two places use
│   │   ├── mock/               the pretend backend: the tables of every context together
│   │   ├── data/               its sample rows
│   │   ├── styles/             styles only this application needs
│   │   └── tests/              what needs the whole application: its architecture, its registry, and
│   │                           in smoke/ the flows in a browser
│   └── storybook/              the widgets one by one, in every theme and both languages
│       ├── .storybook/             configuration
│       └── src/                    the stories: framework/ and widgets/
├── packages/
│   ├── desktop-shell/          windows, keymap, command palette, widgets, list pages, mock server
│   ├── ui-framework/           SCSS framework, themes as JSON, icons, fonts
│   └── tooling/                check, dev server, static build, generator
├── docs/                       developer guide, recipes, hotel schema
├── .github/workflows/ci.yml    circular dependencies, check, test, build, browser flows, GitHub Pages
├── .githooks/                  pre-commit refuses a commit that fails one of them; post-merge builds the packages
├── AGENTS.md                   the rules for AI coding tools
├── turbo.json                  what each task needs and produces
├── pnpm-workspace.yaml         the workspaces and shared versions
└── tsconfig.base.json          compiler settings every workspace extends
```

A module of an application has four layers (MVP with a passive view) and one manifest:

```text
modules/<context>-bc/<module>/
├── domain/              records in models/, rules in usecases/; no DOM, no storage
├── infrastructure/      the only code that asks the server: repositories/, dto/, mappers
├── view/                builds DOM from what it is given: index.view.ts, other pages, components/
├── presenter/           the page: asks infrastructure and domain, hands results to a view
├── <module>.module.ts   services, routes, commands and dock entries
└── <module>.text.ts     its words, with their Thai
```

Applications use the packages; a package never imports from an application.

## Documents

- [Developer guideline](docs/developer-guideline.html): for people, one topic at a time, with examples and exercises; open it in a browser
- [Developer guide](docs/guide.md): how the parts fit, data, themes and publishing
- [Code of conduct](CODE_OF_CONDUCT.md): how to take part, and the rules and skills of the project
- [Keyboard](docs/keyboard.md)
- Recipes: [add a page](docs/recipes/add-a-page.md), [a field](docs/recipes/add-a-field.md),
  [a use case that writes more than once](docs/recipes/add-a-use-case.md),
  [a shortcut](docs/recipes/add-a-shortcut.md), [a theme](docs/recipes/add-a-theme.md)
- [Hotel schema](docs/design/hotel-schema.md): the designed database, not built yet

## Security

Report a vulnerability in private: [SECURITY.md](SECURITY.md) says how.

## License

[MIT](LICENSE). The bundled icons are [Tabler Icons](https://tabler.io/icons) (MIT) and the font
is Sarabun (SIL Open Font License); their licences are beside them in `packages/ui-framework/assets`.
