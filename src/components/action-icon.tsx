import type { ReactNode } from "react";

export type ActionIconName = "add" | "remove" | "notes" | "schedule";
export function ActionIcon({ name, className = "size-6" }: { name: ActionIconName; className?: string }) {
  const icons: Record<ActionIconName, ReactNode> = {
    add: <><circle cx="9" cy="7" r="3" /><path d="M3 21v-2a6 6 0 0 1 12 0v2M19 8v8M15 12h8" /></>,
    remove: <><circle cx="9" cy="7" r="3" /><path d="M3 21v-2a6 6 0 0 1 12 0v2M15 12h8" /></>,
    notes: <><path d="M5 3h10a2 2 0 0 1 2 2v3M5 3v18h12v-3M3 7h4M3 12h4M3 17h4M10 7h3" /><path d="m12 16 1-4 6-6 3 3-6 6-4 1ZM18 7l3 3" /></>,
    schedule: <><rect x="3" y="4" width="17" height="17" rx="2" /><path d="M7 2v4M16 2v4M3 9h17M7 13h2M7 17h2M12 13h2" /><path d="m14 21 1-4 5-5 3 3-5 5-4 1Z" /></>
  };
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>{icons[name]}</svg>;
}
