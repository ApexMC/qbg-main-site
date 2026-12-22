"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { Play } from "lucide-react";
import { useState } from "react";
import { LoadingStatus } from "@/components/ui/skeleton";

const playbackId = "7yxtEMvn1sGKoc00eCO64HcL5drgzxliek02oTYLiljhU";
const MuxPlayer = dynamic(() => import("@mux/mux-player-react"), {
  ssr: false,
  loading: () => <LoadingStatus>Loading video…</LoadingStatus>,
});
/** The frame shown before the video plays, so the player opens on the same picture. */
const POSTER_SECONDS = 8;

export default function VideoBanner() {
  const [playing, setPlaying] = useState(false);
  return (
    <div
      data-snow={playing ? "playing" : "card"}
      className="group relative isolate grid aspect-[4/3] w-full place-items-center overflow-hidden rounded-3xl bg-black shadow-xl lg:aspect-[1.08]"
    >
      {/* Stays behind the player, which covers it once it has loaded. */}
      <Image
        src={`https://image.mux.com/${playbackId}/thumbnail.jpg?time=${POSTER_SECONDS}`}
        alt=""
        fill
        sizes="(min-width: 1280px) 920px, (min-width: 1024px) 75vw, 135vw"
        className="object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105"
        preload
      />
      {playing ? (
        <MuxPlayer
          playbackId={playbackId}
          title="Quantum Beauty Group in action"
          thumbnailTime={POSTER_SECONDS}
          autoPlay
          playsInline
          streamType="on-demand"
          className="relative"
          style={{ width: "100%", height: "100%" }}
        />
      ) : (
        <button
          type="button"
          className="absolute inset-0 flex items-end justify-start p-5 focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-ring sm:p-7"
          onClick={() => setPlaying(true)}
        >
          <span
            aria-hidden="true"
            className="absolute inset-0 bg-linear-to-t from-black/70 via-transparent to-transparent"
          />
          <span className="relative flex items-center gap-3 font-semibold text-white">
            <span className="grid size-12 place-items-center rounded-full bg-white text-black transition-colors group-hover:bg-pink-100">
              <Play className="ml-0.5 size-5 fill-current" />
            </span>
            Watch QBG in action
          </span>
        </button>
      )}
    </div>
  );
}
