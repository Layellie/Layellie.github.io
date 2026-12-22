import { useMemo, useRef } from "react";
import { selectSkillsTicker } from "../../content/publicContent.js";
import { useLang } from "../context/LangContext.jsx";
import { usePauseOffscreen } from "../hooks/useViewport.js";

export function Marquee() {
  const { t } = useLang();
  const ref = useRef(null);
  usePauseOffscreen(ref);
  const items = useMemo(() => selectSkillsTicker(t.skills), [t.skills]);
  if (!items.length) return null;
  return (
    <div
      ref={ref}
      role="region"
      className="relative overflow-hidden border-y border-line py-5"
      aria-label={t.skills.title}
    >
      <div className="flex w-max items-center gap-10 motion-reduce:w-auto motion-reduce:flex-wrap motion-reduce:justify-center">
        <div className="flex w-max animate-marquee items-center gap-10 will-change-transform motion-reduce:contents motion-reduce:animate-none">
          {items.map((item) => (
            <span
              key={item.id}
              className="inline-flex items-center gap-10 font-brand text-xl uppercase tracking-[0.06em] text-muted after:font-sans after:text-sm after:text-accent after:content-['✦']"
            >
              {item.label}
            </span>
          ))}
        </div>
        <div
          className="flex w-max animate-marquee items-center gap-10 will-change-transform motion-reduce:hidden"
          aria-hidden="true"
        >
          {items.map((item) => (
            <span
              key={`copy-${item.id}`}
              className="inline-flex items-center gap-10 font-brand text-xl uppercase tracking-[0.06em] text-muted after:font-sans after:text-sm after:text-accent after:content-['✦']"
            >
              {item.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
