'use client';

import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Brand } from './brand';
import { SidebarNav } from './sidebar-nav';

export function MobileNav() {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Abrir menú de navegación">
          <Menu className="size-5" />
        </Button>
      </SheetTrigger>
      <SheetContent
        title="Navegación principal"
        description="Accesos a las secciones de SmartLead AI"
      >
        <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-4">
          <Brand onNavigate={() => setOpen(false)} />
          <SheetClose asChild>
            <Button variant="ghost" size="icon" aria-label="Cerrar menú">
              <X className="size-4" />
            </Button>
          </SheetClose>
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-5">
          <SidebarNav onNavigate={() => setOpen(false)} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
