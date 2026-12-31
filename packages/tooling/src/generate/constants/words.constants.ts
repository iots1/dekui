/** The words every generated list page shows, with their Thai. */
export const PAGE_WORDS: Readonly<Record<string, string>> = {
    Code: 'รหัส',
    Name: 'ชื่อ',
    'Name (Thai)': 'ชื่อ (ไทย)',
    'Name (English)': 'ชื่อ (อังกฤษ)',
    Search: 'ค้นหา',
    'Search by code or name': 'ค้นด้วยรหัสหรือชื่อ',
    'Nothing here': 'ยังไม่มีข้อมูล',
    Add: 'เพิ่ม',
    Edit: 'แก้ไข',
    Saved: 'บันทึกแล้ว',
    'Delete this record?': 'ลบรายการนี้?',
    Delete: 'ลบ',
    Deleted: 'ลบแล้ว',
};

/** The words of shared.text.ts that a module spreads into its own. */
export const COMMON_WORDS: readonly string[] = [
    'Cancel',
    'Close',
    'Delete',
    'Next page',
    'Previous page',
    'Sort',
];
