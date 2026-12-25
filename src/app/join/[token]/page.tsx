import { Suspense } from "react";
import JoinView from "./JoinView";

export default function JoinPage() {
  return (
    <Suspense fallback={<p className="text-muted">Đang tải…</p>}>
      <JoinView />
    </Suspense>
  );
}
