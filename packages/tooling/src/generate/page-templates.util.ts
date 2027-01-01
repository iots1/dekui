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
 * Who may open each page of the module, and add, change and delete its records, as the server names
 * it. It counts only for a user whose session lists \`permissions\`, and hiding is a courtesy: the
 * server refuses.
 */
export const ${permissions} = {} as const;
`;

/** The columns the list is searched by. */
export const searchedColumns = ({ page }: IPageNames): string =>
    `/** The columns a server looks into for a word. */
export const ${screaming(page)}_SEARCHED_COLUMNS: readonly string[] = ['code', 'name_th', 'name_en'];
`;

/** Where the API keeps the records of a page. */
export const path = ({ page }: IPageNames): string =>
    `export const ${screaming(page)}_PATH = '/${page}';
`;

export const repository = ({ page, record, Record }: IPageNames): string =>
    `/** /${page} */
import type { ApiClient, IPagedRows, IReadOptions, IServiceDeps } from '@dekui/desktop-shell';

import type { IListQuery } from '../../../../../shared/domain/interfaces/list-query.interface.ts';
import type { I${Record}Draft } from '../../domain/interfaces/${record}-draft.interface.ts';
import { is${Record}, type I${Record} } from '../../domain/models/${record}.model.ts';
import { to${Record}WriteDTO } from '../${record}.mapper.ts';
import { ${screaming(page)}_PATH } from '../constants/${page}-path.constants.ts';
import { ${screaming(page)}_SEARCHED_COLUMNS } from '../constants/${page}-searched-columns.constants.ts';

export class ${Record}Repository {
    readonly #api: ApiClient;

    constructor({ api }: IServiceDeps) {
        this.#api = api;
    }

    /** One page of those whose code or name holds what was typed, by code unless asked otherwise. */
    findListPage(
        { page, limit, sort, search }: IListQuery,
        options: IReadOptions = {},
    ): Promise<IPagedRows<I${Record}>> {
        // \`||\` separates the parts of a filter, so a run of bars that was typed counts as one.
        const needle = search.trim().replace(/\\|{2,}/g, '|');
        const columns = needle === '' ? [] : ${screaming(page)}_SEARCHED_COLUMNS;
        const or = columns.map((column) => \`\${column}||$cont||\${needle}\`);
        const query = { page, limit, sort: sort ?? 'code:asc', or };
        return this.#api.findPage(${screaming(page)}_PATH, is${Record}, query, options);
    }

    save(draft: I${Record}Draft, id?: string): Promise<I${Record}> {
        const dto = to${Record}WriteDTO(draft);
        return id === undefined
            ? this.#api.create(${screaming(page)}_PATH, is${Record}, dto)
            : this.#api.update(\`\${${screaming(page)}_PATH}/\${encodeURIComponent(id)}\`, is${Record}, dto);
    }

    remove(id: string): Promise<void> {
        return this.#api.remove(\`\${${screaming(page)}_PATH}/\${encodeURIComponent(id)}\`);
    }
}
`;

export const model = ({ Record }: IPageNames): string =>
    `import {
    guardOf,
    isLocalizedText,
    isText,
    type Guard,
    type ILocalizedText,
} from '@dekui/desktop-shell';

/** Sample fields: replace them with the real ones. */
export interface I${Record} {
    id: string;
    code: string;
    name: ILocalizedText;
}

/** What the server sends is a record only with every field: add each new one here. */
export const is${Record}: Guard<I${Record}> = guardOf<I${Record}>({
    id: isText,
    code: isText,
    name: isLocalizedText,
});
`;

export const draftShape = ({ record, Record }: IPageNames): string =>
    `import type { I${Record} } from '../models/${record}.model.ts';

/** One to be written, before the server gives it an id. */
export interface I${Record}Draft extends Omit<I${Record}, 'id'> {}
`;

export const formShape = ({ Record }: IPageNames): string =>
    `/** What the dialog asks: a field for each language. */
export interface I${Record}Form {
    code: string;
    name_th: string;
    name_en: string | null;
}
`;

