# Add a field

To give a housekeeper a `phone`:

1. `domain/models/housekeeper.model.ts`: add `phone: string` to `IHousekeeper`, and `phone: isText` to
   `isHousekeeper`, which checks what the server answers; it does not compile without. The draft and the DTO are made
   from the model, so they have it already. Add it to `IHousekeeperForm` (`domain/interfaces/housekeeper-form.interface.ts`),
   and set it in `toHousekeeperDraft` and `toHousekeeperForm` (`domain/usecases/housekeeper-form.usecase.ts`). If people will
   search it, add `'phone'` to `infrastructure/constants/housekeepers-searched-columns.constants.ts`.
2. `view/index.view.ts`: add a column.
   `{ title: t('Phone'), render: (row): string => row.phone }`
   To sort by it, the server sorts: `sort: { value: (row): string => row.phone, fields: ['phone'] }`.
3. `view/constants/housekeeper-form.constants.ts`: add it to the fields of the form, which the dialog
   opens. The order in the list is the `Tab` order, and `span` is out of 12.
   `{ name: 'phone', label: t('Phone'), maxLength: 30, span: 6 }`
4. `housekeepers.text.ts`: add `Phone: 'โทรศัพท์'`.
5. `mock/index.ts` of the context: add `'phone'` to the table's `columns` (and to `required` if it must be filled).
   Where the table has `withheld`, decide whether the field belongs in its `columns` too
   ([what the mock leaves out](../guide.md#what-the-mock-leaves-out)).
6. `data/housekeepers.json` and the test: add the value.
7. Raise `MOCK_DATA_VERSION` in the application's `src/constants/mock.constants.ts` when the guard requires the new field, or a
   field changed its type: the rows a browser already holds would not pass. They are removed and seeded again.

A field in two languages is two columns, `title_th` and `title_en`, that arrive as
`title: { th, en }`. The model has the one field, the DTO in `infrastructure/dto/` the two columns, and the mapper turns
one into the other. The sample field `name` shows how.

A misspelt field name in the form does not compile.

Field types: `text` (default), `textarea`, `digits`, `number`, `date`, `time`, `checkbox`,
`select` (short fixed list), `combobox` (long or dependent list) and `lookup` (asks as you type; with
`isPickOnly` it holds the `id` of the row picked, and `picked` is the row a saved value stands for).
The `search` of a `lookup` is handed a `signal` second, which gives the search up at the next letter:
a presenter passes it to `readLookup` of `shared/presenter/lookup-read.util.ts` and to its request.
