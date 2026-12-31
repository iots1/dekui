/** The paper of one contract: read it, print it, and say it was signed. */
import {
    formatDate,
    formatDateLong,
    holdKeyboard,
    joinFacts,
    localized,
    messageOf,
    todayIso,
    type IPage,
    type IPageContext,
} from '@dekui/desktop-shell';

import { closeKey } from '../../../../shared/presenter/page-keys.util.ts';
import { createSingleRead } from '../../../../shared/presenter/single-read.util.ts';
import { KEYS } from '../../../../shared/view/constants/keys.constants.ts';
import type { IGuest } from '../../../guest-bc/guests/domain/interfaces/guest.interface.ts';
import type { IRoom } from '../../../property-bc/rooms/domain/interfaces/room.interface.ts';
import { t } from '../contracts.text.ts';
import { bahtText, formatAmount } from '../domain/baht.util.ts';
import { CONTRACTS_PERMISSIONS } from '../domain/constants/permissions.constants.ts';
import { canHoldScan } from '../domain/contract-file.model.ts';
import { endDateOf } from '../domain/contract.model.ts';
import { partiesOf, sign, writeSigning } from '../domain/signing.usecase.ts';
import type { Contract } from '../domain/types/contract.type.ts';
import { createLeaseDocumentView } from '../view/lease-document.view.ts';
import { endSigned } from './contract-ending.presenter.ts';
import { createContractFiles } from './contract-files.presenter.ts';
import { editTerms } from './contract-form.presenter.ts';
import { signingTextOf } from './refusal-text.util.ts';

const money = (amount: number): string => `${formatAmount(amount)} บาท (${bahtText(amount)})`;

