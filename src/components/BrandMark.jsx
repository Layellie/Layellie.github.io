import { WORDMARK, WORDMARK_ACCENT, WORDMARK_INK } from "../site/laptop/wordmark.js";
import { BRAND_MARK_INNER, BRAND_MARK_OUTER } from "../site/lib/brandMark.js";

/** Kesik çift çizgili L logosu. Dış çizgi yazı rengini alır; iç çizginin rengi `innerClassName` ile değişir. */
export function BrandMark({ className = "h-8 w-8", innerClassName = "fill-accent" }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={className}>
      <path d={BRAND_MARK_OUTER} fill="currentColor" />
      <path d={BRAND_MARK_INNER} className={innerClassName} />
    </svg>
  );
}

/** LAYE77IE yazısı, laptop ekranındakiyle aynı çizim. Yüksekliği `className` belirler, genişlik orantılı gelir. */
export function BrandWordmark({ className = "h-4 w-auto min-[360px]:h-5 sm:h-6" }) {
  return (
    <svg
      viewBox={`0 0 ${WORDMARK.width} ${WORDMARK.height}`}
      role="img"
      aria-label="LAYE77IE"
      className={className}
    >
      <path d={WORDMARK_INK} fill="currentColor" />
      <path d={WORDMARK_ACCENT} className="fill-accent" />
    </svg>
  );
}
