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

After **Move** or **Resize** in the window menu the arrows act on the window (`Shift` for small
steps), `Enter` keeps the result and `Esc` puts it back.

## The room calendar

The cursor is one night of one room.

| Key | Does |
|---|---|
| arrows | move the cursor |
| `Shift+←` / `Shift+→` | select more nights; `Esc` lets them go |
| `Enter` | on a stay: what can be done with it; on free nights: book them |
| `Alt+A` | new reservation, filled in with the nights selected |
| `Alt+I` / `Alt+U` / `Alt+X` | check in, check out, cancel the stay |
| `Alt+M` | move the stay to other nights or another room |
| `Alt+E` | change the departure day |
| `PageUp` / `PageDown` / `Home` | a week before, a week after, today |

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
