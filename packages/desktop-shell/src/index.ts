/** What an application may use of the desktop. Everything else is private to this package. */
export { ApiClient, ApiError } from './api/api-client.service.ts';
export { refusalIn } from './api/refusal.util.ts';
export type { Query } from './api/types/query.type.ts';
export type * from './api/interfaces/status.interface.ts';
export type * from './api/interfaces/error-object.interface.ts';
export type * from './api/interfaces/pagination.interface.ts';
export type * from './api/interfaces/paged-rows.interface.ts';
export type * from './api/interfaces/read-options.interface.ts';
export type * from './api/interfaces/resource.interface.ts';
export type * from './api/interfaces/meta.interface.ts';
export type * from './api/interfaces/links.interface.ts';
export type * from './api/interfaces/success-body.interface.ts';
export type * from './api/interfaces/error-body.interface.ts';
export type * from './api/types/fetch.type.ts';
export {
    guardOf,
    isFlag,
    isLocalizedText,
    isNumber,
    isText,
    keyOf,
    listOf,
    nullOr,
    undefinedOr,
} from './utils/guard.util.ts';
export type { FieldGuards } from './utils/types/field-guards.type.ts';
export type { Guard } from './utils/types/guard.type.ts';
export type * from './core/interfaces/services.interface.ts';
export type * from './core/interfaces/user.interface.ts';
export type * from './core/types/toast-tone.type.ts';
export type * from './core/interfaces/dialog-action.interface.ts';
export type * from './core/interfaces/dialog-options.interface.ts';
export type * from './core/interfaces/shortcut.interface.ts';
export type * from './core/interfaces/launcher-entry.interface.ts';
export type * from './core/interfaces/command.interface.ts';
export type * from './core/interfaces/user-menu-item.interface.ts';
export type * from './core/interfaces/search-result.interface.ts';
export type * from './core/interfaces/stat.interface.ts';
export type * from './core/interfaces/dashboard-list.interface.ts';
export type * from './core/interfaces/dashboard.interface.ts';
export type * from './core/interfaces/route.interface.ts';
export type * from './core/interfaces/app.interface.ts';
export type * from './core/interfaces/service-deps.interface.ts';
export type * from './core/interfaces/module-deps.interface.ts';
export type * from './core/interfaces/app-module.interface.ts';
export { h, uid } from './core/dom.util.ts';
export type { Child } from './core/types/child.type.ts';
export type { Props } from './core/types/props.type.ts';
export type * from './core/interfaces/binding.interface.ts';
export type * from './core/interfaces/page.interface.ts';
export type * from './core/types/params.type.ts';
export type * from './core/interfaces/app-window.interface.ts';
export type * from './core/interfaces/workspace.interface.ts';
export type * from './core/interfaces/page-context.interface.ts';
export { changeLocale, createTranslator, locale, localized } from './i18n/i18n.util.ts';
export { LOCALE_TAGS } from './i18n/constants/locale.constants.ts';
export type { Locale } from './i18n/types/locale.type.ts';
export type { ILocalizedText } from './i18n/interfaces/localized-text.interface.ts';
export type { Translate } from './i18n/types/translate.type.ts';
export { comboFromEvent, formatCombo } from './keymap/keyboard.service.ts';
export { createIdbFiles, createMemoryFiles } from './mock/mock-files.store.ts';
export type { IMockFiles } from './mock/interfaces/mock-files.interface.ts';
export { createMockFetch, seedFrom } from './mock/mock-server.service.ts';
export type { IMockResource } from './mock/interfaces/mock-resource.interface.ts';
export type { IMockAction } from './mock/interfaces/mock-action.interface.ts';
export type { IMockActionRequest } from './mock/interfaces/mock-action-request.interface.ts';
export type { IMockRefusal } from './mock/interfaces/mock-refusal.interface.ts';
export type { IMockTables } from './mock/interfaces/mock-tables.interface.ts';
export type { IMockRow } from './mock/interfaces/mock-row.interface.ts';
export type { IMockPermissions } from './mock/interfaces/mock-permissions.interface.ts';
export type { IMockWithheld } from './mock/interfaces/mock-withheld.interface.ts';
export type { IMockWrite } from './mock/interfaces/mock-write.interface.ts';
export type { MockCondition } from './mock/types/mock-condition.type.ts';
export type { MockNeed } from './mock/types/mock-need.type.ts';
export type { MockRowsOf } from './mock/types/mock-rows-of.type.ts';
export type { MockRule } from './mock/types/mock-rule.type.ts';
export type { MockSession } from './mock/types/mock-session.type.ts';
export type { MockStorage } from './mock/types/mock-storage.type.ts';
export { MOCK_ANYONE } from './mock/constants/access.constants.ts';
export { uuidv7 } from './mock/uuid.util.ts';
export { startDesktop } from './shell/start-desktop.service.ts';
export { buildServices } from './shell/services.util.ts';
export type { IDesktopOptions } from './shell/interfaces/desktop-options.interface.ts';
export {
    addDays,
    dayOf,
    daysBetween,
    formatDate,
    formatDateLong,
    formatMonth,
    formatWeekday,
    parseDate,
    parseTime,
    todayIso,
} from './utils/date.util.ts';
export { DAY_MINUTES, HOUR_MINUTES, WEEK_DAYS } from './utils/constants/time.constants.ts';
export { joinFacts } from './utils/text.util.ts';
export { messageOf } from './utils/error.util.ts';
export { isAllowed } from './utils/access.util.ts';
export { isOpenableUrl } from './utils/url.util.ts';
export { FILE_TYPES, MAX_FILE_BYTES } from './utils/constants/file.constants.ts';
export { fileProblem, formatSize } from './utils/file.util.ts';
export type { SortValue } from './utils/types/sort-value.type.ts';
export { createAttachmentList } from './widgets/attachment-list.component.ts';
export type { IAttachedFile } from './widgets/interfaces/attached-file.interface.ts';
export type { IAttachmentList } from './widgets/interfaces/attachment-list.interface.ts';
export type * from './widgets/types/calendar-color.type.ts';
export type * from './widgets/types/calendar-view-name.type.ts';
export type * from './widgets/interfaces/calendar-range.interface.ts';
export type * from './widgets/interfaces/calendar-entry.interface.ts';
export type * from './widgets/types/calendar-source.type.ts';
export {
    addMinutes,
    addMonths,
    atOf,
    daysOf,
    minutesBetween,
    monthStart,
    timeOf,
    weekdayIndex,
    weekStart,
} from './widgets/calendar.util.ts';
export { createCalendar } from './widgets/calendar.component.ts';
export type { ICalendar } from './widgets/interfaces/calendar.interface.ts';
export type { IOption } from './widgets/interfaces/option.interface.ts';
export type { OptionValue } from './widgets/types/option-value.type.ts';
export { createCombobox } from './widgets/combobox.component.ts';
export { createDataGrid } from './widgets/data-grid.component.ts';
export type { IColumn } from './widgets/interfaces/column.interface.ts';
export type { IDataGrid } from './widgets/interfaces/data-grid.interface.ts';
export { holdKeyboard } from './widgets/busy.component.ts';
export type { IHeldAnswer } from './widgets/interfaces/held-answer.interface.ts';
export { openDialog } from './widgets/dialog.component.ts';
export type { FieldDef } from './widgets/types/field-def.type.ts';
export type { FieldName } from './widgets/types/field-name.type.ts';
export type { FieldValue } from './widgets/types/field-value.type.ts';
export { openFormDialog } from './widgets/form-dialog.component.ts';
export type { FormSave } from './widgets/types/form-save.type.ts';
export type { FormCheck } from './widgets/types/form-check.type.ts';
export { createForm } from './widgets/form.component.ts';
export type { IForm } from './widgets/interfaces/form.interface.ts';
export type { IFormSection } from './widgets/interfaces/form-section.interface.ts';
export { glyph } from './widgets/glyph.component.ts';
export { createLookup } from './widgets/lookup.component.ts';
export type { ILookup } from './widgets/interfaces/lookup.interface.ts';
export type { ILookupItem } from './widgets/interfaces/lookup-item.interface.ts';
export { openMenu } from './widgets/menu.component.ts';
export type { IMenuItem } from './widgets/interfaces/menu-item.interface.ts';
export { createMiniMonth } from './widgets/mini-month.component.ts';
export type { IMiniMonth } from './widgets/interfaces/mini-month.interface.ts';
export { createRecordList } from './widgets/record-list.component.ts';
export type { IRecordList } from './widgets/interfaces/record-list.interface.ts';
export { createSegmented } from './widgets/segmented.component.ts';
export type { ISegment } from './widgets/interfaces/segment.interface.ts';
export type { ISegmented } from './widgets/interfaces/segmented.interface.ts';
export { createSelect } from './widgets/select.component.ts';
export { createTimeline } from './widgets/timeline.component.ts';
export type { ITimeline } from './widgets/interfaces/timeline.interface.ts';
export type { ITimelineBar } from './widgets/interfaces/timeline-bar.interface.ts';
export type { ITimelineRow } from './widgets/interfaces/timeline-row.interface.ts';
export type { ITimelineSpan } from './widgets/interfaces/timeline-span.interface.ts';
export { toast } from './widgets/toast.component.ts';
