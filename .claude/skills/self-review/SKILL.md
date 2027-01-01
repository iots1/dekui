---
name: self-review
description: >-
    The last look at your own diff in dekui, for what no hook, lint rule or test reports, or reports only
    in part: unchecked data from outside, unsafe links, sentences written into the domain, whole tables
    read for one page, several writes that are not one, a service built twice in its own manifest, access
    control by a hidden button, unpinned CI actions, names that send the reader back, presenters without a
    test. One script searches the added lines, and a table says what each hit means. Use before calling a change of `.ts` or of a workflow done, before
    committing it, when reviewing a branch, and for "self-review", "review my diff", "check my work",
    "did I miss anything", "is this done", "before commit", "ตรวจงาน", "ตรวจโค้ดตัวเอง", "รีวิวโค้ด",
    "รีวิว diff", "เช็กก่อนคอมมิต", "งานหลุด", "มีอะไรตกหล่นไหม", "เสร็จหรือยัง". NOT for types, lint, format and
    layers (`pnpm check` and `pnpm test`), nor for how to commit and merge (git-workflow).
---

# Self-review

`pnpm check` and `pnpm test` say that the code holds together. This looks for what they let through. The rules
behind it are in `.claude/rules/trust-boundaries.md`, `.claude/rules/domain-and-data.md` and the
naming-and-code-style skill; here is how to find where a change breaks them.

Two of them the architecture test reports in part, and the rest of each is yours:

| About | The test reports | Yours to see |
|---|---|---|
| words in `domain/` | an import of a `*.text.ts` outside `domain/constants/` | a sentence written there as a literal, or made with `createTranslator` |
| one instance of a service | a `new …Repository(` or `new …Service(` outside a manifest, the session's in `main.entry.ts` aside; a manifest taking a value from the `infrastructure/` of another unit; a second `new` of a service in its own manifest | a service built without either, such as by a factory |

## 1. Search what you added

Run it whole, in one call, from the root of the checkout. It reads files and changes nothing.

