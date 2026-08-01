"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/dashboard", label: "Accounts" },
  { href: "/dashboard/cards", label: "Cards" },
  { href: "/dashboard/loans", label: "Loans" },
  { href: "/dashboard/transfer", label: "Transfer" },
  { href: "/dashboard/pay", label: "Pay" },
];

export function MobileNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 flex border-t border-slate-200 bg-white/95 backdrop-blur md:hidden dark:border-slate-800 dark:bg-ink-800/95">
      {ITEMS.map((item) => {
        const isActive = item.href === "/dashboard" ? pathname === item.href : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex-1 px-2 py-2.5 text-center text-[11px] font-medium ${
              isActive ? "text-brand-600 dark:text-brand-500" : "text-slate-500 dark:text-slate-400"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
