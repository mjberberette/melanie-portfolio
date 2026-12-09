"use client";

import { useState } from "react";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { NavLinks, type NavItem } from "./nav-links";
import { Logo } from "@/components/logo";
import { AuthGlow } from "@/components/auth-glow";

export function MobileNav({ items, footer }: { items: NavItem[]; footer: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button variant="ghost" size="icon" aria-label="Open menu" />}>
        <Menu className="size-5" />
      </SheetTrigger>
      <SheetContent side="left" className="isolate w-72 overflow-hidden bg-ink p-0">
        <AuthGlow variant="rail" />
        <SheetHeader className="relative z-10 border-b border-border px-5 py-4">
          <SheetTitle className="text-left">
            <Logo size="sm" animate={false} />
          </SheetTitle>
        </SheetHeader>
        <nav className="relative z-10 p-3" aria-label="Main">
          <NavLinks items={items} onNavigate={() => setOpen(false)} />
        </nav>
        <div className="relative z-10 mt-auto border-t border-border p-3">{footer}</div>
      </SheetContent>
    </Sheet>
  );
}