/** What the server takes: made from the record, less what it does not take as it is. */
export const writeDTO = ({ record, Record }: IPageNames): string =>
    `import type { I${Record} } from '../../domain/models/${record}.model.ts';

/** What the server takes: a column for each language. */
export interface I${Record}WriteDTO extends Omit<I${Record}, 'id' | 'name'> {
    name_th: string;
    name_en: string | null;
}
`;

export const mapper = ({ record, Record }: IPageNames): string =>
    `/** Between the record and what the server takes. */
import type { I${Record}Draft } from '../domain/interfaces/${record}-draft.interface.ts';
import type { I${Record}WriteDTO } from './dto/${record}-write.dto.ts';

export const to${Record}WriteDTO = ({ name, ...columns }: I${Record}Draft): I${Record}WriteDTO => ({
    ...columns,
    name_th: name.th ?? '',
    name_en: name.en,
});
`;

export const viewShape = ({ record, Page, Record }: IPageNames): string =>
    `import type { IDataGrid } from '@dekui/desktop-shell';

import type { IShownPage } from '../../../../../shared/view/interfaces/shown-page.interface.ts';
import type { I${Record} } from '../../domain/models/${record}.model.ts';

export interface I${Page}View {
    el: HTMLElement;
    grid: IDataGrid<I${Record}>;
    readonly keyword: string;
    focus: () => void;
    show: (rows: I${Record}[], shown: IShownPage) => void;
}
`;

export const viewOptionsShape = ({ record, Page, Record }: IPageNames): string =>
    `import type { IPagedViewOptions } from '../../../../../shared/view/interfaces/paged-view-options.interface.ts';
import type { I${Record} } from '../../domain/models/${record}.model.ts';

export interface I${Page}ViewOptions extends IPagedViewOptions {
    /** Whether to offer a button for a new record. */
    canAdd: boolean;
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
    `import type { ${Record}Repository } from '../infrastructure/repositories/${record}.repository.ts';

export interface I${pascal(module)}Services {
    ${serviceKey}: ${Record}Repository;
}
`;

export const formRules = ({ record, Record }: IPageNames): string =>
    `/** Between what the dialog asks and what is written. */
import type { I${Record}Draft } from '../interfaces/${record}-draft.interface.ts';
import type { I${Record}Form } from '../interfaces/${record}-form.interface.ts';
import type { I${Record} } from '../models/${record}.model.ts';

export function to${Record}Draft(values: Partial<I${Record}Form>): I${Record}Draft {
    const english = (values.name_en ?? '').trim();
    return {
        code: (values.code ?? '').trim(),
        name: { th: (values.name_th ?? '').trim(), en: english === '' ? null : english },
    };
}

export const to${Record}Form = ({ code, name }: I${Record}): I${Record}Form => ({
    code,
    name_th: name.th ?? '',
    name_en: name.en,
});
`;

export const view = ({ module, page, record, Page, Record, title }: IPageNames): string =>
    `import { createDataGrid, h, locale, localized } from '@dekui/desktop-shell';

import { KEYS } from '../../../../shared/view/constants/keys.constants.ts';
import { connectSearch } from '../../../../shared/view/search-box.util.ts';
import type { I${Record} } from '../domain/models/${record}.model.ts';
import { t } from '../${module}.text.ts';
import type { I${Page}ViewOptions } from './interfaces/${page}-view-options.interface.ts';
import type { I${Page}View } from './interfaces/${page}-view.interface.ts';

