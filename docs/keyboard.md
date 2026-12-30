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

## Limits

- Keys are read by their **position** (`event.code`). A Thai, Russian or Greek layout works; on
  AZERTY or Dvorak a shortcut is where the letter would be on QWERTY.
- A browser keeps some keys for itself, such as `Ctrl/⌘+N`, `T` and `W`.
- On a Mac, `F1` may need `Fn`.
