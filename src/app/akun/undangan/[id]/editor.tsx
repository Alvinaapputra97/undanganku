"use client";

import "@sjmc11/tourguidejs/dist/css/tour.min.css";
import type { TourGuideClient } from "@sjmc11/tourguidejs";
import { sessionFetch } from "@/lib/session-fetch";
import { uploadMediaFile } from "@/lib/client-media-upload";
import { removeImageBackground } from "@/lib/remove-image-background";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { groupThemesByCategory } from "@/lib/theme-groups";
import InvitationTemplate, { type InvitationTemplateData } from "@/components/templates/invitation-template";
import { resolveStarterTemplate, starterTemplates } from "@/lib/starter-templates";
import type { InvitationPhotoKind } from "@/lib/invitation-media";
import type { MediaStorageProvider, VercelBlobUploadMode } from "@/lib/media-storage-types";
import { getYouTubeVideoId, isYouTubeUrl } from "@/lib/youtube";
import { findLastEventWithLocation } from "@/lib/event-location";
import { ADAT_CONTENT, adatKeys, adatLabels, type AdatKey } from "@/lib/adat-content";
import type { InvitationDesignType } from "@/lib/invitation-design";

type ThemeOption = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  primaryColor: string;
  secondaryColor: string | null;
  previewUrl: string | null;
  isActive: boolean;
  config: Record<string, unknown>;
  category: { name: string };
};
type MusicOption = { id: string; title: string; artist: string | null; audioUrl: string };
type EventDraft = {
  id: string;
  name: string;
  startsAt: string;
  endsAt: string;
  venueName: string;
  address: string;
  mapsUrl: string;
};
type StoryDraft = { id: string; title: string; date: string; description: string };
type AdatRiteDraft = { id: string; title: string; description: string };
type PhotoDraft = { id: string; url: string; kind: InvitationPhotoKind };
type GiftDraft = { id: string; bankName: string; accountName: string; accountNumber: string };
type InvitationData = {
  id: string;
  slug: string;
  title: string;
  status: string;
  createdAt: string;
  themeId: string | null;
  brideName: string | null;
  brideNickname: string | null;
  brideFather: string | null;
  brideMother: string | null;
  brideInstagramId: string | null;
  groomName: string | null;
  groomNickname: string | null;
  groomFather: string | null;
  groomMother: string | null;
  groomInstagramId: string | null;
  description: string | null;
  openingMessage: string | null;
  loveStory: string | null;
  coverPhotoUrl: string | null;
  couplePhotoUrl: string | null;
  couplePhotoPositionX: number;
  couplePhotoPositionY: number;
  coverPhotoPositionX: number;
  coverPhotoPositionY: number;
  musicUrl: string | null;
  rsvpEnabled: boolean;
  wishesEnabled: boolean;
  adatKey: string | null;
  adatRitesEnabled: boolean;
  adatRites: { title: string; description: string }[];
  events: { id: string; name: string; startsAt: string; endsAt: string | null; venueName: string | null; address: string | null; mapsUrl: string | null }[];
  photos: { id: string; url: string; kind: string }[];
  stories: { id: string; title: string; description: string; date: string | null }[];
  gifts: { id: string; bankName: string | null; accountName: string | null; accountNumber: string | null }[];
};

const fieldClass = "mt-1.5 w-full rounded-xl border border-[#ded4c2] bg-white px-3.5 py-3 text-sm outline-none focus:border-[#9b4e3f]";
const jakartaOffset = 7 * 60 * 60 * 1000;
const photoCategories: { kind: InvitationPhotoKind; label: string; limit: number; multiple: boolean }[] = [
  { kind: "BRIDE", label: "Foto mempelai wanita", limit: 1, multiple: false },
  { kind: "GROOM", label: "Foto mempelai pria", limit: 1, multiple: false },
  { kind: "PREWEDDING", label: "Foto prewedding", limit: 10, multiple: true },
  { kind: "GALLERY", label: "Foto galeri", limit: 8, multiple: true },
  { kind: "OTHER", label: "Foto lainnya", limit: 10, multiple: true },
];

function toJakartaInput(value: string | null) {
  return value ? new Date(new Date(value).getTime() + jakartaOffset).toISOString().slice(0, 16) : "";
}

function toJakartaDate(value: string | null) {
  return value ? new Date(new Date(value).getTime() + jakartaOffset).toISOString().slice(0, 10) : "";
}

function toIso(value: string) {
  return value ? new Date(`${value}:00+07:00`).toISOString() : null;
}

function normalizePhotoKind(value: string): InvitationPhotoKind {
  switch (value) {
    case "BRIDE":
    case "GROOM":
    case "PREWEDDING":
    case "GALLERY":
    case "OTHER":
      return value;
    default:
      return "OTHER";
  }
}

function isAdatKey(value: string): value is AdatKey {
  return adatKeys.some((key) => key === value);
}

