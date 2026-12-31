/**
 * The files of a new page: a list with search, sorting and paging, and a dialog that adds and
 * edits, on screen in Thai and English. `code` and `name` are sample fields, to be replaced by the
 * real ones; `name` shows how a field in two languages is written.
 */

import type { IPageNames } from './interfaces/page-names.interface.ts';
import { pascal, screaming } from './names.util.ts';

export const manifest = ({ module, name }: { module: string; name: string }): string =>
    `/** The \`${module}\` module. */
import type { IAppModule } from '@dekui/desktop-shell';

const ${name}: IAppModule = {
    id: '${module}',
};

export default ${name};
`;

export const routes = ({ routes }: IPageNames): string =>
    `/** The pages of the module, by the name the shell opens each with. */
export const ${routes} = {} as const;
`;

export const permissions = ({ permissions }: IPageNames): string =>
    `/**
 * Who may open each page of the module, as the server names it. It counts only for a user whose
 * session lists \`permissions\`, and hiding is a courtesy: the server refuses.
 */
export const ${permissions} = {} as const;
`;

/** Where the API keeps the records of a page. */
export const path = ({ page }: IPageNames): string =>
    `export const ${screaming(page)}_PATH = '/${page}';
`;

export const service = ({ page, record, Record }: IPageNames): string =>
    `/** /${page} */
import type { ApiClient, IServiceDeps } from '@dekui/desktop-shell';

import type { I${Record}Draft } from '../domain/interfaces/${record}-draft.interface.ts';
import type { I${Record} } from '../domain/interfaces/${record}.interface.ts';
import { is${Record} } from '../domain/${record}.model.ts';
import { ${screaming(page)}_PATH } from './constants/${page}-path.constants.ts';

export class ${Record}Service {
    readonly #api: ApiClient;

    constructor({ api }: IServiceDeps) {
        this.#api = api;
    }

    findAll(): Promise<I${Record}[]> {
        return this.#api.findAll(${screaming(page)}_PATH, is${Record}, { sort: 'code:asc' });
    }

    save(draft: I${Record}Draft, id?: string): Promise<I${Record}> {
        return id === undefined
            ? this.#api.create(${screaming(page)}_PATH, is${Record}, draft)
            : this.#api.update(\`\${${screaming(page)}_PATH}/\${encodeURIComponent(id)}\`, is${Record}, draft);
    }

    remove(id: string): Promise<void> {
        return this.#api.remove(\`\${${screaming(page)}_PATH}/\${encodeURIComponent(id)}\`);
    }
}
`;

export const recordShape = ({ Record }: IPageNames): string =>
    `import type { ILocalizedText } from '@dekui/desktop-shell';

/** Sample fields: replace them with the real ones. */
export interface I${Record} {
    id: string;
    code: string;
    name: ILocalizedText;
}
`;

export const draftShape = ({ Record }: IPageNames): string =>
    `/** What is sent to the server: flat columns, one per language. */
export interface I${Record}Draft {
    code: string;
    name_th: string;
    name_en: string | null;
}
`;

export const viewShape = ({ record, Page, Record }: IPageNames): string =>
    `import type { IDataGrid } from '@dekui/desktop-shell';

import type { I${Record} } from '../../domain/interfaces/${record}.interface.ts';

export interface I${Page}View {
    el: HTMLElement;
    grid: IDataGrid<I${Record}>;
    readonly keyword: string;
    focus: () => void;
    show: (rows: I${Record}[], options?: { shouldReset?: boolean }) => void;
}
`;

export const viewOptionsShape = ({ record, Page, Record }: IPageNames): string =>
    `import type { I${Record} } from '../../domain/interfaces/${record}.interface.ts';

export interface I${Page}ViewOptions {
    onFilter: () => void;
    onOpen: (row: I${Record}) => void;
    onAdd: () => void;
}
`;

export const blankViewShape = ({ Page }: IPageNames): string =>
    `export interface I${Page}View {
    el: HTMLElement;
    focus: () => void;
}
`;

export const componentShape = (name: string): string =>
    `export interface I${name} {
    el: HTMLElement;
    show: (text: string) => void;
}
`;

export const servicesShape = ({ record, Record, serviceKey, module }: IPageNames): string =>
    `import type { ${Record}Service } from '../api/${record}.service.ts';

export interface I${pascal(module)}Services {
    ${serviceKey}: ${Record}Service;
}
`;

