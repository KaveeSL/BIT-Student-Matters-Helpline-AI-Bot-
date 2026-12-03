"use client"

import { FormEvent, useState } from "react"
import { BookOpen, Plus, Save } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useHelpline } from "@/lib/helpline-store"
import type { KnowledgeItem } from "@/lib/types"

export function StaffKnowledge() {
  const { knowledge, addKnowledge } = useHelpline()
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState("")
  const [body, setBody] = useState("")
  const [kind, setKind] = useState<KnowledgeItem["kind"]>("Approved answer")

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!title.trim() || !body.trim()) return
    addKnowledge({ title: title.trim(), body: body.trim(), kind })
    setTitle("")
    setBody("")
    setOpen(false)
    toast.success("Saved for the next reply")
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-xl text-sm text-muted-foreground">
          These pages are what the model will search. The handbook file and the
          old forum export can replace this sample list later.
        </p>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus />
              Add approved answer
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Add an approved answer</DialogTitle>
              <DialogDescription>
                Staff corrections belong here so the next similar question can use them.
              </DialogDescription>
            </DialogHeader>
            <form id="knowledge-form" className="flex flex-col gap-3" onSubmit={onSubmit}>
              <div className="flex flex-col gap-2">
                <Label htmlFor="title">Title</Label>
                <Input
                  id="title"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  className="h-9"
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="body">Answer</Label>
                <Textarea
                  id="body"
                  value={body}
                  onChange={(event) => setBody(event.target.value)}
                  rows={4}
                />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={kind === "Handbook"}
                  onChange={(event) =>
                    setKind(event.target.checked ? "Handbook" : "Approved answer")
                  }
                />
                This is a handbook section
              </label>
            </form>
            <DialogFooter>
              <Button type="submit" form="knowledge-form">
                <Save />
                Save
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
      <div className="grid gap-3">
        {knowledge.map((item) => (
          <article
            key={item.id}
            className="rounded-xl bg-card p-4 ring-1 ring-foreground/10"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-sm font-medium">
                <BookOpen className="size-4 shrink-0 text-primary" />
                {item.title}
              </h2>
              <Badge variant="outline">
                {item.trained ? "Trained" : item.kind}
              </Badge>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">{item.body}</p>
          </article>
        ))}
      </div>
    </div>
  )
}
