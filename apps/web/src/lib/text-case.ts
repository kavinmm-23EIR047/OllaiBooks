/**
 * First letter capital: "black forest" → "Black forest". Words that already mix
 * cases ("iPhone", "eBay") and text that starts with a number ("2kg") stay as typed.
 */
export function capitalizeFirst(text: string): string {
  return String(text ?? '').replace(/^(\s*)([a-z])([^\sA-Z]*)(?=\s|$)/, (_match, space: string, first: string, rest: string) => `${space}${first.toUpperCase()}${rest}`);
}
