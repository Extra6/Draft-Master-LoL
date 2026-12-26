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
    return (
      <span
        role="img"
        aria-label={alt || undefined}
        title={title}
        style={{ width, height }}
        className={`inline-block shrink-0 rounded bg-white/10 border border-white/10 ${fallbackClassName ?? ''}`}
      />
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
