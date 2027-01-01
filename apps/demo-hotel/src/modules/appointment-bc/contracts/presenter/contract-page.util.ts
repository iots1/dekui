/** What the list reads for one question: a page of contracts, and the tenants and rooms it names. */
import { localized, type IReadOptions } from '@dekui/desktop-shell';

import type { IListQuery } from '../../../../shared/domain/interfaces/list-query.interface.ts';
import { STATUS_LABELS } from '../domain/constants/status.constants.ts';
import type { IContractPageServices } from './interfaces/contract-page-services.interface.ts';
import type { IContractPage } from './interfaces/contract-page.interface.ts';

export async function readContractPage(
    query: IListQuery,
    { contracts, guests, rooms }: IContractPageServices,
    options: IReadOptions = {},
): Promise<IContractPage> {
    const needle = query.search.trim().toLowerCase();
    // The rooms are those of the house; the guests grow with time, so the server is asked.
    const [allRooms, named] = await Promise.all([
        rooms.findAll(options),
        needle === '' ? null : guests.findByName(needle, options),
    ]);
    const roomIds =
        needle === ''
            ? []
            : allRooms
                  .filter(({ number }) => number.toLowerCase().includes(needle))
                  .map(({ id }) => id);
    const guestIds = named?.rows.map(({ id }) => id) ?? [];
    const found = await contracts.findListPage({ ...query, guestIds, roomIds }, options);
    const tenantIds = found.rows.map(({ guest_id }) => guest_id);
    const tenants = await guests.findNamesByIds(tenantIds, options);
    return {
        rows: found.rows.map((contract) => ({
            id: contract.id,
            contract_number: contract.contract_number,
            tenant: localized(tenants.find(({ id }) => id === contract.guest_id)?.name),
            room: allRooms.find(({ id }) => id === contract.room_id)?.number ?? '?',
            start_date: contract.start_date,
            months: contract.months,
            monthly_rent: contract.monthly_rent,
            status: STATUS_LABELS[contract.status],
        })),
        pagination: found.pagination,
        contracts: found.rows,
        isCut: named !== null && named.pagination.total > named.rows.length,
    };
}
