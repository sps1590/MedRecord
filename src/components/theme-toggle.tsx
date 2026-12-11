"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

const subscribe = () => () => {};

/** True after hydration, so theme-dependent UI never mismatches the server HTML. */
export function useMounted(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();
  return (
    <ToggleGroup
      type="single"
      variant="outline"
      size="sm"
      value={mounted ? (theme ?? "system") : "system"}
      onValueChange={(v) => v && setTheme(v)}
      aria-label="Colour theme"
      className={className}
    >
      <ToggleGroupItem value="light" aria-label="Light theme">
        <Sun />
        <span className="max-sm:sr-only">Light</span>
      </ToggleGroupItem>
      <ToggleGroupItem value="dark" aria-label="Dark theme">
        <Moon />
        <span className="max-sm:sr-only">Dark</span>
      </ToggleGroupItem>
      <ToggleGroupItem value="system" aria-label="Match device">
        <Monitor />
        <span className="max-sm:sr-only">Auto</span>
      </ToggleGroupItem>
    </ToggleGroup>
  );
}
