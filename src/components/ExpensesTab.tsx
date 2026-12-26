"use client";

import { useState } from "react";
import { PlusIcon } from "@/components/icons";
import { Chip, Field, IconBadge, Tag, inputClass, primaryButtonClass } from "@/components/ui";
import { formatDate, toLocal } from "@/lib/datetime";
import { tripDays } from "@/lib/itinerary";
import {
  EXPENSE_CATEGORY_COLOR,
  EXPENSE_CATEGORY_LABEL,
  SPEND_CATEGORIES,
  expenseTitle,
  formatVnd,
  formatVndShort,
  isSpending,
  parseVnd,
  settleUp,
  type Transfer,
  totalSpent,
} from "@/lib/money";
import { addExpenses, removeExpense, setBudget, updateExpense, useExpensesReady } from "@/lib/store";
import type { Expense, ExpenseCategory, Trip } from "@/lib/types";
import { useNow } from "@/lib/useNow";

const initial = (c: ExpenseCategory) => EXPENSE_CATEGORY_LABEL[c].charAt(0);

/** "CN, 20/12", or "CN, 20/12 – T3, 22/12" for an expense spanning several days. */
const expenseDates = (e: Expense) =>
  e.spentUntil ? `${formatDate(e.spentOn)} – ${formatDate(e.spentUntil)}` : formatDate(e.spentOn);

/** Days still ahead for the budget (today included); 0 once the trip is over. */
function daysLeft(trip: Trip, now: number) {
  if (!now) return 0;
  const today = toLocal(new Date(now)).slice(0, 10);
  return tripDays(trip.startDate, trip.endDate).filter((d) => d >= today).length;
}

/* ---------- budget card ---------- */

function BudgetCard({ trip }: { trip: Trip }) {
  const now = useNow();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const spent = totalSpent(trip.expenses);
  const budget = trip.budget;
  const pct = budget ? Math.round((spent / budget) * 100) : 0;
  const left = budget ? budget - spent : 0;
  const days = daysLeft(trip, now);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) {
      setBudget(trip.id, undefined);
      return setEditing(false);
    }
    const value = parseVnd(text);
    if (!Number.isFinite(value) || value <= 0) return setError("Nhập số tiền, ví dụ 5.000.000 hoặc 5tr.");
    setBudget(trip.id, value);
    setEditing(false);
  };

  return (
    // Travel Wallet: sky and sunshine light over Ocean Aqua; the figures sit on a
    // level-1 glass panel (80% white) in Deep Ink, so they read like a solid card.
    <section className="bg-wallet-gradient rounded-3xl p-[18px] text-fg">
      <div className="glass-1 flex flex-col gap-2.5 rounded-[18px] p-4">
        <div className="flex items-end justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <span className="text-[13px] font-semibold text-accent">Đã chi</span>
            <span className="text-[30px] leading-none font-extrabold tracking-[-0.03em]">{formatVnd(spent)}</span>
          </div>
          {trip.role !== "owner" && budget && (
            <span className="pb-1 text-[13px] text-muted">/ {formatVnd(budget)}</span>
          )}
          {trip.role === "owner" && !editing && (
            <button
              type="button"
              onClick={() => {
                setText(budget ? String(budget) : "");
                setError("");
                setEditing(true);
              }}
              className="min-h-11 pb-1 text-[13px] text-muted underline-offset-2 hover:underline"
            >
              {budget ? `/ ${formatVnd(budget)}` : "Đặt ngân sách"}
            </button>
          )}
        </div>

        {editing ? (
          <form onSubmit={save} className="flex flex-col gap-2">
            <Field label="Ngân sách cả chuyến (để trống để bỏ)">
              <input
                className={inputClass}
                inputMode="decimal"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="5.000.000 hoặc 5tr"
                autoFocus
              />
            </Field>
            {error && <p className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">{error}</p>}
            <div className="flex gap-2">
              <button type="submit" className={`${primaryButtonClass} flex-1`}>
                Lưu
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="h-12 rounded-[14px] border-[1.5px] border-brand-strong px-4 text-[15px] font-semibold text-brand-strong"
              >
                Huỷ
              </button>
            </div>
          </form>
        ) : budget ? (
          <>
            <div className="h-2.5 rounded-full bg-line" aria-hidden>
              <div
                className={`h-2.5 rounded-full ${pct > 100 ? "bg-coral" : "bar-brand"}`}
                style={{ width: `${Math.min(pct, 100)}%` }}
              />
            </div>
            <div className="flex items-center justify-between gap-2 text-[13px]">
              <span>
                {left >= 0 ? (
                  <>
                    Còn <b>{formatVnd(left)}</b>
                    {days > 0 ? ` · ~${formatVndShort(left / days)}/ngày` : ""}
                  </>
                ) : (
                  <>
                    Vượt <b>{formatVnd(-left)}</b>
                  </>
                )}
              </span>
              {left < 0 ? (
                <Tag tone="coral">Vượt ngân sách</Tag>
              ) : pct >= 90 ? (
                <Tag tone="sun">Sắp chạm trần</Tag>
              ) : (
                <Tag tone="success">Đúng kế hoạch</Tag>
              )}
            </div>
          </>
        ) : null}
      </div>
    </section>
  );
}

