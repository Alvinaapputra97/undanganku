import { adatKeys, adatLabels, type AdatKey } from "@/lib/adat-content";

export type AdatThemePreset = {
  key: AdatKey;
  description: string;
  primaryColor: string;
  secondaryColor: string;
  fontFamily: string;
};

export const adatThemePresets: AdatThemePreset[] = [
  { key: "jawa-solo", description: "Sogan cokelat dan emas dengan motif parang.", primaryColor: "#8A5A2B", secondaryColor: "#B8892E", fontFamily: "Cormorant Garamond" },
  { key: "jawa-jogja", description: "Putih, indigo, dan emas dengan motif kawung.", primaryColor: "#1F2F5C", secondaryColor: "#B08D3C", fontFamily: "Marcellus" },
  { key: "jawa-tengah", description: "Merah bata dan hijau teal dengan motif ceplok.", primaryColor: "#A3201E", secondaryColor: "#1F6F6B", fontFamily: "Playfair Display" },
  { key: "jawa-timur", description: "Merah dan emas dengan motif gelombang.", primaryColor: "#C1121F", secondaryColor: "#D99A1E", fontFamily: "Cinzel" },
  { key: "sunda", description: "Hijau daun dan emas dengan motif dedaunan.", primaryColor: "#2E6B4F", secondaryColor: "#B8962F", fontFamily: "Marcellus" },
  { key: "bali", description: "Merah tua dan emas dengan motif belah ketupat.", primaryColor: "#D4A431", secondaryColor: "#A4161A", fontFamily: "Cinzel Decorative" },
  { key: "ntt", description: "Terakota dan nila dengan motif tenun ikat.", primaryColor: "#8C2F1B", secondaryColor: "#1D3557", fontFamily: "Alegreya" },
  { key: "ntb", description: "Hitam, emas, dan merah dengan motif songket Sasak.", primaryColor: "#C99A2E", secondaryColor: "#B5342A", fontFamily: "Cinzel" },
  { key: "kalimantan", description: "Hitam, merah, dan emas dengan motif spiral Dayak.", primaryColor: "#C8321E", secondaryColor: "#E3B23C", fontFamily: "Alegreya" },
  { key: "batak", description: "Merah, hitam, dan putih dengan motif ulos.", primaryColor: "#B3261E", secondaryColor: "#F4EBDD", fontFamily: "Bitter" },
  { key: "minang", description: "Merah dan emas dengan motif songket Minangkabau.", primaryColor: "#9E1B24", secondaryColor: "#C99B2B", fontFamily: "Playfair Display" },
  { key: "lampung", description: "Marun dan emas dengan motif tapis.", primaryColor: "#7A1F1F", secondaryColor: "#C8A33A", fontFamily: "Cormorant Garamond" },
  { key: "jambi", description: "Hijau zaitun dan emas dengan motif durian pecah.", primaryColor: "#5C7A29", secondaryColor: "#B4862E", fontFamily: "Marcellus" },
  { key: "riau", description: "Kuning, hijau, dan merah dengan motif pucuk rebung.", primaryColor: "#1E7A3B", secondaryColor: "#B8202A", fontFamily: "Philosopher" },
  { key: "sulawesi", description: "Merah dan emas dengan motif pa’barre allo.", primaryColor: "#A61E1E", secondaryColor: "#D9A526", fontFamily: "Cinzel" },
  { key: "maluku", description: "Biru laut dan merah cengkeh dengan motif ombak.", primaryColor: "#0F6E86", secondaryColor: "#B5282E", fontFamily: "Alegreya" },
  { key: "papua", description: "Warna tanah dan oker dengan motif ikan Sentani.", primaryColor: "#C2512B", secondaryColor: "#E8D5B0", fontFamily: "Bitter" },
];

export function getAdatKeyFromThemeConfig(config: unknown): AdatKey | null {
  if (!config || typeof config !== "object" || Array.isArray(config)) return null;
  const candidate = (config as Record<string, unknown>).adatKey;
  return adatKeys.find((key) => key === candidate) ?? null;
}

export function getAdatThemeName(key: AdatKey) {
  return adatLabels[key];
}
