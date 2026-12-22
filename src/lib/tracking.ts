export const methods = {
  CASH: "Cash",
  UPI: "UPI",
  BANK_TRANSFER: "Bank transfer",
  CARD: "Card",
  CHEQUE: "Cheque",
  OTHER: "Other",
};
export const statuses = {
  PLANNED: "Planned",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
};
export type PaymentInfo = {
  method?: keyof typeof methods | null;
  reference?: string | null;
};
export const receiptLimit = 5 * 1024 * 1024;

export function dueWindow() {
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const start = new Date(today + "T00:00:00Z");
  return { start, end: new Date(start.getTime() + 7 * 86400000) };
}
