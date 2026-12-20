/**
 * Classes that decide the width and the alignment of a table cell. From `sm`, or from `lg` for a
 * column that only gets its own space there (it sits under the row on narrower screens).
 */
const COLUMN_CLASS = /^(sm|lg):(flex-\[|w-\[|min-w-\[|text-(left|center|right)$)/;

export const columnClasses = (cell: Element) => Array.from(cell.classList).filter((name) => COLUMN_CLASS.test(name)).sort();
