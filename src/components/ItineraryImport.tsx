"use client";

import { useState } from "react";
import { formatDate } from "@/lib/datetime";
import {
  decodeCsv,
  MAX_FILE_BYTES,
  parseCsv,
  readRows,
  templateCsv,
  type Cell,
  type ImportRow,
} from "@/lib/importItinerary";
import { addItineraryItems, removeItineraryItems } from "@/lib/store";
import type { Trip } from "@/lib/types";

type Step =
  | { kind: "pick"; error?: string; busy?: boolean }
  | { kind: "preview"; fileName: string; rows: ImportRow[]; skipped: Set<number> }
  | { kind: "done"; ids: string[]; undone: boolean };

/** Reads the file in the browser only: nothing is uploaded. */
async function readFile(file: File): Promise<Cell[][]> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".csv") || name.endsWith(".txt") || file.type === "text/csv")
    return parseCsv(decodeCsv(await file.arrayBuffer()));
  if (name.endsWith(".xlsx")) {
    // Loaded only when needed, so the app stays light on phones.
    const { readSheet } = await import("read-excel-file/browser");
    return (await readSheet(file)) as Cell[][];
  }
  if (name.endsWith(".xls"))
    throw new Error("File .xls (Excel đời cũ) chưa đọc được. Trong Excel chọn Lưu thành → .xlsx hoặc .csv rồi thử lại.");
  throw new Error("Chỉ nhận file .xlsx hoặc .csv.");
}

const hhmm = (dt: string) => dt.slice(11, 16);

