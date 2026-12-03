"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useHelpline } from "@/lib/helpline-store"
import type { Role } from "@/lib/types"

export function useRequireRole(role: Role) {
  const { ready, session } = useHelpline()
  const router = useRouter()

  useEffect(() => {
    if (!ready) return
    if (!session) {
      router.replace("/")
      return
    }
    if (session.role !== role) {
      router.replace(session.role === "staff" ? "/staff/dashboard" : "/chat")
    }
  }, [ready, role, router, session])

  return ready && session?.role === role
}
