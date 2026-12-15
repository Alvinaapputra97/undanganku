"use client";

import { sessionFetch } from "@/lib/session-fetch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { useState } from "react";
import type { MediaStorageProvider } from "@/lib/media-storage-types";

type SettingsSummary = {
  email: {
    provider: "smtp" | "brevo";
    host: string;
    port: number;
    secure: boolean;
    user: string;
    from: string;
    hasPassword: boolean;
    senderEmail: string;
    senderName: string;
    hasApiKey: boolean;
    configured: boolean;
    managed: boolean;
  };
  doku: {
    enabled: boolean;
    isProduction: boolean;
    hasClientId: boolean;
    hasSecretKey: boolean;
    configured: boolean;
    managed: boolean;
  };
  gemini: {
    model: string;
    hasApiKey: boolean;
    configured: boolean;
    managed: boolean;
  };
  mediaStorage: {
    provider: MediaStorageProvider;
    localAvailable: boolean;
    hasVercelBlobToken: boolean;
    vercelBlobOidcConfigured: boolean;
    vercelBlobWebhookPublicKeyAvailable: boolean;
    s3Endpoint: string;
    s3Bucket: string;
    s3Region: string;
    s3PublicBaseUrl: string;
    s3ForcePathStyle: boolean;
    hasS3Credentials: boolean;
    configured: boolean;
    managed: boolean;
  };
};

type Service = "email" | "doku" | "gemini" | "mediaStorage";

async function readResponse(response: Response) {
  const text = await response.text();
  try {
    return JSON.parse(text) as { error?: string; settings?: SettingsSummary };
  } catch {
    throw new Error("Respons server tidak valid. Coba muat ulang halaman.");
  }
}

