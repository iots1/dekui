# Add a shortcut

Add one entry to the page's `keymap` in its presenter:

```ts
{ keys: ['Alt+M'], label: 'Mark off duty', run: markOffDuty },
```

The status bar and `F1` help show it by themselves. `isHidden: true` keeps it off the status bar, and
`isEnabled: () => …` switches it off (call `ctx.refresh()` when the answer changes).

- Write `Mod` for Ctrl, or ⌘ on a Mac.
- Letters and digits are matched by position, so nothing extra is needed for other languages.
- Do not take `Enter` from a focused button, or the browser's own `Ctrl+N`, `T`, `W`.
- If the button exists on the page too, show the key on it with `h('kbd', {}, 'Alt+M')`.
