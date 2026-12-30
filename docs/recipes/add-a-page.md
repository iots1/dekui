# Add a page

```sh
pnpm gen page housekeeping-bc/housekeepers --title "Housekeepers" --title-th "แม่บ้าน"
```

`--app <name>` picks the app when there is more than one. `pnpm gen page rooms/minibar` puts a
second page into the `rooms` module. `--record <name>` names one row when it is not the singular of
the page. `--blank` makes only the view and the presenter, for a page that shows data the application
already has. `--dry-run` shows what would be written.

A module stands in the folder of its bounded context, so the first page of a new module names it:
`<context>-bc/<module>`.

You get, in `src/modules/housekeeping-bc/housekeepers/`:

| File | Holds |
|---|---|
| `domain/housekeeper.model.ts` | the fields and the search rule |
| `api/housekeeper.service.ts` | requests to `/housekeepers` |
| `view/housekeepers.view.ts` | search box and table |
| `view/housekeeper-dialog.component.ts` | the add and edit form |
| `presenter/housekeepers.presenter.ts` | what happens, and the page's keys |
| `housekeepers.module.ts` | the wiring |
| `housekeepers.text.ts` | the words, with their Thai |

plus its table in `mock/index.ts`, `data/housekeepers.json` and `tests/housekeepers.test.ts`. The page already works: `Alt+A`
adds, `Enter` edits the highlighted row, `Alt+D` deletes, `Alt+R` sorts.
