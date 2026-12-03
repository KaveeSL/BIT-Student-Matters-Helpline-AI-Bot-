import { Suspense } from "react"

export default function StaffLayout({ children }: LayoutProps<"/staff">) {
  return (
    <Suspense
      fallback={
        <main className="grid min-h-dvh place-items-center text-sm text-muted-foreground">
          Opening the staff desk…
        </main>
      }
    >
      {children}
    </Suspense>
  )
}
