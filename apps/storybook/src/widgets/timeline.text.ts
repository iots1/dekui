import { createTranslator, type Translate } from '@dekui/desktop-shell';

const THAI = {
    'Bookings of rooms': 'การจองห้อง',
    Room: 'ห้อง',
    Booked: 'จองแล้ว',
    Staying: 'กำลังเข้าพัก',
    Closed: 'ปิดซ่อม',
    'Opened {what}': 'เปิด {what}',
    'free nights': 'คืนว่าง',
    'Days on screen: {from} to {to}': 'วันที่แสดง: {from} ถึง {to}',
    'Moved {what}': 'ย้าย {what} แล้ว',
    'Arrows move · Shift+←→ selects · Enter opens · M moves · E changes the end · PgUp/PgDn · Home':
        'ลูกศรเลื่อน · Shift+←→ เลือกหลายวัน · Enter เปิด · M ย้าย · E เปลี่ยนวันสิ้นสุด · PgUp/PgDn · Home',
};

export const t: Translate<keyof typeof THAI> = createTranslator(THAI);
