import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft } from "@/components/icons";
import { circleButtonClass } from "@/components/ui";

/** Shown on /privacy and /terms; set NEXT_PUBLIC_SUPPORT_EMAIL before the app goes to a store. */
const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;

export function SupportContact({ english = false }: { english?: boolean }) {
  if (SUPPORT_EMAIL)
    return (
      <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-accent underline">
        {SUPPORT_EMAIL}
      </a>
    );
  return <>{english ? "the support email on the app's store page" : "email hỗ trợ trên trang ứng dụng ở cửa hàng"}</>;
}

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <main data-wide="" className="lg:mx-auto lg:max-w-3xl">
      <header className="mb-5 flex items-center gap-3 pt-2">
        <Link href="/" aria-label="Về trang chính" className={circleButtonClass}>
          <ChevronLeft />
        </Link>
        <h1 className="text-lg font-bold">{title}</h1>
      </header>
      <div className="card space-y-6 rounded-[20px] p-5 text-[15px] lg:p-8 leading-relaxed [&_h2]:mb-1.5 [&_h2]:text-base [&_h2]:font-bold [&_li]:mt-1 [&_ul]:list-disc [&_ul]:pl-5">
        <p className="text-sm text-muted">{updated}</p>
        {children}
      </div>
    </main>
  );
}
