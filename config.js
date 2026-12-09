/*
  DATA UNDANGAN FACHRI MUHAMMAD & SYAHRIFAH
  Untuk mengubah data di kemudian hari, edit file config.js ini.
*/
const invitationConfig = {
  // Identitas pasangan
  groomName: "FACHRI MUHAMMAD",
  brideName: "SYAHRIFAH",
  groomFullName: "FACHRI MUHAMMAD",
  brideFullName: "SYAHRIFAH",

  // Nama orang tua belum diberikan, jadi tidak ditampilkan.
  groomParents: "",
  brideParents: "",

  // Acara
  eventDate: "18 Desember 2026",
  eventDateShort: "18 · 12 · 2026",
  eventDateISO: "", // Isi setelah jam akad dipastikan; jangan gunakan tengah malam sebagai perkiraan.
  eventDay: "Jumat",
  eventTime: "Waktu akad akan diinformasikan",
  eventType: "Akad Nikah",
  addressLines: [
    "Jl. Jend. D.I Panjaitan No.162,",
    "Sei Sikambing D, Kec. Medan Petisah,",
    "Kota Medan, Sumatera Utara 20111"
  ],
  mapsUrl: "https://www.google.com/maps/search/?api=1&query=Jl.%20Jend.%20D.I%20Panjaitan%20No.162%2C%20Sei%20Sikambing%20D%2C%20Kec.%20Medan%20Petisah%2C%20Kota%20Medan%2C%20Sumatera%20Utara%2020111",

  // Pengumuman akad tanpa resepsi
  invitationMode: "announcement",
  announcementText: "Dengan penuh rasa syukur, kami mengabarkan bahwa prosesi akad nikah akan dilaksanakan secara sederhana dan terbatas bersama keluarga serta kerabat terdekat, tanpa penyelenggaraan resepsi pernikahan. Halaman ini kami bagikan sebagai pemberitahuan kabar bahagia sekaligus permohonan doa restu.",

  // Wedding gift
  bankAccounts: [
    { bank: "BANK JAGO", number: "108660635737", owner: "Fachri Muhammad" },
    { bank: "BANK MANDIRI", number: "1060022693462", owner: "SYAHRIFAH" }
  ],

  // Kalimat dan tampilan
  openingTitle: "THE WEDDING ANNOUNCEMENT",
  openingButton: "Buka Undangan",
  quote: "Dan di antara tanda-tanda kekuasaan-Nya ialah Dia menciptakan pasangan-pasangan untukmu...",
  quoteReference: "QS. Ar-Rum: 21",
  // Tahap 7 — RSVP & Buku Tamu (isi setelah membuat project Supabase)
  supabaseUrl: "https://ajuedbojptgutfefszwt.supabase.co",
  supabaseAnonKey: "sb_publishable_PUXuM73tX_AQ7dWg3ay6sw_2V3RqZWu",
  invitationId: "fachri-syahrifah-2026",
  enableRSVP: true,
  enableGuestbook: true,
  maxGuestCount: 5,
  guestbookLimit: 20,

  theme: "minimalis"
};

if (typeof window !== 'undefined') window.INVITATION = invitationConfig;
if (typeof module !== 'undefined' && module.exports) module.exports = invitationConfig;
