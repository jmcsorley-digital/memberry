export const DELETE_CONFIRM_WORD = "DELETE";

/** The delete button is enabled only when the user typed exactly DELETE. */
export function canConfirmDelete(typed: string): boolean {
  return typed.trim() === DELETE_CONFIRM_WORD;
}
