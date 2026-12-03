import { Suspense } from "react"
import { StudentChat } from "@/components/student-chat"

export default function ChatPage() {
  return (
    <Suspense
      fallback={
        <main className="grid min-h-dvh place-items-center text-sm text-muted-foreground">
          Opening the chat…
        </main>
      }
    >
      <StudentChat />
    </Suspense>
  )
}
