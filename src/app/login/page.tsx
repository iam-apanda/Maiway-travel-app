import { Suspense } from "react";
import { joinPath } from "@/lib/joinPath";
import LoginForm from "./LoginForm";

async function LoginWithParams({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { error, next } = await searchParams;
  return <LoginForm linkError={error === "link"} next={joinPath(next)} />;
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <Suspense fallback={<LoginForm linkError={false} />}>
      <LoginWithParams searchParams={searchParams} />
    </Suspense>
  );
}
