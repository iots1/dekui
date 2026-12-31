# Security

## Report a vulnerability

Please report it in private, not in an issue or a pull request:
**[Report a vulnerability](https://github.com/iots1/dekui/security/advisories/new)**. You need a GitHub
account. Only the maintainers and you can read the report.

It helps to say:

- what an attacker gains, and what they need for it, such as a page the user has to open
- the steps that show it, the commit or the address you tried it on, and the browser
- the file it is in, if you know it

You may write in Thai or English. A report is reproduced on the present code before anything is changed.
The answer comes in the same place, also when it is not taken as a vulnerability.

## Which version is fixed

There are no releases: a fix goes into `main`, and from there to the demo. A fork takes it from `main`.

## What counts

| Part | Counts |
|---|---|
| `packages/desktop-shell`, `packages/ui-framework` | yes: such as text that becomes markup, a link that runs a script, or data from storage, the address or a drag that is trusted unchecked |
| `packages/tooling` | yes: the dev server, the build, and the code that the generator writes |
| `.github/workflows` | yes |
| `apps/demo-hotel` | yes for its code, as people copy it |
| what a role is offered in the demo | no: the backend is a mock in your own browser, and its data is made up. Hiding a control is a courtesy, and a real server has to refuse |
| a dependency | report it to its own project first; tell us when dekui uses it in a way that makes it worse |
| an application built from a fork | no: tell those who run it |

If you publish a fork, change the link above to your own repository.
