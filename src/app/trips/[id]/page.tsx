import { Suspense } from "react";
import TripView from "./TripView";

export default function TripPage() {
  return (
    <Suspense fallback={<p className="text-muted">Đang tải…</p>}>
      <TripView />
    </Suspense>
  );
}