export const model = ({ record, Page, Record }: IPageNames): string =>
    `import { guardOf, isLocalizedText, isText, type Guard } from '@dekui/desktop-shell';

import type { I${Record}Draft } from './interfaces/${record}-draft.interface.ts';
import type { I${Record} } from './interfaces/${record}.interface.ts';

/** What the server sends is a record only with every field: add each new one here. */
export const is${Record}: Guard<I${Record}> = guardOf<I${Record}>({
    id: isText,
    code: isText,
    name: isLocalizedText,
});

export function to${Record}Draft(values: Partial<I${Record}Draft>): I${Record}Draft {
    const english = (values.name_en ?? '').trim();
    return {
        code: (values.code ?? '').trim(),
        name_th: (values.name_th ?? '').trim(),
        name_en: english === '' ? null : english,
    };
}

/** Back to the columns, to edit. */
export const to${Record}Form = ({ code, name }: I${Record}): I${Record}Draft => ({
    code,
    name_th: name.th ?? '',
    name_en: name.en,
});

export function search${Page}(rows: I${Record}[], keyword = ''): I${Record}[] {
    const needle = keyword.trim().toLowerCase();
    return rows.filter(({ code, name }) =>
        [code, name.th, name.en].some((text) => text?.toLowerCase().includes(needle) === true),
    );
}
`;

export const view = ({ module, page, record, Page, Record, title }: IPageNames): string =>
    `import { createDataGrid, h, localized } from '@dekui/desktop-shell';

import { KEYS } from '../../../../shared/view/constants/keys.constants.ts';
import { connectSearch } from '../../../../shared/view/search-box.util.ts';
import type { I${Record} } from '../domain/interfaces/${record}.interface.ts';
import { t } from '../${module}.text.ts';
import type { I${Page}ViewOptions } from './interfaces/${page}-view-options.interface.ts';
import type { I${Page}View } from './interfaces/${page}-view.interface.ts';

export function create${Page}View({ onFilter, onOpen, onAdd }: I${Page}ViewOptions): I${Page}View {
    const input = h('input', {
        type: 'text',
        autocomplete: 'off',
        spellcheck: false,
        class: 'toolbar__search',
        'aria-label': t('Search'),
        placeholder: t('Search by code or name'),
    });
    const grid = createDataGrid<I${Record}>({
        emptyText: t('Nothing here'),
        onOpen,
        onDone: () => input.focus(),
        columns: [
            {
                title: t('Code'),
                render: (row): string => row.code,
                sort: { value: (row): string => row.code },
            },
            {
                title: t('Name'),
                render: (row): string => localized(row.name),
                sort: { value: (row): string => localized(row.name) },
            },
        ],
    });
    connectSearch(input, grid, onFilter);

    return {
        el: h(
            'div',
            { class: 'list-page', 'data-page': '${page}' },
            h('h1', { class: 'sr-only' }, t(${title})),
            h(
                'div',
                { class: 'toolbar' },
                input,
                h(
                    'button',
                    { type: 'button', class: 'btn btn--primary', onclick: onAdd },
                    t('Add'),
                    h('kbd', {}, KEYS.add),
                ),
            ),
            grid.el,
        ),
        grid,
        get keyword(): string {
            return input.value;
        },
        focus: () => input.focus(),
        show: (rows, options) => grid.setRows(rows, options),
    };
}
`;

/** The fields of a record, as its dialog asks for them. */
export const form = ({ module, page, record, Record, title }: IPageNames): string =>
    `import type { IFormSection } from '@dekui/desktop-shell';

import type { I${Record}Draft } from '../../domain/interfaces/${record}-draft.interface.ts';
import { t } from '../../${module}.text.ts';

export const ${screaming(record)}_FORM: readonly IFormSection<I${Record}Draft>[] = [
    {
        id: '${page}',
        title: t(${title}),
        groups: [
            {
                fields: [
                    { name: 'code', label: t('Code'), maxLength: 20, span: 4, required: true },
                    {
                        name: 'name_th',
                        label: t('Name (Thai)'),
                        maxLength: 255,
                        span: 8,
                        required: true,
                    },
                    { name: 'name_en', label: t('Name (English)'), maxLength: 255, span: 12 },
                ],
            },
        ],
    },
];
`;

