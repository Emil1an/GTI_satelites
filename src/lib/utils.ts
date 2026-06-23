/**
 * `cn` mínimo (sin dependencias): une clases condicionales.
 * Equivalente ligero a clsx para no añadir deps al scaffold.
 */
export function cn(...inputs: Array<string | false | null | undefined>): string {
  return inputs.filter(Boolean).join(" ");
}
