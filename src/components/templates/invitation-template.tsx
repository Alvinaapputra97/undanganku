"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import Image from "next/image";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { useEffect, useId, useRef, useState, type CSSProperties, type FormEvent, type PointerEvent } from "react";
import {
  CalendarDays,
  Clock3,
  Copy,
  ExternalLink,
  Gift,
  Heart,
  MapPin,
  Music2,
  Volume2,
  VolumeX,
} from "lucide-react";
import { adatKeys } from "@/lib/adat-content";
import { getYouTubeVideoId } from "@/lib/youtube";
import styles from "./invitation-template.module.css";
import type { InvitationDesignType } from "@/lib/invitation-design";
import type { StarterTemplate } from "@/lib/starter-templates";

export type InvitationTemplateData = {
  title: string;
  slug: string | null;
  rsvpEnabled: boolean;
  wishesEnabled: boolean;
  wishes: { id: string; name: string; message: string; attendance: string }[];
  brideName: string;
  brideNickname: string | null;
  groomName: string;
  groomNickname: string | null;
  brideFather: string | null;
  brideMother: string | null;
  brideInstagramId: string | null;
  groomFather: string | null;
  groomMother: string | null;
  groomInstagramId: string | null;
  date: string;
  createdAt: string;
  openingMessage: string | null;
  description: string | null;
  loveStory: string | null;
  coverImage: string | null;
  coverImagePositionX?: number;
  coverImagePositionY?: number;
  coupleImage: string | null;
  coupleImagePositionX?: number;
  coupleImagePositionY?: number;
  brideImage: string | null;
  groomImage: string | null;
  greetingName: string | null;
  musicUrl: string | null;
  adatKey: string | null;
  adatRitesEnabled: boolean;
  adatRites: { id: string; title: string; description: string }[];
  stories: { id: string; title: string; date: string | null; description: string }[];
  events: {
    id: string;
    name: string;
    startsAt: string;
    endsAt: string | null;
    venueName: string | null;
    address: string | null;
    mapsUrl: string | null;
  }[];
  photos: { id: string; url: string; altText: string | null; kind: string }[];
  gifts: {
    id: string;
    bankName: string | null;
    accountName: string | null;
    accountNumber: string | null;
  }[];
};

type ThemeVariables = CSSProperties & {
  "--primary": string;
  "--secondary": string;
  "--background": string;
  "--surface": string;
  "--ink": string;
  "--accent": string;
  "--font-cormorant"?: string;
};

type CountdownParts = { days: number; hours: number; minutes: number; seconds: number };
type ImagePositionTarget = "cover" | "couple";
type YouTubePlayer = {
  destroy: () => void;
  pauseVideo: () => void;
  playVideo: () => void;
};
type YouTubeApi = {
  Player: new (
    element: HTMLElement,
    options: {
      height: string;
      width: string;
      videoId: string;
      playerVars: Record<string, number | string>;
      events: {
        onReady: () => void;
        onStateChange: (event: { data: number }) => void;
        onError: () => void;
      };
    },
  ) => YouTubePlayer;
  PlayerState: { ENDED: number; PAUSED: number; PLAYING: number };
};
type ImagePositionDrag = {
  target: ImagePositionTarget;
  pointerId: number;
  startX: number;
  startY: number;
  positionX: number;
  positionY: number;
};

declare global {
  interface Window {
    YT?: YouTubeApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let youtubeApiPromise: Promise<void> | null = null;

function loadYouTubeIframeApi() {
  if (typeof window.YT?.Player === "function") return Promise.resolve();
  if (youtubeApiPromise) return youtubeApiPromise;

  youtubeApiPromise = new Promise<void>((resolve, reject) => {
    const previousReady = window.onYouTubeIframeAPIReady;
    const script = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]',
    ) ?? document.createElement("script");
    const onReady = () => {
      if (typeof window.YT?.Player === "function") resolve();
      else reject(new Error("YouTube player API was not initialized."));
      previousReady?.();
    };
    const onError = () => {
      if (window.onYouTubeIframeAPIReady === onReady) {
        window.onYouTubeIframeAPIReady = previousReady;
      }
      script.remove();
      reject(new Error("YouTube player API failed to load."));
    };

    window.onYouTubeIframeAPIReady = onReady;
    script.addEventListener("error", onError, { once: true });
    if (!script.isConnected) {
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      document.head.append(script);
    }
  }).catch((error: unknown) => {
    youtubeApiPromise = null;
    throw error;
  });

  return youtubeApiPromise;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

function formatEventDateTime(startsAt: string, endsAt: string | null) {
  const dateFormatter = new Intl.DateTimeFormat("id-ID", {
    dateStyle: "full",
    timeZone: "Asia/Jakarta",
  });
  const timeFormatter = new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Asia/Jakarta",
  });
  const startDate = dateFormatter.format(new Date(startsAt));
  const startTime = timeFormatter.format(new Date(startsAt));

  if (!endsAt) return `${formatDateTime(startsAt)} WIB`;

  const endDate = dateFormatter.format(new Date(endsAt));
  const endTime = timeFormatter.format(new Date(endsAt));
  const endTimeLabel = endDate === startDate
    ? endTime
    : `${endDate} pukul ${endTime}`;

  return `${startDate} pukul ${startTime} - ${endTimeLabel} WIB`;
}

