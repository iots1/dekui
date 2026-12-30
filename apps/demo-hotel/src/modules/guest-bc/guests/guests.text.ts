/** The words of the guests module. */
import { createTranslator, type Translate } from '@dekui/desktop-shell';

import { COMMON_THAI } from '../../../shared/shared.text.ts';

const THAI = {
    Address: 'ที่อยู่',
    Guests: 'ผู้เข้าพัก',
    'Find and register guests': 'ค้นหาและลงทะเบียนผู้เข้าพัก',
    'Search guests': 'ค้นหาผู้เข้าพัก',
    'Search by name, phone or e-mail': 'ค้นด้วยชื่อ โทรศัพท์ หรืออีเมล',
    'No guest found': 'ไม่พบผู้เข้าพัก',
    Name: 'ชื่อ',
    'Name (Thai)': 'ชื่อ (ไทย)',
    'Name (English)': 'ชื่อ (อังกฤษ)',
    Phone: 'โทรศัพท์',
    'E-mail': 'อีเมล',
    'New guest': 'เพิ่มผู้เข้าพัก',
    'Edit guest': 'แก้ไขผู้เข้าพัก',
    'Guest saved': 'บันทึกผู้เข้าพักแล้ว',
    'Guest deleted': 'ลบผู้เข้าพักแล้ว',
    '{name} has reservations and cannot be deleted': '{name} มีการจองอยู่ ลบไม่ได้',
    'Delete this guest?': 'ลบผู้เข้าพักคนนี้?',
    'Reservations of guest': 'การจองของคนนี้',
    'Guest · {phone}': 'ผู้เข้าพัก · {phone}',
} as const;

export const t: Translate<keyof typeof THAI | keyof typeof COMMON_THAI> = createTranslator({
    ...COMMON_THAI,
    ...THAI,
});
