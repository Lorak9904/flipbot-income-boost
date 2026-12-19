import { useEffect, useRef } from 'react';

interface PhotoProps {
  file: File;
  size?: 'thumbnail' | 'capture' | 'preview';
}

const sizes = {
  thumbnail: 'size-16 object-cover',
  capture: 'size-20 object-cover',
  preview: 'h-[36dvh] max-h-96 w-full object-contain',
};

export function PhotoThumbnail({ file, size = 'thumbnail' }: PhotoProps) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    ref.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return <img ref={ref} alt={size === 'capture' ? '' : file.name} className={`rounded-md bg-muted ${sizes[size]}`} />;
}
