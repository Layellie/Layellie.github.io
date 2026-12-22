import { Component, Suspense } from "react";
import { RotateCw } from "lucide-react";
import { useLang } from "../context/LangContext.jsx";

const TEXT = {
  tr: { failed: "Bu bölüm yüklenemedi. Sayfayı yenileyip tekrar dene.", reload: "Sayfayı yenile" },
  en: { failed: "This part could not be loaded. Reload the page and try again.", reload: "Reload page" },
};

export const loadFailedText = (lang) => (TEXT[lang] ?? TEXT.tr).failed;

export function LoadFailed({ className = "" }) {
  const { lang } = useLang();
  return (
    <div
      role="status"
      className={`flex flex-col items-center justify-center gap-4 p-6 text-center text-sm text-muted ${className}`}
    >
      <p>{loadFailedText(lang)}</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="inline-flex min-h-10 items-center gap-2 rounded-full border border-line px-4 font-medium text-ink transition-colors hover:border-accent/40 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
      >
        <RotateCw className="h-4 w-4" aria-hidden />
        {(TEXT[lang] ?? TEXT.tr).reload}
      </button>
    </div>
  );
}

/**
 * Sonradan inen parçayı sarar. Parça inemezse hata burada kalır; sarılmazsa React bütün siteyi kaldırır.
 * En sık nedeni yeni yayındır: dosya adları değişir, açık kalmış sekme eskisini ister. Tekrar istemek
 * işe yaramaz, sayfa yenilenmelidir. Hatayı konsola React kendisi yazar.
 *
 * `failed`: yerinde görünecek içerik. `onFail`: yer kaplamayan parçalar için, hatayı üst bileşen bildirir.
 */
export class LazyBoundary extends Component {
  state = { broken: false };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  componentDidCatch() {
    this.props.onFail?.();
  }

  render() {
    const { children, loading = null, failed = null } = this.props;
    return this.state.broken ? failed : <Suspense fallback={loading}>{children}</Suspense>;
  }
}