```sh
BASE=$(git merge-base HEAD origin/main)       # the whole repository: BASE=$(git hash-object -t tree /dev/null)

# added <title> <pattern> <path>…: the added lines that match, as file:line: text
added() {
    title=$1; pattern=$2; shift 2
    echo "== $title"
    git diff --unified=0 --no-color --no-ext-diff --dst-prefix=b/ "$BASE" -- "$@" ':!*/tests/*' |
        PATTERN=$pattern perl -ne '
            if (m{^\+\+\+ b/(.*)}) { $file = $1 }
            elsif (/^@@ -\S+ \+(\d+)/) { $line = $1 }
            elsif (s/^\+//) { print "$file:$line: $_" if /$ENV{PATTERN}/ && !m{^\s*(//|/?\*|import\b)}; $line++ }'
}

echo '== 0 new files that the searches below do not see: git add them first'
git ls-files --others --exclude-standard

added '1a cast' '[\w)\]}] as ([A-Z({]|(unknown|string|number|boolean|object|never|readonly|typeof|keyof)\b)' 'apps/*/src/*.ts' 'packages/*/src/*.ts'
added '1b read from outside' 'JSON\.parse|\.json\(\)|getItem\(|getData\(|location\.(hash|search)|ctx\.params' 'apps/*/src/*.ts' 'packages/*/src/*.ts'
added '1e number from text' '\b(Number|parseFloat|parseInt)\(' 'apps/*/src/*.ts' 'packages/*/src/*.ts'
added '1c key written by name' '\w\[\w+\]\s*(\?\?)?=(?!=)' 'apps/*/src/*.ts' 'packages/*/src/*.ts'
added '1f URL decoded' 'decodeURI(Component)?\(' 'apps/*/src/*.ts' 'packages/*/src/*.ts'
added '1g tag of a page' '[\x27"`]</?(meta|head|body|html|script|link)\b' 'apps/*/src/*.ts' 'packages/*/src/*.ts'
added '1d link' 'window\.open\(|location\.(href|assign|replace)|\b(href|src)\b\s*[:=](?!=)' 'apps/*/src/*.ts' 'packages/desktop-shell/src/*.ts'
added '2 words in the domain' '\bt\(' 'apps/*/domain/*.ts' ':!*/domain/constants/*'
added '3 writes' '\b(?!ctx\b)\w+\.(create|update|remove|upload|reschedule|act|sign|end|checkOut|(change|remove)Occurrence|save\w*|set[A-Z]\w*)\(' 'apps/*/presenter/*.ts' 'apps/*/infrastructure/*.ts' 'apps/*.module.ts'
added '4 whole tables' '\.findAll\(' 'apps/*/presenter/*.ts' 'apps/*.module.ts' 'apps/*/src/operations/*.ts'
added '5 second instance' 'new \w+(Service|Repository)\(' 'apps/*.module.ts'
added '6 what a user may do' '^\s*(routes|commands|userMenu|keymap)\b.*[\[(]|\b(role|permissions?|is_?admin)\b' 'apps/*/src/*.module.ts' 'apps/*/presenter/*.ts'
added '7a all or nothing' 'Promise\.all\(' 'apps/*/src/*.ts' 'packages/*/src/*.ts'
added '7b action not pinned' 'uses: (?!\./)\S+@(?![0-9a-f]{40}\b)' .github
added '8a one letter' '\([a-hj-z](: [^()]*)?\) =>' 'apps/*/src/*.ts' 'packages/*/src/*.ts'
added '8b renamed on the way' '[{,] ?\w+: [a-z]\w*(?=[ ,][^()]*\}(: I\w+| = ))' 'apps/*/src/*.ts'

echo '== 2b a test that matches words'
git diff --unified=0 --no-color "$BASE" -- 'apps/*/tests/*.ts' | grep -E '^\+.*assert\.match\(.*(error|refused)'
echo '== 8c one file name, two meanings'
git ls-files 'apps/*/src/*.ts' | grep -E '\.(presenter|component|usecase|model|repository|service)\.ts$' |
    awk -F/ '{ paths[$NF] = paths[$NF] "\n   " $0; count[$NF]++ } END { for (name in count) if (count[name] > 1) print name paths[name] }'
echo '== 8d presenter above 300 lines, 9 presenter that no test imports'
for file in $(git diff --name-only --diff-filter=d "$BASE" -- 'apps/*.presenter.ts'); do
    [ "$(wc -l < "$file")" -gt 300 ] && echo "8d $file"
    git grep -q "presenter/$(basename "$file")" -- 'apps/*/tests/*.ts' || echo "9  $file"
done
```

## 2. Read each hit

A hit is a question, not a fault. Answer it, then fix the code or be able to say why it stays.

| Search | Ask | It stays when |
|---|---|---|
| 1a cast | does the value come from outside? Then it needs a guard | the DOM or the compiler forces it, and nothing outside chose the value |
| 1b read from outside | what happens with text that is broken, or of last year? | a guard or a comparison with known values follows |
| 1e number from text | what happens with text that is no number? | it was checked, or a pattern already allowed digits only |
| 1c key written by name | can data choose the key? `__proto__` | the key is one of our own names, or an index |
| 1d link | can data choose the URL? `javascript:` | the URL is ours, or its scheme was checked |
| 1f URL decoded | `%2f` is now `/`: can the text reach a file or a path? | it is compared with known values; or resolved, then held to its folder |
| 1g tag of a page | what if the page spells the tag another way? `replace` says nothing | a miss shows at once, or throws; a protection has a test on the real page |
| 2 words in the domain, 2b | which code is it, and who picks the words? | never for what a use case returns |
| 3 writes | is there a second write in the same action, or a loop of them? | it is one. Two are one action of the mock (`.claude/rules/trust-boundaries.md`) |
| 4 whole tables | does the table grow with time? | the house bounds it |
| 5 second instance | is it in `services`, and the only `new` of its class there? | yes; elsewhere in the manifest, such as a dashboard or a search, it is a second one |
| 6 what a user may do | may every user do this? If not, is its `permission` named wherever it is offered: route, command, key, button? | every user may; or the request or the server gave the permission; else ask first |
| 7a all or nothing | if one fails, is the rest still worth showing? | no: the result needs each part |
| 7b action not pinned | which commit is it? | never |
| 8a, 8b, 8c names, and what 7a unpacks into | must a reader go back to know what it is? | two names clash, or a key changes its case |
| 8d, 9 presenter | which decision in it could a test call without a DOM? | it only wires a view, or only a line changed |

## 3. What no search finds

- [ ] Each guard checks **every** field of its type, unions and `null` included. Put the two files side by side.
- [ ] No DTO only repeats its model, no model is made from a DTO, and the body of each write has a type.
- [ ] A field added to a record is in its guard, its mock table and its test too.
- [ ] A refusal of the server is shown, and the page reads again.
- [ ] A test fails when the rule it names is taken out. Try it once for each new rule.
- [ ] What a message tells the user to do was done, after the failure it speaks of, and it ended well.
- [ ] Each "low risk" or "cannot happen" in the report was tried with the worst input, or says "not tried".
- [ ] No third party is named, in the commit message either (AGENTS.md, "Code rules").
- [ ] A change to `packages/`, `index.html` or how a file is loaded was looked at in the built site too: `pnpm preview`.
- [ ] Nothing says "safe", "guaranteed" or "only managers" of a check that runs in the browser alone.

## 4. Report

Say what stays and why, in a line each: a user's action that still sends several writes, a whole table still read, a right that
nobody checks, a view tried only by hand. A thing left open and named is fine; one found later is not. Old hits in files
you did not change are a task of their own.