/* ---------- add or edit an expense ---------- */

/** Adds a new expense, or edits `expense` when given. */
function ExpenseForm({ trip, expense, onDone }: { trip: Trip; expense?: Expense; onDone: () => void }) {
  const now = useNow();
  const days = tripDays(trip.startDate, trip.endDate);
  const today = now ? toLocal(new Date(now)).slice(0, 10) : "";
  const [title, setTitle] = useState(expense?.title ?? "");
  const [amount, setAmount] = useState(expense ? String(expense.amount) : "");
  const [category, setCategory] = useState<ExpenseCategory>(expense?.category ?? "food");
  const [paidBy, setPaidBy] = useState(expense?.paidBy ?? trip.members[0]?.id ?? "");
  // A new group expense starts with nobody picked: you tap who shares it. Solo trips have just "Mình".
  const [split, setSplit] = useState(
    expense?.splitAmong ?? (trip.members.length === 1 ? [trip.members[0].id] : []),
  );
  const [spentOn, setSpentOn] = useState(expense?.spentOn ?? (days.includes(today) ? today : days[0]));
  const [spentUntil, setSpentUntil] = useState(expense?.spentUntil ?? "");
  // An expense dated outside the trip (e.g. a deposit paid earlier) keeps its own dates.
  const dates = [...new Set([spentOn, ...days, ...(spentUntil ? [spentUntil] : [])])].sort();
  const laterDates = dates.filter((d) => d > spentOn);

  const changeFrom = (d: string) => {
    setSpentOn(d);
    if (spentUntil && spentUntil <= d) setSpentUntil("");
  };
  const [error, setError] = useState("");

  const pick = (ids: string[]) => {
    setSplit(ids);
    setError("");
  };
  const toggle = (id: string) => pick(split.includes(id) ? split.filter((x) => x !== id) : [...split, id]);
  const value = parseVnd(amount);
  const splitHint =
    split.length === 0
      ? "Chạm vào tên những người cùng chia khoản này."
      : Number.isFinite(value) && value > 0
        ? `${split.length} người chia · mỗi người ${formatVnd(Math.round(value / split.length))}`
        : `${split.length} người chia`;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return setError("Nhập tên khoản chi.");
    if (!Number.isFinite(value) || value <= 0) return setError("Nhập số tiền, ví dụ 200.000 hoặc 200k.");
    if (split.length === 0) return setError("Chọn ít nhất một người chia tiền.");
    const input = {
      title: title.trim(),
      category,
      amount: value,
      paidBy: paidBy || undefined,
      splitAmong: split,
      spentOn,
      spentUntil: spentUntil || undefined,
    };
    if (expense) updateExpense(trip.id, expense.id, input);
    else addExpenses(trip.id, [input]);
    onDone();
  };

  return (
    <form onSubmit={save} className="card space-y-3 rounded-[20px] p-4 ring-1 ring-brand-strong">
      <h3 className="font-semibold">{expense ? "Sửa khoản chi" : "Thêm khoản chi"}</h3>
      <Field label="Khoản chi">
        <input
          className={inputClass}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Bánh căn, thuê xe, homestay…"
          autoFocus
        />
      </Field>
      <Field label="Số tiền">
        <input
          className={inputClass}
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="200k"
        />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Từ ngày">
          <select className={inputClass} value={spentOn} onChange={(e) => changeFrom(e.target.value)}>
            {dates.map((d) => (
              <option key={d} value={d}>
                {formatDate(d)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Đến ngày">
          <select className={inputClass} value={spentUntil} onChange={(e) => setSpentUntil(e.target.value)}>
            <option value="">Trong ngày</option>
            {laterDates.map((d) => (
              <option key={d} value={d}>
                {formatDate(d)}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div className="flex flex-wrap gap-2">
        {SPEND_CATEGORIES.map((c) => (
          <Chip key={c} selected={category === c} onClick={() => setCategory(c)}>
            {EXPENSE_CATEGORY_LABEL[c]}
          </Chip>
        ))}
      </div>
      {trip.members.length > 1 && (
        <>
          <Field label="Ai trả">
            <select className={inputClass} value={paidBy} onChange={(e) => setPaidBy(e.target.value)}>
              {trip.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </Field>
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-muted">Ai cùng chia tiền?</span>
              <button
                type="button"
                onClick={() => pick(split.length === trip.members.length ? [] : trip.members.map((m) => m.id))}
                className="min-h-11 px-1 text-sm font-semibold text-accent"
              >
                {split.length === trip.members.length ? "Bỏ chọn hết" : "Cả nhóm"}
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {trip.members.map((m) => (
                <Chip key={m.id} selected={split.includes(m.id)} onClick={() => toggle(m.id)}>
                  {m.name}
                </Chip>
              ))}
            </div>
            <p className="mt-1.5 text-xs text-muted">{splitHint}</p>
          </div>
        </>
      )}
      {error && <p className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" className="btn-brand flex h-12 flex-1 items-center justify-center rounded-[14px] text-[15px] font-semibold">
          Lưu
        </button>
        <button type="button" onClick={onDone} className="h-12 rounded-[14px] border-[1.5px] border-brand-strong px-4 text-[15px] font-semibold text-brand-strong">
          Huỷ
        </button>
      </div>
    </form>
  );
}

/* ---------- lists ---------- */

/**
 * Who owes whom. Each line has "Đã trả" to record that one repayment; "Tất toán hết"
 * records them all. `className` replaces the default card frame.
 */
export function SettleCard({
  trip,
  className = "card rounded-[20px] px-4 py-3.5",
}: {
  trip: Trip;
  className?: string;
}) {
  const now = useNow();
  const canEdit = trip.role !== "member";
  const name = (id: string) => trip.members.find((m) => m.id === id)?.name ?? "?";
  const savedName = (id: string) => trip.members.find((m) => m.id === id)?.savedName ?? "?";
  const transfers = settleUp(trip.members, trip.expenses);

  /** Repayments are stored as "settle" expenses; delete one in "Gần đây" to undo it. */
  const record = (list: Transfer[]) => {
    const today = now ? toLocal(new Date(now)).slice(0, 10) : trip.endDate;
    addExpenses(
      trip.id,
      list.map((t) => ({
        title: `${savedName(t.from)} trả ${savedName(t.to)}`,
        category: "settle" as const,
        amount: t.amount,
        paidBy: t.from,
        splitAmong: [t.to],
        spentOn: today,
      })),
    );
  };

  const settleAll = () => {
    const list = transfers.map((t) => `${name(t.from)} → ${name(t.to)}: ${formatVnd(t.amount)}`).join("\n");
    if (confirm(`Ghi nhận mọi người đã trả hết?\n\n${list}`)) record(transfers);
  };

  return (
    <section className={`flex flex-col gap-2.5 ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[15px] font-bold">Chia tiền nhóm</h2>
        {canEdit && transfers.length > 1 && (
          <button
            type="button"
            onClick={settleAll}
            className="min-h-11 rounded-[14px] bg-brand/15 px-3 text-[13px] font-bold text-accent"
          >
            Tất toán hết
          </button>
        )}
      </div>
      {transfers.length === 0 ? (
        <p className="text-sm text-muted">Mọi người đã hoà, không ai nợ ai.</p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {transfers.map((t) => (
            <li key={`${t.from}-${t.to}`} className="flex items-center gap-2 text-sm">
              <span className="min-w-0 flex-1 truncate">
                {name(t.from)} → {name(t.to)}
              </span>
              <span className="font-bold tabular-nums">{formatVnd(t.amount)}</span>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => record([t])}
                  aria-label={`${name(t.from)} đã trả ${name(t.to)} ${formatVnd(t.amount)}`}
                  className="min-h-11 shrink-0 rounded-full border border-brand px-3 text-xs font-semibold text-accent"
                >
                  Đã trả
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ExpenseRow({ trip, expense, onEdit }: { trip: Trip; expense: Expense; onEdit: () => void }) {
  const canEdit = trip.role !== "member";
  const title = expenseTitle(trip, expense);
  const payer = trip.members.find((m) => m.id === expense.paidBy)?.name;
  const meta =
    expense.category === "settle"
      ? `Tất toán · ${formatDate(expense.spentOn)}`
      : [
          payer && trip.members.length > 1 ? `${payer} trả` : undefined,
          trip.members.length > 1 ? `chia ${expense.splitAmong.length}` : undefined,
          expenseDates(expense),
        ]
          .filter(Boolean)
          .join(" · ");

  return (
    <li className="card flex items-center gap-3 rounded-2xl py-2 pr-1 pl-3">
      <button
        type="button"
        onClick={onEdit}
        disabled={!canEdit || expense.category === "settle"}
        aria-label={!canEdit || expense.category === "settle" ? undefined : `Sửa ${title}`}
        className="flex min-w-0 flex-1 items-center gap-3 text-left"
      >
        <IconBadge>{initial(expense.category)}</IconBadge>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{title}</span>
          <span className="block truncate text-xs text-muted">{meta}</span>
        </span>
        <span className="shrink-0 text-sm font-bold tabular-nums">{formatVndShort(expense.amount)}</span>
      </button>
      {canEdit ? (
        <button
          type="button"
          onClick={() => {
            if (confirm(`Xoá "${title}"?`)) removeExpense(trip.id, expense.id);
          }}
          aria-label={`Xoá ${title}`}
          className="flex size-11 shrink-0 items-center justify-center text-lg text-muted"
        >
          ×
        </button>
      ) : (
        <span className="h-11 w-2" aria-hidden />
      )}
    </li>
  );
}

/* ---------- tab ---------- */

export function ExpensesTab({ trip }: { trip: Trip }) {
  const ready = useExpensesReady();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);

  if (!ready)
    return (
      <p className="rounded-2xl bg-warn-soft p-4 text-sm text-warn">
        Chưa bật Chi phí: chạy <code>supabase/003_expenses.sql</code> trong Supabase › SQL Editor rồi tải lại trang.
      </p>
    );

  const spending = trip.expenses.filter(isSpending);
  const byCategory = (c: ExpenseCategory) => spending.filter((e) => e.category === c).reduce((s, e) => s + e.amount, 0);
  const spentTotal = spending.reduce((s, e) => s + e.amount, 0);
  const recent = [...trip.expenses].sort(
    (a, b) => b.spentOn.localeCompare(a.spentOn) || b.createdAt.localeCompare(a.createdAt),
  );

  return (
    <div className="space-y-3.5 pb-24">
      {adding && trip.role !== "member" && <ExpenseForm trip={trip} onDone={() => setAdding(false)} />}

      <BudgetCard trip={trip} />

      <div className="grid grid-cols-2 gap-2.5">
        {SPEND_CATEGORIES.map((c) => (
          <div key={c} className="card flex items-center gap-2.5 rounded-[20px] p-3">
            <IconBadge size={34}>{initial(c)}</IconBadge>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="text-xs text-muted">{EXPENSE_CATEGORY_LABEL[c]}</span>
              <span className="text-[15px] font-bold tabular-nums">{formatVndShort(byCategory(c))}</span>
              <span className="h-1.5 rounded-full bg-line" aria-hidden>
                <span
                  className="block h-1.5 rounded-full"
                  style={{
                    width: `${spentTotal ? Math.round((byCategory(c) / spentTotal) * 100) : 0}%`,
                    background: EXPENSE_CATEGORY_COLOR[c],
                  }}
                />
              </span>
            </div>
          </div>
        ))}
      </div>

      {trip.members.length > 1 && <SettleCard trip={trip} />}

      <section className="flex flex-col gap-2">
        <h2 className="text-[15px] font-bold">Gần đây</h2>
        {recent.length === 0 ? (
          <p className="text-sm text-muted">Chưa có khoản chi nào.{trip.role !== "member" && " Bấm + để ghi khoản đầu tiên."}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {recent.map((e) =>
              editing === e.id && trip.role !== "member" ? (
                <li key={e.id}>
                  <ExpenseForm trip={trip} expense={e} onDone={() => setEditing(null)} />
                </li>
              ) : (
                <ExpenseRow
                  key={e.id}
                  trip={trip}
                  expense={e}
                  onEdit={() => {
                    setAdding(false);
                    setEditing(e.id);
                  }}
                />
              ),
            )}
          </ul>
        )}
      </section>

      {!adding && trip.role !== "member" && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[max(1.5rem,env(safe-area-inset-bottom))] z-20 mx-auto flex w-full max-w-md justify-end px-5">
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setAdding(true);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            aria-label="Thêm khoản chi"
            className="btn-brand pointer-events-auto flex size-14 items-center justify-center rounded-[18px] shadow-[0_10px_24px_rgba(53,198,200,0.45)]"
          >
            <PlusIcon size={24} />
          </button>
        </div>
      )}
    </div>
  );
}
