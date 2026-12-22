import { useState } from "react";
import { Check, Copy, Mail } from "lucide-react";
import { resolveFaqContent } from "../../content/faq.js";
import { IDENTITY } from "../../content/publicContent.js";
import { useLang } from "../context/LangContext.jsx";
import { WRAP, openMailto } from "../lib/browser.js";
import { showToast } from "../lib/toast.js";
import {
  MagneticButton,
  ObfuscatedEmail,
  Reveal,
  SpriteIcon,
} from "../components/UiPrimitives.jsx";

export function FaqSection({ id = "sss" }) {
  const { t, lang } = useLang();
  const faq = resolveFaqContent(t, lang);
  if (!faq.items.length) return null;

  return (
    <section id={id} className={`${WRAP} scroll-mt-28 py-20 md:py-24`}>
      <div className="mb-8 flex items-baseline justify-between gap-4 border-t border-line pt-12">
        <div className="flex items-baseline gap-3">
          <span data-section-index="" className="font-mono text-sm text-accent">(06)</span>
          <h2 className="font-display text-2xl font-semibold tracking-tight md:text-3xl">
            {faq.heading}
          </h2>
        </div>
        <span className="font-mono text-xs uppercase tracking-wider text-faint">
          {faq.kicker}
        </span>
      </div>
      <div className="border-t border-line">
        {faq.items.map((item) => (
          <details key={item.q} className="faq-item border-b border-line py-4">
            <summary className="faq-summary flex cursor-pointer items-center justify-between gap-4 text-sm font-medium text-ink transition-colors hover:text-accent md:text-base">
              {item.q}
              <span
                aria-hidden
                className="faq-plus shrink-0 font-mono text-base text-faint transition-transform"
              >
                +
              </span>
            </summary>
            <p className="mt-2.5 max-w-3xl text-sm leading-relaxed text-muted">{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

function CopyEmail({ email }) {
  const { lang } = useLang();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      showToast(lang === "tr" ? `${email} kopyalandı` : `Copied ${email}`);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* pano erişimi reddedilirse sessizce geç */
    }
  };
  return (
    <MagneticButton
      onClick={copy}
      className="items-center gap-2 rounded-full border border-line px-5 py-3 text-sm transition-colors hover:bg-surface"
    >
      <Mail className="h-4 w-4" />
      <ObfuscatedEmail email={email} className="font-mono" />
      {copied ? (
        <Check className="h-4 w-4 text-accent" />
      ) : (
        <Copy className="h-4 w-4 text-faint" />
      )}
    </MagneticButton>
  );
}

export function Contact({ id = "iletisim" }) {
  const { t } = useLang();
  const c = t.contact;
  return (
    <section id={id} className={`${WRAP} scroll-mt-28 py-28 md:py-40`}>
      <Reveal>
        <div className="flex items-center gap-3 text-sm text-muted">
          <span data-section-index="" className="font-mono text-accent">({c.index})</span>
          <span>{c.label}</span>
        </div>
      </Reveal>

      <Reveal delay={0.05}>
        <a
          href="#iletisim"
          onClick={(e) => {
            e.preventDefault();
            openMailto(IDENTITY.email);
          }}
          className="group mt-10 block"
        >
          <span className="contact-line-left block font-display text-[clamp(3rem,13vw,11.5rem)] font-semibold leading-[0.82] tracking-[-0.03em]">
            {c.big[0]}
          </span>
          <span className="contact-line-right mt-1 flex items-end gap-4 font-display text-[clamp(3rem,13vw,11.5rem)] font-semibold leading-[0.82] tracking-[-0.03em]">
            <span className="transition-colors duration-300 group-hover:text-accent">
              {c.big[1]}
            </span>
            <SpriteIcon
              id="arrow-up-right"
              className="mb-2 h-[0.5em] w-[0.5em] text-muted transition-all duration-300 group-hover:-translate-y-2 group-hover:translate-x-2 group-hover:text-accent"
            />
          </span>
        </a>
      </Reveal>

      <Reveal delay={0.1}>
        <div className="mt-16 flex flex-col gap-6 border-t border-line pt-8 md:flex-row md:items-center md:justify-between">
          <p className="max-w-md leading-relaxed text-muted">{c.blurb}</p>
          <div className="flex flex-wrap items-center gap-3">
            <CopyEmail email={IDENTITY.email} />
            <MagneticButton
              href={IDENTITY.github}
              target="_blank"
              rel="noreferrer"
              className="items-center gap-2 rounded-full border border-line px-5 py-3 text-sm transition-colors hover:bg-surface"
            >
              <SpriteIcon id="github" className="h-4 w-4" /> GitHub
            </MagneticButton>
            <MagneticButton
              href={IDENTITY.linkedin}
              target="_blank"
              rel="noreferrer"
              className="items-center gap-2 rounded-full border border-line px-5 py-3 text-sm transition-colors hover:bg-surface"
            >
              <SpriteIcon id="linkedin" className="h-4 w-4" /> LinkedIn
            </MagneticButton>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
