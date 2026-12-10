/** 1 -> A, 26 -> Z, 27 -> AA, 28 -> AB (mirrors public.alpha_suffix in SQL; the database assigns the real value). */
export function alphaSuffix(n: number): string {
  let s = ''
  for (let m = n; m > 0; m = Math.floor((m - 1) / 26)) s = String.fromCharCode(65 + ((m - 1) % 26)) + s
  return s
}
