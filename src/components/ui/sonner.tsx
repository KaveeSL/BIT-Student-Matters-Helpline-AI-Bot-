"use client"

import { useTheme } from "next-themes"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CheckIcon, HeadsetIcon, InfoIcon, Loader2Icon, XIcon } from "lucide-react"

const tones = {
  green: "bg-green-600 text-white",
  red: "bg-red-600 text-white",
  yellow: "bg-yellow-400 text-neutral-950",
  blue: "bg-sky-600 text-white",
  black: "bg-neutral-950 text-white",
}

export function toastBadge(tone: keyof typeof tones, icon: React.ReactNode) {
  return (
    <span className={`flex size-8 shrink-0 items-center justify-center rounded-full ${tones[tone]}`}>
      {icon}
    </span>
  )
}

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      duration={5000}
      icons={{
        success: toastBadge("green", <CheckIcon className="size-4" />),
        info: toastBadge("blue", <InfoIcon className="size-4" />),
        warning: toastBadge("yellow", <HeadsetIcon className="size-4" />),
        error: toastBadge("red", <XIcon className="size-4" />),
        loading: toastBadge("black", <Loader2Icon className="size-4 animate-spin" />),
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "cn-toast",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
