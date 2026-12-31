"use client";

import { useState } from "react";
import { PlusIcon } from "@/components/icons";
import { Chip, Field, IconBadge, Tag, inputClass, primaryButtonClass } from "@/components/ui";
import { formatDate, toLocal } from "@/lib/datetime";
import { tripDays } from "@/lib/itinerary";
import {
  BUILT_IN_CATEGORIES,
  EXPENSE_CATEGORY_LABEL,
  type SpendCategory,
  categoryColor,
  categoryLabel,
  expenseTitle,
  formatVnd,
  formatVndShort,
  isSpending,
  needsApproval,
  newCategoryId,
  parseVnd,
  settleUp,
  type Transfer,
  totalSpent,
  tripCategories,
} from "@/lib/money";
import { requestText } from "@/lib/alerts";
import { answerExpenseRequest, cancelExpenseRequest, requestExpenseChange } from "@/lib/sharing";
import {
  addExpenses,
  removeExpense,
  setBudget,
  setCategoryLabels,
  updateExpense,
  useExpensesReady,
  useSharing,
} from "@/lib/store";
import type { BuiltInCategory, CategoryLabels, Expense, ExpenseCategory, Trip } from "@/lib/types";
import { useNow } from "@/lib/useNow";

const initial = (trip: Trip, c: ExpenseCategory) => categoryLabel(trip, c).charAt(0).toUpperCase();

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

/* ---------- categories ---------- */

