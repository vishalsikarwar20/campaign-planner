export const num = (n: number) =>
  n > 0 && n < 1 ? "<1" : Math.round(n).toLocaleString("en-US");
export const money = (n: number | null, exact = false) =>
  n === null
    ? "—"
    : n.toLocaleString("en-US", {
        style: "currency",
        currency: "USD",
        minimumFractionDigits: exact ? 2 : 0,
        maximumFractionDigits: 2,
      });
export const date = (s: string) =>
  new Date(s + "T00:00:00Z").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
