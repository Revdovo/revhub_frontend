import React, { useState } from 'react';
import { ImageOff } from 'lucide-react';

interface ImageWithFallbackProps {
  src: string;
  alt?: string;
  className: string;
  imgClassName?: string;
}

export const ImageWithFallback: React.FC<ImageWithFallbackProps> = ({
  src,
  alt = '',
  className,
  imgClassName = 'object-cover',
}) => {
  const [failed, setFailed] = useState(false);

  return (
    <span
      className={`relative grid place-items-center overflow-hidden text-slate-400 ${className}`}
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
    >
      {failed || !src ? (
        <ImageOff className="size-6" />
      ) : (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          onError={() => setFailed(true)}
          className={`absolute inset-0 size-full ${imgClassName}`}
        />
      )}
    </span>
  );
};
