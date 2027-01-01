# The domain answers in codes, and a page asks for what it shows

## A use case returns no words

A sentence in `domain/` ties a rule to a language, and its test to a wording.

- A refusal is an `UPPER_SNAKE_CASE` code, with the data its sentence needs: `ROOM_NOT_READY` and the number of the
  room. The codes of a use case are a union in `domain/types/`.
- The presenter turns the code into words with `t()`, by a `switch` or a `Record` over the whole union: a new code
  without words then fails `pnpm check`. No `default` that hides it.
- A test asserts the code. `/taken/` passes for any sentence with that word in it, and breaks when the text is improved.
- The labels of a closed set, a `Record<RoomStatus, string>`, are a table for the screen and not an answer: they are not
  meant here.

## Ask for what the page shows

`findAll()` fetches every row, in as many requests as that takes. Ask first whether the table grows with time.

| The table | Such as | Read it |
|---|---|---|
| is bounded by the house | rooms, room types, calendars | `findAll()` is fine |
| grows with time | reservations, guests, contracts, events | never whole: see below |

| The page needs | The repository asks for |
|---|---|
| a calendar, a board, today's numbers | a `filter` on dates or status |
| the guest of each row shown | those ids in one request; not all guests, and not one request a row |
| whether a room is free | the stays of that room |
| a person to pick in a form | a `lookup` field, which asks as you type |
| a grid to turn the pages of | `page`, `limit`, `sort`, and the search done by the server |

- The repository has a method named for the question, such as `findArrivals(day)`. A presenter builds no `filter`.
- A filter is `field||$operator||value`: ``filter: [`id||$in||${ids.join(',')}`]``. The mock knows `$eq`, `$gte`, `$lt`, `$in`
  and more: `packages/desktop-shell/src/mock/query.util.ts`.
- `findPage` of `ApiClient` answers one page with its total; the data grid takes it as `meta`, with `onPage` and
  `onSort`.
- Dashboards and searches in a `*.module.ts` run for every user at every start or keystroke. They count most.
- No page reads such a table whole; what still grows with one and has no limit is `findHolding`, `findOfGuest`,
  `findNumberedIn`, `findMatching` and the series of `findBetween` and `findUpcoming`, which is not a pattern to copy.

## One service, one instance

What `ctx.services` holds is a repository or a facade. Each is built once, in the manifest of its module. A facade in `src/operations/` is given the ones that are built; a
`new RoomRepository(…)` there makes a second one, and the two disagree as soon as a service keeps anything.

## What enforces this

| Mistake | Reported by |
|---|---|
| a `switch` or a `Record` over a union that misses a member | `pnpm check` |
| `domain/`, outside `domain/constants/`, imports a `*.text.ts` | `tests/architecture.test.ts` |
| a `new …Repository(` or `new …Service(` outside a manifest (the session's in `main.entry.ts` aside), a manifest taking a value from the `infrastructure/` of another module, or a second `new` of one in its own manifest | `tests/architecture.test.ts` |

Nothing notices a sentence written into `domain/` as a literal, a refusal that is not a code, a list that is not
bounded, or a service built by something other than `new …Repository(` or `new …Service(`: these are yours to see. The `self-review` skill has a search
for them.