export function createLeasePresenter(ctx: IPageContext): IPage {
    const { contracts, guests, rooms, reservations } = ctx.services;
    const id = ctx.params['contract'] ?? '';
    let shown: { contract: Contract; guest: IGuest; room: IRoom } | null = null;
    const reading = createSingleRead();

    const scans = createContractFiles(ctx, () => view);
    const view = createLeaseDocumentView({
        onPrint: () => view.print(),
        onSign: () => void markSigned(),
        onEnd: () => void end(),
        onAddFile: (file) => void scans.add(file),
        onOpenFile: (file) => void scans.open(file),
        onRemoveFile: (file) => void scans.remove(file),
    });

    function attach(): void {
        if (shown === null) return;
        if (canHoldScan(shown.contract)) view.pickFile();
        else ctx.toast(t('Sign the contract before attaching a scan'), 'error');
    }

    function standingOf(contract: Contract): string {
        if (contract.status === 'DRAFT') {
            return t('Draft. Print two copies, sign them, then mark it as signed');
        }
        if (contract.status === 'SIGNED') return t('Signed. It can no longer be changed');
        return t('Ended {date}. Return {amount} of the deposit by {due}', {
            date: formatDate(contract.move_out_date),
            amount: formatAmount(contract.deposit_refund ?? 0),
            due: formatDate(contract.refund_due_date),
        });
    }

    function render({ contract, guest, room }: NonNullable<typeof shown>): void {
        const parties = partiesOf(contract, guest);
        const blank = '................';
        view.show(
            {
                number: contract.contract_number,
                signedDate:
                    contract.signed_date === null
                        ? blank
                        : formatDateLong(contract.signed_date, 'th'),
                lessor: {
                    name: parties.lessor_name,
                    address: parties.lessor_address,
                    phone: parties.lessor_phone,
                    signatory: parties.lessor_signatory,
                },
                tenant: {
                    name: parties.tenant_name,
                    address: parties.tenant_address === '' ? blank : parties.tenant_address,
                    phone: parties.tenant_phone,
                },
                room: {
                    number: room.number,
                    floor: room.floor,
                    type: room.type.th ?? room.type.en ?? '',
                },
                months: contract.months,
                startDate: formatDateLong(contract.start_date, 'th'),
                endDate: formatDateLong(endDateOf(contract), 'th'),
                rent: money(contract.monthly_rent),
                deposit: money(contract.deposit_amount),
                advance: money(contract.advance_rent),
                dueDay: contract.payment_due_day,
            },
            {
                message: standingOf(contract),
                canSign: contract.status === 'DRAFT' && ctx.isAllowed(CONTRACTS_PERMISSIONS.sign),
                canEnd: contract.status === 'SIGNED' && ctx.isAllowed(CONTRACTS_PERMISSIONS.end),
                hasFiles: canHoldScan(contract),
                canAttach: ctx.isAllowed(CONTRACTS_PERMISSIONS.attachFile),
            },
        );
    }

    async function load(): Promise<void> {
        try {
            const contract = await contracts.findOne(id);
            const [[guest], allRooms] = await Promise.all([
                guests.findByIds([contract.guest_id]),
                rooms.findAll(),
            ]);
            const room = allRooms.find(({ id }) => id === contract.room_id);
            if (guest === undefined || room === undefined) {
                ctx.toast(t('The tenant or the room of this contract is gone'), 'error');
                return;
            }
            shown = { contract, guest, room };
            ctx.setTitle(joinFacts([contract.contract_number, localized(guest.name)]));
            render(shown);
            if (canHoldScan(contract)) await scans.load(contract.id);
            // The window held the keyboard while there was nothing to give it to.
            if (document.activeElement === view.el.closest('.window')) view.focus();
        } catch (error) {
            ctx.toast(messageOf(error), 'error');
        }
    }

    async function tellHalfSigned(roomNumber: string, reason: string): Promise<void> {
        await ctx.dialog({
            title: t('The contract is not marked as signed'),
            body: t(
                'Room {room} is booked, but the contract is not marked as signed. In Reservations, show all reservations, cancel that stay, then mark the contract as signed again. ({reason})',
                { room: roomNumber, reason },
            ),
            actions: [{ label: t('Close'), value: true, key: KEYS.back, isPrimary: true }],
        });
    }

    async function markSigned(): Promise<void> {
        if (shown === null) return;
        const { contract, guest, room } = shown;
        try {
            const holding = await reading(() =>
                holdKeyboard(reservations.findHoldingRoom(room.id)),
            );
            if (holding === undefined || holding === null) return;
            const stays = holding.value;
            const outcome = sign(contract, { guest, room, stays, today: todayIso() });
            if (outcome.error !== undefined) {
                ctx.toast(signingTextOf(outcome.error), 'error');
                return;
            }
            const isConfirmed = await ctx.dialog({
                title: t('Has this contract been signed?'),
                body: t('It can no longer be changed, and room {room} is booked until {date}.', {
                    room: room.number,
                    date: formatDateLong(endDateOf(contract)),
                }),
                actions: [
                    { label: t('Yes, signed'), value: true, key: KEYS.yes },
                    { label: t('Not yet'), value: null, key: KEYS.back, isPrimary: true },
                ],
            });
            if (isConfirmed !== true) return;
            const services = { reservations, contracts };
            const { error } = await writeSigning(contract.id, outcome.result, services);
            // A dialog stays until it is read: there is something to do about it.
            if (error !== undefined) await tellHalfSigned(room.number, messageOf(error.cause));
            else
                ctx.toast(
                    t('Contract signed. Room {room} is booked', { room: room.number }),
                    'success',
                );
            await load();
        } catch (error) {
            ctx.toast(messageOf(error), 'error');
            // After a refusal too: the screen must show what is really there.
            await load();
        }
    }

    async function end(): Promise<void> {
        if (shown === null) return;
        if (shown.contract.status !== 'SIGNED') {
            ctx.toast(t('Only a signed contract can be ended'), 'error');
            return;
        }
        try {
            if (await endSigned(ctx, shown.contract, shown.room)) await load();
        } catch (error) {
            ctx.toast(messageOf(error), 'error');
            await load();
        }
    }

    async function edit(): Promise<void> {
        if (shown === null) return;
        if (shown.contract.status !== 'DRAFT') {
            ctx.toast(t('A signed contract cannot be changed'), 'error');
            return;
        }
        try {
            if ((await editTerms(ctx, reading, shown.contract)) === null) return;
            ctx.toast(t('Saved'), 'success');
            await load();
        } catch (error) {
            ctx.toast(messageOf(error), 'error');
            await load();
        }
    }

    return {
        el: view.el,
        keymap: [
            { keys: ['Mod+P'], label: t('Print'), run: view.print },
            {
                keys: ['Alt+S'],
                label: t('Mark as signed'),
                permission: CONTRACTS_PERMISSIONS.sign,
                run: markSigned,
            },
            {
                keys: [KEYS.edit],
                label: t('Edit'),
                permission: CONTRACTS_PERMISSIONS.update,
                run: edit,
            },
            {
                keys: ['Alt+X'],
                label: t('End the contract'),
                permission: CONTRACTS_PERMISSIONS.end,
                run: end,
            },
            {
                keys: ['Alt+U'],
                label: t('Attach a scan'),
                permission: CONTRACTS_PERMISSIONS.attachFile,
                run: attach,
            },
            closeKey(ctx),
        ],
        focusDefault: view.focus,
        onActivate: load,
    };
}
