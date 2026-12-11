export function HomeFooter() {
  return (
    <footer className="flex flex-wrap items-center justify-center gap-2 border-t-2 border-gold-dim px-4 py-[clamp(24px,5vh,48px)] font-pixel text-[8px] tracking-[1px] text-gold/45 uppercase">
      <span>Zeldou · ft_transcendence · 42</span>
      <span className="opacity-50">·</span>
      <span>{new Date().getFullYear()}</span>
      <span className="opacity-50">·</span>
      <a className="text-gold-text transition-colors hover:text-gold-bright" href="#privacy">Privacy Policy</a>
      <span className="opacity-50">·</span>
      <a className="text-gold-text transition-colors hover:text-gold-bright" href="#terms">Terms of Service</a>
    </footer>
  )
}