export function ItineraryImport({ trip, onClose }: { trip: Trip; onClose: () => void }) {
  const [step, setStep] = useState<Step>({ kind: "pick" });

  const pick = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_FILE_BYTES)
      return setStep({ kind: "pick", error: "File lớn hơn 2 MB. Hãy chỉ giữ phần lịch trình rồi thử lại." });
    setStep({ kind: "pick", busy: true });
    try {
      const result = readRows(await readFile(file), trip);
      if (!result.ok) return setStep({ kind: "pick", error: result.error });
      // Duplicates are left out unless ticked again.
      const skipped = new Set(result.rows.filter((r) => r.duplicate).map((r) => r.line));
      setStep({ kind: "preview", fileName: file.name, rows: result.rows, skipped });
    } catch (e) {
      setStep({
        kind: "pick",
        error: e instanceof Error && e.message ? e.message : "Không đọc được file này.",
      });
    }
  };

  const downloadTemplate = () => {
    const url = URL.createObjectURL(new Blob([templateCsv(trip)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "maiway-lich-trinh-mau.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="card space-y-3 rounded-[20px] p-4" aria-label="Nhập lịch trình từ file">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-bold">Nhập từ file Excel / CSV</h3>
          <p className="text-xs text-muted">File chỉ được đọc trên máy này, không tải lên đâu cả.</p>
        </div>
        <button type="button" onClick={onClose} className="min-h-11 shrink-0 px-1 text-sm font-medium text-muted">
          Đóng
        </button>
      </div>

      {step.kind === "pick" && (
        <>
          <label
            className={`flex min-h-[88px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-line px-4 py-5 text-center ${
              step.busy ? "opacity-60" : ""
            }`}
          >
            <span className="font-semibold">{step.busy ? "Đang đọc file…" : "Chọn file .xlsx hoặc .csv"}</span>
            <span className="mt-1 text-xs text-muted">Tối đa 2 MB, 500 dòng. Đọc trang tính đầu tiên.</span>
            <input
              type="file"
              accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="sr-only"
              disabled={step.busy}
              onChange={(e) => {
                void pick(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
          <div className="text-xs text-muted">
            <p>
              Cột cần có: <b>Ngày</b>, <b>Bắt đầu</b>, <b>Hoạt động</b>. Thêm được: Kết thúc, Địa điểm, Cố định (ghi
              &quot;x&quot;), Ghi chú. Ngày ghi theo ngày/tháng/năm hoặc &quot;Ngày 2&quot;.
            </p>
            <button type="button" onClick={downloadTemplate} className="mt-1 min-h-11 font-semibold text-accent">
              Tải file mẫu (.csv)
            </button>
          </div>
          {step.error && <p className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">{step.error}</p>}
        </>
      )}

      {step.kind === "preview" && (
        <Preview
          step={step}
          onToggle={(line) => {
            const skipped = new Set(step.skipped);
            if (skipped.has(line)) skipped.delete(line);
            else skipped.add(line);
            setStep({ ...step, skipped });
          }}
          onBack={() => setStep({ kind: "pick" })}
          onImport={(items) => setStep({ kind: "done", ids: addItineraryItems(trip.id, items), undone: false })}
        />
      )}

      {step.kind === "done" && (
        <div className="space-y-3">
          <p className="rounded-xl bg-accent-soft p-3.5 text-sm">
            {step.undone
              ? `Đã hoàn tác: bỏ ${step.ids.length} hoạt động vừa nhập.`
              : `Đã thêm ${step.ids.length} hoạt động. Bấm vào từng ngày để xem, sửa như bình thường.`}
          </p>
          <div className="flex gap-2">
            {!step.undone && (
              <button
                type="button"
                onClick={() => {
                  removeItineraryItems(trip.id, step.ids);
                  setStep({ ...step, undone: true });
                }}
                className="min-h-11 flex-1 rounded-2xl border border-line text-sm font-semibold"
              >
                Hoàn tác lần nhập này
              </button>
            )}
            <button type="button" onClick={onClose} className="btn-brand h-12 flex-1 rounded-[14px] text-[15px] font-semibold">
              Xong
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

function Preview({
  step,
  onToggle,
  onBack,
  onImport,
}: {
  step: Extract<Step, { kind: "preview" }>;
  onToggle: (line: number) => void;
  onBack: () => void;
  onImport: (items: NonNullable<ImportRow["item"]>[]) => void;
}) {
  const valid = step.rows.filter((r) => r.item);
  const chosen = valid.filter((r) => !step.skipped.has(r.line));
  const bad = step.rows.length - valid.length;

  return (
    <div className="space-y-3">
      <p className="text-sm">
        <b>{step.fileName}</b>: {step.rows.length} dòng · <b>{chosen.length}</b> sẽ được thêm
        {bad > 0 && <span className="text-danger"> · {bad} dòng lỗi bị bỏ qua</span>}
      </p>

      <ul className="max-h-[50vh] space-y-1.5 overflow-y-auto pr-1">
        {step.rows.map((r) => {
          const on = !!r.item && !step.skipped.has(r.line);
          return (
            <li key={r.line}>
              <label
                className={`flex gap-3 rounded-xl px-3 py-2 text-sm ${
                  r.item ? "cursor-pointer bg-card" : "bg-danger-soft"
                } ${r.item && !on ? "opacity-55" : ""}`}
              >
                {r.item ? (
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => onToggle(r.line)}
                    className="mt-1 size-4 shrink-0 accent-[var(--brand-strong)]"
                  />
                ) : (
                  <span className="mt-0.5 w-4 shrink-0 text-center font-bold text-danger">!</span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block text-xs text-muted">Dòng {r.line}</span>
                  {r.item ? (
                    <>
                      <span className="block font-semibold">
                        {formatDate(r.item.startAt.slice(0, 10))} · {hhmm(r.item.startAt)}–{hhmm(r.item.endAt)} ·{" "}
                        {r.item.title}
                        {r.item.isFixed && <span className="font-normal text-muted"> · Cố định</span>}
                      </span>
                      {r.item.place && <span className="block text-xs text-muted">{r.item.place}</span>}
                      {r.duplicate && (
                        <span className="block text-xs text-warn">Trùng với hoạt động đã có, mặc định bỏ qua</span>
                      )}
                      {r.warnings.map((w) => (
                        <span key={w} className="block text-xs text-warn">
                          {w[0].toUpperCase() + w.slice(1)}
                        </span>
                      ))}
                    </>
                  ) : (
                    <span className="block text-danger">
                      {r.errors.map((e) => e[0].toUpperCase() + e.slice(1)).join(". ")}
                    </span>
                  )}
                </span>
              </label>
            </li>
          );
        })}
      </ul>

      {bad > 0 && (
        <p className="text-xs text-muted">Dòng lỗi sẽ không được thêm. Sửa trong file rồi chọn lại, hoặc thêm tay sau.</p>
      )}

      <div className="flex gap-2">
        <button type="button" onClick={onBack} className="min-h-11 flex-1 rounded-2xl border border-line text-sm font-semibold">
          Chọn file khác
        </button>
        <button
          type="button"
          disabled={chosen.length === 0}
          onClick={() => onImport(chosen.map((r) => r.item!))}
          className="btn-brand h-12 flex-1 rounded-[14px] text-[15px] font-semibold disabled:opacity-50"
        >
          Thêm {chosen.length} hoạt động
        </button>
      </div>
    </div>
  );
}
