/** Asking for the terms of a contract, new or still a draft. */
import {
    joinFacts,
    localized,
    todayIso,
    type ILookupItem,
    type IPageContext,
} from '@dekui/desktop-shell';

import { readLookup } from '../../../../shared/presenter/lookup-read.util.ts';
import { readAgainOnRefusal } from '../../../../shared/presenter/page-data.util.ts';
import { GUEST_PICK_LIMIT } from '../../../guest-bc/guests/domain/constants/pick.constants.ts';
import type { IGuestName } from '../../../guest-bc/guests/domain/models/guest-name.model.ts';
import { t } from '../contracts.text.ts';
import type { IContract } from '../domain/models/contract.model.ts';
import { checkTerms, termsOf } from '../domain/usecases/terms.usecase.ts';
import { askTerms } from '../view/components/contract-dialog.component.ts';
import type { IContractDialogOptions } from '../view/interfaces/contract-dialog-options.interface.ts';
import { TERMS_TEXTS } from './constants/refusal-texts.constants.ts';
import type { ITermsEditDeps } from './interfaces/terms-edit-deps.interface.ts';
import { readTermsChoices } from './terms-choices.util.ts';
import { createTermsSave } from './terms-save.util.ts';

const tenantItemOf = ({ id, name }: IGuestName): ILookupItem => ({ id, label: localized(name) });

/** -> the saved contract, or null when cancelled, given up or already being opened. */
export async function editTerms(
    ctx: IPageContext,
    { reading, reload }: ITermsEditDeps,
    contract?: IContract,
): Promise<IContract | null> {
    const { contracts, guests, rooms } = ctx.services;
    const choices = await reading(() => readTermsChoices(contract?.guest_id, { guests, rooms }));
    if (choices === undefined) return null;
    const { tenant, rooms: allRooms } = choices.value;
    const findTenants = (keyword: string, signal: AbortSignal): Promise<ILookupItem[]> =>
        readLookup(ctx, signal, async () =>
            (await guests.search(keyword, GUEST_PICK_LIMIT, { signal })).map(tenantItemOf),
        );
    const options: IContractDialogOptions = {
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
    };
    const save = createTermsSave({ contracts, today: todayIso(), contract });
    return askTerms(options, readAgainOnRefusal(save, reload));
}
