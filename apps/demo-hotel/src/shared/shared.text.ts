/** Words that more than two modules, or the code in shared/, show. A module spreads them in. */
import { createTranslator, type Translate } from '@dekui/desktop-shell';

export const COMMON_THAI = {
    Cancel: 'ยกเลิก',
    Close: 'ปิด',
    Day: 'วัน',
    Delete: 'ลบ',
    Guest: 'ผู้เข้าพัก',
    Month: 'เดือน',
    'Next page': 'หน้าถัดไป',
    'Previous page': 'หน้าก่อน',
    Room: 'ห้อง',
    Rooms: 'ห้อง',
    Schedule: 'กำหนดการ',
    Sort: 'เรียงลำดับ',
    Status: 'สถานะ',
    Week: 'สัปดาห์',
} as const;

export const t: Translate<keyof typeof COMMON_THAI> = createTranslator(COMMON_THAI);
