"use client"

import { HelplineProvider } from "@/lib/helpline-store"
import { TooltipProvider } from "@/components/ui/tooltip"
import { Toaster } from "@/components/ui/sonner"

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <TooltipProvider>
      <HelplineProvider>
        {children}
        <Toaster />
      </HelplineProvider>
    </TooltipProvider>
  )
}
