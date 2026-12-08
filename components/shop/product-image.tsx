'use client';

import { useState } from 'react';
import Image from 'next/image';
import { cn } from '@/lib/utils';

type ProductImageProps = {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackClassName?: string;
  priority?: boolean;
};

export function ProductImage({ src, alt, className, fallbackClassName, priority = false }: ProductImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showFallback = !src || failedSrc === src;

  return (
    <Image
      src={showFallback ? '/logo-mark.png' : src || '/logo-mark.png'}
      alt={alt}
      width={800}
      height={800}
      loading={priority ? 'eager' : 'lazy'}
      priority={priority}
      onError={() => { if (src) setFailedSrc(src); }}
      className={cn(className, showFallback && (fallbackClassName || 'bg-white p-3 object-contain'))}
    />
  );
}