export function create${Page}View({
    canAdd,
    onFilter,
    onPage,
    onSort,
    onSearchKey,
    onOpen,
    onAdd,
}: I${Page}ViewOptions): I${Page}View {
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
        onPage,
        onSort,
        onDone: () => input.focus(),
        columns: [
            {
                title: t('Code'),
                render: (row): string => row.code,
                sort: { value: (row): string => row.code, fields: ['code'] },
            },
            {
                title: t('Name'),
                render: (row): string => localized(row.name),
                sort: {
                    value: (row): string => localized(row.name),
                    fields: locale === 'th' ? ['name_th', 'name_en'] : ['name_en', 'name_th'],
                },
            },
        ],
    });
    connectSearch(input, grid, onFilter, onSearchKey);

    return {
        el: h(
            'div',
            { class: 'list-page' },
            h('h1', { class: 'sr-only' }, t(${title})),
            h(
                'div',
                { class: 'toolbar' },
                input,
                canAdd
                    ? h(
                          'button',
                          { type: 'button', class: 'btn btn--primary', onclick: onAdd },
                          t('Add'),
                          h('kbd', {}, KEYS.add),
                      )
                    : null,
            ),
            grid.el,
        ),
        grid,
        get keyword(): string {
            return input.value;
        },
        focus: () => input.focus(),
        show: (rows, shown) => grid.setRows(rows, shown),
    };
}
`;

/** The fields of a record, as its dialog asks for them. */
export const form = ({ module, record, Record, title }: IPageNames): string =>
    `import type { IFormSection } from '@dekui/desktop-shell';

import type { I${Record}Form } from '../../domain/interfaces/${record}-form.interface.ts';
import { t } from '../../${module}.text.ts';

