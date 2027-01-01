import type { IContract } from '../models/contract.model.ts';

/** What every contract number of a year starts with. */
export const numberPrefixOf = (year: string): string => `L-${year}-`;

/** L-2027-0001, counting on from the highest of that year. */
export function nextNumber(contracts: Pick<IContract, 'contract_number'>[], year: string): string {
    const prefix = numberPrefixOf(year);
    // What follows the prefix in another form, such as `0009-R1`, would make the next one NaN.
    const highest = contracts
        .filter(({ contract_number }) => contract_number.startsWith(prefix))
        .map(({ contract_number }) => contract_number.slice(prefix.length))
        .filter((serial) => /^\d+$/.test(serial))
        .reduce((max, serial) => Math.max(max, Number(serial)), 0);
    return `${prefix}${String(highest + 1).padStart(4, '0')}`;
}
