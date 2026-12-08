interface StatItem {
  label: string;
  value: string;
  hint?: string;
  tone?: "ok" | "risk";
}

export default function StatsRow({ items }: { items: StatItem[] }) {
  return (
    <section className="card grid grid-cols-2 divide-line md:grid-cols-4 md:divide-x">
      {items.map((item, i) => (
        <div key={item.label} className={`px-5 py-4 ${i >= 2 ? "border-t border-line md:border-t-0" : ""} ${i % 2 === 1 ? "border-l border-line md:border-l-0" : ""}`}>
          <p className="text-[13px] text-ink-muted">{item.label}</p>
          <p
            className={`mt-1 font-display text-[26px] leading-none tabular-nums ${
              item.tone === "ok" ? "text-ok" : item.tone === "risk" ? "text-risk" : "text-brand-700"
            }`}
          >
            {item.value}
          </p>
          {item.hint && <p className="mt-1.5 text-xs text-ink-muted">{item.hint}</p>}
        </div>
      ))}
    </section>
  );
}
