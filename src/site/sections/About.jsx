import { useEffect, useRef, useState } from "react";
import { useLang } from "../context/LangContext.jsx";
import { STATEMENT_TONE_CLASS, WRAP } from "../lib/browser.js";
import { Reveal, SectionHeader, SpotlightGroup } from "../components/UiPrimitives.jsx";

function TimelineItem({ item, side }) {
  const ref = useRef(null);
  const [inView, setInView] = useState(() => typeof IntersectionObserver === "undefined");

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { rootMargin: "-50px", threshold: 0.12 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <li
      ref={ref}
      className={`tl-item ${side === "left" ? "tl-left" : "tl-right"} ${inView ? "is-inview " : ""}${
        item.active
          ? "tl-active border-accent/40 bg-gradient-to-br from-accent/[0.08] via-surface/80 to-surface/40 shadow-[0_18px_50px_-32px_rgba(214,255,63,0.4)]"
          : "border-line bg-surface/50 hover:border-accent/40 hover:bg-surface hover:shadow-[0_18px_45px_-30px_rgba(214,255,63,0.3)]"
      } rounded-2xl border p-6`}
    >
      <time
        className={`inline-block rounded-full border px-3 py-0.5 font-mono text-[11px] uppercase tracking-wider tabular-nums ${
          item.active
            ? "border-accent/40 bg-accent/15 text-accent"
            : "border-line bg-elevated/80 text-accent"
        }`}
      >
        {item.period} · {item.tag}
      </time>
      <h3 className="mt-3 font-display text-lg leading-snug tracking-tight text-ink md:text-xl">
        {item.title}
      </h3>
      <p className="mt-2 text-sm leading-relaxed text-muted">{item.detail}</p>
    </li>
  );
}

export function About({ id = "hakkimda" }) {
  const { t } = useLang();
  const a = t.about;
  const timelineItems = Array.isArray(a.timeline) ? a.timeline : [];
  return (
    <section id={id} className={`${WRAP} scroll-mt-28 py-28 md:py-40`}>
      <Reveal>
        <SectionHeader index={a.index} title={a.title} kicker={a.kicker} />
      </Reveal>

      <Reveal className="mt-16">
        <p className="max-w-4xl font-display text-[clamp(1.6rem,3.4vw,2.6rem)] leading-[1.15] tracking-tight">
          {a.statement.map((segment, i) => (
            <span key={i} className={STATEMENT_TONE_CLASS[segment.tone] || ""}>
              {segment.text}
            </span>
          ))}
        </p>
      </Reveal>

      <div className="mt-12 grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center">
        <div className="space-y-5 leading-relaxed text-muted md:text-lg lg:col-span-7">
          {a.paragraphs.map((p, i) => (
            <Reveal key={i} delay={0.05 + i * 0.05}>
              <p>{p}</p>
            </Reveal>
          ))}
        </div>

        <Reveal
          delay={0.1}
          y={0}
          x={96}
          duration={1.6}
          ease="cubic-bezier(0.22, 0.88, 0.28, 1)"
          rootMargin="-40px"
          threshold={0.12}
          className="lg:col-span-5"
        >
          <SpotlightGroup className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line">
            {a.facts.map((f) => (
              <div
                key={f.label}
                data-spotlight-item=""
                className="spotlight-card spotlight-card--compact bg-surface p-6"
              >
                <div className="relative z-10 text-xs uppercase tracking-wider text-faint">
                  {f.label}
                </div>
                <div className="relative z-10 mt-2 font-display text-lg leading-snug tabular-nums">
                  {f.value}
                </div>
              </div>
            ))}
          </SpotlightGroup>
        </Reveal>
      </div>

      {timelineItems.length > 0 && (
        <div className="mt-20 border-t border-line pt-14">
          {a.timelineHeading && (
            <Reveal>
              <p className="font-mono text-xs uppercase tracking-wider text-faint md:text-center">
                {a.timelineHeading}
              </p>
            </Reveal>
          )}
          <ol className="timeline-track mt-10 space-y-6 md:space-y-8">
            {timelineItems.map((item, i) => (
              <TimelineItem
                key={`${item.period}-${item.title}-${i}`}
                item={item}
                side={i % 2 === 0 ? "left" : "right"}
              />
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
