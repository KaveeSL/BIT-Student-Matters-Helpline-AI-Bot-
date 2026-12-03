import { Headset } from "lucide-react"

export function BrandLogos({ size = 40 }: { size?: number }) {
  const icon = Math.round(size * 0.5)
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
      style={{ width: size, height: size }}
      aria-label="BIT Student Matters Helpline"
    >
      <Headset style={{ width: icon, height: icon }} aria-hidden />
    </span>
  )
}
