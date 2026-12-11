"use client";

import { useMounted } from "@/components/theme-toggle";

/** Time-of-day greeting in the visitor's own time zone (the server runs in UTC). */
export function Greeting({ name }: { name: string | null }) {
  const mounted = useMounted();
  let hello = "Hello";
  if (mounted) {
    const h = new Date().getHours();
    hello = h < 5 ? "Good evening" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  }
  return (
    <h1 className="text-2xl font-semibold tracking-tight text-balance md:text-3xl">
      {hello}
      {name ? `, ${name}` : ""}
    </h1>
  );
}
