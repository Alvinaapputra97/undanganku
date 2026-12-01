// adat-content.ts — teks sakral & rangkaian ritus per adat (bebas Anda edit)
export type Rite = { n: string; d: string };
export type AdatContent = { salam: string; doa: string; penutup: string; rites: Rite[] };
export const adatKeys = [
  "jawa-solo",
  "jawa-jogja",
  "jawa-tengah",
  "jawa-timur",
  "sunda",
  "bali",
  "ntt",
  "ntb",
  "kalimantan",
  "batak",
  "minang",
  "lampung",
  "jambi",
  "riau",
  "sulawesi",
  "maluku",
  "papua",
] as const;
export type AdatKey = (typeof adatKeys)[number];
export const adatLabels: Record<AdatKey, string> = {
  "jawa-solo": "Jawa — Solo (Surakarta)",
  "jawa-jogja": "Jawa — Yogyakarta",
  "jawa-tengah": "Jawa Tengah (Pesisir)",
  "jawa-timur": "Jawa Timur (Madura/Surabaya)",
  sunda: "Sunda",
  bali: "Bali",
  ntt: "Nusa Tenggara Timur",
  ntb: "Nusa Tenggara Barat (Sasak)",
  kalimantan: "Kalimantan (Dayak)",
  batak: "Batak (Sumatera Utara)",
  minang: "Minangkabau",
  lampung: "Lampung",
  jambi: "Jambi",
  riau: "Riau (Melayu)",
  sulawesi: "Sulawesi (Toraja/Bugis)",
  maluku: "Maluku",
  papua: "Papua",
};
export const ADAT_CONTENT: Record<AdatKey, AdatContent> = {
  "jawa-solo": {
    "salam": "Rahayu",
    "doa": "Dengan memohon pangestu para sesepuh, kami mengundang Bapak/Ibu/Saudara/i untuk hadir, menjadi saksi, dan memberikan doa bagi dua insan yang akan memulai kehidupan baru.",
    "penutup": "Matur nuwun",
    "rites": [
      {
        "n": "Siraman",
        "d": "Mensucikan diri dengan air kembang sehari sebelum akad."
      },
      {
        "n": "Midodareni",
        "d": "Malam tirakatan, calon pengantin dipingit menjelang ijab."
      },
      {
        "n": "Ijab & Panggih",
        "d": "Akad nikah, lalu temu pengantin dengan balangan gantal dan wijik."
      },
      {
        "n": "Kirab",
        "d": "Arak-arakan pengantin ala keraton Surakarta."
      }
    ]
  },
  "jawa-jogja": {
    "salam": "Sugeng Rawuh",
    "doa": "Dengan memohon pangestu para sesepuh, kami mengundang Bapak/Ibu/Saudara/i untuk hadir, menjadi saksi, dan memberikan doa bagi dua insan yang akan memulai kehidupan baru.",
    "penutup": "Matur nuwun",
    "rites": [
      {
        "n": "Siraman",
        "d": "Mensucikan diri dengan air kembang."
      },
      {
        "n": "Midodareni",
        "d": "Malam kehadiran para bidadari, doa keselamatan bagi calon pengantin."
      },
      {
        "n": "Ijab Kabul",
        "d": "Janji suci di hadapan Tuhan dan saksi."
      },
      {
        "n": "Panggih & Sungkeman",
        "d": "Temu pengantin dan bakti kepada orang tua."
      }
    ]
  },
  "jawa-tengah": {
    "salam": "Rahayu",
    "doa": "Dengan memohon pangestu para sesepuh, kami mengundang Bapak/Ibu/Saudara/i untuk hadir, menjadi saksi, dan memberikan doa bagi dua insan yang akan memulai kehidupan baru.",
    "penutup": "Matur nuwun",
    "rites": [
      {
        "n": "Siraman",
        "d": "Mensucikan diri sebelum hari akad."
      },
      {
        "n": "Midodareni",
        "d": "Malam doa dan tirakat."
      },
      {
        "n": "Ijab Kabul",
        "d": "Akad nikah."
      },
      {
        "n": "Panggih",
        "d": "Temu pengantin dengan tradisi balangan gantal."
      }
    ]
  },
  "jawa-timur": {
    "salam": "Sugeng Rawuh",
    "doa": "Dengan memohon pangestu para sesepuh, kami mengundang Bapak/Ibu/Saudara/i untuk hadir, menjadi saksi, dan memberikan doa bagi dua insan yang akan memulai kehidupan baru.",
    "penutup": "Matur nuwun",
    "rites": [
      {
        "n": "Midodareni",
        "d": "Malam doa menjelang akad."
      },
      {
        "n": "Ijab Kabul",
        "d": "Akad nikah."
      },
      {
        "n": "Temu Manten",
        "d": "Pertemuan kedua mempelai."
      },
      {
        "n": "Sungkeman",
        "d": "Bakti dan mohon restu kepada orang tua."
      }
    ]
  },
  "sunda": {
    "salam": "Sampurasun",
    "doa": "Dengan memohon doa restu para kokolot, kami mengundang Bapak/Ibu/Saudara/i untuk hadir, menjadi saksi, dan memberikan doa bagi dua insan yang akan memulai kehidupan baru.",
    "penutup": "Hatur nuhun",
    "rites": [
      {
        "n": "Ngeuyeuk Seureuh",
        "d": "Petuah dan simbol kehidupan rumah tangga bagi calon pengantin."
      },
      {
        "n": "Siraman",
        "d": "Mensucikan diri bersama keluarga."
      },
      {
        "n": "Akad Nikah",
        "d": "Ijab kabul dan janji suci."
      },
      {
        "n": "Sawer & Nincak Endog",
        "d": "Doa dan nasihat dalam tembang, lalu langkah pertama membangun rumah tangga."
      }
    ]
  },
  "bali": {
    "salam": "Om Swastyastu",
    "doa": "Dengan memohon asung kerta wara nugraha Ida Sang Hyang Widhi Wasa, kami mengundang Bapak/Ibu/Saudara/i untuk hadir, menjadi saksi, dan memberikan doa bagi dua insan yang akan memulai kehidupan baru.",
    "penutup": "Suksma",
    "rites": [
      {
        "n": "Mekala-kalaan",
        "d": "Penyucian dan pemuputan mempelai secara niskala."
      },
      {
        "n": "Pawiwahan",
        "d": "Upacara pernikahan umat Hindu Bali di hadapan Hyang Widhi dan saksi."
      },
      {
        "n": "Mejauman",
        "d": "Mempelai putri menuju rumah mempelai pria."
      },
      {
        "n": "Mepamit",
        "d": "Berpamitan kepada leluhur dan keluarga asal."
      }
    ]
  },
  "ntt": {
    "salam": "Salam Sejahtera",
    "doa": "Dengan memohon restu Tuhan dan para tua adat, kami mengundang Bapak/Ibu/Saudara/i untuk hadir, menjadi saksi, dan memberikan doa bagi dua insan yang akan memulai kehidupan baru.",
    "penutup": "Terima kasih",
    "rites": [
      {
        "n": "Pinangan Adat",
        "d": "Pertemuan dua keluarga besar dengan sirih pinang."
      },
      {
        "n": "Belis",
        "d": "Pemberian adat sebagai tanda kehormatan kedua keluarga."
      },
      {
        "n": "Pemberkatan",
        "d": "Janji nikah di hadapan Tuhan dan jemaat."
      },
      {
        "n": "Tenun & Tari Adat",
        "d": "Penyambutan dengan kain tenun dan tarian."
      }
    ]
  },
  "ntb": {
    "salam": "Assalamu'alaikum",
    "doa": "Dengan memohon restu Allah SWT dan para tetua adat, kami mengundang Bapak/Ibu/Saudara/i untuk hadir, menjadi saksi, dan memberikan doa bagi dua insan yang akan memulai kehidupan baru.",
    "penutup": "Tampi asih",
    "rites": [
      {
        "n": "Akad Nikah",
        "d": "Ijab kabul dan janji suci."
      },
      {
        "n": "Nyongkolan",
        "d": "Arak-arakan mempelai diiringi gendang beleq."
      },
      {
        "n": "Begawe",
        "d": "Syukuran bersama keluarga dan kerabat."
      }
    ]
  },
  "kalimantan": {
    "salam": "Salam Sejahtera",
    "doa": "Dengan memohon restu Tuhan dan para tetua adat, kami mengundang Bapak/Ibu/Saudara/i untuk hadir, menjadi saksi, dan memberikan doa bagi dua insan yang akan memulai kehidupan baru.",
    "penutup": "Terima kasih",
    "rites": [
      {
        "n": "Hinting Pali",
        "d": "Pelamaran adat Dayak Ngaju."
      },
      {
        "n": "Pemberkatan",
        "d": "Janji nikah di hadapan Tuhan."
      },
      {
        "n": "Tarian & Pesta Adat",
        "d": "Penyambutan mempelai bersama keluarga besar."
      }
    ]
  },
  "batak": {
    "salam": "Horas",
    "doa": "Dengan memohon restu Tuhan, hula-hula, dan dongan tubu, kami mengundang Bapak/Ibu/Saudara/i untuk hadir, menjadi saksi, dan memberikan doa bagi dua insan yang akan memulai kehidupan baru.",
    "penutup": "Mauliate godang",
    "rites": [
      {
        "n": "Marhusip",
        "d": "Pembicaraan awal antar keluarga."
      },
      {
        "n": "Marhata Sinamot",
        "d": "Kesepakatan adat dan sinamot."
      },
      {
        "n": "Pamasu-masuon",
        "d": "Pemberkatan pernikahan."
      },
      {
        "n": "Mangulosi",
        "d": "Penyerahan ulos sebagai doa dan berkat."
      }
    ]
  },
  "minang": {
    "salam": "Assalamu'alaikum",
    "doa": "Dengan memohon restu ninik mamak dan karib kerabat, kami mengundang Bapak/Ibu/Saudara/i untuk hadir, menjadi saksi, dan memberikan doa bagi dua insan yang akan memulai kehidupan baru.",
    "penutup": "Tarimo kasih",
    "rites": [
      {
        "n": "Maminang",
        "d": "Pinangan resmi dari keluarga calon marapulai."
      },
      {
        "n": "Malam Bainai",
        "d": "Pemakaian inai bagi calon anak daro."
      },
      {
        "n": "Akad Nikah",
        "d": "Ijab kabul dan janji suci."
      },
      {
        "n": "Manjapuik Marapulai",
        "d": "Penjemputan mempelai pria oleh keluarga anak daro."
      }
    ]
  },
  "lampung": {
    "salam": "Sai Batin",
    "doa": "Dengan memohon restu para penyimbang adat, kami mengundang Bapak/Ibu/Saudara/i untuk hadir, menjadi saksi, dan memberikan doa bagi dua insan yang akan memulai kehidupan baru.",
    "penutup": "Terima kasih",
    "rites": [
      {
        "n": "Akad Nikah",
        "d": "Ijab kabul dan janji suci."
      },
      {
        "n": "Pemberian Adok",
        "d": "Penganugerahan gelar adat kepada mempelai."
      },
      {
        "n": "Begawi Adat",
        "d": "Perayaan adat bersama keluarga besar."
      }
    ]
  },
  "jambi": {
    "salam": "Assalamu'alaikum",
    "doa": "Dengan memohon restu tuo tengganai, kami mengundang Bapak/Ibu/Saudara/i untuk hadir, menjadi saksi, dan memberikan doa bagi dua insan yang akan memulai kehidupan baru.",
    "penutup": "Terima kasih",
    "rites": [
      {
        "n": "Akad Nikah",
        "d": "Ijab kabul dan janji suci."
      },
      {
        "n": "Tepung Tawar",
        "d": "Doa keselamatan kepada mempelai."
      },
      {
        "n": "Bersanding",
        "d": "Mempelai bersanding di pelaminan."
      }
    ]
  },
  "riau": {
    "salam": "Assalamu'alaikum",
    "doa": "Dengan memohon restu datuk dan para pemangku adat, kami mengundang Bapak/Ibu/Saudara/i untuk hadir, menjadi saksi, dan memberikan doa bagi dua insan yang akan memulai kehidupan baru.",
    "penutup": "Terima kasih",
    "rites": [
      {
        "n": "Merisik & Meminang",
        "d": "Penjajakan dan pinangan antar keluarga."
      },
      {
        "n": "Akad Nikah",
        "d": "Ijab kabul dan janji suci."
      },
      {
        "n": "Tepung Tawar",
        "d": "Doa dan restu para tetua."
      },
      {
        "n": "Bersanding",
        "d": "Mempelai bersanding di pelaminan."
      }
    ]
  },
  "sulawesi": {
    "salam": "Salam Sejahtera",
    "doa": "Dengan memohon restu Tuhan dan para pemangku adat, kami mengundang Bapak/Ibu/Saudara/i untuk hadir, menjadi saksi, dan memberikan doa bagi dua insan yang akan memulai kehidupan baru.",
    "penutup": "Terima kasih",
    "rites": [
      {
        "n": "Mappacci",
        "d": "Malam pensucian bagi calon mempelai (adat Bugis)."
      },
      {
        "n": "Akad / Pemberkatan",
        "d": "Janji suci di hadapan Tuhan."
      },
      {
        "n": "Mapparola",
        "d": "Kunjungan balasan mempelai ke rumah keluarga pria."
      }
    ]
  },
  "maluku": {
    "salam": "Salam Sejahtera",
    "doa": "Dengan memohon restu Tuhan dan para tetua negeri, kami mengundang Bapak/Ibu/Saudara/i untuk hadir, menjadi saksi, dan memberikan doa bagi dua insan yang akan memulai kehidupan baru.",
    "penutup": "Terima kasih",
    "rites": [
      {
        "n": "Pelamaran Adat",
        "d": "Pertemuan keluarga besar dua pihak."
      },
      {
        "n": "Pemberkatan / Akad",
        "d": "Janji suci di hadapan Tuhan."
      },
      {
        "n": "Pesta Adat",
        "d": "Perayaan dengan tarian dan lagu daerah."
      }
    ]
  },
  "papua": {
    "salam": "Salam Sejahtera",
    "doa": "Dengan memohon restu Tuhan dan para tetua adat, kami mengundang Bapak/Ibu/Saudara/i untuk hadir, menjadi saksi, dan memberikan doa bagi dua insan yang akan memulai kehidupan baru.",
    "penutup": "Terima kasih",
    "rites": [
      {
        "n": "Pelamaran Adat",
        "d": "Pertemuan keluarga besar dan penyerahan mas kawin."
      },
      {
        "n": "Pemberkatan",
        "d": "Janji nikah di hadapan Tuhan."
      },
      {
        "n": "Tarian Adat",
        "d": "Sukacita bersama kerabat dan sahabat."
      }
    ]
  }
};
