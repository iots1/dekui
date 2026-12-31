import { createAttachmentList, formatCombo, h, isOpenableUrl } from '@dekui/desktop-shell';

import { t } from '../contracts.text.ts';
import type { IContractFile } from '../domain/interfaces/contract-file.interface.ts';
import type { ILeaseData } from '../interfaces/lease-data.interface.ts';
import { buildLease } from '../lease.text.ts';
import type { ILeaseDocumentViewOptions } from './interfaces/lease-document-view-options.interface.ts';
import type { ILeaseDocumentView } from './interfaces/lease-document-view.interface.ts';

const signature = ({ role, name }: { role: string; name: string }): HTMLElement =>
    h(
        'div',
        { class: 'lease__signer' },
        h('p', {}, 'ลงชื่อ ................................................'),
        h('p', {}, `(${name === '' ? '................................................' : name})`),
        h('p', {}, role),
    );

function paper(data: ILeaseData): HTMLElement {
    const lease = buildLease(data);
    const signers = (): HTMLElement =>
        h('div', { class: 'lease__signers' }, lease.signers.map(signature));
    const { attachment } = lease;
    return h(
        'article',
        { class: 'lease', lang: 'th' },
        h('h2', { class: 'lease__title' }, lease.title),
        h(
            'div',
            { class: 'lease__head' },
            lease.head.map((line) => h('p', {}, line)),
        ),
        lease.preamble.map((text) => h('p', { class: 'lease__text' }, text)),
        lease.clauses.map((clause, index) =>
            h(
                'section',
                {},
                h('h3', {}, `ข้อ ${index + 1} ${clause.title}`),
                clause.paragraphs.map((text) => h('p', { class: 'lease__text' }, text)),
            ),
        ),
        h('p', { class: 'lease__text' }, lease.closing),
        signers(),
        h(
            'section',
            { class: 'lease__attachment' },
            h('h3', {}, attachment.title),
            h('p', {}, attachment.room),
            h(
                'table',
                {},
                h(
                    'thead',
                    {},
                    h(
                        'tr',
                        {},
                        attachment.columns.map((title) => h('th', {}, title)),
                    ),
                ),
                h(
                    'tbody',
                    {},
                    attachment.items.map(([name, quantity], index) =>
                        h(
                            'tr',
                            {},
                            h('td', {}, index + 1),
                            h('td', {}, name),
                            h('td', {}, quantity),
                            h('td', {}),
                            h('td', {}),
                            h('td', {}),
                        ),
                    ),
                ),
            ),
            h('p', {}, attachment.note),
            signers(),
        ),
    );
}

export function createLeaseDocumentView({
    onPrint,
    onSign,
    onEnd,
    onAddFile,
    onOpenFile,
    onRemoveFile,
}: ILeaseDocumentViewOptions): ILeaseDocumentView {
    const scroller = h('div', {
        class: 'lease-page__scroll',
        tabindex: 0,
        'aria-label': t('Rental contract'),
    });
    const state = h('p', { class: 'lease-page__state', role: 'status' });
    const signButton = h(
        'button',
        { type: 'button', class: 'btn btn--primary', hidden: true, onclick: onSign },
        t('Mark as signed'),
        h('kbd', {}, 'Alt+S'),
    );
    const endButton = h(
        'button',
        { type: 'button', class: 'btn', hidden: true, onclick: onEnd },
        t('End the contract'),
        h('kbd', {}, 'Alt+X'),
    );
    const files = createAttachmentList<IContractFile>({
        label: t('Scans of the signed contract'),
        button: t('Attach a scan'),
        keys: 'Alt+U',
        onAdd: onAddFile,
        onOpen: onOpenFile,
        onRemove: onRemoveFile,
    });
    files.el.classList.add('lease-page__files');
    // Who may do what is known with the contract: nothing is offered before `show`.
    files.el.hidden = true;
    // The kit's list always draws the button that asks for a file, so it is hidden from here.
    const attachButton = files.el.querySelector<HTMLButtonElement>(':scope > button');
    if (attachButton !== null) attachButton.hidden = true;

    return {
        el: h(
            'div',
            { class: 'list-page lease-page' },
            h('h1', { class: 'sr-only' }, t('Rental contract')),
            h(
                'div',
                { class: 'toolbar' },
                state,
                h(
                    'button',
                    { type: 'button', class: 'btn', onclick: onPrint },
                    t('Print'),
                    h('kbd', {}, formatCombo('Mod+P')),
                ),
                signButton,
                endButton,
            ),
            // One cell of the page's grid: the toolbar is the other.
            h('div', { class: 'lease-page__body' }, files.el, scroller),
        ),
        show(data, { message, canSign, canEnd, hasFiles, canAttach }): void {
            files.el.hidden = !hasFiles;
            if (attachButton !== null) attachButton.hidden = !canAttach;
            scroller.replaceChildren(paper(data));
            state.textContent = message;
            signButton.hidden = !canSign;
            endButton.hidden = !canEnd;
        },
        focus: () => scroller.focus(),
        showFiles: files.set,
        pickFile: files.pick,
        setUploading: files.setBusy,
        openLink(url): boolean {
            if (!isOpenableUrl(url, document.baseURI)) return false;
            const tab = window.open(url, '_blank');
            if (tab !== null) tab.opener = null;
            return tab !== null;
        },
        print(): void {
            const page = scroller.firstElementChild;
            if (page === null) return;
            document.querySelector('.print-sheet')?.remove();
            const sheet = h('div', { class: 'print-sheet' }, page.cloneNode(true) as HTMLElement);
            document.body.append(sheet);
            const tidy = (): void => {
                sheet.remove();
            };
            window.addEventListener('afterprint', tidy, { once: true });
            window.print();
        },
    };
}
