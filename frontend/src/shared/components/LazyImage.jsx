import React, { useRef, useState } from 'react';

const LazyImage = ({ src, alt = '', className = '', priority = false, onLoad, onError, ...rest }) => {
  const [loadedSrc, setLoadedSrc] = useState('');
  const [erroredSrc, setErroredSrc] = useState('');
  const imgRef = useRef(null);

  const isLoaded = Boolean(src) && loadedSrc === src;
  const isErrored = !src || erroredSrc === src;

  if (isErrored) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`${className} bg-slate-100 flex items-center justify-center text-slate-300`}
      />
    );
  }

  return (
    <img
      ref={(el) => {
        imgRef.current = el;
        if (el && el.complete && el.naturalWidth > 0 && loadedSrc !== src) {
          setLoadedSrc(src);
        }
      }}
      src={src}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      decoding="async"
      onLoad={(e) => {
        setLoadedSrc(src);
        onLoad?.(e);
      }}
      onError={(e) => {
        setErroredSrc(src);
        onError?.(e);
      }}
      className={`${className} ${isLoaded ? 'opacity-100' : 'opacity-0'} transition-opacity duration-300`}
      {...rest}
    />
  );
};

export default LazyImage;

