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
| `domain/housekeeper.model.ts` | the fields and the check of what the server answers |
| `api/housekeeper.service.ts` | requests to `/housekeepers`, the list one page at a time |
| `domain/interfaces/`, `view/interfaces/` | the shapes of the record and of the view |
| `domain/constants/routes.constants.ts` | the name each page of the module opens by |
| `domain/constants/permissions.constants.ts` | who may open each page, and add, change and delete |
| `api/constants/`, `view/constants/` | the path of the API and the searched columns, the fields of the form |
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

The server searches, sorts and pages the list, so it is never read whole. A column that is to be
searched goes into `api/constants/housekeepers-searched-columns.constants.ts`; one that is to be sorted
names its columns in `sort.fields`.

The page names four permissions: `page:view_housekeepers` for the route and its command, and
`housekeeper:create`, `housekeeper:update` and `housekeeper:delete` for its keys, its button and the
edit dialog. A second page of the module has its own, such as `createRound`. They count only for a user
whose session lists `permissions`, and then the server has to grant them; use the names your server has
([guide](../guide.md#who-may-do-what)). The mock table names the same four:

```ts
permissions: {
    read: HOUSEKEEPERS_PERMISSIONS.list,
    create: HOUSEKEEPERS_PERMISSIONS.create,
    update: HOUSEKEEPERS_PERMISSIONS.update,
    delete: HOUSEKEEPERS_PERMISSIONS.delete,
},
```

`demo-hotel` has sessions, so a new page is closed to every demo user until its permissions are in
`data/sessions.json`: add all four to the `ADMIN` row, which a test asks for, and to each role that may
use the page. Reload, and the new lists are read. See [what the mock refuses](../guide.md#what-the-mock-refuses).

The demo also writes down what each role opens, reads and writes, in `tests/permissions.test.ts` and
`tests/mock-access.test.ts`. They fail for a new page until you have added it there.
