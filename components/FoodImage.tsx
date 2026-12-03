'use client';
import { useState } from 'react';
import { Icon } from './Icon';

export function FoodImage({ src, alt, className = '', priority = false }: { src: string; alt: string; className?: string; priority?: boolean }) {
  const [failed, setFailed] = useState(false);
  return <div className={`food-image ${className}`}>
    {failed ? <div className="image-placeholder"><Icon name="burger" size={68}/><span>Feito para dar fome.</span></div> :
      <img src={src} alt={alt} loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : 'auto'} onError={() => setFailed(true)}/>}
  </div>;
}
