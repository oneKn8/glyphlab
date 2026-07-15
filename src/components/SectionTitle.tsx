import { type ComponentType, type ReactNode, type SVGProps } from 'react'

export function SectionTitle({ icon: Icon, children }: {
  icon: ComponentType<SVGProps<SVGSVGElement>>
  children: ReactNode
}) {
  return (
    <h2 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-500">
      <Icon aria-hidden="true" className="size-3.5" />
      {children}
    </h2>
  )
}
