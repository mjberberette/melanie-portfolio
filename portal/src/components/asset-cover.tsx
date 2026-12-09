"use client";

import { useEffect, useRef } from "react";

/** The top of a brand-asset card. Videos are the original file, played
 *  muted and looped. Reduced motion holds the first frame. */
export function AssetCover({ id, version, kind }: { id: string; version: string; kind: "image" | "video" }) {
  const src = `/api/assets/${id}/cover?v=${version}`;
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => {
      if (motion.matches) {
        el.pause();
        el.currentTime = 0;
      } else {
        void el.play().catch(() => {});
      }
    };
    apply();
    motion.addEventListener("change", apply);
    return () => motion.removeEventListener("change", apply);
  }, [src]);

  if (kind === "image") {
    return <img src={src} alt="" className="absolute inset-0 size-full object-cover" />;
  }

  return (
    <video
      ref={video}
      src={src}
      className="absolute inset-0 size-full object-cover"
      autoPlay
      muted
      loop
      playsInline
      preload="auto"
      aria-hidden
    />
  );
}