export const dialog = ({ module, record, Record }: IPageNames): string =>
    `import { openFormDialog } from '@dekui/desktop-shell';

import type { I${Record}Draft } from '../../domain/interfaces/${record}-draft.interface.ts';
import { t } from '../../${module}.text.ts';
import { ${screaming(record)}_FORM } from '../constants/${record}-form.constants.ts';

/** Takes what is being edited -> the form values, or null when cancelled. */
export const edit${Record} = (values?: I${Record}Draft): Promise<Partial<I${Record}Draft> | null> =>
    openFormDialog({
        title: values === undefined ? t('Add') : t('Edit'),
        schema: ${screaming(record)}_FORM,
        values,
    });
`;

export const presenter = ({
    module,
    viewName,
    record,
    Page,
    Record,
    serviceKey,
}: IPageNames): string =>
    `import { localized, type IPage, type IPageContext } from '@dekui/desktop-shell';

import {
    confirmDelete,
    showLoadError,
    writeThenReload,
} from '../../../../shared/presenter/page-data.util.ts';
import { closeKey, gridKeys } from '../../../../shared/presenter/page-keys.util.ts';
import { KEYS } from '../../../../shared/view/constants/keys.constants.ts';
import type { I${Record} } from '../domain/interfaces/${record}.interface.ts';
import { search${Page}, to${Record}Draft, to${Record}Form } from '../domain/${record}.model.ts';
import { t } from '../${module}.text.ts';
import { create${Page}View } from '../view/${viewName}.view.ts';
import { edit${Record} } from '../view/components/${record}-dialog.component.ts';

export function create${Page}Presenter(ctx: IPageContext): IPage {
    const { ${serviceKey} } = ctx.services;
    let rows: I${Record}[] | null = null;

    const view = create${Page}View({
        onFilter: () => render({ shouldReset: true }),
        onOpen: (row) => void edit(row),
        onAdd: () => void edit(),
    });
    const render = (options?: { shouldReset?: boolean }): void => {
        // Until the list is here, a filter has nothing to say about it.
        if (rows !== null) view.show(search${Page}(rows, view.keyword), options);
    };

    async function load(): Promise<void> {
        view.grid.showLoading();
        try {
            rows = await ${serviceKey}.findAll();
            render();
        } catch (error) {
            showLoadError(ctx, view.grid, error, load);
        }
    }

    async function edit(row?: I${Record}): Promise<void> {
        const values = await edit${Record}(row === undefined ? undefined : to${Record}Form(row));
        if (values === null) return;
        await writeThenReload(
            ctx,
            () => ${serviceKey}.save(to${Record}Draft(values), row?.id),
            t('Saved'),
            load,
        );
    }

    async function remove(): Promise<void> {
        const row = view.grid.current;
        if (row === null) return;
        const name = \`\${row.code} \${localized(row.name)}\`;
        if (!(await confirmDelete(ctx, t('Delete this record?'), name))) return;
        await writeThenReload(ctx, () => ${serviceKey}.remove(row.id), t('Deleted'), load);
    }

    return {
        el: view.el,
        keymap: [
            { keys: [KEYS.add, 'Enter'], label: t('Add'), run: () => edit() },
            { keys: [KEYS.remove], label: t('Delete'), run: remove },
            ...gridKeys(view.grid),
            closeKey(ctx),
        ],
        focusDefault: view.focus,
        onActivate: load,
    };
}
`;

/** A page without a table of its own: the presenter fills the view with what it asks for. */
export const blankView = ({ module, page, Page, title }: IPageNames): string =>
    `import { h } from '@dekui/desktop-shell';

import { t } from '../${module}.text.ts';
import type { I${Page}View } from './interfaces/${page}-view.interface.ts';

/** Draws what it is given. Take callbacks (onOpen, onChange) to report what the user did. */
export function create${Page}View(): I${Page}View {
    const el = h(
        'div',
        { class: 'list-page', 'data-page': '${page}', tabindex: '-1' },
        h('h1', {}, t(${title})),
    );
    return { el, focus: () => el.focus() };
}
`;

export const blankPresenter = ({ viewName, Page }: IPageNames): string =>
    `import type { IPage, IPageContext } from '@dekui/desktop-shell';

import { closeKey } from '../../../../shared/presenter/page-keys.util.ts';
import { create${Page}View } from '../view/${viewName}.view.ts';

export function create${Page}Presenter(ctx: IPageContext): IPage {
    const view = create${Page}View();

    return {
        el: view.el,
        keymap: [closeKey(ctx)],
        focusDefault: view.focus,
    };
}
`;

export const text = (module: string): string =>
    `/** The words of the ${module} module: the English text on screen, and its Thai. */
import { createTranslator, type Translate } from '@dekui/desktop-shell';

import { COMMON_THAI } from '../../../shared/shared.text.ts';

const THAI = {} as const;

export const t: Translate<keyof typeof THAI | keyof typeof COMMON_THAI> = createTranslator({
    ...COMMON_THAI,
    ...THAI,
});
`;