export default function InvitationEditor({
  invitation,
  themes,
  musicLibrary,
  mediaStorageProvider,
  vercelBlobUploadMode,
  designType,
}: {
  invitation: InvitationData;
  themes: ThemeOption[];
  musicLibrary: MusicOption[];
  mediaStorageProvider: MediaStorageProvider;
  vercelBlobUploadMode: VercelBlobUploadMode;
  designType: InvitationDesignType;
}) {
  const [title, setTitle] = useState(invitation.title);
  const [themeId, setThemeId] = useState(invitation.themeId ?? themes[0]?.id ?? "");
  const [brideName, setBrideName] = useState(invitation.brideName ?? "");
  const [brideFather, setBrideFather] = useState(invitation.brideFather ?? "");
  const [brideMother, setBrideMother] = useState(invitation.brideMother ?? "");
  const [brideInstagramId, setBrideInstagramId] = useState(invitation.brideInstagramId ?? "");
  const [groomName, setGroomName] = useState(invitation.groomName ?? "");
  const [groomFather, setGroomFather] = useState(invitation.groomFather ?? "");
  const [groomMother, setGroomMother] = useState(invitation.groomMother ?? "");
  const [groomInstagramId, setGroomInstagramId] = useState(invitation.groomInstagramId ?? "");
  const [description, setDescription] = useState(invitation.description ?? "");
  const [openingMessage, setOpeningMessage] = useState(invitation.openingMessage ?? "");
  const [loveStory, setLoveStory] = useState(invitation.loveStory ?? "");
  const [coverPhotoUrl, setCoverPhotoUrl] = useState(invitation.coverPhotoUrl ?? "");
  const [coverImagePositionX, setCoverImagePositionX] = useState(invitation.coverPhotoPositionX);
  const [coverImagePositionY, setCoverImagePositionY] = useState(invitation.coverPhotoPositionY);
  const [coupleImagePositionX, setCoupleImagePositionX] = useState(invitation.couplePhotoPositionX);
  const [coupleImagePositionY, setCoupleImagePositionY] = useState(invitation.couplePhotoPositionY);
  const [removeCoverBackground, setRemoveCoverBackground] = useState(true);
  const [removePreweddingBackground, setRemovePreweddingBackground] = useState(true);
  const [isRemovingBackground, setIsRemovingBackground] = useState(false);
  const [musicUrl, setMusicUrl] = useState(invitation.musicUrl ?? "");
  const [youtubeMusicUrl, setYoutubeMusicUrl] = useState(
    invitation.musicUrl && isYouTubeUrl(invitation.musicUrl) ? invitation.musicUrl : "",
  );
  const [gifts, setGifts] = useState<GiftDraft[]>(invitation.gifts.map((gift) => ({
    ...gift,
    bankName: gift.bankName ?? "",
    accountName: gift.accountName ?? "",
    accountNumber: gift.accountNumber ?? "",
  })));
  const [photos, setPhotos] = useState<PhotoDraft[]>(invitation.photos.map((photo) => ({
    ...photo,
    kind: normalizePhotoKind(photo.kind),
  })));
  const [events, setEvents] = useState<EventDraft[]>(invitation.events.map((event) => ({
    ...event,
    startsAt: toJakartaInput(event.startsAt),
    endsAt: toJakartaInput(event.endsAt),
    venueName: event.venueName ?? "",
    address: event.address ?? "",
    mapsUrl: event.mapsUrl ?? "",
  })));
  const [stories, setStories] = useState<StoryDraft[]>(invitation.stories.map((story) => ({
    ...story,
    date: toJakartaDate(story.date),
  })));
  const [adatKey, setAdatKey] = useState(invitation.adatKey ?? "");
  const [adatRitesEnabled, setAdatRitesEnabled] = useState(invitation.adatRitesEnabled);
  const [adatRites, setAdatRites] = useState<AdatRiteDraft[]>(invitation.adatRites.map((rite, index) => ({
    id: `adat-${index}`,
    title: rite.title,
    description: rite.description,
  })));
  const [rsvpEnabled, setRsvpEnabled] = useState(invitation.rsvpEnabled);
  const [wishesEnabled, setWishesEnabled] = useState(invitation.wishesEnabled);
  const [publishedUrl, setPublishedUrl] = useState(
    invitation.status === "PUBLISHED" ? `/undangan/${encodeURIComponent(invitation.slug)}` : "",
  );
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [tourError, setTourError] = useState("");
  const [pending, setPending] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const tourRef = useRef<TourGuideClient | null>(null);
  const themesByCategory = groupThemesByCategory(themes);

  useEffect(() => () => {
    if (tourRef.current?.isVisible) void tourRef.current.exit();
  }, []);

  useEffect(() => {
    if (!notice && !error) return;
    const timeout = window.setTimeout(() => {
      setNotice("");
      setError("");
    }, 6000);
    return () => window.clearTimeout(timeout);
  }, [notice, error]);

  async function startInputTour() {
    setTourError("");
    try {
      if (!tourRef.current) {
        const { TourGuideClient } = await import("@sjmc11/tourguidejs");
        tourRef.current = new TourGuideClient({
          autoScroll: true,
          autoScrollSmooth: true,
          completeOnFinish: false,
          debug: false,
          finishLabel: "Selesai",
          nextLabel: "Lanjut",
          prevLabel: "Kembali",
          steps: [
            {
              title: "Tema & pasangan",
              content: "Pilih tema, isi judul dan nama mempelai. Foto cover, pesan pembuka, serta musik dapat ditambahkan di bagian ini.",
              target: "#tema-pasangan",
              order: 1,
            },
            {
              title: "Acara & lokasi",
              content: "Isi nama acara dan waktu mulai. Lengkapi lokasi, alamat, serta tautan Google Maps. Minimal satu acara perlu diisi sebelum undangan diterbitkan.",
              target: "#acara-lokasi",
              order: 2,
            },
            {
              title: "Kata pengantar",
              content: "Bagian ini opsional. Tambahkan teks pengantar yang akan tampil sebelum kisah pada undangan.",
              target: "#kata-pengantar",
              order: 3,
            },
            {
              title: "Rangkaian adat",
              content: "Bagian ini juga opsional. Aktifkan jika ingin menampilkan tahapan adat, lalu pilih contoh atau isi sendiri.",
              target: "#rangkaian-adat",
              order: 4,
            },
            {
              title: "Kisah Kami",
              content: "Tambahkan ringkasan kisah dan momen penting pasangan bila ingin ditampilkan.",
              target: "#kisah-kami",
              order: 5,
            },
            {
              title: "Cerita & foto",
              content: "Unggah foto sesuai kategori. Tunggu proses unggah selesai sebelum berpindah atau menutup halaman.",
              target: "#cerita-foto",
              order: 6,
            },
            {
              title: "Hadiah & rekening",
              content: "Tambahkan detail rekening apabila ingin memberi pilihan hadiah kepada tamu. Bagian ini opsional.",
              target: "#hadiah-rekening",
              order: 7,
            },
            {
              title: "RSVP dan ucapan",
              content: "Atur apakah tamu dapat mengonfirmasi kehadiran dan mengirim ucapan atau doa.",
              target: "#pengaturan-rsvp",
              order: 8,
            },
            {
              title: "Pratinjau & terbitkan",
              content: "Periksa perubahan di pratinjau. Simpan pengaturan untuk menyimpan draft. Terbitkan setelah nama kedua mempelai dan minimal satu acara sudah diisi.",
              target: "#preview-actions",
              order: 9,
            },
          ],
        });
      }
      await tourRef.current.start();
    } catch (startError) {
      console.error("Gagal memulai panduan pengisian undangan.", startError);
      setTourError("Panduan interaktif gagal dibuka. Silakan coba kembali.");
    }
  }

  function updateEvent(id: string, field: keyof EventDraft, value: string) {
    setEvents((current) => current.map((event) => event.id === id ? { ...event, [field]: value } : event));
  }

  function addEvent() {
    setEvents((current) => {
      if (current.length >= 4) return current;
      const previousLocation = findLastEventWithLocation(current);
      return [...current, {
        id: crypto.randomUUID(),
        name: "Resepsi",
        startsAt: "",
        endsAt: "",
        venueName: previousLocation?.venueName ?? "",
        address: previousLocation?.address ?? "",
        mapsUrl: previousLocation?.mapsUrl ?? "",
      }];
    });
  }

  async function uploadFile(file: File) {
    return uploadMediaFile(
      file,
      `/api/account/invitations/${invitation.id}/image`,
      mediaStorageProvider,
      { vercelBlobUploadMode, optimizeImage: true },
    );
  }

  async function persistMedia(update: {
    coverPhotoUrl?: string | null;
    musicUrl?: string | null;
    photos?: { url: string; kind: InvitationPhotoKind }[];
  }) {
    const response = await sessionFetch(`/api/account/invitations/${invitation.id}/media`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(update),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error ?? "Media undangan gagal disimpan.");
  }

  async function uploadCover(file?: File) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setError("Foto cover harus JPG, PNG, atau WebP dan maksimal 5 MB.");
      return;
    }
    setError("");
    setNotice("");
    const previousCoverUrl = coverPhotoUrl;
    setPending(true);
    setIsRemovingBackground(removeCoverBackground);
    let uploadedUrl = "";
    let previewUrl = "";
    try {
      const uploadFileValue = removeCoverBackground ? await removeImageBackground(file) : file;
      previewUrl = URL.createObjectURL(uploadFileValue);
      setCoverPhotoUrl((current) => {
        if (current.startsWith("blob:")) URL.revokeObjectURL(current);
        return previewUrl;
      });
      uploadedUrl = await uploadFile(uploadFileValue);
      await persistMedia({ coverPhotoUrl: uploadedUrl });
      setCoverImagePositionY(0);
      if (!invitation.couplePhotoUrl) setCoupleImagePositionY(0);
      setCoverPhotoUrl((current) => current === previewUrl ? uploadedUrl : current);
      setNotice("Foto cover berhasil diunggah dan disimpan.");
    } catch (uploadError) {
      setCoverPhotoUrl((current) => current === previewUrl ? previousCoverUrl : current);
      setError(uploadError instanceof Error ? uploadError.message : "Foto cover gagal diunggah.");
    } finally {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setIsRemovingBackground(false);
      setPending(false);
    }
  }

  async function removeCover() {
    setError("");
    setNotice("");
    setPending(true);
    try {
      await persistMedia({ coverPhotoUrl: null });
      setCoverPhotoUrl("");
      setNotice("Foto cover berhasil dihapus.");
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : "Foto cover gagal dihapus.");
    } finally {
      setPending(false);
    }
  }

  async function selectMusic(url: string) {
    setError("");
    setNotice("");
    setPending(true);
    try {
      await persistMedia({ musicUrl: url || null });
      setMusicUrl(url);
      setYoutubeMusicUrl(isYouTubeUrl(url) ? url : "");
      setNotice(url ? "Musik berhasil disimpan." : "Musik berhasil dihapus.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Musik gagal disimpan.");
    } finally {
      setPending(false);
    }
  }

  async function saveYouTubeMusic() {
    const url = youtubeMusicUrl.trim();
    if (!getYouTubeVideoId(url)) {
      setError("Masukkan tautan video YouTube yang valid.");
      return;
    }
    await selectMusic(url);
  }

  async function uploadMusic(file?: File) {
    if (!file) return;
    setError("");
    setNotice("");
    setPending(true);
    try {
      const url = await uploadMediaFile(
        file,
        `/api/account/invitations/${invitation.id}/music`,
        mediaStorageProvider,
        { vercelBlobUploadMode },
      );
      await persistMedia({ musicUrl: url });
      setMusicUrl(url);
      setYoutubeMusicUrl("");
      setNotice("Musik berhasil diunggah dan disimpan.");
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Musik gagal diunggah.");
    } finally {
      setPending(false);
    }
  }

  async function uploadPhotos(kind: InvitationPhotoKind, selected: File[]) {
    if (!selected.length) return;
    const category = photoCategories.find((item) => item.kind === kind);
    if (!category) return;
    const categoryPhotos = photos.filter((photo) => photo.kind === kind);
    const replacing = !category.multiple;
    const nextCategoryCount = replacing ? selected.length : categoryPhotos.length + selected.length;
    if (nextCategoryCount > category.limit) {
      setError(`${category.label} maksimal ${category.limit} foto.`);
      return;
    }
    if (selected.some((file) => !["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024)) {
      setError("Setiap foto harus JPG, PNG, atau WebP dan maksimal 5 MB.");
      return;
    }
    setError("");
    setNotice("");
    const basePhotos = replacing ? photos.filter((photo) => photo.kind !== kind) : photos;
    setPending(true);
    setUploadProgress(0);
    setIsRemovingBackground(kind === "PREWEDDING" && removePreweddingBackground);
    let previews: PhotoDraft[] = [];
    try {
      const filesToUpload: File[] = [];
      if (kind === "PREWEDDING" && removePreweddingBackground) {
        setNotice("Menghapus latar foto secara lokal di browser. Proses pertama kali memerlukan unduhan model.");
        for (const file of selected) {
          filesToUpload.push(await removeImageBackground(file));
        }
      } else {
        filesToUpload.push(...selected);
      }
      setIsRemovingBackground(false);
      previews = filesToUpload.map((file) => ({
        id: crypto.randomUUID(),
        url: URL.createObjectURL(file),
        kind,
      }));
      setPhotos([...basePhotos, ...previews]);
      setNotice("");

      let completed = 0;
      const results = await Promise.all(filesToUpload.map(async (file, index) => {
        const preview = previews[index];
        if (!preview) return { success: false as const, error: new Error("Foto tidak dapat diproses.") };
        try {
          const uploadedUrl = await uploadFile(file);
          return { success: true as const, photo: { id: preview.id, url: uploadedUrl, kind } };
        } catch (uploadError) {
          return { success: false as const, error: uploadError };
        } finally {
          completed += 1;
          setUploadProgress(Math.round((completed / selected.length) * 100));
        }
      }));
      const uploadedPhotos: PhotoDraft[] = [];
      let firstFailure: unknown;
      for (const result of results) {
        if (result.success) {
          uploadedPhotos.push(result.photo);
        } else if (firstFailure === undefined) {
          firstFailure = result.error;
        }
      }
      if (uploadedPhotos.length > 0) {
        const nextPhotos = [...basePhotos, ...uploadedPhotos];
        setPhotos(nextPhotos);
        try {
          await persistMedia({ photos: nextPhotos.map(({ url, kind: photoKind }) => ({ url, kind: photoKind })) });
        } catch (saveError) {
          setPhotos(photos);
          throw saveError;
        }
      } else {
        setPhotos(photos);
      }
      if (firstFailure !== undefined) throw firstFailure;
      if (uploadedPhotos.length > 0) setNotice(`${category.label} berhasil diunggah dan disimpan.`);
    } catch (uploadError) {
      if (previews.length === 0) setPhotos(photos);
      setError(uploadError instanceof Error ? uploadError.message : "Foto gagal diunggah.");
    } finally {
      previews.forEach((preview) => URL.revokeObjectURL(preview.url));
      setUploadProgress(null);
      setIsRemovingBackground(false);
      setPending(false);
    }
  }

  async function removePhoto(photoId: string) {
    const nextPhotos = photos.filter((photo) => photo.id !== photoId);
    setError("");
    setNotice("");
    setPending(true);
    try {
      await persistMedia({ photos: nextPhotos.map(({ url, kind }) => ({ url, kind })) });
      setPhotos(nextPhotos);
      setNotice("Foto galeri berhasil dihapus.");
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : "Foto galeri gagal dihapus.");
    } finally {
      setPending(false);
    }
  }

  async function saveDraft() {
    setError("");
    setNotice("");
    if (!themeId) {
      setError("Pilih tema terlebih dahulu.");
      return false;
    }
    if (events.some((event) => event.name && !event.startsAt)) {
      setError("Isi waktu mulai untuk setiap acara.");
      return false;
    }
    const savedAdatRites = adatRites
      .filter((rite) => rite.title.trim())
      .map(({ title: riteTitle, description: riteDescription }) => ({
        title: riteTitle.trim(),
        description: riteDescription.trim(),
      }));
    if (adatRitesEnabled && savedAdatRites.length !== adatRites.length) {
      setError("Isi nama setiap tahapan adat atau hapus tahapan yang masih kosong.");
      return false;
    }
    if (adatRitesEnabled && savedAdatRites.length === 0) {
      setError("Tambahkan setidaknya satu tahapan adat atau nonaktifkan rangkaian adat.");
      return false;
    }
    setPending(true);
    try {
      const response = await sessionFetch(`/api/account/invitations/${invitation.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title,
          themeId,
          brideName,
          brideFather,
          brideMother,
          brideInstagramId,
          groomName,
          groomFather,
          groomMother,
          groomInstagramId,
          coverPhotoPositionX: coverImagePositionX,
          coverPhotoPositionY: coverImagePositionY,
          description,
          openingMessage,
          loveStory,
          coverPhotoUrl: coverPhotoUrl || null,
          couplePhotoPositionX: coupleImagePositionX,
          couplePhotoPositionY: coupleImagePositionY,
          musicUrl: musicUrl || null,
          photos: photos.map(({ url, kind }) => ({ url, kind })),
          events: events.filter((event) => event.name && event.startsAt).map((event) => ({
            name: event.name,
            startsAt: toIso(event.startsAt),
            endsAt: toIso(event.endsAt),
            venueName: event.venueName,
            address: event.address,
            mapsUrl: event.mapsUrl,
          })),
          stories: stories.filter((story) => story.title).map((story) => ({
            title: story.title,
            description: story.description,
            date: story.date ? new Date(`${story.date}T00:00:00+07:00`).toISOString() : null,
          })),
          gifts: gifts.map(({ bankName, accountName, accountNumber }) => ({ bankName, accountName, accountNumber })),
          rsvpEnabled,
          wishesEnabled,
          adatKey: isAdatKey(adatKey) ? adatKey : null,
          adatRitesEnabled,
          adatRites: savedAdatRites,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Pengaturan gagal disimpan.");
      setNotice("Pengaturan berhasil disimpan.");
      return true;
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Pengaturan gagal disimpan.");
      return false;
    } finally {
      setPending(false);
    }
  }

  async function publishInvitation() {
    if (!(await saveDraft())) return;
    setPending(true);
    try {
      const response = await sessionFetch(`/api/account/invitations/${invitation.id}/publish`, { method: "POST" });
      const result = (await response.json()) as { error?: unknown; url?: unknown };
      if (!response.ok || typeof result.url !== "string") {
        throw new Error(typeof result.error === "string" ? result.error : "Undangan gagal diterbitkan.");
      }
      const publicLink = new URL(result.url, window.location.origin);
      if (publicLink.origin !== window.location.origin) {
        throw new Error("Tautan undangan tidak valid.");
      }
      setPublishedUrl(`${publicLink.pathname}${publicLink.search}${publicLink.hash}`);
      setNotice(`Undangan tayang: ${publicLink.href}`);
    } catch (publishError) {
      setError(publishError instanceof Error ? publishError.message : "Undangan gagal diterbitkan.");
    } finally {
      setPending(false);
    }
  }

  const selectedTheme = themes.find((theme) => theme.id === themeId);
  const selectedAdatKey = isAdatKey(adatKey) ? adatKey : null;
  const firstEvent = events.find((event) => event.startsAt);
  const previewInvitation: InvitationTemplateData = {
    title,
    slug: invitation.slug,
    rsvpEnabled,
    wishesEnabled,
    wishes: [],
    brideName: brideName || "Mempelai wanita",
    brideNickname: invitation.brideNickname,
    brideFather: brideFather || null,
    brideMother: brideMother || null,
    brideInstagramId: brideInstagramId.trim().replace(/^@/, "") || null,
    groomName: groomName || "Mempelai pria",
    groomNickname: invitation.groomNickname,
    groomFather: groomFather || null,
    groomMother: groomMother || null,
    groomInstagramId: groomInstagramId.trim().replace(/^@/, "") || null,
    date: firstEvent
      ? toIso(firstEvent.startsAt) ?? invitation.createdAt
      : invitation.createdAt,
    createdAt: invitation.createdAt,
    openingMessage: openingMessage || null,
    description: description || null,
    loveStory: loveStory || null,
    coverImage: coverPhotoUrl || selectedTheme?.previewUrl || null,
    coverImagePositionX,
    coverImagePositionY,
    coupleImage: invitation.couplePhotoUrl || coverPhotoUrl || selectedTheme?.previewUrl || null,
    coupleImagePositionX,
    coupleImagePositionY,
    brideImage: photos.find((photo) => photo.kind === "BRIDE")?.url ?? null,
    groomImage: photos.find((photo) => photo.kind === "GROOM")?.url ?? null,
    greetingName: null,
    musicUrl: musicUrl || null,
    adatKey: selectedAdatKey,
    adatRitesEnabled,
    adatRites: adatRites
      .filter((rite) => rite.title.trim())
      .map(({ id, title: riteTitle, description: riteDescription }) => ({
        id,
        title: riteTitle,
        description: riteDescription,
      })),
    stories: stories.filter((story) => story.title).map((story) => ({
      id: story.id,
      title: story.title,
      date: story.date ? new Date(`${story.date}T00:00:00+07:00`).toISOString() : null,
      description: story.description,
    })),
    events: events.filter((event) => event.name && event.startsAt).map((event) => ({
      id: event.id,
      name: event.name,
      startsAt: toIso(event.startsAt) ?? invitation.createdAt,
      endsAt: toIso(event.endsAt),
      venueName: event.venueName || null,
      address: event.address || null,
      mapsUrl: event.mapsUrl || null,
    })),
    photos: photos.map((photo) => ({ id: photo.id, url: photo.url, altText: null, kind: photo.kind })),
    gifts: gifts.map((gift) => ({
      id: gift.id,
      bankName: gift.bankName || null,
      accountName: gift.accountName || null,
      accountNumber: gift.accountNumber || null,
    })),
  };
  const previewTheme = selectedTheme ? resolveStarterTemplate(selectedTheme) : starterTemplates[0];

  return (
    <main className="min-h-screen bg-[#f8f4ec] px-4 pb-14 sm:px-6">
      {pending && (
        <div
          role="progressbar"
          aria-label={uploadProgress === null ? "Memproses perubahan" : "Mengunggah foto"}
          aria-valuemin={uploadProgress === null ? undefined : 0}
          aria-valuemax={uploadProgress === null ? undefined : 100}
          aria-valuenow={uploadProgress ?? undefined}
          aria-valuetext={uploadProgress === null ? "Sedang diproses" : `${uploadProgress}%`}
          className="fixed inset-x-0 top-0 z-[120] h-1 overflow-hidden bg-[#dfd5c4]"
        >
          <div
            className={`h-full bg-[#9b4e3f] ${
              uploadProgress === null ? "invitation-progress-indeterminate" : "transition-[width] duration-200"
            }`}
            style={{ width: `${uploadProgress ?? 35}%` }}
          />
        </div>
      )}
      <header className="sticky top-0 z-40 mx-[-1rem] flex items-center justify-between gap-3 border-b border-[#dfd5c4] bg-[#f8f4ec]/95 px-4 py-4 backdrop-blur sm:mx-[-1.5rem] sm:px-6">
        <Link href="/akun" className="text-sm font-medium text-[#514940] hover:text-[#9b4e3f]">← Kembali ke akun</Link>
        <div className="flex flex-wrap gap-2">
          <Link href={`/akun/undangan/${invitation.id}/tamu`} className="rounded-full border border-[#d7cbb7] bg-white px-4 py-2 text-sm font-semibold">Kelola tamu</Link>
        </div>
      </header>
      <div className="mx-auto max-w-7xl">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">Pengaturan undangan</p>
        <h1 className="mt-1 font-[family-name:var(--font-cormorant)] text-4xl font-semibold">Atur detail acara</h1>
        <p className="mt-2 text-sm text-[#756e63]">Simpan sebagai draft kapan saja. Setelah diterbitkan, tamu hanya bisa melihat halaman undangan.</p>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#dfd5c4] bg-white p-4">
          <p className="text-sm text-[#756e63]">Butuh bantuan mengisi undangan? Ikuti panduan interaktif langkah demi langkah.</p>
          <Button type="button" onClick={startInputTour} className="rounded-full bg-[#9b4e3f] px-5 py-2.5 text-sm font-semibold text-white">
            Mulai panduan interaktif
          </Button>
        </div>
        {tourError && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{tourError}</p>}
        {(error || notice) && (
          <div
            role={error ? "alert" : "status"}
            aria-live={error ? "assertive" : "polite"}
            className={`fixed left-1/2 top-4 z-[100] flex w-[min(640px,calc(100vw-2rem))] -translate-x-1/2 items-start justify-between gap-3 rounded-xl border p-4 text-sm shadow-lg ${
              error
                ? "border-red-200 bg-red-50 text-red-800"
                : "border-green-200 bg-green-50 text-green-800"
            }`}
          >
            <span className="min-w-0 break-words">
              {error || (notice.startsWith("Undangan tayang: ") && publishedUrl ? (
                <>
                  Undangan tayang:{" "}
                  <Link href={publishedUrl} target="_blank" rel="noopener noreferrer" className="underline">
                    {notice.slice("Undangan tayang: ".length)}
                  </Link>
                </>
              ) : notice)}
            </span>
            <button
              type="button"
              onClick={() => {
                setError("");
                setNotice("");
              }}
              aria-label="Tutup notifikasi"
              className="shrink-0 rounded px-1 text-lg leading-none opacity-70 hover:opacity-100"
            >
              ×
            </button>
          </div>
        )}
        {isRemovingBackground && (
          <p role="status" className="mt-4 rounded-xl bg-[#fdfbf7] p-3 text-sm text-[#756e63]">
            Menghapus background di browser. Foto tidak dikirim ke layanan pemrosesan.
          </p>
        )}

        <details className="mt-5 rounded-2xl border border-[#dfd5c4] bg-white">
          <summary className="cursor-pointer px-5 py-4 text-sm font-semibold text-[#514940] marker:text-[#9b4e3f]">
            Panduan pengisian undangan
            <span className="mt-1 block text-xs font-normal text-[#827866]">
              Urutan praktis untuk melengkapi, menyimpan, dan menerbitkan undangan.
            </span>
          </summary>
          <div className="border-t border-[#eee8de] px-5 py-4">
            <ol className="space-y-4 text-sm leading-6 text-[#514940]">
              <li>
                <a href="#tema-pasangan" className="font-semibold text-[#9b4e3f] underline">1. Tema dan pasangan</a>
                <p>Pilih tema, isi judul acara serta nama kedua mempelai. Nama orang tua opsional. Tambahkan foto cover, pesan pembuka, dan musik bila diperlukan.</p>
              </li>
              <li>
                <a href="#acara-lokasi" className="font-semibold text-[#9b4e3f] underline">2. Acara dan lokasi</a>
                <p>Isi minimal satu acara beserta nama dan waktu mulai. Lengkapi lokasi, alamat, dan tautan Google Maps agar mudah ditemukan tamu. Anda dapat menambahkan hingga empat acara.</p>
              </li>
              <li>
                <span className="font-semibold">
                  3. <a href="#kata-pengantar" className="text-[#9b4e3f] underline">Kata pengantar</a>,{" "}
                  <a href="#kisah-kami" className="text-[#9b4e3f] underline">kisah</a>, dan{" "}
                  <a href="#rangkaian-adat" className="text-[#9b4e3f] underline">adat</a>
                </span>
                <p>Bagian kata pengantar dan kisah bersifat opsional. Jika ingin menampilkan rangkaian adat, aktifkan lalu pilih contoh adat atau isi tahapan sendiri. Memilih contoh adat akan mengganti daftar tahapan yang sedang diisi.</p>
              </li>
              <li>
                <span className="font-semibold">
                  4. <a href="#cerita-foto" className="text-[#9b4e3f] underline">Foto</a> dan{" "}
                  <a href="#hadiah-rekening" className="text-[#9b4e3f] underline">hadiah</a>
                </span>
                <p>Unggah foto pada kategori yang sesuai dan isi rekening bila ingin menerima hadiah. Tunggu unggahan selesai; foto cover, foto lain, dan musik disimpan setelah berhasil diunggah atau dipilih.</p>
              </li>
              <li>
                <a href="#pengaturan-rsvp" className="font-semibold text-[#9b4e3f] underline">5. RSVP dan ucapan</a>
                <p>Aktifkan RSVP agar tamu dapat mengisi nama, status kehadiran, serta ucapan atau doa. Jika RSVP dimatikan, bagian Ucapan &amp; Doa tetap dapat diatur terpisah.</p>
              </li>
              <li>
                <span className="font-semibold">6. Pratinjau, simpan, dan terbitkan</span>
                <p>Pratinjau di kanan mengikuti perubahan isian. Klik <strong>Simpan pengaturan</strong> untuk menyimpan sebagai draf. Untuk menerbitkan, pastikan nama kedua mempelai dan minimal satu acara sudah diisi, lalu klik <strong>Terbitkan undangan</strong>. Setelah tayang, gunakan <strong>Buka publik</strong> atau tautan hijau untuk melihat undangan. Kelola daftar tamu melalui tombol di bagian atas.</p>
              </li>
            </ol>
          </div>
        </details>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(360px,0.9fr)]">
          <div className="space-y-5">
            <section id="tema-pasangan" className="scroll-mt-24 rounded-3xl border border-[#dfd5c4] bg-white p-5 sm:p-7">
              <h2 className="font-[family-name:var(--font-cormorant)] text-2xl font-semibold">Tema &amp; pasangan</h2>
              <label className="mt-4 block text-sm">Judul acara<Input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} required className={fieldClass} /></label>
              <label className="mt-3 block text-sm">Tema
                <NativeSelect
                  value={themeId}
                  onChange={(event) => setThemeId(event.target.value)}
                  className={fieldClass}
                >
                  {Object.entries(themesByCategory).map(([category, options]) => (
                    <optgroup key={category} label={category}>
                      {options
                        .filter((theme) => theme.isActive || theme.id === invitation.themeId)
                        .map((theme) => <option key={theme.id} value={theme.id}>{theme.name}</option>)}
                    </optgroup>
                  ))}
                </NativeSelect>
                <span className="mt-1 block text-xs text-[#827866]">Tema bisa diganti kapan saja. Perubahan diterapkan setelah pengaturan disimpan.</span>
              </label>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <fieldset className="space-y-3 rounded-2xl bg-[#fdfbf7] p-4">
                  <legend className="font-semibold">Mempelai wanita</legend>
                  <label className="block text-sm">Nama<Input value={brideName} onChange={(event) => setBrideName(event.target.value)} maxLength={120} className={fieldClass} /></label>
                  <label className="block text-sm">Nama ayah<Input value={brideFather} onChange={(event) => setBrideFather(event.target.value)} maxLength={120} className={fieldClass} /></label>
                  <label className="block text-sm">Nama ibu<Input value={brideMother} onChange={(event) => setBrideMother(event.target.value)} maxLength={120} className={fieldClass} /></label>
                  <label className="block text-sm">ID Instagram (opsional)
                    <Input value={brideInstagramId} onChange={(event) => setBrideInstagramId(event.target.value)} maxLength={31} autoCapitalize="none" autoCorrect="off" placeholder="contoh: ayu.lestari" className={fieldClass} />
                    <span className="mt-1 block text-xs text-[#827866]">Masukkan username Instagram, boleh dengan atau tanpa @.</span>
                  </label>
                </fieldset>
                <fieldset className="space-y-3 rounded-2xl bg-[#fdfbf7] p-4">
                  <legend className="font-semibold">Mempelai pria</legend>
                  <label className="block text-sm">Nama<Input value={groomName} onChange={(event) => setGroomName(event.target.value)} maxLength={120} className={fieldClass} /></label>
                  <label className="block text-sm">Nama ayah<Input value={groomFather} onChange={(event) => setGroomFather(event.target.value)} maxLength={120} className={fieldClass} /></label>
                  <label className="block text-sm">Nama ibu<Input value={groomMother} onChange={(event) => setGroomMother(event.target.value)} maxLength={120} className={fieldClass} /></label>
                  <label className="block text-sm">ID Instagram (opsional)
                    <Input value={groomInstagramId} onChange={(event) => setGroomInstagramId(event.target.value)} maxLength={31} autoCapitalize="none" autoCorrect="off" placeholder="contoh: raka.pratama" className={fieldClass} />
                    <span className="mt-1 block text-xs text-[#827866]">Masukkan username Instagram, boleh dengan atau tanpa @.</span>
                  </label>
                </fieldset>
              </div>
              <label className="mt-4 block text-sm">Foto cover (JPG, PNG, WebP · maks. 5 MB)
                <Input type="file" accept="image/jpeg,image/png,image/webp" disabled={pending} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; void uploadCover(file); }} className={`${fieldClass} file:mr-3 file:rounded-full file:border-0 file:bg-[#f1e8d8] file:px-3 file:py-1.5`} />
              </label>
              <label className="mt-2 flex items-start gap-2 text-xs text-[#756e63]">
                <input
                  type="checkbox"
                  className="mt-0.5 size-4 shrink-0 accent-[#9b4e3f]"
                  checked={removeCoverBackground}
                  disabled={pending}
                  onChange={(event) => setRemoveCoverBackground(event.target.checked)}
                />
                <span>Hapus background cover otomatis saat upload. Diproses di browser; upload ulang foto lama untuk menerapkannya.</span>
              </label>
              {coverPhotoUrl && <div className="relative mt-3 aspect-[2/1] overflow-hidden rounded-2xl bg-[#f7f0e5]"><Image src={coverPhotoUrl} alt="Foto cover undangan" fill unoptimized className="object-contain" /></div>}
              {coverPhotoUrl && <Button type="button" variant="destructive" disabled={pending} onClick={() => void removeCover()} className="mt-2 rounded-full px-3 py-1.5 text-xs font-semibold">Hapus foto cover</Button>}
              <label className="mt-4 block text-sm">Pesan pembuka di sampul<Textarea value={openingMessage} onChange={(event) => setOpeningMessage(event.target.value)} maxLength={2000} rows={3} placeholder="Contoh: Dengan penuh rasa syukur, kami mengundang Anda untuk hadir di hari bahagia kami." className={fieldClass} /></label>
              <label className="mt-4 block text-sm">Pilih musik
                <NativeSelect
                  value={musicUrl}
                  onChange={(event) => void selectMusic(event.target.value)}
                  disabled={pending}
                  className={fieldClass}
                >
                  <option value="">Tanpa musik</option>
                  {musicUrl && !musicLibrary.some((track) => track.audioUrl === musicUrl) && (
                    <option value={musicUrl}>
                      {isYouTubeUrl(musicUrl) ? "Tautan YouTube tersimpan" : "Musik yang sedang digunakan"}
                    </option>
                  )}
                  {musicLibrary.map((track) => (
                    <option key={track.id} value={track.audioUrl}>
                      {track.title}{track.artist ? ` · ${track.artist}` : ""}
                    </option>
                  ))}
                </NativeSelect>
              </label>
              <label className="mt-3 block text-sm">Atau unggah musik yang Anda miliki atau berlisensi (MP3, M4A, OGG, WAV, AAC, WebM · maks. 20 MB)
                <Input
                  type="file"
                  accept="audio/aac,audio/mp4,audio/mpeg,audio/ogg,audio/wav,audio/webm,audio/x-m4a,audio/x-wav"
                  onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; void uploadMusic(file); }}
                  disabled={pending}
                  className={`${fieldClass} file:mr-3 file:rounded-full file:border-0 file:bg-[#f1e8d8] file:px-3 file:py-1.5`}
                />
              </label>
              <label className="mt-3 block text-sm">Atau gunakan tautan video YouTube
                <Input
                  type="url"
                  value={youtubeMusicUrl}
                  onChange={(event) => setYoutubeMusicUrl(event.target.value)}
                  disabled={pending}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className={fieldClass}
                />
              </label>
              <Button type="button" variant="outline" disabled={pending || !youtubeMusicUrl.trim()} onClick={() => void saveYouTubeMusic()} className="mt-2 rounded-full border-[#d7cbb7] bg-white px-4 py-2 text-xs font-semibold text-[#514940]">
                Simpan tautan YouTube
              </Button>
              {musicUrl && !isYouTubeUrl(musicUrl) && <audio controls preload="none" src={musicUrl} className="mt-3 w-full" />}
              <p className="mt-1 text-xs text-[#827866]">Musik mulai diputar setelah tamu membuka undangan. Video YouTube akan tampil di pemutar kecil dan dapat dijeda lewat tombol musik.</p>
            </section>

            <section id="acara-lokasi" className="scroll-mt-24 rounded-3xl border border-[#dfd5c4] bg-white p-5 sm:p-7">
              <div className="flex items-center justify-between gap-3"><h2 className="font-[family-name:var(--font-cormorant)] text-2xl font-semibold">Acara &amp; lokasi</h2><Button type="button" variant="outline" disabled={events.length >= 4} onClick={addEvent} className="rounded-full border-[#d7cbb7] bg-white px-3 py-2 text-xs font-semibold text-[#514940] disabled:opacity-50">Tambah acara</Button></div>
              <div className="mt-4 space-y-4">
                {events.map((event, index) => (
                  <fieldset key={event.id} className="rounded-2xl border border-[#ece5d9] bg-[#fdfbf7] p-4">
                    <div className="mb-3 flex items-center justify-between"><legend className="font-semibold">Acara {index + 1}</legend>{events.length > 1 && <Button type="button" variant="destructive" size="sm" onClick={() => setEvents((current) => current.filter((item) => item.id !== event.id))}>Hapus</Button>}</div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="text-sm">Nama acara<Input value={event.name} onChange={(e) => updateEvent(event.id, "name", e.target.value)} maxLength={80} className={fieldClass} /></label>
                      <label className="text-sm">Waktu mulai<Input type="datetime-local" value={event.startsAt} onChange={(e) => updateEvent(event.id, "startsAt", e.target.value)} className={fieldClass} /></label>
                      <label className="text-sm">Waktu selesai<Input type="datetime-local" value={event.endsAt} onChange={(e) => updateEvent(event.id, "endsAt", e.target.value)} className={fieldClass} /></label>
                      <label className="text-sm">Gedung / lokasi<Input value={event.venueName} onChange={(e) => updateEvent(event.id, "venueName", e.target.value)} maxLength={160} className={fieldClass} /></label>
                      <label className="text-sm sm:col-span-2">Alamat<Textarea value={event.address} onChange={(e) => updateEvent(event.id, "address", e.target.value)} maxLength={500} rows={2} className={fieldClass} /></label>
                      <label className="text-sm sm:col-span-2">Google Maps URL<Input type="url" value={event.mapsUrl} onChange={(e) => updateEvent(event.id, "mapsUrl", e.target.value)} placeholder="https://maps.google.com/..." className={fieldClass} /></label>
                    </div>
                  </fieldset>
                ))}
              </div>
            </section>

            <section id="kata-pengantar" className="scroll-mt-24 rounded-3xl border border-[#dfd5c4] bg-white p-5 sm:p-7">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-[family-name:var(--font-cormorant)] text-2xl font-semibold">Kata pengantar</h2>
                {description && <Button type="button" variant="destructive" size="sm" onClick={() => setDescription("")}>Hapus kata pengantar</Button>}
              </div>
              <label className="mt-4 block text-sm">Teks yang tampil di atas Kisah Kami<Textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={2000} rows={3} className={fieldClass} /></label>
            </section>

            <section id="rangkaian-adat" className="scroll-mt-24 rounded-3xl border border-[#dfd5c4] bg-white p-5 sm:p-7">
              <h2 className="font-[family-name:var(--font-cormorant)] text-2xl font-semibold">Rangkaian adat</h2>
              <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-2xl border border-[#ece5d9] bg-[#fdfbf7] p-4 text-sm">
                <input
                  type="checkbox"
                  checked={adatRitesEnabled}
                  onChange={(event) => setAdatRitesEnabled(event.target.checked)}
                  className="mt-1 size-4 shrink-0 accent-[#9b4e3f]"
                />
                <span>
                  <span className="block font-semibold">Tampilkan rangkaian adat di undangan</span>
                  <span className="mt-1 block text-xs leading-5 text-[#827866]">Aktifkan jika ingin menampilkan tahapan adat pada undangan publik.</span>
                </span>
              </label>
              {adatRitesEnabled && (
                <div className="mt-4 space-y-4">
                  <label className="block text-sm">
                    Pilih adat untuk mengisi contoh tahapan
                    <NativeSelect
                      value={isAdatKey(adatKey) ? adatKey : ""}
                      onChange={(event) => {
                        const value = event.target.value;
                        setAdatKey(value);
                        if (isAdatKey(value)) {
                          setAdatRites(ADAT_CONTENT[value].rites.map((rite) => ({
                            id: crypto.randomUUID(),
                            title: rite.n,
                            description: rite.d,
                          })));
                        }
                      }}
                      className={fieldClass}
                    >
                      <option value="">Kustom — isi sendiri</option>
                      {adatKeys.map((key) => <option key={key} value={key}>{adatLabels[key]}</option>)}
                    </NativeSelect>
                  </label>
                  <p className="text-xs leading-5 text-[#827866]">Memilih contoh adat akan mengganti daftar tahapan saat ini. Judul dan deskripsinya tetap bisa diedit, ditambah, atau dihapus.</p>
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-sm font-semibold">Tahapan ({adatRites.length}/20)</h3>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={adatRites.length >= 20}
                      onClick={() => setAdatRites((current) => [...current, {
                        id: crypto.randomUUID(),
                        title: "",
                        description: "",
                      }])}
                      className="rounded-full border-[#d7cbb7] bg-white px-3 py-2 text-xs font-semibold text-[#514940] disabled:opacity-50"
                    >
                      Tambah tahapan
                    </Button>
                  </div>
                  {adatRites.length === 0 && <p className="text-sm text-[#827866]">Pilih contoh adat atau tambahkan tahapan sendiri.</p>}
                  <div className="space-y-3">
                    {adatRites.map((rite, index) => (
                      <fieldset key={rite.id} className="rounded-2xl border border-[#ece5d9] bg-[#fdfbf7] p-4">
                        <legend className="sr-only">Tahapan adat {index + 1}</legend>
                        <div className="mb-3 flex items-center justify-between gap-3">
                          <h4 className="text-sm font-semibold">Tahapan {index + 1}</h4>
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            onClick={() => setAdatRites((current) => current.filter((item) => item.id !== rite.id))}
                          >
                            Hapus
                          </Button>
                        </div>
                        <div className="grid gap-3">
                          <label className="text-sm">
                            Nama tahapan
                            <Input
                              value={rite.title}
                              onChange={(event) => setAdatRites((current) => current.map((item) => item.id === rite.id ? { ...item, title: event.target.value } : item))}
                              maxLength={120}
                              className={fieldClass}
                            />
                          </label>
                          <label className="text-sm">
                            Penjelasan
                            <Textarea
                              value={rite.description}
                              onChange={(event) => setAdatRites((current) => current.map((item) => item.id === rite.id ? { ...item, description: event.target.value } : item))}
                              maxLength={1500}
                              rows={2}
                              className={fieldClass}
                            />
                          </label>
                        </div>
                      </fieldset>
                    ))}
                  </div>
                </div>
              )}
            </section>

            <section id="kisah-kami" className="scroll-mt-24 rounded-3xl border border-[#dfd5c4] bg-white p-5 sm:p-7">
              <div className="flex items-center justify-between gap-3"><h2 className="font-[family-name:var(--font-cormorant)] text-2xl font-semibold">Kisah Kami</h2><Button type="button" variant="outline" disabled={stories.length >= 20} onClick={() => setStories((current) => [...current, { id: crypto.randomUUID(), title: "", date: "", description: "" }])} className="rounded-full border-[#d7cbb7] bg-white px-3 py-2 text-xs font-semibold text-[#514940] disabled:opacity-50">Tambah cerita</Button></div>
              <label className="mt-4 block text-sm">Ringkasan kisah<Textarea value={loveStory} onChange={(event) => setLoveStory(event.target.value)} maxLength={5000} rows={4} className={fieldClass} /></label>
              <div className="mt-4 space-y-3">
                {stories.map((story, index) => (
                  <fieldset key={story.id} className="rounded-2xl border border-[#ece5d9] bg-[#fdfbf7] p-4">
                    <legend className="sr-only">Momen {index + 1}</legend>
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <h3 className="font-semibold">Momen {index + 1}</h3>
                      <Button type="button" variant="destructive" className="rounded-full px-3 py-1.5 text-xs font-semibold" onClick={() => setStories((current) => current.filter((item) => item.id !== story.id))}>Hapus momen</Button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="text-sm">Judul<Input value={story.title} onChange={(event) => setStories((current) => current.map((item) => item.id === story.id ? { ...item, title: event.target.value } : item))} maxLength={120} className={fieldClass} /></label>
                      <label className="text-sm">Tanggal<Input type="date" value={story.date} onChange={(event) => setStories((current) => current.map((item) => item.id === story.id ? { ...item, date: event.target.value } : item))} className={fieldClass} /></label>
                      <label className="text-sm sm:col-span-2">Cerita<Textarea value={story.description} onChange={(event) => setStories((current) => current.map((item) => item.id === story.id ? { ...item, description: event.target.value } : item))} maxLength={1500} rows={2} className={fieldClass} /></label>
                    </div>
                  </fieldset>
                ))}
              </div>
            </section>

            <section id="cerita-foto" className="scroll-mt-24 rounded-3xl border border-[#dfd5c4] bg-white p-5 sm:p-7">
              <h2 className="font-[family-name:var(--font-cormorant)] text-2xl font-semibold">Cerita &amp; foto</h2>
              <p className="mt-2 text-sm text-[#756e63]">Foto dipratinjau langsung, otomatis dioptimalkan sebelum diunggah, lalu disimpan menurut kategori.</p>
              {uploadProgress !== null && (
                <p role="status" className="mt-3 text-sm text-[#756e63]">
                  {isRemovingBackground ? "Menyiapkan foto prewedding transparan..." : `Mengoptimalkan dan mengunggah foto: ${uploadProgress}%`}
                </p>
              )}
              <div className="mt-5 space-y-4">
                {photoCategories.map((category) => {
                  const categoryPhotos = photos.filter((photo) => photo.kind === category.kind);
                  return (
                    <fieldset key={category.kind} className="rounded-2xl border border-[#ece5d9] bg-[#fdfbf7] p-4">
                      <legend className="px-1 text-sm font-semibold">
                        {category.label} · {categoryPhotos.length}/{category.limit}
                      </legend>
                      <Input
                        type="file"
                        multiple={category.multiple}
                        accept="image/jpeg,image/png,image/webp"
                        disabled={pending}
                        onChange={(event) => {
                          const files = Array.from(event.currentTarget.files ?? []);
                          event.currentTarget.value = "";
                          void uploadPhotos(category.kind, files);
                        }}
                        className={`${fieldClass} file:mr-3 file:rounded-full file:border-0 file:bg-[#f1e8d8] file:px-3 file:py-1.5`}
                      />
                      {category.kind === "PREWEDDING" && (
                        <label className="mt-2 flex items-start gap-2 text-xs text-[#756e63]">
                          <input
                            type="checkbox"
                            className="mt-0.5 size-4 shrink-0 accent-[#9b4e3f]"
                            checked={removePreweddingBackground}
                            disabled={pending}
                            onChange={(event) => setRemovePreweddingBackground(event.target.checked)}
                          />
                          <span>Hapus background otomatis saat upload foto prewedding. Diproses di browser; foto lama perlu diunggah ulang.</span>
                        </label>
                      )}
                      {categoryPhotos.length > 0 && (
                        <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4">
                          {categoryPhotos.map((photo) => (
                            <div key={photo.id} className="relative aspect-square overflow-hidden rounded-xl">
                              <Image src={photo.url} alt={category.label} fill unoptimized className="object-cover" />
                              <Button type="button" variant="destructive" size="sm" disabled={pending} onClick={() => void removePhoto(photo.id)} className="absolute right-1 top-1 rounded-full">Hapus</Button>
                            </div>
                          ))}
                        </div>
                      )}
                    </fieldset>
                  );
                })}
              </div>
            </section>

            <section id="hadiah-rekening" className="scroll-mt-24 rounded-3xl border border-[#dfd5c4] bg-white p-5 sm:p-7">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-[family-name:var(--font-cormorant)] text-2xl font-semibold">Hadiah &amp; rekening</h2>
                  <p className="mt-1 text-xs text-[#827866]">Tambahkan sampai 10 rekening. Tamu akan melihat semua rekening yang diisi.</p>
                </div>
                <Button type="button" variant="outline" disabled={gifts.length >= 10} onClick={() => setGifts((current) => [...current, { id: crypto.randomUUID(), bankName: "", accountName: "", accountNumber: "" }])} className="shrink-0 rounded-full border-[#d7cbb7] bg-white px-3 py-2 text-xs font-semibold text-[#514940] disabled:opacity-50">Tambah rekening</Button>
              </div>
              {gifts.length === 0 && <p className="mt-4 text-sm text-[#827866]">Belum ada rekening ditambahkan.</p>}
              <div className="mt-4 space-y-3">
                {gifts.map((gift, index) => (
                  <fieldset key={gift.id} className="rounded-2xl border border-[#ece5d9] bg-[#fdfbf7] p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <legend className="font-semibold">Rekening {index + 1}</legend>
                      <Button type="button" variant="destructive" size="sm" onClick={() => setGifts((current) => current.filter((item) => item.id !== gift.id))}>Hapus</Button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="text-sm">Nama bank<Input value={gift.bankName} onChange={(event) => setGifts((current) => current.map((item) => item.id === gift.id ? { ...item, bankName: event.target.value } : item))} maxLength={80} className={fieldClass} /></label>
                      <label className="text-sm">Nama pemilik rekening<Input value={gift.accountName} onChange={(event) => setGifts((current) => current.map((item) => item.id === gift.id ? { ...item, accountName: event.target.value } : item))} maxLength={120} className={fieldClass} /></label>
                      <label className="text-sm sm:col-span-2">Nomor rekening<Input value={gift.accountNumber} onChange={(event) => setGifts((current) => current.map((item) => item.id === gift.id ? { ...item, accountNumber: event.target.value } : item))} maxLength={80} className={fieldClass} /></label>
                    </div>
                  </fieldset>
                ))}
              </div>
            </section>

            <section id="pengaturan-rsvp" className="scroll-mt-24 grid gap-3 rounded-3xl border border-[#dfd5c4] bg-white p-5 sm:grid-cols-2">
              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#ece5d9] bg-[#fdfbf7] p-4">
                <Input
                  type="checkbox"
                  checked={rsvpEnabled}
                  onChange={(event) => setRsvpEnabled(event.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 appearance-auto rounded border-[#c7b9a5] p-0 accent-[#9b4e3f] shadow-none focus-visible:ring-2 focus-visible:ring-[#9b4e3f]"
                />
                <span>
                  <strong className="block text-sm">Aktifkan RSVP</strong>
                  <span className="mt-1 block text-xs leading-5 text-[#827866]">
                    Tamu dapat mengisi nama atau nama samaran, memilih hadir atau tidak hadir, dan mengirim ucapan atau doa secara opsional.
                  </span>
                </span>
              </label>
              <label className={`flex items-start gap-3 rounded-2xl border border-[#ece5d9] bg-[#fdfbf7] p-4 ${rsvpEnabled ? "cursor-not-allowed opacity-75" : "cursor-pointer"}`}>
                <Input
                  type="checkbox"
                  checked={rsvpEnabled || wishesEnabled}
                  disabled={rsvpEnabled}
                  onChange={(event) => setWishesEnabled(event.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 appearance-auto rounded border-[#c7b9a5] p-0 accent-[#9b4e3f] shadow-none focus-visible:ring-2 focus-visible:ring-[#9b4e3f]"
                />
                <span>
                  <strong className="block text-sm">Tampilkan Ucapan &amp; Doa</strong>
                  <span className="mt-1 block text-xs leading-5 text-[#827866]">
                    {rsvpEnabled
                      ? "Bagian ini otomatis tampil saat RSVP aktif agar ucapan tamu terlihat. Matikan RSVP untuk mengatur bagian ini secara terpisah."
                      : "Tampilkan bagian Ucapan & Doa meskipun RSVP tidak diaktifkan."}
                  </span>
                </span>
              </label>
            </section>
          </div>

          <aside id="preview-actions" className="h-fit space-y-4 lg:sticky lg:top-6">
            <section className="overflow-hidden rounded-3xl border border-[#dfd5c4] bg-white">
              <div className="flex items-center justify-between gap-3 border-b border-[#eee8de] p-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#9b4e3f]">Preview langsung</p>
                  <p className="mt-1 text-xs text-[#827866]">
                    {selectedTheme?.name ?? "Tema belum dipilih"} · Paket {designType === "PREMIUM" ? "Premium" : "Original"}
                  </p>
                </div>
                {publishedUrl && (
                  <Link href={publishedUrl} target="_blank" rel="noopener noreferrer" className="shrink-0 text-xs font-semibold text-[#9b4e3f] underline">
                    Buka publik
                  </Link>
                )}
              </div>
              <div className="h-[calc(100vh-12rem)] min-h-[520px] overflow-y-auto">
                <InvitationTemplate
                  invitation={previewInvitation}
                  theme={previewTheme}
                  designType={designType}
                  preview
                  embedded
                  onCoverImagePositionChange={(x, y) => {
                    setCoverImagePositionX(x);
                    setCoverImagePositionY(y);
                  }}
                  onCoupleImagePositionChange={(x, y) => {
                    setCoupleImagePositionX(x);
                    setCoupleImagePositionY(y);
                  }}
                />
              </div>
              <p className="border-t border-[#eee8de] px-4 py-3 text-xs leading-5 text-[#827866]">
                Geser foto di sampul awal atau foto pasangan setelah undangan dibuka. Keduanya memiliki posisi terpisah; klik Simpan pengaturan untuk menyimpan.
              </p>
            </section>
            <Button type="button" variant="outline" onClick={saveDraft} disabled={pending} className="w-full rounded-full border-[#d7cbb7] bg-white px-5 py-3 text-sm font-semibold text-[#514940] hover:bg-[#f1ece2] disabled:opacity-60">{pending ? "Menyimpan..." : "Simpan pengaturan"}</Button>
            <Button type="button" onClick={publishInvitation} disabled={pending} className="w-full rounded-full bg-[#9b4e3f] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60">{pending ? "Memproses..." : invitation.status === "PUBLISHED" ? "Simpan & perbarui tautan" : "Terbitkan undangan"}</Button>
          </aside>
        </div>
      </div>
    </main>
  );
}
