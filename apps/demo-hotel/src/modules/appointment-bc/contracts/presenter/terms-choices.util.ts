/** What is read before the form of a contract opens. Guests are asked for by name, in the form. */
import type { ITermsChoices } from './interfaces/terms-choices.interface.ts';
import type { ITermsServices } from './interfaces/terms-services.interface.ts';

export async function readTermsChoices(
    tenantId: string | undefined,
    { guests, rooms }: ITermsServices,
): Promise<ITermsChoices> {
    const [[tenant], allRooms] = await Promise.all([
        guests.findNamesByIds(tenantId === undefined ? [] : [tenantId]),
        rooms.findAll(),
    ]);
    return { tenant, rooms: allRooms };
}
