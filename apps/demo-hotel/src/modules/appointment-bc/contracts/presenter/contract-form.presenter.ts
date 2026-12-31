/** Asking for the terms of a contract, new or still a draft. */
import {
    joinFacts,
    localized,
    messageOf,
    todayIso,
    type ILookupItem,
    type IPageContext,
} from '@dekui/desktop-shell';

import type { HeldRead } from '../../../../shared/presenter/types/held-read.type.ts';
import { GUEST_PICK_LIMIT } from '../../../guest-bc/guests/domain/constants/pick.constants.ts';
import type { IGuestName } from '../../../guest-bc/guests/domain/interfaces/guest-name.interface.ts';
import { t } from '../contracts.text.ts';
import { checkTerms, isContractTerms, nextNumber, termsOf } from '../domain/contract.model.ts';
import type { ContractDraft } from '../domain/types/contract-draft.type.ts';
import type { Contract } from '../domain/types/contract.type.ts';
import { askTerms } from '../view/components/contract-dialog.component.ts';
import { TERMS_TEXTS } from './constants/refusal-texts.constants.ts';
import { readTermsChoices } from './terms-choices.util.ts';

const tenantItemOf = ({ id, name }: IGuestName): ILookupItem => ({ id, label: localized(name) });

/** -> the saved contract, or null when cancelled, given up or already being opened. */
export async function editTerms(
    ctx: IPageContext,
    reading: HeldRead,
    contract?: Contract,
): Promise<Contract | null> {
    const { contracts, guests, rooms } = ctx.services;
    const choices = await reading(() => readTermsChoices(contract?.guest_id, { guests, rooms }));
    if (choices === undefined) return null;
    const { tenant, rooms: allRooms } = choices.value;
    const findTenants = async (keyword: string): Promise<ILookupItem[]> => {
        try {
            return (await guests.search(keyword, GUEST_PICK_LIMIT)).map(tenantItemOf);
        } catch (error) {
            ctx.toast(messageOf(error), 'error');
            return [];
        }
    };
    const values = await askTerms({
        title: contract === undefined ? t('New contract') : t('Edit contract'),
        values:
            contract === undefined
                ? { start_date: todayIso(), months: 12, payment_due_day: 5 }
                : termsOf(contract),
        findTenants,
        tenant: tenant === undefined ? undefined : tenantItemOf(tenant),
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
