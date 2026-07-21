export default function LedgerCard({ eyebrow, title, subtitle, children, footer }) {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-paper px-4 py-12">
      <div className="w-full max-w-md fade-rise">
        <div className="receipt-edge bg-paper-raised rounded-b-2xl shadow-[0_1px_2px_rgba(18,36,31,0.06),0_8px_24px_rgba(18,36,31,0.08)] px-8 pt-8 pb-8 border border-hairline border-t-0">
          {eyebrow && (
            <p className="font-mono-tab text-xs tracking-widest uppercase text-settle mb-2">{eyebrow}</p>
          )}
          <h1 className="font-display text-3xl text-ink font-medium mb-1">{title}</h1>
          {subtitle && <p className="text-ink-soft text-sm mb-6">{subtitle}</p>}
          <div className={subtitle ? '' : 'mt-6'}>{children}</div>
        </div>
        {footer && <div className="text-center mt-6 text-sm text-ink-soft">{footer}</div>}
      </div>
    </div>
  );
}
