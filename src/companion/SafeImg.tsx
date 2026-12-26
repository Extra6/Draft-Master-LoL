import { useEffect, useState, type HTMLAttributeReferrerPolicy, type Key } from 'react';

interface SafeImgProps {
  key?: Key;
  src: string;
  alt: string;
  width: number;
  height: number;
  className?: string;
  title?: string;
  draggable?: boolean;
  referrerPolicy?: HTMLAttributeReferrerPolicy;
  fallbackClassName?: string;
}

/** Renders an image with a clean placeholder fallback if offline or the CDN asset fails to load. */
export function SafeImg({
  src,
  alt,
  width,
  height,
  className = '',
  title,
  draggable = false,
  referrerPolicy,
  fallbackClassName,
}: SafeImgProps) {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [src]);
  if (failed || !src) {
    // Sin imagen (offline o CDN caído): ficha con las iniciales y un tono estable por nombre, para que igual se distinga cada campeón/ítem.
    const label = (alt || '').trim();
    const initials = label ? label.replace(/[^\p{L}\p{N} ]/gu, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || label[0].toUpperCase() : '';
    let h = 0;
    for (let i = 0; i < label.length; i++) h = (h * 31 + label.charCodeAt(i)) % 360;
    return (
      <span
        role="img"
        aria-label={alt || undefined}
        title={title}
        style={{ width, height, fontSize: Math.max(9, Math.round(Math.min(width, height) * 0.38)), background: label ? `linear-gradient(135deg, hsl(${h} 38% 26%), hsl(${(h + 40) % 360} 34% 17%))` : undefined }}
        className={`inline-flex items-center justify-center shrink-0 rounded-lg bg-white/10 border border-white/10 font-bold text-white/70 select-none ${fallbackClassName ?? ''}`}
      >{initials}</span>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      title={title}
      width={width}
      height={height}
      className={className}
      draggable={draggable}
      referrerPolicy={referrerPolicy}
      onError={() => setFailed(true)}
    />
  );
}
