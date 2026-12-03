"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { BookOpen, Inbox, LayoutDashboard, LogOut, MessagesSquare, UserRound, Users } from "lucide-react"
import { WaitingBell } from "@/components/waiting-bell"
import { BrandLogos } from "@/components/brand-logos"
import { Button } from "@/components/ui/button"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { useHelpline } from "@/lib/helpline-store"
import { useRequireRole } from "@/lib/use-require-role"

const items = [
  { href: "/staff/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/staff", label: "Inbox", icon: Inbox },
  { href: "/staff/training", label: "Training", icon: MessagesSquare },
  { href: "/staff/students", label: "Students", icon: Users },
  { href: "/staff/knowledge", label: "Knowledge", icon: BookOpen },
]

export function StaffShell({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  const allowed = useRequireRole("staff")
  const pathname = usePathname()
  const router = useRouter()
  const { session, conversations, signOut } = useHelpline()
  const waiting = conversations.filter((item) => item.status === "waiting").length

  if (!allowed || !session) {
    return (
      <main className="grid min-h-dvh place-items-center text-sm text-muted-foreground">
        Opening the staff desk…
      </main>
    )
  }

  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarHeader className="gap-3 border-b border-sidebar-border p-4">
          <BrandLogos size={36} />
          <div className="group-data-[collapsible=icon]:hidden">
            <p className="text-sm font-medium leading-snug">BIT Student Matters Helpline</p>
            <p className="mt-1 text-xs font-medium text-primary">Admin</p>
          </div>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Admin</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {items.map((item) => {
                  const active =
                    item.href === "/staff"
                      ? pathname === "/staff"
                      : pathname.startsWith(item.href)
                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton asChild isActive={active}>
                        <Link href={item.href}>
                          <item.icon />
                          <span>{item.label}</span>
                        </Link>
                      </SidebarMenuButton>
                      {item.href === "/staff" && waiting > 0 && (
                        <SidebarMenuBadge className="w-auto gap-1 bg-transparent px-0">
                          <WaitingBell />
                          <span className="text-xs font-medium text-amber-950">{waiting}</span>
                        </SidebarMenuBadge>
                      )}
                    </SidebarMenuItem>
                  )
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter className="gap-3 p-3">
          <div className="flex items-center gap-2 px-1">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <UserRound className="size-4" />
            </span>
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-sm font-medium">{session.name}</span>
              <span className="block truncate text-[11px] text-muted-foreground">
                {session.email}
              </span>
            </span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              signOut()
              router.replace("/")
            }}
          >
            <LogOut />
            Sign out
          </Button>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset className="min-h-dvh">
        <header className="flex h-14 items-center gap-3 border-b px-4">
          <SidebarTrigger />
          <div className="min-w-0">
            <h1 className="truncate text-sm font-medium">BIT Student Matters Helpline</h1>
            <p className="truncate text-[11px] text-muted-foreground">Admin · {title}</p>
          </div>
        </header>
        <div className="flex-1 p-4">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  )
}
