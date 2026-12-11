"use client";

import { Eye, EyeOff, Loader2, MailCheck, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signIn, signUp, type AuthState } from "./actions";

export function AuthForm({ mode, next }: { mode: "signin" | "signup"; next?: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(mode === "signin" ? signIn : signUp, {});
  const [show, setShow] = useState(false);
  const signup = mode === "signup";

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight">{signup ? "Create your account" : "Welcome back"}</h1>
        <p className="text-sm text-muted-foreground">
          {signup ? "Free, private, and ready in under a minute." : "Sign in to see your reports."}
        </p>
      </div>

      {state.error && (
        <Alert variant="destructive" role="alert">
          <TriangleAlert />
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}
      {state.message && (
        <Alert role="status">
          <MailCheck />
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      )}

      <form action={action} className="space-y-4">
        {next && <input type="hidden" name="next" value={next} />}
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            required
            defaultValue={state.email}
            className="h-11 text-base sm:h-10 sm:text-sm"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Input
              id="password"
              name="password"
              type={show ? "text" : "password"}
              autoComplete={signup ? "new-password" : "current-password"}
              minLength={8}
              maxLength={72}
              required
              className="h-11 pr-11 text-base sm:h-10 sm:text-sm"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute top-1/2 right-1 -translate-y-1/2"
              onClick={() => setShow((s) => !s)}
              aria-label={show ? "Hide password" : "Show password"}
              aria-pressed={show}
            >
              {show ? <EyeOff /> : <Eye />}
            </Button>
          </div>
          {signup && <p className="text-xs text-muted-foreground">At least 8 characters.</p>}
        </div>
        {signup && (
          <>
            <div className="space-y-2">
              <Label htmlFor="confirm">Confirm password</Label>
              <Input
                id="confirm"
                name="confirm"
                type={show ? "text" : "password"}
                autoComplete="new-password"
                minLength={8}
                maxLength={72}
                required
                className="h-11 text-base sm:h-10 sm:text-sm"
              />
            </div>
            <label className="flex items-start gap-3 rounded-lg border bg-card p-3 text-sm">
              <input type="checkbox" name="agree" required className="mt-0.5 size-4 accent-[var(--primary)]" />
              <span className="text-muted-foreground">
                I have read the{" "}
                <Link href="/privacy" className="font-medium text-foreground underline underline-offset-4" target="_blank">
                  privacy notice
                </Link>
                . Report Store stores records and does not give medical advice.
              </span>
            </label>
          </>
        )}
        <Button type="submit" size="lg" className="h-11 w-full text-base sm:h-10 sm:text-sm" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />}
          {signup ? "Create account" : "Sign in"}
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        {signup ? "Already have an account? " : "New here? "}
        <Link href={signup ? "/login" : "/signup"} className="font-medium text-primary underline-offset-4 hover:underline">
          {signup ? "Sign in" : "Create an account"}
        </Link>
      </p>
      {!signup && (
        <p className="text-center text-xs text-muted-foreground">
          Forgot your password? Password reset emails are not available. Sign in on a device where you are still
          signed in and change it in Settings.
        </p>
      )}
    </div>
  );
}
