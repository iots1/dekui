# Keyboard

`F1` lists what works where you are. A page's keys come first, then these.

| Key | Does |
|---|---|
| `F1` | help |
| `Ctrl/⌘+K` | command palette |
| `Alt+O` | window menu: maximise, snap, move, resize, minimise, close, workspaces |
| `Alt+W` | close the window |
| `Alt+H` | show the desktop, or bring the windows back |
| `Alt+L` | all apps |
| `Alt+0` | user menu |
| `Alt+1` … `Alt+9` | go to a window of this workspace |
| `Alt+Shift+1` … `4` | go to a workspace |

Changing workspace takes the keyboard from the one being left at once. What is typed before the new
one has it is dropped; shortcuts with `Ctrl/⌘` or `Alt` still work, so a second switch needs no pause.

After **Move** or **Resize** in the window menu the arrows act on the window (`Shift` for small
steps), `Enter` keeps the result and `Esc` puts it back.

A menu that has to read its entries first opens at once and keeps the keyboard. The first number
typed meanwhile picks that entry when it arrives; `Esc` closes the menu.

A question or a form that has to read something first, such as deleting a guest, marking a contract
as signed, or writing a new contract or reservation, keeps the keyboard the same way: what is typed
meanwhile is dropped, and `Esc` gives up.

A form stays open while it saves. What is typed meanwhile is dropped, `Enter` does not save again,
and `Esc` waits for the answer. A refused save leaves the form as it was typed, with the reason on
the field or at the top, so it can be changed and saved again, or left with `Esc`.

## The calendar

The cursor is a day in the month, and half an hour of a day in the week and day views.

| Key | Does |
|---|---|
| arrows | move the cursor; `↑` above midnight reaches the whole-day row |
| `Shift+arrows` | select more days or more time; `Esc` lets them go |
| `Tab` / `Shift+Tab` | go through the entries of the day, then leave the calendar |
| `Space` | list all the entries of the day, those behind "+n more" too |
| `Enter` | on an entry: its details; on free time: a new event |
| `C` or `Alt+A` | new event, filled in with what is selected |
| `D` `W` `M` `A` `R` | day, week, month, schedule, rooms |
| `T` | today |
| `PageDown` or `J` / `PageUp` or `K` | the next / previous month, week, day or 30 days |
| `/` or `Alt+F` | search events; `Enter` goes to the one picked |
| `Alt+M` | move the event: arrows, `Enter` keeps, `Esc` cancels |
| `Alt+E` | change when it ends |
| `Delete` or `Alt+D` | delete the event |

In a series, the calendar asks what is meant: `T` this event, `F` this and following, `A` all.
In the details of an event, `E` edits, `R` records an answer and `D` deletes.

## The room calendar

The view `R` of the calendar. The cursor is one night of one room.

| Key | Does |
|---|---|
| arrows | move the cursor |
| `Shift+←` / `Shift+→` | select more nights; `Esc` lets them go |
| `Enter` | on a stay: what can be done with it; on free nights: book them |
| `Alt+A` | new reservation, filled in with the nights selected |
| `Alt+I` / `Alt+U` / `Alt+X` | check in, check out, cancel the stay |
| `Alt+M` | move the stay to other nights or another room |
| `Alt+E` | change the departure day |
| `PageUp` / `PageDown` / `Home` or `T` | a week before, a week after, today |
| `D` `W` `M` `A` | back to the calendar |

While a stay is being moved or lengthened, the arrows act on it (`Shift` for a week), `Enter` keeps
the result and `Esc` or a click elsewhere drops it.

## Rental contracts

In the list, `Alt+A` writes a new contract, `Enter` opens the paper, `Alt+E` and `Alt+D` change or
delete a draft. On the paper:

| Key | Does |
|---|---|
| arrows, `PageUp` / `PageDown`, `Home` / `End` | read |
| `Ctrl/⌘+P` | print the paper alone |
| `Alt+S` | mark as signed: it freezes, and the room is booked |
| `Alt+E` | change a draft |
| `Alt+X` | end a signed contract: the deposit is worked out and the room freed |
| `Alt+U` | attach a scan of the signed contract (PDF, JPEG or PNG up to 5 MB) |
| `Enter` / `Delete` | on an attached file: open it in a new tab / remove it |

## Limits

- Keys are read by their **position** (`event.code`). A Thai, Russian or Greek layout works; on
  AZERTY or Dvorak a shortcut is where the letter would be on QWERTY.
- A browser keeps some keys for itself, such as `Ctrl/⌘+N`, `T` and `W`.
- On a Mac, `F1` may need `Fn`.
- While an input method composes a word (Japanese, Chinese, Korean), `Enter` and `Esc` belong to it,
  not to the application.
