/** The words of the calendar module: the English text on screen, and its Thai. */
import { addDays, createTranslator, formatWeekday, type Translate } from '@dekui/desktop-shell';

import { COMMON_THAI } from '../../../shared/shared.text.ts';

const THAI = {
    Calendar: 'ปฏิทิน',
    'Stays and events': 'การเข้าพักและกิจกรรม',
    'New event': 'สร้างกิจกรรม',
    Today: 'วันนี้',
    Previous: 'ก่อนหน้า',
    Next: 'ถัดไป',
    View: 'มุมมอง',
    Day: 'วัน',
    Week: 'สัปดาห์',
    Month: 'เดือน',
    Schedule: 'กำหนดการ',
    Rooms: 'ห้อง',
    'Small month': 'ปฏิทินเล็ก',
    'Search events': 'ค้นหากิจกรรม',
    'My calendars': 'ปฏิทิน',
    Move: 'ย้าย',
    'Change the end': 'เปลี่ยนเวลาสิ้นสุด',
    'Put the cursor on an event first': 'เลือกกิจกรรมก่อน (กด Tab)',
    'This event cannot be changed that way': 'เปลี่ยนกิจกรรมนี้แบบนั้นไม่ได้',
    'Stays are changed in the Rooms view': 'การเข้าพักแก้ได้ที่มุมมองห้อง',

    // The form
    'Edit event': 'แก้ไขกิจกรรม',
    Event: 'กิจกรรม',
    When: 'เวลา',
    Repeat: 'การทำซ้ำ',
    Details: 'รายละเอียด',
    'Title (Thai)': 'ชื่อ (ไทย)',
    'Title (English)': 'ชื่อ (อังกฤษ)',
    'All day': 'ทั้งวัน',
    'Start day': 'วันเริ่ม',
    'Start time': 'เวลาเริ่ม',
    'End day': 'วันสิ้นสุด',
    'End time': 'เวลาสิ้นสุด',
    Repeats: 'ทำซ้ำ',
    'Does not repeat': 'ไม่ทำซ้ำ',
    Daily: 'ทุกวัน',
    Weekly: 'ทุกสัปดาห์',
    Monthly: 'ทุกเดือน',
    Yearly: 'ทุกปี',
    Every: 'ทุกๆ',
    Ends: 'สิ้นสุด',
    Never: 'ไม่มีกำหนด',
    'On a day': 'ตามวันที่',
    'After a number of times': 'ตามจำนวนครั้ง',
    Until: 'ถึงวันที่',
    Times: 'จำนวนครั้ง',
    Location: 'สถานที่',
    'People invited': 'ผู้เข้าร่วม',
    'One name on each line': 'บรรทัดละหนึ่งชื่อ',
    'Remind at the start': 'เตือนเมื่อถึงเวลา',
    'Remind 10 min before': 'เตือนก่อน 10 นาที',
    'Remind 30 min before': 'เตือนก่อน 30 นาที',
    'Remind 1 hour before': 'เตือนก่อน 1 ชั่วโมง',
    'Remind 1 day before': 'เตือนก่อน 1 วัน',
    Description: 'รายละเอียดเพิ่มเติม',
    'The end must come after the start': 'เวลาสิ้นสุดต้องอยู่หลังเวลาเริ่ม',
    'Type 1 or more': 'ใส่ 1 ขึ้นไป',
    'Choose at least one day': 'เลือกอย่างน้อยหนึ่งวัน',
    'The series must end after it starts': 'วันสิ้นสุดการทำซ้ำต้องไม่ก่อนวันเริ่ม',

    // One event, and its series
    Calendars: 'ปฏิทิน',
    Edit: 'แก้ไข',
    Answers: 'การตอบรับ',
    'Who is answering?': 'ใครตอบ',
    'Answer of {name}': 'คำตอบของ {name}',
    Accepted: 'ตอบรับ',
    Maybe: 'อาจจะ',
    Declined: 'ปฏิเสธ',
    'No answer yet': 'ยังไม่ตอบ',
    Reminders: 'การแจ้งเตือน',
    'At the start': 'เมื่อถึงเวลา',
    '{count} min before': 'ก่อน {count} นาที',
    '1 hour before': 'ก่อน 1 ชั่วโมง',
    '1 day before': 'ก่อน 1 วัน',
    'Every day': 'ทุกวัน',
    'Every week': 'ทุกสัปดาห์',
    'Every month': 'ทุกเดือน',
    'Every year': 'ทุกปี',
    'Every {count} days': 'ทุก {count} วัน',
    'Every {count} weeks': 'ทุก {count} สัปดาห์',
    'Every {count} months': 'ทุก {count} เดือน',
    'Every {count} years': 'ทุก {count} ปี',
    'on {days}': 'ใน{days}',
    'until {day}': 'ถึง {day}',
    '{count} times': 'รวม {count} ครั้ง',
    'Change which events?': 'เปลี่ยนกิจกรรมไหน',
    'Delete which events?': 'ลบกิจกรรมไหน',
    'This event': 'ครั้งนี้',
    'This and following': 'ครั้งนี้และหลังจากนี้',
    'All events': 'ทั้งหมด',
    'Delete this event?': 'ลบกิจกรรมนี้?',
    Saved: 'บันทึกแล้ว',
    Deleted: 'ลบแล้ว',

    // A stay, drawn on the calendar
    'Room {room}': 'ห้อง {room}',
    Nights: 'จำนวนคืน',
    '{from} to {to}': '{from} ถึง {to}',
    Reservations: 'การจอง',

    '{title} starts at {time}': '{title} เริ่มเวลา {time}',
};

export const t: Translate<keyof typeof THAI | keyof typeof COMMON_THAI> = createTranslator({
    ...COMMON_THAI,
    ...THAI,
});

/** Sunday first, as rules and forms number the days. */
export const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const;

/** A Sunday, to name the weekdays by. */
const A_SUNDAY = '2027-01-03';

export const weekdayName = (day: number): string => formatWeekday(addDays(A_SUNDAY, day));