function familyLine(role: "Putra" | "Putri", father: string | null, mother: string | null) {
  if (!father && !mother) return null;
  const parents = [father && `Bapak ${father}`, mother && `Ibu ${mother}`].filter(Boolean).join(" dan ");
  return `${role} dari ${parents}`;
}

function getScrollableAncestor(element: HTMLElement) {
  let ancestor = element.parentElement;
  while (ancestor && ancestor !== document.body) {
    const overflowY = window.getComputedStyle(ancestor).overflowY;
    if (
      (overflowY === "auto" || overflowY === "scroll")
      && ancestor.scrollHeight > ancestor.clientHeight
    ) {
      return ancestor;
    }
    ancestor = ancestor.parentElement;
  }
  return null;
}

export default function InvitationTemplate({
  invitation,
  theme,
  designType = "ORIGINAL",
  preview = false,
  embedded = false,
  onCoverImagePositionChange,
  onCoupleImagePositionChange,
}: {
  invitation: InvitationTemplateData;
  theme: StarterTemplate;
  designType?: InvitationDesignType;
  preview?: boolean;
  embedded?: boolean;
  onCoverImagePositionChange?: (x: number, y: number) => void;
  onCoupleImagePositionChange?: (x: number, y: number) => void;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const youtubePlayerContainerRef = useRef<HTMLDivElement>(null);
  const youtubePlayerRef = useRef<YouTubePlayer | null>(null);
  const invitationRootRef = useRef<HTMLElement>(null);
  const imagePositionDrag = useRef<ImagePositionDrag | null>(null);
  const motionScopeId = useId();
  const [opened, setOpened] = useState(preview);
  const [isOpening, setIsOpening] = useState(false);
  const [draggingImageTarget, setDraggingImageTarget] = useState<ImagePositionTarget | null>(null);
  const [countdown, setCountdown] = useState<CountdownParts | null>(null);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [musicPausedByUser, setMusicPausedByUser] = useState(false);
  const [youtubeApiReady, setYoutubeApiReady] = useState(false);
  const [youtubePlayerReady, setYoutubePlayerReady] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [rsvpStatus, setRsvpStatus] = useState<"" | "ATTENDING" | "NOT_ATTENDING">("");
  const [rsvpName, setRsvpName] = useState("");
  const [rsvpWish, setRsvpWish] = useState("");
  const [rsvpPending, setRsvpPending] = useState(false);
  const [rsvpMessage, setRsvpMessage] = useState("");
  const [rsvpError, setRsvpError] = useState("");
  const [wishes, setWishes] = useState(invitation.wishes);
  const prefersReducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: invitationRootRef,
    offset: ["start start", "end start"],
  });
  const heroParallax = useTransform(scrollYProgress, [0, 0.32], ["0%", "16%"]);

  const isPremium = designType === "PREMIUM";
  const invitationAdatKey = adatKeys.find((key) => key === invitation.adatKey);
  const adatKey = isPremium ? invitationAdatKey ?? theme.adatKey : theme.adatKey;
  const hasAdatDesign = Boolean(adatKey);
  const style: ThemeVariables = {
    "--primary": hasAdatDesign && !isPremium ? "var(--wi-accent)" : theme.colors.primary,
    "--secondary": hasAdatDesign && !isPremium ? "var(--wi-accent-2)" : theme.colors.secondary,
    "--background": isPremium ? "#f4f0e8" : hasAdatDesign ? "var(--wi-bg)" : theme.colors.background,
    "--surface": isPremium ? "#fffdf8" : hasAdatDesign ? "var(--wi-surface)" : theme.colors.surface,
    "--ink": isPremium ? "#233449" : hasAdatDesign ? "var(--wi-ink)" : theme.colors.text,
    "--accent": isPremium
      ? theme.colors.secondary
      : hasAdatDesign ? "var(--wi-heading)" : theme.colors.accent,
    ...(hasAdatDesign ? { "--font-cormorant": "var(--wi-font-display)" } : {}),
  };
  const bride = invitation.brideNickname || invitation.brideName;
  const groom = invitation.groomNickname || invitation.groomName;
  const displayDate = invitation.events[0]?.startsAt ?? invitation.date ?? invitation.createdAt;
  const youtubeVideoId = invitation.musicUrl ? getYouTubeVideoId(invitation.musicUrl) : null;
  const coverImage = invitation.coverImage || invitation.coupleImage || theme.preview || "/images/joglo-cover.svg";
  const coupleImage = invitation.coupleImage || coverImage;
  const coverImagePositionX = Math.min(100, Math.max(0, invitation.coverImagePositionX ?? 50));
  const coverImagePositionY = Math.min(100, Math.max(0, invitation.coverImagePositionY ?? 50));
  const coupleImagePositionX = Math.min(100, Math.max(0, invitation.coupleImagePositionX ?? 50));
  const coupleImagePositionY = Math.min(100, Math.max(0, invitation.coupleImagePositionY ?? 50));
  const photoSections = [
    { kind: "PREWEDDING", title: "Foto Prewedding" },
    { kind: "GALLERY", title: "Galeri Bahagia" },
    { kind: "OTHER", title: "Foto Lainnya" },
  ].map((section) => ({
    ...section,
    photos: invitation.photos.filter((photo) => photo.kind === section.kind),
  })).filter((section) => section.photos.length > 0);
  const Container = embedded ? "div" : "main";

  useEffect(() => {
    if (!youtubeVideoId) return;
    let active = true;
    void loadYouTubeIframeApi()
      .then(() => {
        if (active) setYoutubeApiReady(true);
      })
      .catch(() => {
        if (active) setStatusMessage("Pemutar YouTube gagal dimuat.");
      });

    return () => {
      active = false;
    };
  }, [youtubeVideoId]);

  useEffect(() => {
    const youtube = window.YT;
    const container = youtubePlayerContainerRef.current;
    if (!youtubeVideoId || !youtubeApiReady || !youtube?.Player || !container) return;

    const player = new youtube.Player(container, {
      height: "200",
      width: "200",
      videoId: youtubeVideoId,
      playerVars: {
        autoplay: 0,
        controls: 1,
        loop: 1,
        playsinline: 1,
        playlist: youtubeVideoId,
        rel: 0,
      },
      events: {
        onReady: () => setYoutubePlayerReady(true),
        onStateChange: (event) => {
          if (event.data === youtube.PlayerState.PLAYING) setMusicPlaying(true);
          else if (
            event.data === youtube.PlayerState.PAUSED
            || event.data === youtube.PlayerState.ENDED
          ) setMusicPlaying(false);
        },
        onError: () => {
          setMusicPlaying(false);
          setStatusMessage("Video YouTube tidak dapat diputar. Periksa tautan atau izin penyematannya.");
        },
      },
    });
    youtubePlayerRef.current = player;

    return () => {
      setYoutubePlayerReady(false);
      youtubePlayerRef.current = null;
      player.destroy();
    };
  }, [youtubeApiReady, youtubeVideoId]);

  useEffect(() => {
    const player = youtubePlayerRef.current;
    if (!player || !youtubePlayerReady) return;
    if (musicPlaying) player.playVideo();
    else player.pauseVideo();
  }, [musicPlaying, youtubePlayerReady]);

  useEffect(() => {
    const target = new Date(displayDate).getTime();
    const updateCountdown = () => {
      const remaining = Math.max(0, target - Date.now());
      setCountdown({
        days: Math.floor(remaining / 86_400_000),
        hours: Math.floor((remaining % 86_400_000) / 3_600_000),
        minutes: Math.floor((remaining % 3_600_000) / 60_000),
        seconds: Math.floor((remaining % 60_000) / 1_000),
      });
    };
    updateCountdown();
    const timer = window.setInterval(updateCountdown, 1_000);
    return () => window.clearInterval(timer);
  }, [displayDate]);

  useEffect(() => {
    if (!isPremium || !opened) return;

    const root = Array.from(
      document.querySelectorAll<HTMLElement>("[data-premium-motion-scope]"),
    ).find((element) => element.dataset.premiumMotionScope === motionScopeId);
    if (!root) return;

    const revealElements = root.querySelectorAll<HTMLElement>("[data-premium-reveal]");
    if (!("IntersectionObserver" in window)) {
      revealElements.forEach((element) => element.setAttribute("data-premium-revealed", "true"));
      return;
    }

    const scrollRoot = embedded ? getScrollableAncestor(root) : null;
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.setAttribute("data-premium-revealed", "true");
        observer.unobserve(entry.target);
      });
    }, { root: scrollRoot, threshold: 0.05, rootMargin: "0px 0px -6% 0px" });

    revealElements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [isPremium, opened, embedded, motionScopeId]);

  function onImagePositionChange(target: ImagePositionTarget) {
    return target === "cover" ? onCoverImagePositionChange : onCoupleImagePositionChange;
  }

  function imagePosition(target: ImagePositionTarget) {
    return target === "cover"
      ? { x: coverImagePositionX, y: coverImagePositionY }
      : { x: coupleImagePositionX, y: coupleImagePositionY };
  }

  function startImagePositionDrag(event: PointerEvent<HTMLDivElement>) {
    const target = event.currentTarget.dataset.positionTarget;
    if ((target !== "cover" && target !== "couple") || event.button !== 0) return;
    if (!onImagePositionChange(target)) return;
    const image = event.currentTarget.querySelector("img");
    if (!image?.naturalWidth || !image.naturalHeight) return;

    const bounds = event.currentTarget.getBoundingClientRect();
    const scale = Math.max(bounds.width / image.naturalWidth, bounds.height / image.naturalHeight);
    if (
      image.naturalWidth * scale <= bounds.width &&
      image.naturalHeight * scale <= bounds.height
    ) return;

    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const position = imagePosition(target);
    imagePositionDrag.current = {
      target,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      positionX: position.x,
      positionY: position.y,
    };
    setDraggingImageTarget(target);
  }

  function moveImagePosition(event: PointerEvent<HTMLDivElement>) {
    const drag = imagePositionDrag.current;
    const onChange = drag ? onImagePositionChange(drag.target) : undefined;
    if (!drag || drag.pointerId !== event.pointerId || !onChange) return;

    const image = event.currentTarget.querySelector("img");
    if (!image?.naturalWidth || !image.naturalHeight) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const scale = Math.max(bounds.width / image.naturalWidth, bounds.height / image.naturalHeight);
    const overflowX = image.naturalWidth * scale - bounds.width;
    const overflowY = image.naturalHeight * scale - bounds.height;
    const positionX = overflowX > 0
      ? Math.min(100, Math.max(0, Math.round(drag.positionX - ((event.clientX - drag.startX) / overflowX) * 100)))
      : drag.positionX;
    const positionY = overflowY > 0
      ? Math.min(100, Math.max(0, Math.round(drag.positionY - ((event.clientY - drag.startY) / overflowY) * 100)))
      : drag.positionY;

    onChange(positionX, positionY);
  }

  function finishImagePositionDrag(event: PointerEvent<HTMLDivElement>) {
    if (imagePositionDrag.current?.pointerId !== event.pointerId) return;
    imagePositionDrag.current = null;
    setDraggingImageTarget(null);
  }

  async function submitRsvp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!invitation.slug) return;
    if (!rsvpStatus) {
      setRsvpError("Pilih konfirmasi kehadiran.");
      return;
    }
    setRsvpPending(true);
    setRsvpMessage("");
    setRsvpError("");
    try {
      const response = await fetch(`/api/public/invitations/${encodeURIComponent(invitation.slug)}/rsvp`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: rsvpName,
          status: rsvpStatus,
          message: rsvpWish,
        }),
      });
      const result = (await response.json()) as {
        error?: unknown;
        rsvp?: {
          id: string;
          name: string;
          status: "ATTENDING" | "NOT_ATTENDING";
          message: string | null;
        };
      };
      if (!response.ok || !result.rsvp) {
        throw new Error(typeof result.error === "string" ? result.error : "RSVP gagal disimpan.");
      }
      const savedRsvp = result.rsvp;
      const savedMessage = savedRsvp.message;
      if (savedMessage) {
        setWishes((current) => [{
          id: savedRsvp.id,
          name: savedRsvp.name,
          message: savedMessage,
          attendance: savedRsvp.status,
        }, ...current]);
      }
      setRsvpMessage("Konfirmasi kehadiran berhasil disimpan.");
      setRsvpStatus("");
      setRsvpName("");
      setRsvpWish("");
    } catch (submitError) {
      setRsvpError(submitError instanceof Error ? submitError.message : "RSVP gagal disimpan.");
    } finally {
      setRsvpPending(false);
    }
  }

  async function toggleMusic() {
    if (youtubeVideoId) {
      setStatusMessage("");
      const shouldPlay = !musicPlaying;
      setMusicPausedByUser(!shouldPlay);
      setMusicPlaying(shouldPlay);
      if (shouldPlay) youtubePlayerRef.current?.playVideo();
      else youtubePlayerRef.current?.pauseVideo();
      return;
    }

    const audio = audioRef.current;
    if (!audio) return;
    setStatusMessage("");
    if (audio.paused) {
      setMusicPausedByUser(false);
      try {
        await audio.play();
      } catch {
        setStatusMessage("Musik belum dapat diputar. Coba tekan tombol musik lagi.");
      }
    } else {
      setMusicPausedByUser(true);
      audio.pause();
    }
  }

  async function openInvitation() {
    if (isOpening) return;
    const shouldAnimateOpening = !embedded && !prefersReducedMotion;
    setOpened(true);
    setIsOpening(shouldAnimateOpening);
    if (youtubeVideoId) {
      setMusicPausedByUser(false);
      setMusicPlaying(true);
      youtubePlayerRef.current?.playVideo();
      return;
    }
    const audio = audioRef.current;
    if (!audio || !audio.paused || musicPausedByUser) return;
    try {
      await audio.play();
    } catch {
      setStatusMessage("Musik belum dapat diputar. Gunakan tombol musik untuk mencoba lagi.");
    }
  }

  async function copyAccountNumber(accountNumber: string) {
    setStatusMessage("");
    try {
      await navigator.clipboard.writeText(accountNumber);
    } catch {
      setStatusMessage("Nomor rekening tidak dapat disalin otomatis. Silakan salin secara manual.");
    }
  }

  return (
    <Container
      ref={(element: HTMLElement | null) => { invitationRootRef.current = element; }}
      className={`${styles.invite} ${theme.layout === "modern" ? styles.modern : ""} ${isPremium ? styles.premium : ""} ${adatKey ? "wi-root" : ""}`}
      data-adat={adatKey}
      data-premium-motion-scope={isPremium ? motionScopeId : undefined}
      style={style}
    >
      {youtubeVideoId && (
        <div
          ref={youtubePlayerContainerRef}
          className={styles.youtubePlayer}
          aria-label="Pemutar video YouTube untuk musik undangan"
        />
      )}
      {invitation.musicUrl && !youtubeVideoId && (
        <audio
          ref={audioRef}
          src={invitation.musicUrl}
          loop
          preload="none"
          onPlay={() => setMusicPlaying(true)}
          onPause={() => setMusicPlaying(false)}
          onError={() => {
            setMusicPlaying(false);
            setStatusMessage("Musik undangan gagal dimuat.");
          }}
        />
      )}

      {!opened && (
        <section
          className={styles.cover}
          data-cover-draggable={onCoverImagePositionChange ? "true" : undefined}
        >
          <div
            className={styles.coverImageWrap}
            data-draggable={onCoverImagePositionChange ? "true" : undefined}
            data-dragging={draggingImageTarget === "cover" ? "true" : undefined}
            data-position-target={onCoverImagePositionChange ? "cover" : undefined}
            aria-label={onCoverImagePositionChange ? "Geser foto pada sampul awal untuk menyesuaikan posisi" : undefined}
            onPointerDown={startImagePositionDrag}
            onPointerMove={moveImagePosition}
            onPointerUp={finishImagePositionDrag}
            onPointerCancel={finishImagePositionDrag}
            onLostPointerCapture={finishImagePositionDrag}
          >
            <Image
              src={coverImage}
              alt=""
              fill
              priority
              unoptimized
              draggable={false}
              className={styles.coverImage}
              style={{ objectPosition: `${coverImagePositionX}% ${coverImagePositionY}%` }}
            />
          </div>
          {isPremium && (
            <div className={styles.premiumCoverScene} aria-hidden="true">
              <div className={styles.premiumCoverFoliage} />
              <div className={styles.premiumCoverWater} />
              <div className={styles.premiumParticles}>
                {Array.from({ length: 18 }, (_, index) => <span key={index} />)}
              </div>
              <span className={`${styles.premiumCoverButterfly} ${styles.premiumCoverButterflyOne}`} />
              <span className={`${styles.premiumCoverButterfly} ${styles.premiumCoverButterflyTwo}`} />
            </div>
          )}
          <div className={styles.coverShade} />
          <div className={styles.coverInner}>
            <Heart className={styles.coverHeart} aria-hidden="true" />
            <p className={styles.eyebrow}>The Wedding Of</p>
            <h1>{bride} <i>&amp;</i> {groom}</h1>
            <p className={styles.coverDate}>{formatDate(displayDate)}</p>
            <p className={styles.coverSubtitle}>{invitation.title}</p>
            {invitation.greetingName && <p className={styles.greeting}>Kepada Yth. {invitation.greetingName}</p>}
            {invitation.openingMessage && <p className={styles.openingMessage}>{invitation.openingMessage}</p>}
            <Button type="button" className={styles.primaryButton} disabled={isOpening} onClick={() => void openInvitation()}>
              {invitation.musicUrl ? <Music2 size={16} /> : <Heart size={16} />}
              Buka Undangan
            </Button>
            <span className={styles.themeCaption}>{theme.name} · {theme.ornament}</span>
          </div>
        </section>
      )}

      {isOpening && (
        <div className={styles.openingCurtain} aria-hidden="true">
          <div className={`${styles.curtainPanel} ${styles.curtainLeft}`} />
          <div
            className={`${styles.curtainPanel} ${styles.curtainRight}`}
            onAnimationEnd={() => setIsOpening(false)}
          />
          <span className={styles.curtainTitle}>{bride} &amp; {groom}</span>
        </div>
      )}

      {opened && (
        <>
          <nav className={styles.inviteNav} data-premium-reveal={isPremium ? "" : undefined}>
            <span>{bride} &amp; {groom}</span>
            <span className={styles.eyebrow}>{theme.name}</span>
          </nav>

          <section className={styles.hero} data-premium-reveal={isPremium ? "" : undefined}>
            {isPremium && (
              <>
                <motion.div
                  className={styles.heroLandscape}
                  style={prefersReducedMotion ? undefined : { y: heroParallax }}
                  aria-hidden="true"
                />
                <div className={styles.premiumGlow} aria-hidden="true" />
                <div className={`${styles.premiumBand} ${styles.premiumBandTop}`} aria-hidden="true" />
                <div className={`${styles.premiumBand} ${styles.premiumBandBottom}`} aria-hidden="true" />
                <div className={styles.premiumParticles} aria-hidden="true">
                  {Array.from({ length: 18 }, (_, index) => <span key={index} />)}
                </div>
                {adatKey && <div className={styles.premiumOrnament} aria-hidden="true" />}
              </>
            )}
            <p className={styles.eyebrow}>You are invited to celebrate</p>
            <h1>{bride}<i> &amp; </i>{groom}</h1>
            <p className={styles.muted}>
              {invitation.brideName} <span>♥</span> {invitation.groomName}
            </p>
            <div
              className={styles.heroImageWrap}
              data-draggable={onCoupleImagePositionChange ? "true" : undefined}
              data-dragging={draggingImageTarget === "couple" ? "true" : undefined}
              data-position-target={onCoupleImagePositionChange ? "couple" : undefined}
              aria-label={onCoupleImagePositionChange ? "Geser foto pasangan untuk menyesuaikan posisi" : undefined}
              onPointerDown={startImagePositionDrag}
              onPointerMove={moveImagePosition}
              onPointerUp={finishImagePositionDrag}
              onPointerCancel={finishImagePositionDrag}
              onLostPointerCapture={finishImagePositionDrag}
            >
              <Image
                src={coupleImage}
                alt={`Foto ${bride} dan ${groom}`}
                fill
                priority
                unoptimized
                draggable={false}
                className={styles.heroImage}
                style={{ objectPosition: `${coupleImagePositionX}% ${coupleImagePositionY}%` }}
              />
            </div>
            <p className={styles.dateLine}>{formatDate(displayDate)}</p>
            {countdown && (
              <div className={styles.countdown}>
                <div className={styles.countdownValues}>
                  {([
                    ["Hari", countdown.days],
                    ["Jam", countdown.hours],
                    ["Menit", countdown.minutes],
                    ["Detik", countdown.seconds],
                  ] as const).map(([label, value]) => (
                    <div className={styles.countdownUnit} key={label}>
                      <motion.strong
                        key={`${label}-${value}`}
                        initial={prefersReducedMotion ? false : { opacity: 0, y: 7 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.28, ease: "easeOut" }}
                      >
                        {String(value).padStart(2, "0")}
                      </motion.strong>
                      <span>{label}</span>
                    </div>
                  ))}
                </div>
                <span>HARI MENUJU HARI BAHAGIA</span>
              </div>
            )}
          </section>

          <section className={styles.section} data-premium-reveal={isPremium ? "" : undefined}>
            <p className={styles.eyebrow}>The Couple</p>
            <h2>Dengan penuh rasa syukur</h2>
            {!invitation.brideImage && !invitation.groomImage && (
              <div className={`${styles.couplePortrait} ${styles.coupleSharedPortrait}`}>
                <Image
                  src={coupleImage}
                  alt={`Foto bersama ${bride} dan ${groom}`}
                  fill
                  unoptimized
                  style={{ objectPosition: `${coupleImagePositionX}% ${coupleImagePositionY}%` }}
                />
              </div>
            )}
            <div className={styles.coupleGrid}>
              <article>
                {invitation.brideImage && (
                  <div className={styles.couplePortrait}>
                    <Image src={invitation.brideImage} alt={`Foto ${bride}`} fill unoptimized />
                  </div>
                )}
                <Heart aria-hidden="true" />
                <h3>{invitation.brideName}</h3>
                {familyLine("Putri", invitation.brideFather, invitation.brideMother) && (
                  <p>{familyLine("Putri", invitation.brideFather, invitation.brideMother)}</p>
                )}
                {invitation.brideInstagramId && (
                  <a
                    href={`https://www.instagram.com/${encodeURIComponent(invitation.brideInstagramId.replace(/^@/, ""))}/`}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Instagram ${bride}`}
                    className={styles.coupleSocial}
                  >
                    @{invitation.brideInstagramId.replace(/^@/, "")}
                  </a>
                )}
              </article>
              <article>
                {invitation.groomImage && (
                  <div className={styles.couplePortrait}>
                    <Image src={invitation.groomImage} alt={`Foto ${groom}`} fill unoptimized />
                  </div>
                )}
                <Heart aria-hidden="true" />
                <h3>{invitation.groomName}</h3>
                {familyLine("Putra", invitation.groomFather, invitation.groomMother) && (
                  <p>{familyLine("Putra", invitation.groomFather, invitation.groomMother)}</p>
                )}
                {invitation.groomInstagramId && (
                  <a
                    href={`https://www.instagram.com/${encodeURIComponent(invitation.groomInstagramId.replace(/^@/, ""))}/`}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Instagram ${groom}`}
                    className={styles.coupleSocial}
                  >
                    @{invitation.groomInstagramId.replace(/^@/, "")}
                  </a>
                )}
              </article>
            </div>
          </section>

          {invitation.description && (
            <section className={styles.quoteSection} data-premium-reveal={isPremium ? "" : undefined}>
              <span className={styles.ornament} aria-hidden="true">✦</span>
              <p>{invitation.description}</p>
              <small>Kata Pengantar · Dengan penuh rasa syukur dan kebahagiaan</small>
            </section>
          )}

          {invitation.events.length > 0 && (
            <section className={`${styles.section} ${styles.eventSection}`} data-premium-reveal={isPremium ? "" : undefined}>
              <p className={styles.eyebrow}>Save The Date</p>
              <h2>Rangkaian Acara</h2>
              <div className={styles.eventGrid}>
                {invitation.events.map((event, index) => (
                  <article
                    className={`${styles.eventCard} ${invitation.events.length % 2 === 1 && index === invitation.events.length - 1 ? styles.centeredOddEventCard : ""}`}
                    key={event.id}
                  >
                    <CalendarDays aria-hidden="true" />
                    <h3>{event.name}</h3>
                    <p><Clock3 size={14} />{formatEventDateTime(event.startsAt, event.endsAt)}</p>
                    {event.venueName && <p><MapPin size={14} />{event.venueName}</p>}
                    {event.address && <p className={styles.eventAddress}>{event.address}</p>}
                    {event.mapsUrl && (
                      <a href={event.mapsUrl} target="_blank" rel="noreferrer">
                        Lihat Lokasi <ExternalLink size={14} />
                      </a>
                    )}
                  </article>
                ))}
              </div>
            </section>
          )}

          {invitation.adatRitesEnabled && invitation.adatRites.length > 0 && (
            <section className={`${styles.section} ${styles.adatSection}`} data-adat={invitation.adatKey ?? "custom"} data-premium-reveal={isPremium ? "" : undefined}>
              <p className={styles.eyebrow}>Tradisi &amp; Budaya</p>
              <h2>Rangkaian Adat</h2>
              <ol className={styles.adatRiteList}>
                {invitation.adatRites.map((rite, index) => (
                  <li className={styles.adatRite} key={rite.id}>
                    <span className={styles.adatRiteMarker}>{String(index + 1).padStart(2, "0")}</span>
                    <div>
                      <h3>{rite.title}</h3>
                      {rite.description && <p>{rite.description}</p>}
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {(invitation.loveStory || invitation.stories.length > 0) && (
            <section className={styles.section} data-premium-reveal={isPremium ? "" : undefined}>
              <p className={styles.eyebrow}>Our Journey</p>
              <h2>Kisah Kami</h2>
              {invitation.loveStory && <p className={styles.loveStory}>{invitation.loveStory}</p>}
              {invitation.stories.length > 0 && (
                <div className={styles.storyList}>
                  {invitation.stories.map((story, index) => (
                    <article className={styles.story} key={story.id}>
                      <span>{String(index + 1).padStart(2, "0")}</span>
                      <div>
                        {story.date && <small>{formatDate(story.date)}</small>}
                        <h3>{story.title}</h3>
                        <p>{story.description}</p>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {photoSections.map((section) => (
            <section className={styles.section} key={section.kind} data-premium-reveal={isPremium ? "" : undefined}>
              <p className={styles.eyebrow}>Our Moments</p>
              <h2>{section.title}</h2>
              <div className={styles.gallery}>
                {section.photos.map((photo) => (
                  <div className={styles.galleryImage} key={photo.id}>
                    <Image src={photo.url} alt={photo.altText || `Foto ${bride} dan ${groom}`} fill unoptimized />
                  </div>
                ))}
              </div>
            </section>
          ))}

          {invitation.gifts.length > 0 && (
            <section className={`${styles.section} ${styles.giftSection}`} data-premium-reveal={isPremium ? "" : undefined}>
              <Gift size={28} aria-hidden="true" />
              <h2>Wedding Gift</h2>
              <p>Doa restu Anda merupakan hadiah terindah bagi kami.</p>
              <div className={styles.giftGrid}>
                {invitation.gifts.map((gift, index) => (
                  <article
                    className={`${styles.bankCard} ${invitation.gifts.length % 2 === 1 && index === invitation.gifts.length - 1 ? styles.centeredOddGiftCard : ""}`}
                    key={gift.id}
                  >
                    {gift.bankName && <b>{gift.bankName}</b>}
                    {gift.accountNumber && (
                      <>
                        <strong>{gift.accountNumber}</strong>
                        <Button type="button" onClick={() => void copyAccountNumber(gift.accountNumber ?? "")}>
                          <Copy size={14} /> Salin nomor rekening
                        </Button>
                      </>
                    )}
                    {gift.accountName && <span>{gift.accountName}</span>}
                  </article>
                ))}
              </div>
            </section>
          )}

          {invitation.rsvpEnabled && (
            <section className={`${styles.section} ${styles.rsvpSection}`} data-premium-reveal={isPremium ? "" : undefined}>
              <p className={styles.eyebrow}>Konfirmasi Kehadiran</p>
              <h2>RSVP</h2>
              {invitation.slug ? (
                <form onSubmit={(event) => void submitRsvp(event)} className={styles.rsvpForm}>
                  <label>
                    Nama atau nama samaran
                    <Input required minLength={1} maxLength={120} value={rsvpName} onChange={(event) => setRsvpName(event.target.value)} placeholder="Ketik nama yang ingin ditampilkan" />
                  </label>
                  <label>
                    Konfirmasi kehadiran
                    <NativeSelect required value={rsvpStatus} onChange={(event) => setRsvpStatus(event.target.value as "" | "ATTENDING" | "NOT_ATTENDING")}>
                      <option value="" disabled>Pilih status kehadiran</option>
                      <option value="ATTENDING">Hadir</option>
                      <option value="NOT_ATTENDING">Tidak hadir</option>
                    </NativeSelect>
                  </label>
                  <label>
                    Ucapan dan Doa (opsional)
                    <Textarea value={rsvpWish} onChange={(event) => setRsvpWish(event.target.value)} maxLength={1000} rows={3} />
                  </label>
                  <p className={styles.emptyState}>Ucapan dan doa yang dikirim akan tampil di bagian Ucapan &amp; Doa.</p>
                  {rsvpError && <p className={styles.formError} role="alert">{rsvpError}</p>}
                  {rsvpMessage && <p className={styles.formSuccess} role="status">{rsvpMessage}</p>}
                  <Button type="submit" disabled={rsvpPending}>
                    {rsvpPending ? "Menyimpan..." : "Kirim RSVP"}
                  </Button>
                </form>
              ) : preview ? (
                <div className={styles.rsvpForm}>
                  <p>Form RSVP akan tampil pada tautan personal tamu.</p>
                  <Button type="button" disabled>Kirim RSVP</Button>
                </div>
              ) : (
                <p className={styles.emptyState}>Gunakan tautan undangan personal dari pasangan untuk mengisi RSVP.</p>
              )}
            </section>
          )}

          {(invitation.wishesEnabled || invitation.rsvpEnabled) && (
            <section className={`${styles.section} ${styles.wishesSection}`} data-premium-reveal={isPremium ? "" : undefined}>
              <p className={styles.eyebrow}>Ucapan &amp; Doa</p>
              <h2>Doa dan Ucapan</h2>
              {wishes.length > 0 ? (
                <div className={styles.wishesList}>
                  {wishes.map((wish) => (
                    <article className={styles.wishCard} key={wish.id}>
                      <p>{wish.message}</p>
                      <strong>{wish.name}</strong>
                    </article>
                  ))}
                </div>
              ) : (
                <p className={styles.emptyState}>Belum ada ucapan. Doa dan ucapan tamu akan muncul di sini.</p>
              )}
            </section>
          )}

          <footer className={styles.footer} data-premium-reveal={isPremium ? "" : undefined}>
            <Heart aria-hidden="true" />
            <h2>{bride} &amp; {groom}</h2>
            <p>Terima kasih atas doa dan kehadiran Anda.</p>
            <small>Made with love · {theme.name}</small>
            <small className={styles.copyright}>© SatuMoment</small>
          </footer>
        </>
      )}

      {invitation.musicUrl && opened && (
        <Button
          type="button"
          onClick={() => void toggleMusic()}
          aria-label={musicPlaying ? "Matikan musik undangan" : "Putar musik undangan"}
          title={musicPlaying ? "Jeda musik" : "Putar musik"}
          aria-pressed={musicPlaying}
          className={styles.musicButton}
        >
          {musicPlaying ? <Volume2 size={20} /> : <VolumeX size={20} />}
        </Button>
      )}
      {statusMessage && <p className={styles.statusMessage} role="status">{statusMessage}</p>}
    </Container>
  );
}
