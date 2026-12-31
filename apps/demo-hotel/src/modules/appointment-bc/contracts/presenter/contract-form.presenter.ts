/** Asking for the terms of a contract, new or still a draft. */
import { joinFacts, localized, todayIso, type IPageContext } from '@dekui/desktop-shell';

import { t } from '../contracts.text.ts';
import { checkTerms, isContractTerms, nextNumber, termsOf } from '../domain/contract.model.ts';
import type { ContractDraft } from '../domain/types/contract-draft.type.ts';
import type { Contract } from '../domain/types/contract.type.ts';
import { askTerms } from '../view/components/contract-dialog.component.ts';
import { TERMS_TEXTS } from './constants/refusal-texts.constants.ts';

/** -> the saved contract, or null when cancelled. */
export async function editTerms(ctx: IPageContext, contract?: Contract): Promise<Contract | null> {
    const { contracts, guests, rooms } = ctx.services;
    const [allGuests, allRooms] = await Promise.all([guests.findAll(), rooms.findAll()]);
    const values = await askTerms({
        title: contract === undefined ? t('New contract') : t('Edit contract'),
        values:
            contract === undefined
                ? { start_date: todayIso(), months: 12, payment_due_day: 5 }
                : termsOf(contract),
        guests: allGuests.map((guest) => ({ value: guest.id, label: localized(guest.name) })),
        rooms: allRooms
            .filter(({ status }) => status !== 'MAINTENANCE')
            .map((room) => ({
                value: room.id,
                code: room.number,
                label: joinFacts([room.number, localized(room.type)]),
            })),
        check: (typed) =>
            checkTerms(typed).map(({ field, code }) => ({ field, message: TERMS_TEXTS[code] })),
    });
    // Every field is required, so the dialog closes only with all of them.
    if (values === null || !isContractTerms(values)) return null;
    const year = todayIso().slice(0, 4);
    const draft: ContractDraft = {
        ...values,
        contract_number:
            contract?.contract_number ?? nextNumber(await contracts.findNumberedIn(year), year),
        status: 'DRAFT',
    };
    return contracts.save(draft, contract?.id);
}
