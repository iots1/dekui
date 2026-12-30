/** What an application may use of the desktop. Everything else is private to this package. */
export { ApiClient, ApiError, type Query } from './api/api-client.service.ts';
export type * from './api/envelope.type.ts';
export type * from './core/app.type.ts';
export { h, uid, type Child, type Props } from './core/dom.util.ts';
export type * from './core/page.type.ts';
export {
    changeLocale,
    createTranslator,
    locale,
    localized,
    type Locale,
    type LocalizedText,
    type Translate,
} from './i18n/i18n.util.ts';
export { comboFromEvent, formatCombo } from './keymap/keyboard.service.ts';
export { createIdbFiles, createMemoryFiles, type MockFiles } from './mock/mock-files.store.ts';
export { createMockFetch, seedFrom } from './mock/mock-server.service.ts';
export type { MockResource, MockRow } from './mock/mock.type.ts';
export { uuidv7 } from './mock/uuid.util.ts';
export { startDesktop, type DesktopOptions } from './shell/start-desktop.service.ts';
export {
    addDays,
    daysBetween,
    formatDate,
    formatDateLong,
    formatMonth,
    formatWeekday,
    parseDate,
    parseTime,
    todayIso,
} from './utils/date.util.ts';
export { messageOf } from './utils/error.util.ts';
export { FILE_TYPES, fileProblem, formatSize, MAX_FILE_BYTES } from './utils/file.util.ts';
export type { SortValue } from './utils/sort.util.ts';
export {
    createAttachmentList,
    type AttachedFile,
    type AttachmentList,
} from './widgets/attachment-list.component.ts';
export type * from './widgets/calendar.type.ts';
export {
    addMinutes,
    addMonths,
    atOf,
    dayOf,
    daysOf,
    minutesBetween,
    monthStart,
    timeOf,
    weekdayIndex,
    weekStart,
} from './widgets/calendar.util.ts';
export { createCalendar, type Calendar } from './widgets/calendar.component.ts';
export type { Option, OptionValue } from './widgets/combobox-match.util.ts';
export { createCombobox } from './widgets/combobox.component.ts';
export { createDataGrid, type Column, type DataGrid } from './widgets/data-grid.component.ts';
export { openDialog } from './widgets/dialog.component.ts';
export type { FieldDef, FieldName, FieldValue } from './widgets/field.component.ts';
export { openFormDialog, type FormCheck } from './widgets/form-dialog.component.ts';
export { createForm, type Form, type FormSection } from './widgets/form.component.ts';
export { glyph } from './widgets/glyph.component.ts';
export { openMenu, type MenuItem } from './widgets/menu.component.ts';
export { createMiniMonth, type MiniMonth } from './widgets/mini-month.component.ts';
export { createRecordList, type RecordList } from './widgets/record-list.component.ts';
export { createSegmented, type Segment, type Segmented } from './widgets/segmented.component.ts';
export { createSelect } from './widgets/select.component.ts';
export {
    createTimeline,
    type Timeline,
    type TimelineBar,
    type TimelineRow,
} from './widgets/timeline.component.ts';
export type { TimelineSpan } from './widgets/timeline.util.ts';
export { toast } from './widgets/toast.component.ts';
