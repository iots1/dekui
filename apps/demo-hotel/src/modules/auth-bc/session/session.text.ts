/** The words of the session module: the English text on screen, and its Thai. */
import { createTranslator, type Translate } from '@dekui/desktop-shell';

const THAI = {
    'Sign in as…': 'เข้าใช้งานในชื่อ…',
    'In use': 'กำลังใช้',
    'Hotel Desk': 'ระบบโรงแรม',
    'No demo user to sign in as': 'ไม่มีผู้ใช้ตัวอย่างให้เข้าใช้งาน',
    'Cannot start: who is signed in could not be read. {reason}. Press F5 to try again.':
        'เริ่มใช้งานไม่ได้: อ่านข้อมูลผู้ใช้ที่เข้าระบบไม่สำเร็จ {reason} กด F5 เพื่อลองใหม่',
} as const;

export const t: Translate<keyof typeof THAI> = createTranslator(THAI);
