/** Parses site prices such as "Rs. 500" or "Rs. 1,200" into whole rupees. Throws on anything else. */
export function parseRupees(text: string): number {
  const match = /^\s*Rs\.\s*([\d,]+)\s*$/.exec(text);
  if (!match?.[1]) throw new Error(`Unrecognised price format: "${text}"`);
  return Number.parseInt(match[1].replace(/,/g, ''), 10);
}

export function formatRupees(amount: number): string {
  return `Rs. ${amount}`;
}

export function lineTotal(unitPrice: number, quantity: number): number {
  return unitPrice * quantity;
}
