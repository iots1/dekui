/** The columns that hold a guest's name, one for each language. */
export const NAME_COLUMNS: readonly string[] = ['name_th', 'name_en'];

/** The columns a server looks into for a word. A phone number is matched by its digits. */
export const SEARCHED_COLUMNS: readonly string[] = [...NAME_COLUMNS, 'email'];
