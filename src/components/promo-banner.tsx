import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import type { PromoBannerData } from "@/lib/banner";

export function PromoBanner({ banner }: { banner: PromoBannerData }) {
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setPlaying(banner.scrolling && !preference.matches);
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, [banner.scrolling]);
  const message = <span className={playing ? "promo-message promo-running" : "promo-message"} style={{ fontSize: `${banner.fontSize ?? 13}px`, ...(playing ? { animationDuration: `${66 / (banner.speed ?? 3)}s` } : {}) }}>{banner.text}</span>;
  return <section className="promo-banner" aria-label="Banner de ofertas">
    <span className="promo-led" aria-hidden="true" />
    <div className="promo-window">
      {banner.link ? <a href={banner.link} target="_blank" rel="noopener noreferrer">{message}</a> : message}
    </div>
    {banner.scrolling && <button type="button" className="promo-control" onClick={() => setPlaying(!playing)} aria-label={playing ? "Pausar banner" : "Reproduzir banner"} title={playing ? "Pausar banner" : "Reproduzir banner"}>{playing ? <Pause size={16} /> : <Play size={16} />}</button>}
  </section>;
}