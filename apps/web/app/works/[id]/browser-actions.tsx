"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

function event(
  id: string,
  payload: { type: "view" } | { type: "recommendation"; targetId: string },
) {
  void fetch(`/api/public/works/${id}/events`, {
    method: "POST",
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  }).catch(() => {});
}
export function DetailView({ id }: { id: string }) {
  const counted = useRef<string | null>(null);
  useEffect(() => {
    if (counted.current === id) return;
    counted.current = id;
    event(id, { type: "view" });
  }, [id]);
  return null;
}
export function RecommendationLink({
  sourceId,
  targetId,
  children,
}: {
  sourceId: string;
  targetId: string;
  children: ReactNode;
}) {
  const track = () => event(sourceId, { type: "recommendation", targetId });
  return (
    <a
      href={`/works/${targetId}`}
      onClick={track}
      onAuxClick={(event) => {
        if (event.button === 1) track();
      }}
    >
      {children}
    </a>
  );
}
export function ZoomImage({
  regular,
  large,
  alt,
  width,
  height,
  zoom,
  close,
}: {
  regular: string;
  large: string;
  alt: string;
  width: number;
  height: number;
  zoom: string;
  close: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="zoom-trigger"
        aria-label={zoom}
        onClick={() => {
          setOpen(true);
          dialog.current?.showModal();
        }}
      >
        <img
          src={regular}
          alt={alt}
          width={width}
          height={height}
          loading="lazy"
          decoding="async"
        />
      </button>
      <dialog
        ref={dialog}
        className="image-dialog"
        aria-label={zoom}
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
      >
        <button type="button" onClick={() => dialog.current?.close()}>
          {close}
        </button>
        {open && <img src={large} alt={alt} />}
      </dialog>
    </>
  );
}