export default function IntegrationSettingsForm({
  initialSettings,
}: {
  initialSettings: SettingsSummary;
}) {
  const [settings, setSettings] = useState(initialSettings);
  const [busy, setBusy] = useState<Service | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [emailPassword, setEmailPassword] = useState("");
  const [clearEmailPassword, setClearEmailPassword] = useState(false);
  const [brevoApiKey, setBrevoApiKey] = useState("");
  const [clearBrevoApiKey, setClearBrevoApiKey] = useState(false);
  const [dokuClientId, setDokuClientId] = useState("");
  const [dokuSecretKey, setDokuSecretKey] = useState("");
  const [geminiApiKey, setGeminiApiKey] = useState("");
  const [clearGeminiApiKey, setClearGeminiApiKey] = useState(false);
  const [vercelBlobToken, setVercelBlobToken] = useState("");
  const [clearVercelBlobToken, setClearVercelBlobToken] = useState(false);
  const [s3AccessKeyId, setS3AccessKeyId] = useState("");
  const [s3SecretAccessKey, setS3SecretAccessKey] = useState("");
  const [clearS3Credentials, setClearS3Credentials] = useState(false);

  async function save(service: Service, payload: Record<string, unknown>) {
    setBusy(service);
    setNotice("");
    setError("");
    try {
      const response = await sessionFetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ service, ...payload }),
      });
      const result = await readResponse(response);
      if (!response.ok || !result.settings) {
        throw new Error(result.error ?? "Pengaturan gagal disimpan.");
      }
      setSettings(result.settings);
      setEmailPassword("");
      setClearEmailPassword(false);
      setBrevoApiKey("");
      setClearBrevoApiKey(false);
      setDokuClientId("");
      setDokuSecretKey("");
      setGeminiApiKey("");
      setClearGeminiApiKey(false);
      setVercelBlobToken("");
      setClearVercelBlobToken(false);
      setS3AccessKeyId("");
      setS3SecretAccessKey("");
      setClearS3Credentials(false);
      setNotice("Pengaturan berhasil disimpan.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Pengaturan gagal disimpan.");
    } finally {
      setBusy(null);
    }
  }

  function statusBadge(configured: boolean, managed: boolean) {
    return (
      <span className={`rounded-full px-3 py-1 text-xs font-semibold ${configured ? "bg-[#e2ecdf] text-[#46613d]" : "bg-[#fff3d3] text-[#8b6723]"}`}>
        {configured ? "Siap" : "Belum lengkap"} · {managed ? "Database" : "Environment"}
      </span>
    );
  }

  const inputClass = "mt-1 w-full rounded-xl border border-[#dfd5c4] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#9b4e3f]";
  const checkboxClass = "size-4 shrink-0 accent-[#9b4e3f]";
  const labelClass = "block text-xs font-medium text-[#756e63]";
  const cardClass = "rounded-2xl border border-[#dfd5c4] bg-white p-5";
  const buttonClass = "rounded-full bg-[#9b4e3f] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60";

  return (
    <div className="space-y-5">
      {notice && <p role="status" className="rounded-xl bg-[#e2ecdf] px-4 py-3 text-sm text-[#46613d]">{notice}</p>}
      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      <section className={cardClass}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Email OTP</h2>
            <p className="mt-1 text-sm text-[#827866]">Dipakai untuk kode login, pendaftaran, dan reset password.</p>
          </div>
          {statusBadge(settings.email.configured, settings.email.managed)}
        </div>
        <label className={`${labelClass} mt-5 block max-w-md`}>
          Provider email
          <NativeSelect
            className={inputClass}
            value={settings.email.provider}
            onChange={(event) => setSettings({
              ...settings,
              email: {
                ...settings.email,
                provider: event.target.value === "brevo" ? "brevo" : "smtp",
              },
            })}
          >
            <option value="brevo">Brevo API</option>
            <option value="smtp">SMTP</option>
          </NativeSelect>
        </label>
        {settings.email.provider === "brevo" ? (
          <div className="mt-4 max-w-xl space-y-4">
            <label className={labelClass}>
              Brevo API key
              <Input
                type="password"
                autoComplete="new-password"
                value={brevoApiKey}
                onChange={(event) => setBrevoApiKey(event.target.value)}
                placeholder={settings.email.hasApiKey ? "Tersimpan; kosongkan untuk mempertahankan" : "Masukkan API key Brevo"}
                disabled={clearBrevoApiKey}
                className={inputClass}
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={labelClass}>
                Email pengirim terverifikasi
                <Input
                  type="email"
                  autoComplete="email"
                  value={settings.email.senderEmail}
                  onChange={(event) => setSettings({ ...settings, email: { ...settings.email, senderEmail: event.target.value } })}
                  placeholder="noreply@example.com"
                  className={inputClass}
                />
              </label>
              <label className={labelClass}>
                Nama pengirim
                <Input
                  value={settings.email.senderName}
                  onChange={(event) => setSettings({ ...settings, email: { ...settings.email, senderName: event.target.value } })}
                  placeholder="Satu Moment"
                  className={inputClass}
                />
              </label>
            </div>
            <label className="flex items-start gap-2 text-xs text-[#756e63]">
              <input
                type="checkbox"
                className={checkboxClass}
                checked={clearBrevoApiKey}
                onChange={(event) => setClearBrevoApiKey(event.target.checked)}
              />
              Hapus API key Brevo yang tersimpan
            </label>
            <p className="text-xs leading-5 text-[#827866]">API key disimpan terenkripsi dan tidak ditampilkan kembali. Pastikan sender sudah diverifikasi di akun Brevo. Kolom API key kosong akan mempertahankan key yang tersimpan.</p>
            <Button className={buttonClass} disabled={busy !== null} onClick={() => void save("email", {
              provider: "brevo",
              apiKey: brevoApiKey,
              clearApiKey: clearBrevoApiKey,
              senderEmail: settings.email.senderEmail,
              senderName: settings.email.senderName,
            })}>{busy === "email" ? "Menyimpan..." : "Simpan pengaturan Brevo"}</Button>
          </div>
        ) : (
          <>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className={labelClass}>SMTP host<Input className={inputClass} value={settings.email.host} onChange={(event) => setSettings({ ...settings, email: { ...settings.email, host: event.target.value } })} placeholder="smtp.example.com" /></label>
              <label className={labelClass}>Port<Input className={inputClass} type="number" min="1" max="65535" value={settings.email.port} onChange={(event) => setSettings({ ...settings, email: { ...settings.email, port: Number(event.target.value) } })} /></label>
              <label className={labelClass}>Username<Input className={inputClass} value={settings.email.user} onChange={(event) => setSettings({ ...settings, email: { ...settings.email, user: event.target.value } })} autoComplete="username" /></label>
              <label className={labelClass}>Password SMTP<Input className={inputClass} type="password" value={emailPassword} onChange={(event) => setEmailPassword(event.target.value)} placeholder={settings.email.hasPassword ? "Tersimpan; kosongkan untuk mempertahankan" : "Masukkan password SMTP"} autoComplete="new-password" disabled={clearEmailPassword} /></label>
              <label className={labelClass}>Alamat pengirim<Input className={inputClass} value={settings.email.from} onChange={(event) => setSettings({ ...settings, email: { ...settings.email, from: event.target.value } })} placeholder="Satu Moment <noreply@example.com>" /></label>
              <label className="flex items-center gap-2 self-end pb-3 text-sm text-[#4c4438]">
                <input type="checkbox" className={checkboxClass} checked={settings.email.secure} onChange={(event) => setSettings({ ...settings, email: { ...settings.email, secure: event.target.checked } })} />
                Gunakan koneksi TLS langsung (umumnya port 465)
              </label>
            </div>
            <label className="mt-3 flex items-center gap-2 text-xs text-[#756e63]">
              <input type="checkbox" className={checkboxClass} checked={clearEmailPassword} onChange={(event) => setClearEmailPassword(event.target.checked)} />
              Hapus password SMTP tersimpan (untuk server tanpa autentikasi)
            </label>
            <p className="mt-3 text-xs text-[#827866]">Secret tidak ditampilkan kembali. Saat pertama disimpan, password dari environment akan disalin terenkripsi jika field ini kosong; setelah itu field kosong mempertahankan secret database.</p>
            <Button className={`${buttonClass} mt-4`} disabled={busy !== null} onClick={() => void save("email", {
              provider: "smtp",
              host: settings.email.host,
              port: settings.email.port,
              secure: settings.email.secure,
              user: settings.email.user,
              ...(emailPassword ? { password: emailPassword } : {}),
              clearPassword: clearEmailPassword,
              from: settings.email.from,
            })}>{busy === "email" ? "Menyimpan..." : "Simpan pengaturan SMTP"}</Button>
          </>
        )}
      </section>

      <section className={cardClass}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Gemini AI</h2>
            <p className="mt-1 text-sm text-[#827866]">Dipakai oleh chatbot publik untuk FAQ dan rekomendasi tema/paket.</p>
          </div>
          {statusBadge(settings.gemini.configured, settings.gemini.managed)}
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            Gemini API key
            <Input
              type="password"
              autoComplete="new-password"
              value={geminiApiKey}
              onChange={(event) => setGeminiApiKey(event.target.value)}
              placeholder={settings.gemini.hasApiKey ? "Tersimpan; kosongkan untuk mempertahankan" : "Masukkan API key Gemini"}
              disabled={clearGeminiApiKey}
              className={inputClass}
            />
          </label>
          <label className={labelClass}>
            Model Gemini
            <Input
              value={settings.gemini.model}
              onChange={(event) => setSettings({
                ...settings,
                gemini: { ...settings.gemini, model: event.target.value },
              })}
              maxLength={100}
              placeholder="gemini-3.1-flash-lite"
              className={inputClass}
            />
          </label>
        </div>
        <label className="mt-3 flex items-start gap-2 text-xs text-[#756e63]">
          <input
            type="checkbox"
            className={checkboxClass}
            checked={clearGeminiApiKey}
            onChange={(event) => setClearGeminiApiKey(event.target.checked)}
          />
          Hapus API key Gemini yang tersimpan di database
        </label>
        <p className="mt-3 text-xs leading-5 text-[#827866]">
          API key dienkripsi dan tidak ditampilkan kembali. Kolom kosong mempertahankan key; bila belum dikelola di database, key dari environment akan disalin saat pertama disimpan.
        </p>
        <Button
          className={`${buttonClass} mt-4`}
          disabled={busy !== null}
          onClick={() => void save("gemini", {
            apiKey: geminiApiKey,
            clearApiKey: clearGeminiApiKey,
            model: settings.gemini.model,
          })}
        >
          {busy === "gemini" ? "Menyimpan..." : "Simpan pengaturan Gemini"}
        </Button>
      </section>

      <section className={cardClass}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">DOKU Checkout</h2>
            <p className="mt-1 text-sm text-[#827866]">Gunakan Client ID dan Secret Key dari DOKU Dashboard → Integrations → API Keys untuk membuat checkout dan memvalidasi notifikasi.</p>
          </div>
          {statusBadge(settings.doku.configured, settings.doku.managed)}
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>Client ID<Input className={inputClass} type="password" value={dokuClientId} onChange={(event) => setDokuClientId(event.target.value)} placeholder={settings.doku.hasClientId ? "Tersimpan; kosongkan untuk mempertahankan" : "Masukkan Client ID"} autoComplete="new-password" /></label>
          <label className={labelClass}>Secret Key<Input className={inputClass} type="password" value={dokuSecretKey} onChange={(event) => setDokuSecretKey(event.target.value)} placeholder={settings.doku.hasSecretKey ? "Tersimpan; kosongkan untuk mempertahankan" : "Masukkan Secret Key"} autoComplete="new-password" /></label>
          <label className="flex items-center gap-2 text-sm text-[#4c4438] sm:col-span-2">
            <input type="checkbox" className={checkboxClass} checked={settings.doku.enabled} onChange={(event) => setSettings({ ...settings, doku: { ...settings.doku, enabled: event.target.checked } })} />
            Gunakan DOKU untuk pembayaran paket (jika mati, paket langsung aktif setelah dipilih)
          </label>
          <label className="flex items-center gap-2 text-sm text-[#4c4438] sm:col-span-2">
            <input type="checkbox" className={checkboxClass} checked={settings.doku.isProduction} onChange={(event) => setSettings({ ...settings, doku: { ...settings.doku, isProduction: event.target.checked } })} />
            Mode production (nonaktifkan untuk sandbox)
          </label>
        </div>
        <p className="mt-3 text-xs leading-5 text-[#827866]">
          Kredensial disimpan terenkripsi. Kolom kosong mempertahankan nilai tersimpan; bila menggunakan environment variable, nilai akan disalin saat pertama disimpan. Daftarkan URL notifikasi <code className="rounded bg-[#f8f4ec] px-1">https://domain-anda/api/payments/doku</code> dan aktifkan notifikasi expired di DOKU Dashboard. Production memerlukan HTTPS.
        </p>
        <Button className={`${buttonClass} mt-4`} disabled={busy !== null} onClick={() => void save("doku", {
          enabled: settings.doku.enabled,
          clientId: dokuClientId,
          secretKey: dokuSecretKey,
          isProduction: settings.doku.isProduction,
        })}>{busy === "doku" ? "Menyimpan..." : "Simpan DOKU"}</Button>
      </section>

      <section className={cardClass}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Penyimpanan media</h2>
            <p className="mt-1 text-sm text-[#827866]">Pilih penyimpanan untuk foto cover, galeri, musik, dan gambar tema.</p>
          </div>
          {statusBadge(settings.mediaStorage.configured, settings.mediaStorage.managed)}
        </div>
        <label className={`${labelClass} mt-5 block max-w-md`}>
          Provider media
          <NativeSelect
            className={inputClass}
            value={settings.mediaStorage.provider}
            onChange={(event) => setSettings({
              ...settings,
              mediaStorage: {
                ...settings.mediaStorage,
                provider: event.target.value === "vercel_blob"
                  ? "vercel_blob"
                  : event.target.value === "s3_compatible"
                    ? "s3_compatible"
                    : "local",
              },
            })}
          >
            <option value="local" disabled={!settings.mediaStorage.localAvailable}>Local (development/server dengan disk persisten)</option>
            <option value="vercel_blob">Vercel Blob (cloud)</option>
            <option value="s3_compatible">S3-compatible (Cloudflare R2 / AWS S3)</option>
          </NativeSelect>
        </label>
        <p className="mt-3 text-xs leading-5 text-[#827866]">
          {settings.mediaStorage.provider === "local"
            ? settings.mediaStorage.localAvailable
              ? "File disimpan di folder .local-media pada server ini. Jangan gunakan Local di Vercel/serverless karena file dapat hilang saat deployment."
              : "Penyimpanan Local tidak tersedia di Vercel. Pilih Vercel Blob."
            : settings.mediaStorage.provider === "vercel_blob"
              ? settings.mediaStorage.vercelBlobOidcConfigured &&
                settings.mediaStorage.vercelBlobWebhookPublicKeyAvailable
                ? "OIDC dan webhook Blob siap. Read-Write Token tidak diperlukan."
                : settings.mediaStorage.hasVercelBlobToken
                  ? "Read-Write Token tersedia sebagai autentikasi fallback."
                  : settings.mediaStorage.vercelBlobOidcConfigured
                    ? "OIDC terdeteksi, tetapi BLOB_WEBHOOK_PUBLIC_KEY belum tersedia. Perbarui koneksi Blob store ke project."
                    : "Hubungkan Blob store ke project Vercel atau masukkan Read-Write Token di bawah."
              : settings.mediaStorage.configured
                ? "Konfigurasi S3 siap. Bucket harus mengizinkan akses baca publik dan CORS POST dari domain aplikasi."
                : "Lengkapi endpoint, bucket, region, URL publik, dan kredensial S3-compatible di bawah."}
          {" "}Mengganti provider tidak memindahkan media yang sudah tersimpan.
        </p>
        {settings.mediaStorage.provider === "vercel_blob" && (
          <div className="mt-4 max-w-xl space-y-3">
            <label className={labelClass}>
              Vercel Blob Read-Write Token (opsional)
              <Input
                type="password"
                autoComplete="new-password"
                value={vercelBlobToken}
                onChange={(event) => setVercelBlobToken(event.target.value)}
                placeholder={settings.mediaStorage.hasVercelBlobToken ? "Sudah tersedia; kosongkan untuk mempertahankan" : "Masukkan token Blob"}
                disabled={clearVercelBlobToken}
                className={inputClass}
              />
            </label>
            <p className="text-xs leading-5 text-[#827866]">Jika OIDC Blob sudah terhubung, token statis tidak diperlukan. Token yang dimasukkan di sini disimpan terenkripsi dan dipakai sebagai fallback.</p>
            <label className="flex items-start gap-2 text-xs text-[#756e63]">
              <input
                type="checkbox"
                className={checkboxClass}
                checked={clearVercelBlobToken}
                onChange={(event) => setClearVercelBlobToken(event.target.checked)}
              />
              Hapus token yang tersimpan di database
            </label>
          </div>
        )}
        {settings.mediaStorage.provider === "s3_compatible" && (
          <div className="mt-4 grid gap-4 rounded-2xl border border-[#ece5d9] bg-[#fdfbf7] p-4 sm:grid-cols-2">
            <label className={labelClass}>
              S3 endpoint
              <Input
                value={settings.mediaStorage.s3Endpoint}
                onChange={(event) => setSettings({ ...settings, mediaStorage: { ...settings.mediaStorage, s3Endpoint: event.target.value } })}
                placeholder="https://<account-id>.r2.cloudflarestorage.com"
                className={inputClass}
              />
            </label>
            <label className={labelClass}>
              Bucket
              <Input
                value={settings.mediaStorage.s3Bucket}
                onChange={(event) => setSettings({ ...settings, mediaStorage: { ...settings.mediaStorage, s3Bucket: event.target.value } })}
                placeholder="undangan-media"
                className={inputClass}
              />
            </label>
            <label className={labelClass}>
              Region
              <Input
                value={settings.mediaStorage.s3Region}
                onChange={(event) => setSettings({ ...settings, mediaStorage: { ...settings.mediaStorage, s3Region: event.target.value } })}
                placeholder="auto untuk R2 atau ap-southeast-1"
                className={inputClass}
              />
            </label>
            <label className={labelClass}>
              URL publik / domain CDN
              <Input
                value={settings.mediaStorage.s3PublicBaseUrl}
                onChange={(event) => setSettings({ ...settings, mediaStorage: { ...settings.mediaStorage, s3PublicBaseUrl: event.target.value } })}
                placeholder="https://media.example.com"
                className={inputClass}
              />
            </label>
            <label className={labelClass}>
              Access key ID
              <Input
                type="password"
                autoComplete="new-password"
                value={s3AccessKeyId}
                onChange={(event) => setS3AccessKeyId(event.target.value)}
                placeholder={settings.mediaStorage.hasS3Credentials ? "Tersimpan; kosongkan untuk mempertahankan" : "Masukkan access key ID"}
                disabled={clearS3Credentials}
                className={inputClass}
              />
            </label>
            <label className={labelClass}>
              Secret access key
              <Input
                type="password"
                autoComplete="new-password"
                value={s3SecretAccessKey}
                onChange={(event) => setS3SecretAccessKey(event.target.value)}
                placeholder={settings.mediaStorage.hasS3Credentials ? "Tersimpan; kosongkan untuk mempertahankan" : "Masukkan secret access key"}
                disabled={clearS3Credentials}
                className={inputClass}
              />
            </label>
            <label className="flex items-center gap-2 text-sm text-[#4c4438] sm:col-span-2">
              <input
                type="checkbox"
                className={checkboxClass}
                checked={settings.mediaStorage.s3ForcePathStyle}
                onChange={(event) => setSettings({ ...settings, mediaStorage: { ...settings.mediaStorage, s3ForcePathStyle: event.target.checked } })}
              />
              Gunakan path-style URL (umumnya diperlukan untuk Cloudflare R2)
            </label>
            <label className="flex items-start gap-2 text-xs text-[#756e63] sm:col-span-2">
              <input
                type="checkbox"
                className={checkboxClass}
                checked={clearS3Credentials}
                onChange={(event) => setClearS3Credentials(event.target.checked)}
              />
              Hapus access key dan secret key tersimpan
            </label>
            <p className="text-xs leading-5 text-[#827866] sm:col-span-2">
              Kunci disimpan terenkripsi. Atur bucket agar file dapat dibaca publik dan izinkan CORS `POST` dari domain aplikasi agar unggahan browser berhasil.
            </p>
          </div>
        )}
        <Button
          className={`${buttonClass} mt-4`}
          disabled={busy !== null || (settings.mediaStorage.provider === "local" && !settings.mediaStorage.localAvailable)}
          onClick={() => void save("mediaStorage", {
            provider: settings.mediaStorage.provider,
            vercelBlobToken,
            clearVercelBlobToken,
            s3Endpoint: settings.mediaStorage.s3Endpoint,
            s3Bucket: settings.mediaStorage.s3Bucket,
            s3Region: settings.mediaStorage.s3Region,
            s3PublicBaseUrl: settings.mediaStorage.s3PublicBaseUrl,
            s3AccessKeyId,
            s3SecretAccessKey,
            s3ForcePathStyle: settings.mediaStorage.s3ForcePathStyle,
            clearS3Credentials,
          })}
        >
          {busy === "mediaStorage" ? "Menyimpan..." : "Simpan penyimpanan media"}
        </Button>
      </section>
    </div>
  );
}
