// Hero'nun sağındaki kutu. React ve build/prerender-shell.js aynı sınıfı kullanır:
// 3D laptop kartın yerine geçtiğinde kutunun boyutu değişmez, sayfa kaymaz (CLS).
// Masaüstünde sağ sütunun tamamı laptopundur; sol sütunda durum, isim, tanıtım ve butonlar alt alta durur.
export const HERO_GRID_CLASS =
  "lg:grid lg:grid-cols-[max-content_minmax(0,1fr)] lg:content-center lg:gap-x-10";
// Tanıtım metni sütunu genişletmesin, ismin belirlediği genişliğe uysun diye: w-0 + min-w-full
export const HERO_INTRO_CLASS =
  "hero-rise mt-5 flex flex-col gap-6 border-t border-line pt-6 lg:col-start-1 lg:mt-10 lg:w-0 lg:min-w-full lg:gap-8 lg:pt-8";
export const HERO_SLOT_CLASS =
  "relative mt-5 flex h-[290px] w-full items-center justify-center lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:mt-0 lg:h-full lg:min-h-[66vh] lg:min-w-0";
