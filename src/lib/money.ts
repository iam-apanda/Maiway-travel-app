import type { Expense, ExpenseCategory, Member, Trip } from "./types";

/** Spending categories in display order ("settle" is not spending). */
export const SPEND_CATEGORIES: Exclude<ExpenseCategory, "settle">[] = ["stay", "food", "transport", "other"];

export const EXPENSE_CATEGORY_LABEL: Record<ExpenseCategory, string> = {
  stay: "Lưu trú",
  food: "Ăn uống",
  transport: "Di chuyển",
  other: "Vé, khác",
  settle: "Tất toán",
};

/** Chart colour per spending category, from the brief's budget chart (Ocean, Aqua, Sky, Sunshine). */
export const EXPENSE_CATEGORY_COLOR: Record<ExpenseCategory, string> = {
  stay: "#167D91",
  food: "#35C6C8",
  transport: "#91D5F0",
  other: "#FFB84D",
  settle: "#E5D2B4",
};

/** "3.200.000đ" */
export function formatVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString("vi-VN")}đ`;
}

/** Compact amount for tiles and lists: "1,2tr", "550k", "800đ". */
export function formatVndShort(amount: number): string {
  const a = Math.round(amount);
  const trim = (n: number) => n.toLocaleString("vi-VN", { maximumFractionDigits: 1 });
  if (Math.abs(a) >= 1_000_000) return `${trim(a / 1_000_000)}tr`;
  if (Math.abs(a) >= 1_000) return `${trim(a / 1_000)}k`;
  return `${a}đ`;
}

/** Reads "1.200.000", "1200000" or "1,2tr"/"550k" typed by the user; NaN if unreadable. */
export function parseVnd(text: string): number {
  const t = text.trim().toLowerCase().replace(/\s|đ/g, "");
  const unit = t.match(/^([\d.,]+)(k|tr|m)$/);
  if (unit) {
    const n = Number(unit[1].replace(",", "."));
    return Math.round(n * (unit[2] === "k" ? 1_000 : 1_000_000));
  }
  const digits = t.replace(/[.,]/g, "");
  return /^\d+$/.test(digits) ? Number(digits) : NaN;
}

/** A repayment's title is built from its members, so everyone sees "Mình" for themselves only. */
export function expenseTitle(trip: Trip, e: Expense): string {
  const name = (id?: string) => trip.members.find((m) => m.id === id)?.name;
  const from = name(e.paidBy);
  const to = name(e.splitAmong[0]);
  return e.category === "settle" && from && to ? `${from} trả ${to}` : e.title;
}

export const isSpending = (e: Expense) => e.category !== "settle";

/** True when the member paid for or shares any expense, so removing them would change who owes what. */
export function memberInUse(expenses: Expense[], memberId: string): boolean {
  return expenses.some((e) => e.paidBy === memberId || e.splitAmong.includes(memberId));
}

export function totalSpent(expenses: Expense[]): number {
  return expenses.filter(isSpending).reduce((sum, e) => sum + e.amount, 0);
}

/**
 * What each member is owed (positive) or owes (negative). The payer is
 * credited the full amount; everyone in the split is charged an equal share.
 */
export function balances(members: Member[], expenses: Expense[]): Map<string, number> {
  const bal = new Map(members.map((m) => [m.id, 0]));
  for (const e of expenses) {
    const split = e.splitAmong.filter((id) => bal.has(id));
    if (!e.paidBy || !bal.has(e.paidBy) || split.length === 0) continue;
    bal.set(e.paidBy, bal.get(e.paidBy)! + e.amount);
    const share = e.amount / split.length;
    for (const id of split) bal.set(id, bal.get(id)! - share);
  }
  return bal;
}

export interface Transfer {
  from: string;
  to: string;
  amount: number;
}

/** The fewest transfers that settle everyone (largest debtor pays largest creditor first). */
export function settleUp(members: Member[], expenses: Expense[]): Transfer[] {
  const entries = [...balances(members, expenses)].map(([id, v]) => ({ id, v: Math.round(v) }));
  const owed = entries.filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
  const owing = entries.filter((x) => x.v < 0).sort((a, b) => a.v - b.v);
  const out: Transfer[] = [];
  let i = 0;
  let j = 0;
  while (i < owing.length && j < owed.length) {
    const amount = Math.min(-owing[i].v, owed[j].v);
    if (amount >= 1) out.push({ from: owing[i].id, to: owed[j].id, amount });
    owing[i].v += amount;
    owed[j].v -= amount;
    if (owing[i].v > -1) i++;
    if (owed[j].v < 1) j++;
  }
  return out;
}
