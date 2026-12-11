import type { ReactNode } from "react"

export function Section({ id, index, title, children }: { id: string; index: number; title: string; children: ReactNode }) {
  return (
    <section id={id} className="flex flex-col gap-3 border-t border-gold-dim pt-[clamp(20px,3vh,28px)] [scroll-margin-top:clamp(70px,10vh,90px)] first:border-t-0 first:pt-0">
      <h2 className="flex items-center gap-3 font-serif text-[clamp(16px,2.1vw,21px)] font-bold leading-snug text-gold-bright phone:text-[15px]">
        <span className="flex size-7 shrink-0 items-center justify-center border-2 border-gold-dim bg-night font-pixel text-[10px] text-gold">
          {String(index).padStart(2, "0")}
        </span>
        {title}
      </h2>
      {children}
    </section>
  )
}

export function Sub({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 pl-[clamp(0px,2vw,40px)]">
      <h3 className="font-serif text-[15px] font-bold text-gold phone:text-[14px]">{title}</h3>
      {children}
    </div>
  )
}

export function P({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={`font-serif text-[15px] leading-[1.7] text-[#f2ead6] phone:text-[14px] phone:leading-[1.6] ${className ?? ""}`}>
      {children}
    </p>
  )
}

export function Strong({ children }: { children: ReactNode }) {
  return <strong className="text-white">{children}</strong>
}

export function List({ items }: { items: ReactNode[] }) {
  return (
    <ul className="flex list-none flex-col gap-1.5 font-serif text-[15px] leading-[1.65] text-[#f2ead6] phone:text-[14px] phone:leading-[1.55]">
      {items.map((item, i) => (
        <li key={i} className="relative pl-4 before:absolute before:top-[0.65em] before:left-0 before:size-[5px] before:bg-gold before:content-['']">
          {item}
        </li>
      ))}
    </ul>
  )
}
