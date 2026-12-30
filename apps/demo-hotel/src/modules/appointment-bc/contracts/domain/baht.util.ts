/** An amount in Thai words, as contracts and receipts write it beside the figures. */
import { LOCALE_TAGS } from '@dekui/desktop-shell';

const DIGITS = ['', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า'];
const PLACES = ['', 'สิบ', 'ร้อย', 'พัน', 'หมื่น', 'แสน'];
const MILLION = 1_000_000;

/** A whole number above zero. */
function words(value: number): string {
    const millions = Math.floor(value / MILLION);
    const rest = String(value % MILLION);
    let out = millions > 0 ? `${words(millions)}ล้าน` : '';
    for (let index = 0; index < rest.length; index += 1) {
        const digit = Number(rest.charAt(index));
        const place = rest.length - 1 - index;
        if (digit === 0) continue;
        if (place === 1 && digit === 1) out += 'สิบ';
        else if (place === 1 && digit === 2) out += 'ยี่สิบ';
        // A last one after anything else is read differently.
        else if (place === 0 && digit === 1 && value > 10) out += 'เอ็ด';
        else out += `${DIGITS[digit] ?? ''}${PLACES[place] ?? ''}`;
    }
    return out;
}

export function bahtText(amount: number): string {
    const satang = Math.round(amount * 100);
    const baht = Math.floor(satang / 100);
    const left = satang % 100;
    const whole = baht > 0 ? `${words(baht)}บาท` : left > 0 ? '' : 'ศูนย์บาท';
    return `${whole}${left > 0 ? `${words(left)}สตางค์` : 'ถ้วน'}`;
}

/** 12000 -> 12,000, as the papers and the questions of a lease write an amount. */
export const formatAmount = (amount: number): string => amount.toLocaleString(LOCALE_TAGS.th);
