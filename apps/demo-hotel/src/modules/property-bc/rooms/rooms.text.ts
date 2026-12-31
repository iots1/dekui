/** The words of the rooms module. */
import { createTranslator, type Translate } from '@dekui/desktop-shell';

import { COMMON_THAI } from '../../../shared/shared.text.ts';

const THAI = {
    'Room plan': 'ผังห้อง',
    'Which room is free': 'ห้องไหนว่าง',
    'Floor {floor}': 'ชั้น {floor}',
    Ready: 'พร้อม',
    Arriving: 'รอเข้าพัก',
    Occupied: 'มีผู้เข้าพัก',
    Cleaning: 'รอทำความสะอาด',
    Maintenance: 'ปิดซ่อม',
    'Nobody is due in this room': 'ไม่มีใครรอเข้าห้องนี้',
    'Checked in': 'เช็กอินแล้ว',
    'Nobody is in this room': 'ห้องนี้ไม่มีผู้เข้าพัก',
    'Checked out. Room {room} needs cleaning': 'เช็กเอาต์แล้ว ห้อง {room} รอทำความสะอาด',
    'Room {room} updated': 'อัปเดตห้อง {room} แล้ว',
    'Check in': 'เช็กอิน',
    'Check out': 'เช็กเอาต์',
    'Mark ready': 'พร้อมใช้งาน',
    'Mark for cleaning': 'ส่งทำความสะอาด',
    'Close for maintenance': 'ปิดซ่อม',
    'Reservations of this room': 'การจองของห้องนี้',
    'Room {room}': 'ห้อง {room}',
    'Only a booked stay can be checked in': 'เช็กอินได้เฉพาะรายการที่จองไว้',
    'The guest is not due yet': 'ยังไม่ถึงวันเข้าพัก',
    'This stay has already ended': 'การเข้าพักนี้สิ้นสุดแล้ว',
    'Room {room} is not ready': 'ห้อง {room} ยังไม่พร้อม',
    'The guest is not checked in': 'ผู้เข้าพักยังไม่ได้เช็กอิน',
    'Room {room} is marked for cleaning, but the stay is still checked in. Check out again. ({reason})':
        'ห้อง {room} ถูกส่งทำความสะอาดแล้ว แต่การเข้าพักยังไม่ได้เช็กเอาต์ กรุณาเช็กเอาต์อีกครั้ง ({reason})',
} as const;

export const t: Translate<keyof typeof THAI | keyof typeof COMMON_THAI> = createTranslator({
    ...COMMON_THAI,
    ...THAI,
});
