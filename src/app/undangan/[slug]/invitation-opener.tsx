"use client";

import { Button } from "@/components/ui/button";
import { Heart, Music2, Volume2, VolumeX } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";

export default function InvitationOpener({
  children,
  openingMessage,
  musicUrl,
  coupleNames,
}: {
  children: ReactNode;
  openingMessage: string | null;
  musicUrl: string | null;
  coupleNames: string;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [opened, setOpened] = useState(false);
  const [playing, setPlaying] = useState(false);

  async function toggleMusic() {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      try {
        await audio.play();
        setPlaying(true);
      } catch {
        setPlaying(false);
      }
    } else {
      audio.pause();
      setPlaying(false);
    }
  }

  async function openInvitation() {
    setOpened(true);
    if (audioRef.current) {
      try {
        await audioRef.current.play();
        setPlaying(true);
      } catch {
        setPlaying(false);
      }
    }
  }

  return (
    <>
      {children}
      {musicUrl && <audio ref={audioRef} src={musicUrl} loop preload="none" onPause={() => setPlaying(false)} onPlay={() => setPlaying(true)} />}
      {opened && musicUrl && (
        <Button
          type="button"
          onClick={toggleMusic}
          aria-label={playing ? "Matikan musik undangan" : "Putar musik undangan"}
          className="fixed bottom-5 right-5 z-40 flex size-12 items-center justify-center rounded-full bg-[#754638] text-white shadow-lg"
        >
          {playing ? <Volume2 className="size-5" /> : <VolumeX className="size-5" />}
        </Button>
      )}
      {!opened && (
        <div role="dialog" aria-modal="true" aria-label="Pembuka undangan" className="fixed inset-0 z-50 grid place-items-center bg-[#211b18]/95 px-5 py-10 text-center text-white">
          <div className="max-w-lg">
            <Heart className="mx-auto size-9 fill-white/80" aria-hidden="true" />
            <p className="mt-6 text-xs uppercase tracking-[0.3em] text-white/75">Undangan pernikahan</p>
            <h1 className="mt-4 font-[family-name:var(--font-cormorant)] text-4xl font-semibold sm:text-6xl">{coupleNames}</h1>
            {openingMessage && <p className="mt-6 whitespace-pre-line text-sm leading-7 text-white/85">{openingMessage}</p>}
            <Button type="button" onClick={openInvitation} className="mt-8 inline-flex items-center gap-2 rounded-full bg-white px-7 py-3 text-sm font-semibold text-[#754638] hover:bg-[#f4eadc]">
              {musicUrl ? <Music2 className="size-4" aria-hidden="true" /> : <Heart className="size-4" aria-hidden="true" />}
              Buka Undangan
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
