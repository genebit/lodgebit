const peso = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", maximumFractionDigits: 0 });

/** ₱1,500 (no centavos; nightly rates are whole pesos). */
export function formatPeso(amount: number): string {
  return peso.format(amount);
}

/** Today's date in the Philippines as yyyy-MM-dd, whatever the server's time zone. */
export function manilaToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date());
}
