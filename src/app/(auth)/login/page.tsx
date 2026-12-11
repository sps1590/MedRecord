import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "../auth-form";

export const metadata: Metadata = { title: "Sign in" };

async function LoginWithNext({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { next } = await searchParams;
  return <AuthForm mode="signin" next={typeof next === "string" ? next : undefined} />;
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  // The plain form is the instant static shell; the "next" redirect target streams in.
  return (
    <Suspense fallback={<AuthForm mode="signin" />}>
      <LoginWithNext searchParams={searchParams} />
    </Suspense>
  );
}