export const ${screaming(record)}_FORM: readonly IFormSection<I${Record}Form>[] = [
    {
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
    `import { openFormDialog, type FormSave } from '@dekui/desktop-shell';

import type { I${Record}Form } from '../../domain/interfaces/${record}-form.interface.ts';
import { t } from '../../${module}.text.ts';
import { ${screaming(record)}_FORM } from '../constants/${record}-form.constants.ts';

/** Takes what is being edited and how it is written -> what was saved, or null when cancelled. */
export const edit${Record} = <Saved>(
    values: I${Record}Form | undefined,
    save: FormSave<I${Record}Form, Saved>,
): Promise<Saved | null> =>
    openFormDialog({
        title: values === undefined ? t('Add') : t('Edit'),
        schema: ${screaming(record)}_FORM,
        values,
        save,
    });
`;

export const presenter = ({
    module,
    viewName,
    record,
    Page,
    Record,
    serviceKey,
    permissions,
    createKey,
    updateKey,
    deleteKey,
}: IPageNames): string =>
    `import { localized, type IPage, type IPageContext } from '@dekui/desktop-shell';

import {
    confirmDelete,
    readAgainOnRefusal,
    showLoadError,
    writeThenReload,
} from '../../../../shared/presenter/page-data.util.ts';
import { closeKey, gridKeys } from '../../../../shared/presenter/page-keys.util.ts';
import { createPagedList } from '../../../../shared/presenter/paged-list.util.ts';
import { KEYS } from '../../../../shared/view/constants/keys.constants.ts';
import { ${permissions} } from '../domain/constants/permissions.constants.ts';
import type { I${Record} } from '../domain/models/${record}.model.ts';
import { to${Record}Draft, to${Record}Form } from '../domain/usecases/${record}-form.usecase.ts';
import { t } from '../${module}.text.ts';
import { create${Page}View } from '../view/${viewName}.view.ts';
import { edit${Record} } from '../view/components/${record}-dialog.component.ts';

export function create${Page}Presenter(ctx: IPageContext): IPage {
    const { ${serviceKey} } = ctx.services;
    // Hiding is a courtesy: the server refuses.
    const canAdd = ctx.isAllowed(${permissions}.${createKey});
    const canUpdate = ctx.isAllowed(${permissions}.${updateKey});

    const view = create${Page}View({
        canAdd,
        onFilter: () => list.search(),
        onPage: (page) => list.turn(page),
        onSort: () => list.resort(),
        onSearchKey: (event) => list.hold(event),
        onOpen: (row) => {
            if (canUpdate) void edit(row);
        },
        onAdd: () => void edit(),
    });
    const list = createPagedList({
        grid: view.grid,
        keyword: () => view.keyword,
        read: (query, signal) => ${serviceKey}.findListPage(query, { signal }),
        show: ({ rows, pagination }, shouldReset) => {
            view.show(rows, { meta: pagination, shouldReset });
        },
        onError: (error) => showLoadError(ctx, view.grid, error, list.reload),
        onNothing: () => {
            if (canAdd) void edit();
        },
    });

    async function edit(row?: I${Record}): Promise<void> {
        const saved = await edit${Record}(
            row === undefined ? undefined : to${Record}Form(row),
            // The form stays open until the server has answered, with what was typed if it refuses.
            readAgainOnRefusal(
                (values) => ${serviceKey}.save(to${Record}Draft(values), row?.id),
                list.reload,
            ),
        );
        if (saved === null) return;
        ctx.toast(t('Saved'), 'success');
        await list.reload();
    }

    async function remove(): Promise<void> {
        const row = view.grid.current;
        if (row === null) return;
        const name = \`\${row.code} \${localized(row.name)}\`;
        if (!(await confirmDelete(ctx, t('Delete this record?'), name))) return;
        await writeThenReload(ctx, () => ${serviceKey}.remove(row.id), t('Deleted'), list.reload);
    }

    return {
        el: view.el,
        keymap: [
            {
                keys: [KEYS.add, 'Enter'],
                label: t('Add'),
                permission: ${permissions}.${createKey},
                run: () => edit(),
            },
            {
                keys: [KEYS.remove],
                label: t('Delete'),
                permission: ${permissions}.${deleteKey},
                run: (): void => {
                    list.whenShown(() => void remove());
                },
            },
            ...gridKeys(view.grid),
            closeKey(ctx),
        ],
        focusDefault: view.focus,
        onActivate: list.reload,
        onClose: list.close,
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
        { class: 'list-page', tabindex: '-1' },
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
import { seedFrom, type IMockResource } from '@dekui/desktop-shell/mock';

export const mockResources: IMockResource[] = [];
`;

/** The table the pretend backend keeps for the page. */
export const resource = ({
    page,
    permissions,
    routeKey,
    createKey,
    updateKey,
    deleteKey,
}: IPageNames): string =>
    `{
    type: '${page}',
    columns: ['code', 'name_th', 'name_en'],
    required: ['code', 'name_th'],
    unique: ['code'],
    seed: seedFrom('data/${page}.json'),
    permissions: {
        read: ${permissions}.${routeKey},
        create: ${permissions}.${createKey},
        update: ${permissions}.${updateKey},
        delete: ${permissions}.${deleteKey},
    },
}`;

export const test = (
    {
        module,
        page,
        record,
        Record,
        permissions,
        routeKey,
        createKey,
        updateKey,
        deleteKey,
    }: IPageNames,
    { hasMock }: { hasMock: boolean },
): string => {
    const imports = `import assert from 'node:assert/strict';
import { test } from 'node:test';
`;
    const rules = `import { to${Record}Draft } from '../${module}/domain/usecases/${record}-form.usecase.ts';
import { is${Record} } from '../${module}/domain/models/${record}.model.ts';

test('${page}: what the server answers is taken only as a whole record', () => {
    const record = { id: '1', code: 'A1', name: { th: 'ก', en: null } };
    assert.equal(is${Record}(record), true);
    assert.equal(is${Record}({ id: '1', name: record.name }), false);
    assert.equal(is${Record}({ ...record, name: 'ก' }), false);
});

test('${page}: typed text is trimmed, and an empty optional field is null', () => {
    assert.deepEqual(to${Record}Draft({ code: ' A1 ', name_th: 'ก ', name_en: ' ' }), {
        code: 'A1',
        name: { th: 'ก', en: null },
    });
});
`;
    if (!hasMock) return `${imports}\n${rules}`;
    return `${imports}import { ApiClient, ApiError, type IUser } from '@dekui/desktop-shell';
import { createMockFetch } from '@dekui/desktop-shell/mock';

import { mockResources } from '../mock/index.ts';
import { ${Record}Repository } from '../${module}/infrastructure/repositories/${record}.repository.ts';
import { ${permissions} } from '../${module}/domain/constants/permissions.constants.ts';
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

/** The repository on the tables of this context, started with these rows. */
function repositoryOn(rows: object[], held?: () => string[]): ${Record}Repository {
    const resources = mockResources.map((resource) => ({
        ...resource,
        seed: (): Promise<unknown> => Promise.resolve(rows),
    }));
    const fetch = createMockFetch({
        resources,
        storage: memory(),
        prefix: '',
        basePath: '/api',
        ...(held === undefined
            ? {}
            : {
              session: (): IUser => ({ id: 'u1', fullname: 'A. Clerk', permissions: held() }),
          }),
    });
    return new ${Record}Repository({ api: new ApiClient({ baseUrl: '/api', fetch }) });
}

const all = { page: 1, limit: 100, sort: undefined, search: '' };

test('${page}: saving adds, then changes, and removing takes it out', async () => {
    const repository = repositoryOn([]);
    const added = await repository.save({ code: 'A1', name: { th: 'ก', en: null } });
    await repository.save({ code: 'A1', name: { th: 'ก', en: 'A' } }, added.id);
    assert.deepEqual(
        (await repository.findListPage(all)).rows.map((row) => row.name),
        [{ th: 'ก', en: 'A' }],
    );
    await repository.remove(added.id);
    assert.deepEqual((await repository.findListPage(all)).rows, []);
});

test('${page}: the list is searched, ordered and cut into pages by the server', async () => {
    const repository = repositoryOn([
        { id: '1', code: 'B2', name_th: 'สอง', name_en: null },
        { id: '2', code: 'A1', name_th: 'หนึ่ง', name_en: 'First' },
        { id: '3', code: 'C3', name_th: 'สาม', name_en: 'Third' },
    ]);
    const codes = async (query: Partial<typeof all>): Promise<string[]> =>
        (await repository.findListPage({ ...all, ...query })).rows.map(({ code }) => code);
    assert.deepEqual(await codes({}), ['A1', 'B2', 'C3']);
    assert.deepEqual(await codes({ search: ' b2 ' }), ['B2']);
    assert.deepEqual(await codes({ search: 'FIRST' }), ['A1']);
    assert.deepEqual(await codes({ search: 'สอง' }), ['B2']);
    assert.deepEqual(await codes({ search: 'nothing' }), []);
    const second = await repository.findListPage({ ...all, page: 2, limit: 2 });
    assert.deepEqual(
        second.rows.map(({ code }) => code),
        ['C3'],
    );
    assert.equal(second.pagination.total, 3);
});

test('${page}: a list that was given up, as by a page that closed, is not read', async () => {
    const repository = repositoryOn([]);
    const isGivenUp = (error: unknown): boolean => error instanceof ApiError && error.isAborted;
    await assert.rejects(repository.findListPage(all, { signal: AbortSignal.abort() }), isGivenUp);
});

test('${page}: the table takes each request only from a user who holds its permission', async () => {
    let held: string[] = [];
    const repository = repositoryOn([], () => held);
    const draft = { code: 'A1', name: { th: 'ก', en: null } };
    const isRefused = (error: unknown): boolean => error instanceof ApiError && error.status === 403;

    await assert.rejects(repository.findListPage(all), isRefused);
    held = [${permissions}.${routeKey}];
    await assert.rejects(repository.save(draft), isRefused);
    held = [${permissions}.${createKey}];
    const added = await repository.save(draft);
    await assert.rejects(repository.save(draft, added.id), isRefused);
    held = [${permissions}.${updateKey}];
    await repository.save(draft, added.id);
    await assert.rejects(repository.remove(added.id), isRefused);
    held = [${permissions}.${deleteKey}];
    await repository.remove(added.id);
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