/** Lets the owner add, rename and remove this trip's categories. Saved all at once. */
function CategoryEditor({ trip, startAdding, onDone }: { trip: Trip; startAdding: boolean; onDone: () => void }) {
  const [rows, setRows] = useState<{ id: SpendCategory; name: string }[]>(() => [
    ...tripCategories(trip).map((id) => ({ id, name: categoryLabel(trip, id) })),
    ...(startAdding ? [{ id: newCategoryId(), name: "" }] : []),
  ]);
  // Where the expenses of a removed category go when saving
  const [moves, setMoves] = useState<Partial<Record<SpendCategory, SpendCategory>>>({});
  const [removing, setRemoving] = useState<SpendCategory | null>(null);
  const [error, setError] = useState("");

  const gone = BUILT_IN_CATEGORIES.filter((c) => !rows.some((r) => r.id === c));
  const removedName = (c: BuiltInCategory) => trip.categoryLabels?.[c] || EXPENSE_CATEGORY_LABEL[c];
  const spending = trip.expenses.flatMap((e) => (e.category === "settle" ? [] : [{ e, from: e.category }]));
  const inCategory = (c: SpendCategory) => spending.filter(({ from }) => (moves[from] ?? from) === c);

  const drop = (c: SpendCategory) => {
    setRows(rows.filter((r) => r.id !== c));
    setRemoving(null);
    setError("");
  };
  const remove = (c: SpendCategory) => {
    if (inCategory(c).length === 0) return drop(c);
    setError("");
    setRemoving(c);
  };
  const moveAndDrop = (c: SpendCategory, to: SpendCategory) => {
    const next = { ...moves };
    for (const { from } of inCategory(c)) next[from] = to;
    setMoves(next);
    drop(c);
  };
  const bringBack = (c: BuiltInCategory) => {
    setError("");
    setMoves({ ...moves, [c]: undefined });
    setRows([...rows, { id: c, name: removedName(c) }]);
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const before = tripCategories(trip);
    // A new line left empty is simply not added.
    const kept = rows
      .map((r) => ({ ...r, name: r.name.trim() }))
      .filter((r) => r.name || before.includes(r.id) || inCategory(r.id).length > 0);
    if (kept.some((r) => !r.name)) return setError("Nhập tên cho hạng mục, hoặc bấm × để xoá.");
    if (new Set(kept.map((r) => r.name.toLowerCase())).size < kept.length) return setError("Có hai hạng mục trùng tên.");

    const labels: CategoryLabels = {};
    for (const c of gone) labels[c] = null;
    for (const { id, name } of kept) {
      if ((EXPENSE_CATEGORY_LABEL as Partial<Record<SpendCategory, string>>)[id] !== name) labels[id] = name;
    }
    setCategoryLabels(trip.id, labels);
    for (const { e: expense, from } of spending) {
      const to = moves[from];
      if (to) updateExpense(trip.id, expense.id, { ...expense, category: to });
    }
    onDone();
  };

  return (
    <form onSubmit={save} className="card flex flex-col gap-2.5 rounded-[20px] p-4 ring-1 ring-brand-strong">
      <h2 className="text-[15px] font-bold">Hạng mục của chuyến này</h2>
      {rows.map((row) => {
        const others = rows.filter((r) => r.id !== row.id && r.name.trim());
        return (
          <div key={row.id} className="flex flex-col gap-2">
            <div className="flex items-center gap-1">
              <input
                className={inputClass}
                value={row.name}
                maxLength={24}
                placeholder="Mua sắm, quà, visa…"
                aria-label={row.name ? `Tên hạng mục ${row.name}` : "Tên hạng mục mới"}
                autoFocus={!row.name}
                onChange={(e) => setRows(rows.map((r) => (r.id === row.id ? { ...r, name: e.target.value } : r)))}
              />
              <button
                type="button"
                onClick={() => remove(row.id)}
                aria-label={`Xoá hạng mục ${row.name}`}
                className="flex size-11 shrink-0 items-center justify-center text-lg text-muted"
              >
                ×
              </button>
            </div>
            {removing === row.id && (
              <div className="rounded-2xl bg-sun-soft p-3.5">
                <p className="text-sm">
                  {others.length > 0
                    ? `“${row.name}” đang có ${inCategory(row.id).length} khoản chi. Chuyển các khoản này sang:`
                    : `“${row.name}” đang có ${inCategory(row.id).length} khoản chi. Thêm một hạng mục khác để chuyển sang trước khi xoá.`}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {others.map((r) => (
                    <Chip key={r.id} selected={false} onClick={() => moveAndDrop(row.id, r.id)}>
                      {r.name}
                    </Chip>
                  ))}
                  <button
                    type="button"
                    onClick={() => setRemoving(null)}
                    className="min-h-9 px-2 text-sm font-semibold text-muted"
                  >
                    Giữ lại
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}
      <button
        type="button"
        onClick={() => setRows([...rows, { id: newCategoryId(), name: "" }])}
        className="flex min-h-11 items-center justify-center gap-1.5 rounded-[14px] border border-dashed border-brand-strong text-sm font-semibold text-accent"
      >
        <PlusIcon size={16} />
        Thêm hạng mục
      </button>
      {gone.length > 0 && (
        <div>
          <p className="mb-1.5 text-sm text-muted">Đã xoá, chạm để thêm lại</p>
          <div className="flex flex-wrap gap-2">
            {gone.map((c) => (
              <Chip key={c} selected={false} onClick={() => bringBack(c)}>
                + {removedName(c)}
              </Chip>
            ))}
          </div>
        </div>
      )}
      {error && <p className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" className={`${primaryButtonClass} flex-1`}>
          Lưu
        </button>
        <button
          type="button"
          onClick={onDone}
          className="h-12 rounded-[14px] border-[1.5px] border-brand-strong px-4 text-[15px] font-semibold text-brand-strong"
        >
          Huỷ
        </button>
      </div>
    </form>
  );
}

function CategoryTiles({ trip }: { trip: Trip }) {
  const [editing, setEditing] = useState<"edit" | "add" | null>(null);
  const spending = trip.expenses.filter(isSpending);
  const total = totalSpent(trip.expenses);
  const categories = tripCategories(trip);

  if (editing && trip.role === "owner")
    return <CategoryEditor trip={trip} startAdding={editing === "add"} onDone={() => setEditing(null)} />;

  return (
    <section className="flex flex-col gap-1">
      <div className="flex min-h-11 items-center justify-between gap-2">
        <h2 className="text-[15px] font-bold">Hạng mục</h2>
        {trip.role === "owner" && (
          <button type="button" onClick={() => setEditing("edit")} className="min-h-11 px-1 text-sm font-semibold text-accent">
            Sửa hạng mục
          </button>
        )}
      </div>
      {categories.length === 0 && trip.role !== "owner" ? (
        <p className="text-sm text-muted">Chuyến này không chia theo hạng mục.</p>
      ) : (
        <div className="grid grid-cols-2 gap-2.5">
          {categories.map((c) => {
            const amount = spending.filter((e) => e.category === c).reduce((s, e) => s + e.amount, 0);
            return (
              <div key={c} className="card flex items-center gap-2.5 rounded-[20px] p-3">
                <IconBadge size={34}>{initial(trip, c)}</IconBadge>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="truncate text-xs text-muted">{categoryLabel(trip, c)}</span>
                  <span className="text-[15px] font-bold tabular-nums">{formatVndShort(amount)}</span>
                  <span className="h-1.5 rounded-full bg-line" aria-hidden>
                    <span
                      className="block h-1.5 rounded-full"
                      style={{
                        width: `${total ? Math.round((amount / total) * 100) : 0}%`,
                        background: categoryColor(trip, c),
                      }}
                    />
                  </span>
                </div>
              </div>
            );
          })}
          {trip.role === "owner" && (
            <button
              type="button"
              onClick={() => setEditing("add")}
              className="flex min-h-[62px] items-center justify-center gap-1.5 rounded-[20px] border border-dashed border-brand-strong p-3 text-sm font-semibold text-accent"
            >
              <PlusIcon size={16} />
              Thêm hạng mục
            </button>
          )}
        </div>
      )}
    </section>
  );
}

/* ---------- changes waiting for the owner ---------- */

function ApprovalCard({ trip }: { trip: Trip }) {
  const { expenseRequests } = useSharing();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (trip.role !== "owner") return null;
  const waiting = expenseRequests.flatMap((r) => {
    const expense = trip.expenses.find((e) => e.id === r.expenseId);
    return r.tripId === trip.id && expense ? [{ r, expense }] : [];
  });
  if (waiting.length === 0 && !error) return null;

  const answer = async (id: string, accept: boolean) => {
    setBusy(true);
    setError((await answerExpenseRequest(id, accept)) ?? "");
    setBusy(false);
  };

  return (
    <section className="card flex flex-col gap-3 rounded-[20px] p-4">
      <h2 className="text-[15px] font-bold">Chờ bạn duyệt</h2>
      {waiting.map(({ r, expense }) => (
        <div key={r.id} className="space-y-2 rounded-2xl bg-sun-soft p-3.5">
          <p className="text-sm">
            {requestText(trip, r, expense)}
            <span className="block text-muted">
              {formatVnd(expense.amount)} · {expenseDates(expense)}
            </span>
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => answer(r.id, true)}
              className="btn-brand min-h-11 rounded-[14px] px-3.5 text-sm font-semibold disabled:opacity-60"
            >
              Đồng ý
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => answer(r.id, false)}
              className="min-h-11 rounded-[14px] px-3.5 text-sm font-semibold text-muted disabled:opacity-60"
            >
              Từ chối
            </button>
          </div>
        </div>
      ))}
      {error && <p className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">{error}</p>}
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
  const [category, setCategory] = useState<ExpenseCategory>(() => {
    if (expense) return expense.category;
    const usable = tripCategories(trip);
    return usable.includes("food") ? "food" : (usable[0] ?? "other");
  });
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
  const [busy, setBusy] = useState(false);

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

  const save = async (e: React.FormEvent) => {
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
    if (!expense) {
      addExpenses(trip.id, [input]);
      return onDone();
    }
    const out = trip.members.filter((m) => expense.splitAmong.includes(m.id) && !split.includes(m.id));
    if (out.length === 0 || !needsApproval(trip)) {
      updateExpense(trip.id, expense.id, input);
      return onDone();
    }
    // Everything else is saved now; the people taken out stay until the owner agrees.
    const names = out.map((m) => m.name).join(", ");
    if (!confirm(`Chuyến đã bắt đầu nên việc bỏ ${names} khỏi khoản này cần chủ chuyến đồng ý. Gửi yêu cầu?`)) return;
    const outIds = out.map((m) => m.id);
    updateExpense(trip.id, expense.id, { ...input, splitAmong: [...outIds, ...split] });
    setBusy(true);
    const problem = await requestExpenseChange(expense.id, outIds);
    setBusy(false);
    if (problem) return setError(problem);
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
        {tripCategories(trip).map((c) => (
          <Chip key={c} selected={category === c} onClick={() => setCategory(c)}>
            {categoryLabel(trip, c)}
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
        <button
          type="submit"
          disabled={busy}
          className="btn-brand flex h-12 flex-1 items-center justify-center rounded-[14px] text-[15px] font-semibold disabled:opacity-60"
        >
          {busy ? "Đang gửi…" : "Lưu"}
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
 * Who owes whom, then what has been repaid. Every line says whether it is paid; "Ghi nhận"
 * records one repayment and "Tất toán hết" records them all. `className` replaces the default card frame.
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
  const repaid = trip.expenses
    .filter((e) => e.category === "settle")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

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

  const settleOne = (t: Transfer) => {
    if (confirm(`Ghi nhận ${name(t.from)} đã trả ${name(t.to)} ${formatVnd(t.amount)}?`)) record([t]);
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
              <span className="min-w-0 flex-1">
                <span className="block break-words">
                  {name(t.from)} → {name(t.to)}
                </span>
                <span className="block text-xs font-semibold text-warn">Chưa trả</span>
              </span>
              <span className="font-bold tabular-nums">{formatVnd(t.amount)}</span>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => settleOne(t)}
                  aria-label={`Ghi nhận ${name(t.from)} đã trả ${name(t.to)} ${formatVnd(t.amount)}`}
                  className="min-h-11 shrink-0 rounded-full border border-brand px-3 text-xs font-semibold text-accent"
                >
                  Ghi nhận
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {repaid.length > 0 && (
        <ul className="flex flex-col gap-1.5 border-t border-line pt-2.5">
          {repaid.map((e) => (
            <li key={e.id} className="flex items-center gap-2 text-sm text-muted">
              <span className="min-w-0 flex-1">
                <span className="block break-words">
                  {name(e.paidBy ?? "")} → {name(e.splitAmong[0])}
                </span>
                <span className="block text-xs font-semibold text-accent">✓ Đã trả · {formatDate(e.spentOn)}</span>
              </span>
              <span className="tabular-nums">{formatVnd(e.amount)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ExpenseRow({ trip, expense, onEdit }: { trip: Trip; expense: Expense; onEdit: () => void }) {
  const canEdit = trip.role !== "member";
  const request = useSharing().expenseRequests.find((r) => r.expenseId === expense.id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const title = expenseTitle(trip, expense);

  const send = async (action: () => Promise<string | null>) => {
    setBusy(true);
    setError((await action()) ?? "");
    setBusy(false);
  };
  const remove = () => {
    if (!needsApproval(trip)) {
      if (confirm(`Xoá "${title}"?`)) removeExpense(trip.id, expense.id);
    } else if (confirm(`Chuyến đã bắt đầu nên cần chủ chuyến đồng ý. Gửi yêu cầu xoá "${title}"?`))
      void send(() => requestExpenseChange(expense.id));
  };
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
        <IconBadge>{initial(trip, expense.category)}</IconBadge>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{title}</span>
          <span className="block truncate text-xs text-muted">{meta}</span>
          {request && (
            <span className="block text-xs font-semibold text-warn">
              {request.removeMembers ? "Chờ chủ chuyến duyệt đổi người chia" : "Chờ chủ chuyến duyệt xoá"}
            </span>
          )}
          {error && <span className="block text-xs text-danger">{error}</span>}
        </span>
        <span className="shrink-0 text-sm font-bold tabular-nums">{formatVndShort(expense.amount)}</span>
      </button>
      {request && trip.role !== "owner" ? (
        request.mine ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => send(() => cancelExpenseRequest(request.id))}
            aria-label={`Huỷ yêu cầu cho ${title}`}
            className="min-h-11 shrink-0 px-2.5 text-xs font-semibold text-accent disabled:opacity-60"
          >
            Huỷ
          </button>
        ) : (
          <span className="h-11 w-2" aria-hidden />
        )
      ) : canEdit ? (
        <button
          type="button"
          disabled={busy}
          onClick={remove}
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

  const recent = [...trip.expenses].sort(
    (a, b) => b.spentOn.localeCompare(a.spentOn) || b.createdAt.localeCompare(a.createdAt),
  );

  const add = () => {
    setEditing(null);
    setAdding(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    // Desktop: expenses on the left, budget, categories and repayments on the right.
    <div className="flex flex-col gap-3.5 pb-24 lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:grid-rows-[auto_1fr] lg:gap-x-6 lg:pb-4">
      <div className="flex flex-col gap-3.5 empty:hidden lg:col-start-1">
        {adding && trip.role !== "member" && <ExpenseForm trip={trip} onDone={() => setAdding(false)} />}
        <ApprovalCard trip={trip} />
      </div>

      <div className="flex flex-col gap-3.5 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <BudgetCard trip={trip} />
        <CategoryTiles trip={trip} />
        {trip.members.length > 1 && <SettleCard trip={trip} />}
      </div>

      <section className="flex flex-col gap-2 lg:col-start-1">
        <div className="flex items-center justify-between gap-2 lg:min-h-11">
          <h2 className="text-[15px] font-bold">Gần đây</h2>
          {!adding && trip.role !== "member" && (
            <button type="button" onClick={add} className={`${primaryButtonClass} hidden! lg:inline-flex!`}>
              <PlusIcon size={18} />
              Thêm khoản chi
            </button>
          )}
        </div>
        {recent.length === 0 ? (
          <p className="text-sm text-muted">Chưa có khoản chi nào.{trip.role !== "member" && " Bấm nút + để ghi khoản đầu tiên."}</p>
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
        <div className="pointer-events-none fixed inset-x-0 bottom-[max(1.5rem,env(safe-area-inset-bottom))] z-20 mx-auto flex w-full max-w-md justify-end px-5 lg:hidden">
          <button
            type="button"
            onClick={add}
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
