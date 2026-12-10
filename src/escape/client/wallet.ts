const KEY = "chase-the-chomper.escape-coins";
let credited = "";

/** Coins kept across matches, saved in this browser. */
export function getWallet(): number {
  try {
    const value = Number(localStorage.getItem(KEY));
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  } catch {
    return 0;
  }
}

/** Adds a match's coins to the wallet once, however many times the screen redraws. */
export function creditOnce(matchKey: string, amount: number): number {
  if (credited !== matchKey && amount > 0) {
    credited = matchKey;
    try {
      localStorage.setItem(KEY, String(getWallet() + Math.floor(amount)));
    } catch {
      // The coins still show for this match if the browser refuses to save them.
    }
  }
  return getWallet();
}
