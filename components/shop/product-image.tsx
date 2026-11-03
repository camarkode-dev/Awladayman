'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';

type ProductImageProps = {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackClassName?: string;
};

export function ProductImage({ src, alt, className, fallbackClassName }: ProductImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showFallback = !src || failedSrc === src;

  return (
    <img
      src={showFallback ? '/logo-mark.png' : src || '/logo-mark.png'}
      alt={alt}
      loading="lazy"
      onError={() => {
        if (src) setFailedSrc(src);
      }}
      className={cn(className, showFallback && (fallbackClassName || 'bg-white p-3 object-contain'))}
    />
  );
}
