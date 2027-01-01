# Add a use case that writes more than once

Checking a guest out writes the stay and the room. With two requests, one could be written and not the other, so
it is one request: an action of the mock ([how actions work](../guide.md#actions-writes-that-belong-together)).
The check-out of `demo-hotel` is the example. Its check-in writes once, and is an action all the same, so that the
server asks the rule of the rows as they are now.

1. `domain/`: the use case is a pure function that answers what is to be written, or a code (`checkOut` in
   `reservations/domain/usecases/stay.usecase.ts`). Add the action's name to `domain/constants/actions.constants.ts`, and
   a guard of the refusal (`isCheckOutRefusal`).
2. `mock/` of the context that owns the use case: the handler reads the rows through `tables`, asks that function,
   and writes (`mock/stay-actions.util.ts`). Declare it in `actions` of the table in `mock/index.ts`, with its
   `permission`. A body is read with `bodyAs` and a guard that checks every field.
3. Close the plain requests that could write the same: what only the action may write, no `PUT` may
   (`mock/access.util.ts`, `mock/constants/status-permissions.constants.ts`).
4. `infrastructure/repositories/`: a method named for the use case, which calls `ApiClient.act` (`ReservationRepository.checkOut`).
5. `presenter/`: ask the use case for the fast answer, call the method, put a refusal of the server into the same
   words with `refusalIn` (`stayFailureTextOf`), and read the page again. In a form, throw those words from
   `save`: the form stays open.
6. Test it in the context's `tests/`: it succeeds once; is refused with its code when the stored rows have
   changed; is refused without the permission; writes nothing when it stops after its first write
   (`tests/stay-actions.test.ts`). Add it to the writes of the application's `tests/mock-access.test.ts`.

A context that may not name the owner asks through its facade in `src/operations/`, which calls that method, as
the room desk does for the room plan.
