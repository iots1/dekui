export const GEN_HELP: string = `Usage: pnpm gen <what> <name> [options]

  app <name>                 A new, empty application in apps/<name>
  page <module>[/<page>]     A working list page with a dialog that adds and edits, its service,
                             sample data and test, wired into the application
                             (<page> is named after the module unless given).
                             A new module says its bounded context: <context>-bc/<module>[/<page>]
  component <module>/<name>  A part of a module's screen, in view/components/

Options
  --app <name>     The application, when there is more than one
  --title <text>   Title on screen (default: from the name)
  --title-th <text> The same title in Thai (default: the English one)
  --record <name>  One row of the page, when it is not the singular of its name
  --blank          A page without a table of its own: only its view and presenter
  --dry-run        Show what would be written without writing it
  --help           Show this help

Examples
  pnpm gen app front-desk
  pnpm gen page housekeeping-bc/housekeepers --title "Housekeepers" --title-th "แม่บ้าน"
  pnpm gen page housekeepers/staff --record staff-member
  pnpm gen page rooms/floor-plan --blank`;
