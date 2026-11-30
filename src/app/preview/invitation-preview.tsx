"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowLeft,
  CalendarDays,
  Clock3,
  Heart,
  MapPin,
  Sparkles,
} from "lucide-react";
import type { WeddingTheme } from "@/lib/themes";

const galleryImages = [
  {
    src: "/images/wedding-couple.svg",
    alt: "Ilustrasi pasangan pengantin",
  },
  {
    src: "/images/tropical-garden.svg",
    alt: "Ilustrasi taman untuk dekorasi undangan",
  },
  {
    src: "/images/joglo-cover.svg",
    alt: "Ilustrasi arsitektur Joglo",
  },
];

export default function InvitationPreview({ themes }: { themes: WeddingTheme[] }) {
  const searchParams = useSearchParams();
  const themeSlug = searchParams.get("tema");
  const theme =
    themes.find((item) => item.slug === themeSlug) ?? themes[0];
  const [guestName, setGuestName] = useState("");
  const [attendance, setAttendance] = useState("hadir");
  const [guestCount, setGuestCount] = useState(1);
  const [rsvpSubmitted, setRsvpSubmitted] = useState(false);

  function submitRsvp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRsvpSubmitted(true);
  }

  if (!theme) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f8f4ec] px-6 text-center text-sm text-[#756e63]">
        Belum ada tema aktif di database.
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#eee8de] px-4 pb-12 sm:px-6">
      <header className="mx-auto flex max-w-6xl items-center justify-between py-5">
        <Link
          href="/#tema"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#514940] hover:text-[#9b4e3f]"
        >
          <ArrowLeft className="size-4" />
          Kembali ke tema
        </Link>
        <span className="inline-flex items-center gap-2 rounded-full border border-[#d8ccb8] bg-white/70 px-3 py-1.5 text-xs font-medium text-[#756e63]">
          <Sparkles className="size-3.5 text-[#9b4e3f]" />
          Mode preview
        </span>
      </header>

      <div className="mx-auto grid max-w-6xl gap-8 md:grid-cols-[minmax(220px,1fr)_minmax(340px,460px)] md:items-start">
        <aside className="rounded-3xl border border-[#ded4c2] bg-white/75 p-6 md:sticky md:top-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9b4e3f]">
            Preview undangan
          </p>
          <h1 className="mt-3 font-[family-name:var(--font-cormorant)] text-4xl font-semibold leading-tight">
            {theme.name}
          </h1>
          <p className="mt-2 text-sm text-[#827866]">{theme.region}</p>
          <p className="mt-5 text-sm leading-6 text-[#675f54]">
            {theme.description} Lihat contoh tampilan undangan di sebelah.
          </p>
          <Link
            href="/#tema"
            className="mt-6 inline-flex items-center gap-2 rounded-full border border-[#d7cbb7] bg-white px-4 py-2.5 text-sm font-semibold text-[#514940] transition hover:border-[#9b4e3f] hover:text-[#9b4e3f]"
          >
            Ganti tema
          </Link>
          <Link
            href="/login"
            className="mt-3 flex w-fit items-center gap-2 rounded-full bg-[#9b4e3f] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#7c3d34]"
          >
            Isi data undangan
          </Link>
          <div className="mt-8 border-t border-[#e5dccd] pt-6">
            <p className="text-sm font-semibold">Konten contoh</p>
            <ul className="mt-4 space-y-3 text-sm text-[#756e63]">
              <li className="flex items-center gap-2">
                <Heart className="size-4 text-[#9b4e3f]" /> Profil pasangan
              </li>
              <li className="flex items-center gap-2">
                <CalendarDays className="size-4 text-[#9b4e3f]" /> Jadwal acara
              </li>
              <li className="flex items-center gap-2">
                <MapPin className="size-4 text-[#9b4e3f]" /> Lokasi pernikahan
              </li>
            </ul>
          </div>
          <p className="mt-7 rounded-2xl bg-[#f5efe4] p-4 text-xs leading-5 text-[#756e63]">
            Ini contoh desain. Gunakan editor untuk mengubah nama, tanggal,
            lokasi, foto, dan cerita. Data contoh di halaman ini belum tersimpan.
          </p>
        </aside>

        <article className="mx-auto w-full max-w-[460px] overflow-hidden rounded-[2rem] border border-[#d7cbb7] bg-[#fffdf8] shadow-[0_30px_90px_rgba(54,41,31,.18)]">
          <section className="relative flex min-h-[660px] flex-col items-center justify-center overflow-hidden px-8 py-16 text-center text-white">
            <Image
              src={theme.image}
              alt=""
              fill
              priority
              sizes="(max-width: 640px) 100vw, 460px"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#241c18]/45 via-[#241c18]/25 to-[#241c18]/75" />
            <div className="relative z-10 flex flex-col items-center">
              <span className="mb-5 grid size-12 place-items-center rounded-full border border-white/50 bg-white/10">
                <Heart className="size-5 fill-white/80" />
              </span>
              <p className="text-[10px] uppercase tracking-[0.42em] text-white/85">
                The Wedding Of
              </p>
              <h2 className="mt-5 font-[family-name:var(--font-cormorant)] text-6xl leading-none">
                Raka <span className="text-4xl italic">&amp;</span> Ayu
              </h2>
              <span
                className="my-7 h-px w-16"
                style={{ backgroundColor: theme.accentColor }}
              />
              <p className="text-xs uppercase tracking-[0.2em]">
                Sabtu, 12 Desember 2026
              </p>
              <p className="mt-2 text-xs text-white/80">Yogyakarta</p>
              <p className="mt-10 max-w-xs text-sm leading-6 text-white/85">
                Dengan penuh rasa syukur, kami mengundang Anda untuk merayakan
                hari bahagia kami.
              </p>
              <a
                href="#detail"
                className="mt-8 inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-xs font-semibold text-[#49362f] shadow-lg transition hover:-translate-y-0.5"
              >
                Buka Undangan
                <ArrowDown className="size-3.5" />
              </a>
            </div>
            <p className="absolute bottom-5 left-0 right-0 z-10 text-[9px] uppercase tracking-[0.3em] text-white/70">
              {theme.name}
            </p>
          </section>

          <section
            id="detail"
            className="px-7 py-12 text-center sm:px-10"
            style={{ backgroundColor: "#fffdf8", color: theme.primaryColor }}
          >
            <p className="text-xs leading-6 text-[#756e63]">
              Assalamu&apos;alaikum warahmatullahi wabarakatuh
              <br />
              Dengan memohon rahmat dan ridho Allah SWT,
            </p>
            <h2 className="mt-4 font-[family-name:var(--font-cormorant)] text-3xl font-semibold">
              Kami mengundang Anda
            </h2>
            <div className="relative mx-auto mt-7 aspect-[4/3] max-w-xs overflow-hidden rounded-[1.5rem]">
              <Image
                src="/images/wedding-couple.svg"
                alt="Ilustrasi pasangan Raka dan Ayu"
                fill
                sizes="(max-width: 640px) 80vw, 300px"
                className="object-cover"
              />
            </div>
            <div className="mt-7">
              <p className="font-[family-name:var(--font-cormorant)] text-3xl font-semibold">
                Raka Pratama
              </p>
              <p className="my-2 font-[family-name:var(--font-cormorant)] text-2xl italic">
                &amp;
              </p>
              <p className="font-[family-name:var(--font-cormorant)] text-3xl font-semibold">
                Ayu Lestari
              </p>
              <p className="mt-4 text-xs leading-5 text-[#827866]">
                Putra dan putri dari keluarga
                <br />
                Bapak Santoso &amp; Ibu Ratna
              </p>
            </div>
          </section>

          <section
            className="px-7 py-10 text-center sm:px-10"
            style={{ backgroundColor: theme.accentColor }}
          >
            <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[#49362f]">
              Save the date
            </p>
            <h2 className="mt-3 font-[family-name:var(--font-cormorant)] text-4xl font-semibold text-[#382d26]">
              Akad &amp; Resepsi
            </h2>
            <div className="mt-6 space-y-4 rounded-2xl bg-white/75 p-5 text-left">
              <div className="flex gap-3">
                <CalendarDays className="mt-0.5 size-4 shrink-0 text-[#9b4e3f]" />
                <div>
                  <p className="text-sm font-semibold text-[#392f27]">Sabtu, 12 Desember 2026</p>
                  <p className="mt-1 text-xs text-[#756e63]">Tanggal acara</p>
                </div>
              </div>
              <div className="flex gap-3">
                <Clock3 className="mt-0.5 size-4 shrink-0 text-[#9b4e3f]" />
                <div>
                  <p className="text-sm font-semibold text-[#392f27]">09.00 – 13.00 WIB</p>
                  <p className="mt-1 text-xs text-[#756e63]">Akad dan resepsi</p>
                </div>
              </div>
              <div className="flex gap-3">
                <MapPin className="mt-0.5 size-4 shrink-0 text-[#9b4e3f]" />
                <div>
                  <p className="text-sm font-semibold text-[#392f27]">Pendopo Amarta</p>
                  <p className="mt-1 text-xs leading-5 text-[#756e63]">
                    Jl. Kaliurang No. 18, Sleman, Yogyakarta
                  </p>
                </div>
              </div>
            </div>
            <a
              href="https://www.google.com/maps/search/?api=1&query=Pendopo+Amarta+Sleman+Yogyakarta"
              target="_blank"
              rel="noreferrer"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#49362f] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#33251f]"
            >
              <MapPin className="size-3.5" />
              Petunjuk Lokasi
            </a>
          </section>

          <section className="px-7 py-10 sm:px-10">
            <div className="text-center">
              <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[#9b4e3f]">
                Momen bahagia
              </p>
              <h2 className="mt-2 font-[family-name:var(--font-cormorant)] text-3xl font-semibold text-[#392f27]">
                Galeri
              </h2>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              {galleryImages.map((image, index) => (
                <div
                  key={image.src}
                  className={`relative overflow-hidden rounded-2xl ${
                    index === 0 ? "col-span-2 aspect-[1.5]" : "aspect-square"
                  }`}
                >
                  <Image
                    src={image.src}
                    alt={image.alt}
                    fill
                    sizes={
                      index === 0
                        ? "(max-width: 640px) 80vw, 380px"
                        : "(max-width: 640px) 40vw, 180px"
                    }
                    className="object-cover"
                  />
                </div>
              ))}
            </div>
          </section>

          <section className="px-7 pb-10 text-center sm:px-10">
            <div className="rounded-2xl border border-[#e6ddcf] bg-[#f8f4ec] p-5">
              <Heart className="mx-auto size-5 text-[#9b4e3f]" />
              <h2 className="mt-3 font-[family-name:var(--font-cormorant)] text-2xl font-semibold text-[#392f27]">
                Konfirmasi Kehadiran
              </h2>
              {rsvpSubmitted ? (
                <div className="mt-3">
                  <p className="text-sm font-medium text-[#49362f]">
                    Terima kasih, {guestName.trim()}!
                  </p>
                  <p className="mt-1 text-xs leading-5 text-[#756e63]">
                    {attendance === "hadir"
                      ? `Konfirmasi hadir untuk ${guestCount} orang sudah dicatat pada preview ini.`
                      : "Konfirmasi tidak hadir sudah dicatat pada preview ini."}
                  </p>
                  <p className="mt-2 text-[10px] text-[#9b4e3f]">
                    Mode preview: jawaban belum dikirim ke database.
                  </p>
                  <button
                    type="button"
                    onClick={() => setRsvpSubmitted(false)}
                    className="mt-3 text-xs font-semibold text-[#9b4e3f] underline"
                  >
                    Ubah jawaban
                  </button>
                </div>
              ) : (
                <form onSubmit={submitRsvp} className="mt-4 space-y-3 text-left">
                  <label className="block text-xs text-[#756e63]">
                    Nama tamu
                    <input
                      required
                      maxLength={100}
                      value={guestName}
                      onChange={(event) => setGuestName(event.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-[#e1d8ca] bg-white px-3 py-2.5 text-sm text-[#392f27] outline-none focus:border-[#9b4e3f]"
                      placeholder="Nama Anda"
                    />
                  </label>
                  <label className="block text-xs text-[#756e63]">
                    Konfirmasi kehadiran
                    <select
                      value={attendance}
                      onChange={(event) => setAttendance(event.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-[#e1d8ca] bg-white px-3 py-2.5 text-sm text-[#392f27] outline-none focus:border-[#9b4e3f]"
                    >
                      <option value="hadir">Ya, saya akan hadir</option>
                      <option value="tidak">Maaf, saya tidak dapat hadir</option>
                    </select>
                  </label>
                  {attendance === "hadir" && (
                    <label className="block text-xs text-[#756e63]">
                      Jumlah tamu (termasuk Anda)
                      <input
                        type="number"
                        min={1}
                        max={4}
                        value={guestCount}
                        onChange={(event) =>
                          setGuestCount(
                            Math.min(4, Math.max(1, Number(event.target.value))),
                          )
                        }
                        className="mt-1.5 w-full rounded-xl border border-[#e1d8ca] bg-white px-3 py-2.5 text-sm text-[#392f27] outline-none focus:border-[#9b4e3f]"
                      />
                    </label>
                  )}
                  <button
                    type="submit"
                    className="w-full rounded-full bg-[#49362f] px-4 py-3 text-xs font-semibold text-white transition hover:bg-[#33251f]"
                  >
                    Kirim konfirmasi
                  </button>
                  <p className="text-center text-[10px] leading-4 text-[#827866]">
                    Form ini simulasi preview; konfirmasi belum disimpan.
                  </p>
                </form>
              )}
            </div>
            <p className="mt-8 text-xs leading-5 text-[#827866]">
              Merupakan kebahagiaan bagi kami apabila Anda berkenan hadir.
            </p>
            <p
              className="mt-3 font-[family-name:var(--font-cormorant)] text-2xl font-semibold"
              style={{ color: theme.primaryColor }}
            >
              Raka &amp; Ayu
            </p>
          </section>
        </article>
      </div>
    </main>
  );
}
