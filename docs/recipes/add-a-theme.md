# Add a theme

1. Create `packages/ui-framework/themes/forest-theme.json` with only what differs:

   ```json
   {
       "label": "Forest",
       "extends": "default-theme",
       "tokens": { "color": { "accent": "#bbf7d0" } }
   }
   ```

2. Add `"forest-theme"` to `themes` in `themes/index.json`.

It appears under **Theme** and in the command palette. A token that no theme defines yet goes into
`default-theme.json` first. `pnpm test` checks both.
