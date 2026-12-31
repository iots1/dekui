# Add a page

```sh
pnpm gen page housekeeping-bc/housekeepers --title "Housekeepers" --title-th "แม่บ้าน"
```

`--app <name>` picks the app when there is more than one. `pnpm gen page rooms/minibar` puts a
second page into the `rooms` module. `--record <name>` names one row when it is not the singular of
the page. `--blank` makes only the view and the presenter, for a page that shows data the application
already has. `--dry-run` shows what would be written.

A module stands in the folder of its bounded context, so the first page of a new module names it:
`<context>-bc/<module>`. That first page is `view/index.view.ts`; a later one is `view/<page>.view.ts`.

You get, in `src/modules/housekeeping-bc/housekeepers/`:

| File | Holds |
|---|---|
| `domain/housekeeper.model.ts` | the fields and the search rule |
| `api/housekeeper.service.ts` | requests to `/housekeepers` |
| `domain/interfaces/`, `view/interfaces/` | the shapes of the record and of the view |
| `domain/constants/routes.constants.ts` | the name each page of the module opens by |
| `domain/constants/permissions.constants.ts` | who may open each page: `page:view_<page>` |
| `api/constants/`, `view/constants/` | the path of the API, the fields of the form |
| `view/index.view.ts` | search box and table |
| `view/components/housekeeper-dialog.component.ts` | the add and edit form |
| `presenter/housekeepers.presenter.ts` | what happens, and the page's keys |
| `housekeepers.module.ts` | the wiring |
| `housekeepers.text.ts` | the words, with their Thai |

The first page of a context also makes the context a workspace, with a `package.json` and `tests/` of its own. Run
`pnpm install` after it.

The first page of an application also writes `src/shared/`: the keys, the delete question, the load
error and the search box that list pages share.

You also get its table in `src/modules/housekeeping-bc/mock/index.ts`, `data/housekeepers.json` and
`src/modules/housekeeping-bc/tests/housekeepers.test.ts`. The page already works: `Alt+A`
adds, `Enter` edits the highlighted row, `Alt+D` deletes, `Alt+R` sorts.

The route and its command name `page:view_<page>`. It counts only for a user whose session lists
`permissions`, and then the server has to grant it. Adding, editing and deleting name nothing: give
them the server's permissions when some users may not ([guide](../guide.md#who-may-do-what)).

`demo-hotel` has sessions, so a new page is closed to every demo user until its permission is in
`data/sessions.json`: add it to the `ADMIN` row, which a test asks for, and to each role that may open
the page. Reload, and the new lists are read.

Its mock table is closed too, and the generator does not open it: name what each request needs in the
table's `permissions`, or the page says "You have no permission to do this". Reading is the page's
permission; adding, changing and deleting are the server's, added to `permissions.constants.ts` and to
the same rows of `data/sessions.json`.

```ts
permissions: {
    read: HOUSEKEEPERS_PERMISSIONS.list,
    create: HOUSEKEEPERS_PERMISSIONS.create,
    update: HOUSEKEEPERS_PERMISSIONS.update,
    delete: HOUSEKEEPERS_PERMISSIONS.delete,
},
```

See [what the mock refuses](../guide.md#what-the-mock-refuses).
