import { Suspense } from "react";
import TripView from "../[id]/TripView";

/**
 * The one trip page saved on the device (public/sw.js), used for every trip without a connection.
 * It is a route of its own because the HTML of /trips/[id] asks the server for the rest of itself.
 */
export default function OfflineTripPage() {
  return (
    <Suspense fallback={<p className="text-muted">Đang tải…</p>}>
      <TripView />
    </Suspense>
  );
}