export const seed = (): string =>
    `[
    { "code": "A01", "name_th": "ตัวอย่างที่หนึ่ง", "name_en": "First sample" },
    { "code": "A02", "name_th": "ตัวอย่างที่สอง", "name_en": "Second sample" }
]
`;

/** The tables of a context, before the first one. */
export const contextMock: string = `/** The tables of this context in the pretend backend, and what each one accepts. */
import { seedFrom, type IMockResource } from '@dekui/desktop-shell';

export const mockResources: IMockResource[] = [];
`;

/** The table the pretend backend keeps for the page. */
export const resource = ({ page }: IPageNames): string =>
    `{
    type: '${page}',
    columns: ['code', 'name_th', 'name_en'],
    required: ['code', 'name_th'],
    unique: ['code'],
    seed: seedFrom('data/${page}.json'),
}`;

export const test = (
    { module, page, record, Page, Record }: IPageNames,
    { hasMock }: { hasMock: boolean },
): string => {
    const imports = `import assert from 'node:assert/strict';
import { test } from 'node:test';
`;
    const rules = `import {
    is${Record},
    search${Page},
    to${Record}Draft,
} from '../${module}/domain/${record}.model.ts';

test('${page}: a search matches the code or the name in either language', () => {
    const rows = [
        { id: '1', code: 'A1', name: { th: 'หนึ่ง', en: 'First' } },
        { id: '2', code: 'B2', name: { th: 'สอง', en: null } },
    ];
    assert.deepEqual(search${Page}(rows, ' b2 '), [rows[1]]);
    assert.deepEqual(search${Page}(rows, 'FIRST'), [rows[0]]);
    assert.deepEqual(search${Page}(rows, 'สอง'), [rows[1]]);
    assert.deepEqual(search${Page}(rows), rows);
});

test('${page}: what the server answers is taken only as a whole record', () => {
    const record = { id: '1', code: 'A1', name: { th: 'ก', en: null } };
    assert.equal(is${Record}(record), true);
    assert.equal(is${Record}({ id: '1', name: record.name }), false);
    assert.equal(is${Record}({ ...record, name: 'ก' }), false);
});

test('${page}: typed text is trimmed, and an empty optional field is null', () => {
    assert.deepEqual(to${Record}Draft({ code: ' A1 ', name_th: 'ก ', name_en: ' ' }), {
        code: 'A1',
        name_th: 'ก',
        name_en: null,
    });
});
`;
    if (!hasMock) return `${imports}\n${rules}`;
    return `${imports}import { ApiClient, createMockFetch } from '@dekui/desktop-shell';

import { mockResources } from '../mock/index.ts';
import { ${Record}Service } from '../${module}/api/${record}.service.ts';
${rules}
const memory = (): Pick<Storage, 'getItem' | 'setItem'> => {
    const map = new Map<string, string>();
    return {
        getItem: (key) => map.get(key) ?? null,
        setItem: (key, value): void => {
            map.set(key, value);
        },
    };
};

test('${page}: saving adds, then changes, and removing takes it out', async () => {
    const resources = mockResources.map((resource) => ({
        ...resource,
        seed: (): Promise<unknown> => Promise.resolve([]),
    }));
    const fetch = createMockFetch({ resources, storage: memory(), prefix: '', basePath: '/api' });
    const service = new ${Record}Service({ api: new ApiClient({ baseUrl: '/api', fetch }) });

    const added = await service.save({ code: 'A1', name_th: 'ก', name_en: null });
    await service.save({ code: 'A1', name_th: 'ก', name_en: 'A' }, added.id);
    assert.deepEqual(
        (await service.findAll()).map((row) => row.name),
        [{ th: 'ก', en: 'A' }],
    );
    await service.remove(added.id);
    assert.deepEqual(await service.findAll(), []);
});
`;
};

export const component = (name: string, file: string): string =>
    `import { h } from '@dekui/desktop-shell';

import type { I${name} } from '../interfaces/${file}.interface.ts';

/** Draws what show() is given. Take callbacks (onOpen, onRemove) to report what the user did. */
export function create${name}({ label }: { label: string }): I${name} {
    const content = h('p');

    return {
        el: h('section', { class: 'panel', 'aria-label': label }, content),
        show(text): void {
            content.textContent = text;
        },
    };
}
`;
