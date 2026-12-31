/** The words of the calendar stories. */
import { createTranslator, type Translate } from '@dekui/desktop-shell';

const THAI = {
    Calendar: 'ปฏิทิน',
    'Small month': 'ปฏิทินเล็ก',
    View: 'มุมมอง',
    Month: 'เดือน',
    Week: 'สัปดาห์',
    Day: 'วัน',
    List: 'กำหนดการ',
    Meeting: 'ประชุม',
    'Fire drill': 'ซ้อมหนีไฟ',
    'Pool cleaning': 'ล้างสระว่ายน้ำ',
    'Trade fair': 'งานแสดงสินค้า',
    Lunch: 'อาหารกลางวัน',
    Interview: 'สัมภาษณ์งาน',
    Lobby: 'ล็อบบี้',
    'Opened {what}': 'เปิด {what}',
    'New from {from} to {to}': 'สร้างใหม่ {from} ถึง {to}',
    'Moved {what}': 'ย้าย {what} แล้ว',
    'Arrows move · Shift selects · Tab: entries · Space: all of a day · Enter opens or creates · D W M A: views · Alt+M moves · Alt+E changes the end · PgUp/PgDn · T: today':
        'ลูกศรเลื่อน · Shift เลือก · Tab ไล่รายการ · Space ทั้งวัน · Enter เปิดหรือสร้าง · D W M A เปลี่ยนมุมมอง · Alt+M ย้าย · Alt+E เปลี่ยนเวลาสิ้นสุด · PgUp/PgDn · T วันนี้',
};

export const t: Translate<keyof typeof THAI> = createTranslator(THAI);
