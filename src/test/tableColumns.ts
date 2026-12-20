/** Classes that decide the width and the alignment of a table cell from `sm` up. */
const COLUMN_CLASS = /^sm:(flex-\[|w-\[|min-w-\[|text-(left|center|right)$)/;

export const columnClasses = (cell: Element) => Array.from(cell.classList).filter((name) => COLUMN_CLASS.test(name)).sort();
