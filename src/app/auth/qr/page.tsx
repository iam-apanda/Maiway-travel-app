import { Suspense } from "react";
import QrConfirm from "./QrConfirm";

async function WithParams({ searchParams }: { searchParams: PageProps<"/auth/qr">["searchParams"] }) {
  const { token_hash } = await searchParams;
  return <QrConfirm tokenHash={typeof token_hash === "string" ? token_hash : ""} />;
}

export default function QrLoginPage({ searchParams }: PageProps<"/auth/qr">) {
  return (
    <Suspense fallback={null}>
      <WithParams searchParams={searchParams} />
    </Suspense>
  );
}
