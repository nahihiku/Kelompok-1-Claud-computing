import { useEffect, useRef, useState } from "react";
import { Building2, CalendarDays, Clock, ShieldCheck, Users } from "lucide-react";
import { formatRupiah, type AuthUser, type Room } from "@/lib/api";

interface WalkingPerson {
  wrapper: HTMLDivElement;
  element: HTMLDivElement;
  image: HTMLImageElement;
  t: number;
  dir: number;
  speed: number;
  x: number;
  depth: number;
}

export interface HeroLandingProps {
  rooms?: Room[];
  authUser?: AuthUser | null;
  appVersion?: string;
  onStartBooking?: (roomId?: number) => void;
  onOpenLogin?: () => void;
  onOpenRegister?: () => void;
  onOpenPortal?: () => void;
}

const makeSilhouetteUri = (fill: string, accent: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 120">` +
      `<circle cx="45" cy="24" r="13" fill="${fill}" opacity="0.82"/>` +
      `<path d="M24 54c0-10 9-16 21-16s21 6 21 16l4 28H56l-2 30H36l-2-30H20z" fill="${fill}" opacity="0.68"/>` +
      `<rect x="33" y="46" width="24" height="16" rx="4" fill="${accent}" opacity="0.45"/>` +
      `</svg>`
  )}`;

const PEEPS = [
  makeSilhouetteUri("#78b8f9", "#ffffff"),
  makeSilhouetteUri("#5667ff", "#78b8f9"),
  makeSilhouetteUri("#34d399", "#a7f3d0"),
  makeSilhouetteUri("#a5b4fc", "#e0e7ff"),
  makeSilhouetteUri("#38bdf8", "#bae6fd"),
  makeSilhouetteUri("#6ee7b7", "#ffffff"),
];

const ArrowIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0">
    <path
      d="M5 12h14M13 6l6 6-6 6"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const RuangKitaLogo = () => (
  <span className="inline-flex items-center gap-2.5">
    <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-[#78b8f9] via-[#5667ff] to-[#1d7347] text-white shadow-md">
      <Building2 className="h-5 w-5" />
    </span>
    <span className="text-lg font-bold tracking-tight text-white">RuangKita</span>
  </span>
);

export const Component = ({
  rooms = [],
  authUser = null,
  appVersion = "dev",
  onStartBooking,
  onOpenLogin,
  onOpenRegister,
  onOpenPortal,
}: HeroLandingProps) => {
  const crowdRef = useRef<HTMLDivElement | null>(null);
  const thingRef = useRef<HTMLElement | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(media.matches);

    const updateMotion = () => setReducedMotion(media.matches);
    media.addEventListener("change", updateMotion);

    return () => media.removeEventListener("change", updateMotion);
  }, []);

  useEffect(() => {
    const crowd = crowdRef.current;
    const output = thingRef.current;
    if (!crowd || !output) return;

    const things = [
      "ruang rapat tim",
      "sprint planning",
      "presentasi klien",
      "workshop 20 orang",
      "wawancara kandidat",
      "coworking harian",
    ];

    let ti = 0;
    let ci = things[0].length;
    let deleting = false;

    output.textContent = things[0];

    let typingInterval: number | undefined;

    if (!reducedMotion) {
      typingInterval = window.setInterval(() => {
        const word = things[ti];

        if (!deleting) {
          ci++;
          if (ci > word.length) {
            deleting = true;
            ci = word.length + 8;
          }
        } else {
          ci--;
          if (ci < 0) {
            deleting = false;
            ti = (ti + 1) % things.length;
            ci = 0;
          }
        }

        output.textContent = word.slice(0, Math.max(0, Math.min(ci, word.length)));
      }, 70);
    }

    const people: WalkingPerson[] = [];
    let mx = 0;
    let tx = 0;
    let last = performance.now();
    let frame = 0;

    const place = (person: WalkingPerson, anywhere = false) => {
      person.t = 31 + Math.random() * 54;
      const width = 120 + (person.t - 31.8) * 2.2;
      person.dir = Math.random() < 0.5 ? 1 : -1;
      person.speed = 96 / (9 + Math.random() * 27);
      person.x = anywhere ? -5 + Math.random() * 110 : person.dir > 0 ? -5 : 104;
      person.depth = (person.t - 31) / 54;

      person.wrapper.style.cssText = `
        top:${person.t.toFixed(2)}%;
        width:${width.toFixed(1)}px;
        height:${(width * 1.35).toFixed(1)}px;
        z-index:${Math.floor(person.t)};
      `;

      person.image.src = PEEPS[Math.floor(Math.random() * PEEPS.length)];
      person.image.style.filter = `blur(${Math.max(0.04, (78 - person.t) * 0.04).toFixed(2)}px)`;
      person.image.style.transform = `scaleX(${person.dir})`;
    };

    for (let i = 0; i < 36; i++) {
      const wrapper = document.createElement("div");
      wrapper.className = "absolute left-0 will-change-transform";

      const element = document.createElement("div");
      element.className = "h-full w-full will-change-transform [backface-visibility:hidden]";

      const img = document.createElement("img");
      img.alt = "";
      img.draggable = false;
      img.decoding = "async";
      img.className = "block h-full w-full opacity-55";

      element.appendChild(img);
      wrapper.appendChild(element);
      crowd.appendChild(wrapper);

      const person: WalkingPerson = {
        wrapper,
        element,
        image: img,
        t: 40,
        dir: 1,
        speed: 4,
        x: 50,
        depth: 0.5,
      };
      place(person, true);
      people.push(person);
    }

    const handlePointerMove = (event: PointerEvent) => {
      tx = event.clientX / window.innerWidth - 0.5;
    };

    window.addEventListener("pointermove", handlePointerMove);

    const animateCrowd = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      mx += (tx - mx) * 0.06;

      people.forEach((person) => {
        if (!reducedMotion) {
          person.x += person.dir * person.speed * dt;
          if (person.x > 104 || person.x < -6) {
            place(person);
          }
        }

        person.element.style.transform = `translate3d(calc(-50% + ${person.x.toFixed(2)}vw), -50%, 0)`;
        person.wrapper.style.transform = `translate3d(${(-mx * person.depth * 3).toFixed(2)}vw, 0, 0)`;
      });

      if (!reducedMotion) {
        frame = requestAnimationFrame(animateCrowd);
      }
    };

    if (!reducedMotion) {
      frame = requestAnimationFrame(animateCrowd);
    }

    return () => {
      if (typingInterval !== undefined) window.clearInterval(typingInterval);
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", handlePointerMove);
      crowd.innerHTML = "";
    };
  }, [reducedMotion]);

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="min-h-screen w-full bg-[#05070a] font-sans text-[#ededef] antialiased">
      {/* Hero Section */}
      <div className="relative isolate min-h-[92vh] w-full overflow-hidden bg-[#000]">
        {/* Background glow */}
        <div className="pointer-events-none absolute left-1/2 top-[-260px] -ml-[450px] h-[760px] w-[900px] animate-orb-spin rounded-full bg-[conic-gradient(from_0deg,#78b8f9,#5667ff,#4d2ff9,#78b8f9)] opacity-[0.28] blur-[150px]" />

        {/* Navigation */}
        <header className="relative z-20 h-20">
          <div className="mx-auto flex h-full max-w-[1220px] items-center justify-between px-6">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="shrink-0"
            >
              <RuangKitaLogo />
            </a>

            <nav className="hidden items-center gap-8 text-sm font-medium text-gray-400 md:flex">
              <button type="button" onClick={() => scrollToSection("katalog-ruang")} className="transition-colors hover:text-white">
                Katalog Ruang
              </button>
              <button type="button" onClick={() => scrollToSection("aturan-bisnis")} className="transition-colors hover:text-white">
                Aturan Booking
              </button>
              <a href="/health" target="_blank" rel="noreferrer" className="transition-colors hover:text-white">
                Status Sistem
              </a>
            </nav>

            <div className="flex items-center gap-3">
              {authUser ? (
                <button
                  type="button"
                  onClick={onOpenPortal}
                  className="inline-flex h-[40px] items-center gap-2 rounded-lg bg-white px-4 text-sm font-semibold text-black transition hover:bg-gray-200"
                >
                  {authUser.role === "admin" ? "Dashboard Admin" : "Portal Saya"}
                  <ArrowIcon />
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onOpenLogin}
                    className="hidden h-[38px] items-center gap-2 rounded-lg border border-gray-700 px-4 text-sm font-medium text-gray-300 transition hover:border-gray-500 hover:bg-white/5 hover:text-white sm:flex"
                  >
                    Masuk
                  </button>
                  <button
                    type="button"
                    onClick={onOpenRegister ?? onOpenLogin}
                    className="inline-flex h-[38px] items-center rounded-lg bg-white px-4 text-sm font-semibold text-black transition hover:bg-gray-200"
                  >
                    Daftar Gratis
                  </button>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Hero main */}
        <main className="relative z-[5] px-5 pb-28 pt-[54px] text-center sm:pt-[76px]">
          <div className="mx-auto mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-4 py-1.5 text-xs font-medium text-emerald-200">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            RuangKita v1.2 · Jam Operasional 08.00 - 21.00 WIB · Build {appVersion}
          </div>

          <h1 className="animate-rise text-[clamp(40px,6vw,78px)] font-bold leading-[1.02] tracking-[-0.04em] text-white">
            Booking ruang kerja
            <br />
            <span className="relative inline-block">
              tanpa bentrok jadwal.
              <svg
                viewBox="0 0 520 22"
                preserveAspectRatio="none"
                className="absolute -bottom-[14px] left-[-1%] h-[22px] w-[102%] overflow-visible"
              >
                <defs>
                  <linearGradient id="underline-gradient" x1="0" x2="1">
                    <stop stopColor="#78B8F9" />
                    <stop offset=".55" stopColor="#5667FF" />
                    <stop offset="1" stopColor="#4D2FF9" />
                  </linearGradient>
                </defs>
                <path
                  pathLength="1"
                  d="M6 14C120 4 300 3 514 12"
                  className="animate-underline-draw fill-none stroke-[5] [stroke:url(#underline-gradient)] [stroke-linecap:round] [stroke-dasharray:1] [stroke-dashoffset:1]"
                />
              </svg>
            </span>
          </h1>

          <p className="mx-auto mt-[32px] max-w-[700px] animate-rise text-[17px] leading-[1.6] text-gray-400 sm:text-[19px]">
            Pilih ruang meeting sesuai kapasitas tim Anda, cek slot tersedia per jam secara real-time,
            dan lakukan reservasi dalam hitungan detik dengan validasi jadwal otomatis di server.
          </p>

          {/* CTA buttons */}
          <div className="mt-[30px] flex animate-rise flex-col justify-center gap-3 sm:flex-row sm:gap-5">
            <button
              type="button"
              onClick={() => (authUser ? onOpenPortal?.() : onStartBooking?.())}
              className="group relative inline-flex h-14 items-center justify-center gap-2.5 overflow-hidden rounded-xl bg-gradient-to-b from-[#6b7ef9] to-[#4c60ef] px-[34px] text-[17px] font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,.35),0_0_0_1px_rgba(91,112,247,.6),0_16px_40px_-12px_rgba(91,112,247,.85)]"
            >
              <span className="animate-button-sweep absolute inset-y-0 -left-[60%] w-[40%] skew-x-[-20deg] bg-gradient-to-r from-transparent via-white/50 to-transparent" />
              <span className="relative">{authUser ? "Buka Workspace" : "Mulai Booking Sekarang"}</span>
              <span className="relative transition-transform group-hover:translate-x-[3px]">
                <ArrowIcon />
              </span>
            </button>

            <button
              type="button"
              onClick={() => scrollToSection("katalog-ruang")}
              className="inline-flex h-14 items-center justify-center gap-2.5 rounded-xl border border-white/[0.14] bg-white/[0.04] px-[30px] text-[17px] font-bold text-white transition hover:bg-white/[0.08]"
            >
              Lihat {rooms.length} Ruang Tersedia
            </button>
          </div>

          {/* Composer */}
          <div className="relative mx-auto mt-[38px] w-full max-w-[640px] animate-rise">
            <div className="absolute -inset-x-[140px] -inset-y-[30px] -z-10 bg-[radial-gradient(closest-side,rgba(0,0,0,.85),transparent)]" />

            <h2 className="font-[Caveat,cursive] text-[32px] font-bold leading-tight text-white">
              Pilih ruang, tentukan jam, langsung meeting.
            </h2>

            <p className="mb-4 mt-1.5 text-[15px] text-gray-400">
              Masuk dengan akun email atau Google untuk melihat jadwal dan riwayat booking Anda.
            </p>

            <div className="relative rounded-2xl bg-[#121215] p-3 pl-[18px] text-left shadow-[0_30px_60px_-20px_rgba(0,0,0,.95)]">
              <div className="border-gradient-animated pointer-events-none absolute -inset-px rounded-[17px]" />

              <div className="flex items-center gap-2.5">
                <div className="min-w-0 flex-1 text-[16px] text-[#8e8e98] sm:text-[17px]">
                  Saya butuh ruang untuk{" "}
                  <b ref={thingRef} id="thing" className="font-medium text-white">
                    ruang rapat tim
                  </b>
                  <i className="animate-caret-blink ml-0.5 inline-block h-[19px] w-0.5 bg-[#5b70f7] align-[-3px]" />
                </div>

                <button
                  type="button"
                  onClick={() => (authUser ? onOpenPortal?.() : onOpenLogin?.())}
                  className="inline-flex h-[42px] shrink-0 items-center gap-2 rounded-[10px] bg-white px-[18px] text-[15px] font-semibold text-black transition hover:bg-gray-200"
                >
                  Cek Slot <ArrowIcon />
                </button>
              </div>
            </div>
          </div>
        </main>

        {/* Animated walking characters */}
        <div
          ref={crowdRef}
          className="pointer-events-none absolute bottom-0 left-0 right-0 z-[3] h-[34vh] overflow-hidden opacity-75"
          aria-hidden="true"
        />
      </div>

      {/* Live Rooms Catalog Section */}
      <section id="katalog-ruang" className="mx-auto max-w-[1220px] px-6 py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#78b8f9]">Katalog Ruang Aktif</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Pilihan Ruang Meeting RuangKita
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-gray-400">
              Seluruh ruang dilengkapi internet berkecepatan tinggi, pendingin ruangan, dan peralatan presentasi siap pakai.
            </p>
          </div>
          <button
            type="button"
            onClick={() => (authUser ? onOpenPortal?.() : onOpenLogin?.())}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 text-sm font-semibold text-white transition hover:bg-white/10"
          >
            {authUser ? "Buka Portal Booking" : "Masuk untuk Booking"}
            <ArrowIcon />
          </button>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {rooms.map((room) => (
            <article
              key={room.id}
              className="flex flex-col rounded-2xl border border-white/10 bg-[#0d1017] p-5 transition hover:border-[#5667ff]/60"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-xs font-semibold text-[#78b8f9]">{room.code}</span>
                  <h3 className="mt-1 text-lg font-semibold text-white">{room.name}</h3>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-xs font-medium text-gray-200">
                  <Users className="h-3.5 w-3.5" />
                  {room.capacity} org
                </span>
              </div>

              <p className="mt-4 text-xl font-bold text-emerald-400">
                {formatRupiah(room.hourly_rate)}
                <span className="text-xs font-normal text-gray-400"> / jam</span>
              </p>

              <ul className="mt-4 flex flex-wrap gap-1.5">
                {(room.facilities ?? []).map((f) => (
                  <li key={f} className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-[11.5px] text-gray-300">
                    {f}
                  </li>
                ))}
              </ul>

              <button
                type="button"
                onClick={() => (onStartBooking ? onStartBooking(room.id) : onOpenLogin?.())}
                className="mt-6 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-white/10 text-sm font-semibold text-white transition hover:bg-[#5667ff]"
              >
                Booking Ruang Ini
              </button>
            </article>
          ))}
        </div>
      </section>

      {/* Rules Section */}
      <section id="aturan-bisnis" className="border-t border-white/10 bg-[#07090e] py-20">
        <div className="mx-auto max-w-[1220px] px-6">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-400">Aturan Bisnis Tervalidasi Server</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-white">Kenapa Tim Memilih RuangKita</h2>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-white/10 bg-[#0d1017] p-5">
              <ShieldCheck className="h-6 w-6 text-[#78b8f9]" />
              <h3 className="mt-3 text-base font-semibold text-white">Anti Tumpang Tindih</h3>
              <p className="mt-1.5 text-sm text-gray-400">
                Server mengunci transaksi dan menolak irisan sebagian maupun penuh pada ruang dan tanggal yang sama.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#0d1017] p-5">
              <Users className="h-6 w-6 text-emerald-400" />
              <h3 className="mt-3 text-base font-semibold text-white">Kapasitas Terjaga</h3>
              <p className="mt-1.5 text-sm text-gray-400">
                Jumlah peserta divalidasi otomatis agar tidak melebihi kapasitas maksimal tiap ruang meeting.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#0d1017] p-5">
              <Clock className="h-6 w-6 text-indigo-400" />
              <h3 className="mt-3 text-base font-semibold text-white">Jam 08.00 - 21.00</h3>
              <p className="mt-1.5 text-sm text-gray-400">
                Durasi pemesanan fleksibel 1 hingga 8 jam setiap hari dalam rentang jam operasional coworking.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#0d1017] p-5">
              <CalendarDays className="h-6 w-6 text-amber-400" />
              <h3 className="mt-3 text-base font-semibold text-white">Pembatalan Transparan</h3>
              <p className="mt-1.5 text-sm text-gray-400">
                Gratis pembatalan minimal 2 jam sebelum jadwal mulai, atau denda 50% jika kurang dari 2 jam.
              </p>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/10 py-8 text-center text-xs text-gray-500">
        Kelompok 1 Komputasi Awan 2026-2027 · RuangKita Coworking Booking (K10) · Azure PaaS v1.2 (Staging → Production Verified)
      </footer>
    </div>
  );
};

export default Component;
