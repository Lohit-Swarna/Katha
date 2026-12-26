const DEV = "०१२३४५६७८९";

export function toDevanagariDigits(n: number | string): string {
  return String(n).replace(/[0-9]/g, (d) => DEV[Number(d)]!);
}
export function fromDevanagariDigits(s: string): string {
  return s.replace(/[०-९]/g, (d) => String(DEV.indexOf(d)));
}
