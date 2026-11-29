import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import {
  AlertCircle,
  Building2,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  DoorOpen,
  Home,
  LogOut,
  Moon,
  Plus,
  Search,
  ShieldCheck,
  Sun,
  UserRound,
  Users,
  X,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import {
  ApiRequestError,
  api,
  formatRupiah,
  formatTimeShort,
  type AuthUser,
  type AvailabilityResponse,
  type Booking,
  type CalendarResponse,
  type Room,
} from "@/lib/api";

type UserView = "explore" | "my-bookings" | "calendar" | "profile";
type Theme = "light" | "dark";

export interface UserPortalProps {
  user: AuthUser;
  appVersion?: string;
  initialRooms?: Room[];
  initialRoomId?: number;
  onGoLanding: () => void;
  onLogout: () => void;
}

interface BookingPrefill {
  roomId?: number;
  date?: string;
  startTime?: string;
  endTime?: string;
}

const START_HOURS = Array.from({ length: 13 }, (_, i) => `${String(8 + i).padStart(2, "0")}:00`);
const END_HOURS = Array.from({ length: 13 }, (_, i) => `${String(9 + i).padStart(2, "0")}:00`);
const ACCENTS = [
  { id: "#1d7347", label: "Forest" },
  { id: "#1f4fa8", label: "Ocean" },
  { id: "#0f766e", label: "Teal" },
  { id: "#b1491d", label: "Ember" },
];

const noon = () => {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  return d;
};

const isoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const monthKeyOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
const parseIso = (k: string) => new Date(`${k}T12:00:00`);
const fmtShortDateId = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" });
const fmtMonthId = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" });
const fmtDowShortId = new Intl.DateTimeFormat("id-ID", { weekday: "short" });

function minutesUntilBookingStart(booking: Booking): number {
  const start = new Date(`${booking.booking_date}T${formatTimeShort(booking.start_time)}:00`);
  return Math.floor((start.getTime() - Date.now()) / 60000);
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

const PORTAL_STYLE = `
.rk-user{
  --fy-950:color-mix(in srgb,var(--fy-a) 46%,#000);--fy-800:color-mix(in srgb,var(--fy-a) 76%,#000);
  --fy-700:var(--fy-a);--fy-600:color-mix(in oklab,var(--fy-a) 86%,#fff);
  --fy-400:color-mix(in oklab,var(--fy-a) 60%,#fff);--fy-100:color-mix(in oklab,var(--fy-a) 13%,#fff);
  --background:#e9ebe9;--muted:#f5f6f5;--card:#fdfdfc;--foreground:#131a15;
  --muted-foreground:#646d67;--border:#e3e7e4;--fy-soft:var(--fy-100);--fy-text:var(--fy-800);
  --fy-amber:#b06d0a;--fy-amber-bg:#fdf3e2;--fy-rose:#c23b3b;--fy-rose-bg:#fdeceb;
  --fy-shadow:0 1px 2px rgb(19 26 21/.04),0 8px 24px -12px rgb(19 26 21/.10);
  color:var(--foreground);background:var(--background);
}
.rk-user.rk-dark{
  --background:#0a0e0b;--muted:#111712;--card:#172019;--foreground:#e7eee9;
  --muted-foreground:#9ba69f;--border:#243029;--fy-soft:color-mix(in oklab,var(--fy-a) 24%,#172019);
  --fy-text:var(--fy-400);--fy-amber:#f0b45a;--fy-amber-bg:rgb(240 180 90/.12);
  --fy-rose:#f39191;--fy-rose-bg:rgb(243 145 145/.12);
  --fy-shadow:0 1px 2px rgb(0 0 0/.3),0 14px 30px -16px rgb(0 0 0/.7);
}
.rk-btn-primary{color:#f2f8f4;background:linear-gradient(180deg,var(--fy-700),var(--fy-950))}
.rk-btn-primary:hover{background:linear-gradient(180deg,var(--fy-600),var(--fy-800))}
`;

export default function UserPortal({
  user,
  appVersion = "dev",
  initialRooms = [],
  initialRoomId,
  onGoLanding,
  onLogout,
}: UserPortalProps) {
  const [view, setView] = useState<UserView>("explore");
  const [theme, setTheme] = useState<Theme>("light");
  const [accent, setAccent] = useState("#1d7347");
  const [query, setQuery] = useState("");

  const [rooms, setRooms] = useState<Room[]>(initialRooms);
  const [myBookings, setMyBookings] = useState<Booking[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<number>(initialRoomId ?? initialRooms[0]?.id ?? 0);
  const [selectedDate, setSelectedDate] = useState<string>(() => isoDate(noon()));
  const [availability, setAvailability] = useState<AvailabilityResponse | null>(null);

  const [month, setMonth] = useState(() => {
    const t = noon();
    return new Date(t.getFullYear(), t.getMonth(), 1, 12);
  });
  const [calendarData, setCalendarData] = useState<CalendarResponse | null>(null);

  const [bookingModal, setBookingModal] = useState<{ open: boolean; prefill: BookingPrefill }>({
    open: Boolean(initialRoomId),
    prefill: initialRoomId ? { roomId: initialRoomId, date: isoDate(noon()) } : {},
  });
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [toast, setToast] = useState<{ id: number; msg: string } | null>(null);

  const say = useCallback((msg: string) => setToast({ id: Date.now(), msg }), []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const loadData = useCallback(async () => {
    try {
      const [roomsRes, bookingsRes] = await Promise.all([api.getRooms(), api.getMyBookings()]);
      setRooms(roomsRes.data);
      setMyBookings(bookingsRes.data);
      setSelectedRoomId((prev) => {
        if (prev && roomsRes.data.some((r) => r.id === prev)) return prev;
        return roomsRes.data[0]?.id ?? 0;
      });
    } catch (err) {
      say(err instanceof ApiRequestError ? err.message : "Gagal memuat data portal user.");
    }
  }, [say]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!selectedRoomId) return;
    let active = true;
    void api
      .getAvailability(selectedRoomId, selectedDate)
      .then((res) => {
        if (active) setAvailability(res);
      })
      .catch(() => {
        if (active) setAvailability(null);
      });
    return () => {
      active = false;
    };
  }, [selectedRoomId, selectedDate, myBookings]);

  const mKey = monthKeyOf(month);
  useEffect(() => {
    let active = true;
    void api
      .getCalendar(mKey)
      .then((res) => {
        if (active) setCalendarData(res);
      })
      .catch(() => {
        if (active) setCalendarData(null);
      });
    return () => {
      active = false;
    };
  }, [mKey, myBookings]);

  const q = query.trim().toLowerCase();
  const filteredRooms = rooms.filter(
    (r) => !q || `${r.name} ${r.code} ${(r.facilities ?? []).join(" ")}`.toLowerCase().includes(q)
  );
  const filteredBookings = myBookings.filter(
    (b) => !q || `${b.booking_code} ${b.room?.name ?? ""} ${b.notes ?? ""}`.toLowerCase().includes(q)
  );

  const activeBookingsCount = myBookings.filter((b) => b.status === "confirmed").length;

  const navItems: { id: UserView; label: string; icon: LucideIcon }[] = [
    { id: "explore", label: "Cari Ruang & Slot", icon: Building2 },
    { id: "my-bookings", label: "Booking Saya", icon: DoorOpen },
    { id: "calendar", label: "Kalender Ruang", icon: CalendarDays },
    { id: "profile", label: "Profil & Akun", icon: UserRound },
  ];

  const lead = (month.getDay() + 6) % 7;
  const dim = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const calCells = Array.from(
    { length: Math.ceil((lead + dim) / 7) * 7 },
    (_, i) => new Date(month.getFullYear(), month.getMonth(), 1 - lead + i, 12)
  );

  const dark = theme === "dark";
  const rootStyle = { "--fy-a": accent } as CSSProperties;

  return (
    <MotionConfig reducedMotion="user">
      <div className={`rk-user ${dark ? "rk-dark" : ""} min-h-[100dvh] w-full`} style={rootStyle}>
        <style>{PORTAL_STYLE}</style>
        <div className="mx-auto flex min-h-[100dvh] w-full max-w-[100rem] gap-[14px] p-2.5 sm:p-[14px] lg:h-[100dvh] lg:min-h-0 lg:overflow-hidden">
          {/* Sidebar */}
          <aside className="hidden h-full w-[240px] flex-none flex-col rounded-[26px] bg-muted pb-[18px] pt-[22px] lg:flex">
            <div className="flex items-center gap-3 px-6">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--fy-soft)] text-[var(--fy-text)]">
                <Building2 className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <span className="block truncate text-[20px] font-semibold tracking-tight">RuangKita</span>
                <span className="block text-[11px] font-medium text-muted-foreground">Portal Member</span>
              </div>
            </div>

            <nav className="mt-7 px-3">
              <p className="px-4 pb-2 text-xs font-medium uppercase tracking-[0.06em] text-muted-foreground">
                Menu Member
              </p>
              <ul className="grid gap-1">
                {navItems.map((n) => {
                  const Icon = n.icon;
                  const on = n.id === view;
                  return (
                    <li key={n.id}>
                      <button
                        type="button"
                        onClick={() => setView(n.id)}
                        className={`flex w-full items-center gap-3 rounded-full px-4 py-2.5 text-left text-[15px] transition ${
                          on
                            ? "rk-btn-primary font-semibold text-white"
                            : "text-muted-foreground hover:bg-card hover:text-foreground"
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                        <span>{n.label}</span>
                        {n.id === "my-bookings" ? (
                          <span className="ml-auto rounded-full bg-black/15 px-2 py-0.5 text-[11px] font-semibold">
                            {activeBookingsCount}
                          </span>
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>

            <div className="mt-auto grid gap-2 px-4">
              <button
                type="button"
                onClick={onGoLanding}
                className="flex h-10 items-center justify-center gap-2 rounded-full border border-border bg-card text-xs font-semibold text-foreground transition hover:bg-[var(--fy-soft)]"
              >
                <Home className="h-4 w-4" />
                Halaman Beranda
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="flex h-10 items-center justify-center gap-2 rounded-full bg-[var(--fy-rose-bg)] text-xs font-semibold text-[var(--fy-rose)] transition hover:brightness-95"
              >
                <LogOut className="h-4 w-4" />
                Keluar
              </button>
              <p className="text-center font-mono text-[11px] text-muted-foreground">Build: {appVersion}</p>
            </div>
          </aside>

          {/* Main content */}
          <div className="flex min-w-0 flex-1 flex-col gap-3 lg:min-h-0">
            <header className="flex items-center gap-3 rounded-[24px] bg-muted p-3 sm:px-4">
              <div className="relative min-w-0 flex-1 sm:max-w-[380px]">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari ruang meeting atau kode booking"
                  className="h-11 w-full rounded-full bg-card pl-10 pr-4 text-sm text-foreground outline-none"
                />
              </div>

              <div className="ml-auto flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTheme(dark ? "light" : "dark")}
                  aria-label="Ubah tema"
                  className="grid h-11 w-11 place-items-center rounded-full bg-card text-foreground"
                >
                  {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setBookingModal({ open: true, prefill: { roomId: selectedRoomId || rooms[0]?.id, date: selectedDate } })
                  }
                  className="rk-btn-primary inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold"
                >
                  <Plus className="h-4 w-4" />
                  Booking Baru
                </button>
                <button
                  type="button"
                  onClick={() => setView("profile")}
                  className="hidden items-center gap-2.5 rounded-full bg-card py-1 pl-1 pr-3 text-left sm:flex"
                >
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-[#f4c9b4] text-xs font-bold text-[#131a15]">
                    {initials(user.name)}
                  </span>
                  <span className="hidden xl:block">
                    <span className="block max-w-[140px] truncate text-xs font-semibold">{user.name}</span>
                    <span className="block text-[11px] text-muted-foreground">Member</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  aria-label="Keluar"
                  className="grid h-11 w-11 place-items-center rounded-full bg-[var(--fy-rose-bg)] text-[var(--fy-rose)] lg:hidden"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            </header>

            <main className="min-w-0 flex-1 overflow-y-auto rounded-[24px] bg-muted p-4 pb-24 sm:p-6 lg:pb-6">
              {view === "explore" ? (
                <div className="grid gap-5">
                  <div>
                    <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Halo, {user.name}</h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Pilih ruang meeting, cek slot tersedia per tanggal (08.00 - 21.00), dan klik slot untuk booking.
                    </p>
                  </div>

                  {/* Rooms Grid */}
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                    {filteredRooms.map((room) => {
                      const selected = room.id === selectedRoomId;
                      return (
                        <article
                          key={room.id}
                          className={`flex flex-col rounded-[20px] bg-card p-5 shadow-[var(--fy-shadow)] transition ${
                            selected ? "ring-2 ring-[var(--fy-700)]" : ""
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="font-mono text-xs font-semibold text-[var(--fy-text)]">{room.code}</span>
                              <h2 className="mt-0.5 text-lg font-semibold">{room.name}</h2>
                            </div>
                            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs font-medium">
                              <Users className="h-3.5 w-3.5" />
                              {room.capacity} org
                            </span>
                          </div>
                          <p className="mt-3 text-lg font-bold text-[var(--fy-text)]">
                            {formatRupiah(room.hourly_rate)}
                            <span className="text-xs font-normal text-muted-foreground"> / jam</span>
                          </p>
                          <ul className="mt-3 flex flex-wrap gap-1.5">
                            {(room.facilities ?? []).map((f) => (
                              <li key={f} className="rounded-lg border border-border bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                                {f}
                              </li>
                            ))}
                          </ul>
                          <div className="mt-auto flex gap-2 pt-4">
                            <button
                              type="button"
                              onClick={() => setSelectedRoomId(room.id)}
                              className="flex-1 rounded-full border border-border bg-muted py-2 text-xs font-semibold transition hover:bg-[var(--fy-soft)]"
                            >
                              {selected ? "Slot Dipilih" : "Lihat Slot"}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setBookingModal({
                                  open: true,
                                  prefill: { roomId: room.id, date: selectedDate },
                                })
                              }
                              className="rk-btn-primary flex-1 rounded-full py-2 text-xs font-semibold"
                            >
                              Booking
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>

                  {/* Availability Panel */}
                  <section className="rounded-[20px] bg-card p-5 shadow-[var(--fy-shadow)]">
                    <div className="flex flex-wrap items-end justify-between gap-3">
                      <div>
                        <h2 className="text-lg font-semibold">Ketersediaan Slot Per Tanggal</h2>
                        <p className="text-xs text-muted-foreground">Klik kotak slot tersedia untuk langsung booking pada jam tersebut.</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <select
                          value={selectedRoomId}
                          onChange={(e) => setSelectedRoomId(Number(e.target.value))}
                          className="h-10 rounded-xl border border-border bg-muted px-3 text-sm"
                        >
                          {rooms.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.name} ({r.code})
                            </option>
                          ))}
                        </select>
                        <input
                          type="date"
                          value={selectedDate}
                          onChange={(e) => setSelectedDate(e.target.value)}
                          className="h-10 rounded-xl border border-border bg-muted px-3 text-sm"
                        />
                      </div>
                    </div>

                    {availability ? (
                      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
                        {availability.slots.map((slot) => (
                          <button
                            key={slot.start_time}
                            type="button"
                            disabled={!slot.available}
                            onClick={() =>
                              setBookingModal({
                                open: true,
                                prefill: {
                                  roomId: availability.room.id,
                                  date: availability.date,
                                  startTime: slot.start_time,
                                  endTime: slot.end_time,
                                },
                              })
                            }
                            className={`flex flex-col items-start rounded-2xl p-3 text-left transition ${
                              slot.available
                                ? "bg-[var(--fy-soft)] text-foreground hover:-translate-y-0.5"
                                : "cursor-not-allowed bg-muted text-muted-foreground opacity-60"
                            }`}
                          >
                            <span className="text-xs font-semibold">
                              {slot.start_time} - {slot.end_time}
                            </span>
                            <span className={`mt-1 text-[11px] font-medium ${slot.available ? "text-[var(--fy-text)]" : "text-[var(--fy-rose)]"}`}>
                              {slot.available ? "Tersedia" : "Terpakai"}
                            </span>
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </section>
                </div>
              ) : view === "my-bookings" ? (
                <div className="grid gap-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h1 className="text-2xl font-semibold tracking-tight">Booking Saya</h1>
                      <p className="text-sm text-muted-foreground">Daftar pemesanan ruang milik akun {user.email}.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setBookingModal({ open: true, prefill: { roomId: selectedRoomId, date: selectedDate } })
                      }
                      className="rk-btn-primary inline-flex h-10 items-center gap-2 rounded-full px-5 text-sm font-semibold"
                    >
                      <Plus className="h-4 w-4" />
                      Buat Booking
                    </button>
                  </div>

                  <div className="grid gap-3">
                    {filteredBookings.map((b) => {
                      const isConfirmed = b.status === "confirmed";
                      return (
                        <div
                          key={b.id}
                          className="flex flex-wrap items-center justify-between gap-4 rounded-[20px] bg-card p-4 shadow-[var(--fy-shadow)]"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-semibold text-[var(--fy-text)]">{b.booking_code}</span>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                  isConfirmed ? "bg-[var(--fy-soft)] text-[var(--fy-text)]" : "bg-[var(--fy-rose-bg)] text-[var(--fy-rose)]"
                                }`}
                              >
                                {isConfirmed ? "Terkonfirmasi" : "Dibatalkan"}
                              </span>
                              {b.cancellation_fee > 0 ? (
                                <span className="rounded-full bg-[var(--fy-amber-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--fy-amber)]">
                                  Denda 50%: {formatRupiah(b.cancellation_fee)}
                                </span>
                              ) : null}
                            </div>
                            <p className="mt-1.5 text-base font-semibold">
                              {b.room?.name ?? `Ruang #${b.room_id}`} · {formatRupiah(b.total_price)}
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {fmtShortDateId.format(parseIso(b.booking_date))} · {formatTimeShort(b.start_time)} -{" "}
                              {formatTimeShort(b.end_time)} ({b.duration_hours} jam) · {b.participants_count} peserta
                            </p>
                            {b.notes ? <p className="mt-1 text-xs text-muted-foreground">Catatan: {b.notes}</p> : null}
                          </div>
                          {isConfirmed ? (
                            <button
                              type="button"
                              onClick={() => setCancelTarget(b)}
                              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[var(--fy-rose-bg)] px-4 text-xs font-semibold text-[var(--fy-rose)]"
                            >
                              <XCircle className="h-4 w-4" />
                              Batalkan Booking
                            </button>
                          ) : null}
                        </div>
                      );
                    })}
                    {filteredBookings.length === 0 ? (
                      <div className="rounded-[20px] bg-card p-8 text-center text-sm text-muted-foreground shadow-[var(--fy-shadow)]">
                        Anda belum memiliki booking. Klik "Buat Booking" atau pilih slot dari halaman Cari Ruang.
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : view === "calendar" ? (
                <div className="grid gap-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h1 className="text-2xl font-semibold tracking-tight">Kalender Pemakaian Ruang</h1>
                      <p className="text-sm text-muted-foreground">Jadwal aktif ruang coworking pada bulan berjalan.</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1, 12))}
                        className="grid h-10 w-10 place-items-center rounded-full bg-card"
                      >
                        <ChevronLeft className="h-5 w-5" />
                      </button>
                      <span className="min-w-[140px] text-center text-sm font-semibold capitalize">
                        {fmtMonthId.format(month)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1, 12))}
                        className="grid h-10 w-10 place-items-center rounded-full bg-card"
                      >
                        <ChevronRight className="h-5 w-5" />
                      </button>
                    </div>
                  </div>

                  <div className="rounded-[20px] bg-card p-4 shadow-[var(--fy-shadow)]">
                    <div className="mb-2 grid grid-cols-7 gap-1.5 text-center text-xs font-semibold uppercase text-muted-foreground">
                      {Array.from({ length: 7 }, (_, i) => (
                        <span key={i}>{fmtDowShortId.format(new Date(2026, 0, 5 + i))}</span>
                      ))}
                    </div>
                    <div className="grid grid-cols-7 gap-1.5">
                      {calCells.map((d) => {
                        const k = isoDate(d);
                        const evts = calendarData?.by_date[k] ?? [];
                        const out = d.getMonth() !== month.getMonth();
                        return (
                          <button
                            key={k}
                            type="button"
                            onClick={() => {
                              setSelectedDate(k);
                              setView("explore");
                            }}
                            className={`flex min-h-[76px] flex-col items-start rounded-xl p-2 text-left transition ${
                              out ? "opacity-45 hover:bg-muted" : "bg-muted hover:bg-[var(--fy-soft)]"
                            }`}
                          >
                            <span className="text-xs font-semibold">{d.getDate()}</span>
                            <div className="mt-1 grid w-full gap-0.5">
                              {evts.slice(0, 2).map((b) => (
                                <span
                                  key={b.id}
                                  className="truncate rounded bg-[var(--fy-soft)] px-1 py-0.5 text-[10px] font-semibold text-[var(--fy-text)]"
                                >
                                  {formatTimeShort(b.start_time)} {b.room?.name ?? `#${b.room_id}`}
                                </span>
                              ))}
                              {evts.length > 2 ? (
                                <span className="text-[10px] text-muted-foreground">+{evts.length - 2} lainnya</span>
                              ) : null}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid max-w-2xl gap-4">
                  <div className="rounded-[20px] bg-card p-6 shadow-[var(--fy-shadow)]">
                    <div className="flex items-center gap-4">
                      <span className="grid h-14 w-14 place-items-center rounded-full bg-[#f4c9b4] text-lg font-bold text-[#131a15]">
                        {initials(user.name)}
                      </span>
                      <div>
                        <h1 className="text-xl font-semibold">{user.name}</h1>
                        <p className="text-sm text-muted-foreground">{user.email}</p>
                        <div className="mt-1.5 flex flex-wrap gap-2">
                          <span className="rounded-full bg-[var(--fy-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--fy-text)]">
                            Peran: {user.role === "admin" ? "Admin" : "Member / User"}
                          </span>
                          {user.has_google ? (
                            <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-foreground">
                              Terhubung Google OAuth
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="mt-6 grid gap-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Warna Aksen</p>
                      <div className="flex flex-wrap gap-2">
                        {ACCENTS.map((a) => (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() => setAccent(a.id)}
                            className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
                              accent === a.id ? "border-[var(--fy-700)] bg-[var(--fy-soft)]" : "border-border bg-muted"
                            }`}
                          >
                            <span className="h-3.5 w-3.5 rounded-full" style={{ background: a.id }} />
                            {a.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="mt-6 flex flex-wrap gap-3 border-t border-border pt-4">
                      <button
                        type="button"
                        onClick={onGoLanding}
                        className="rounded-full border border-border bg-muted px-5 py-2.5 text-sm font-semibold"
                      >
                        Kembali ke Beranda
                      </button>
                      <button
                        type="button"
                        onClick={onLogout}
                        className="rounded-full bg-[var(--fy-rose)] px-5 py-2.5 text-sm font-semibold text-white"
                      >
                        Keluar dari Akun
                      </button>
                    </div>
                  </div>

                  <div className="rounded-[20px] bg-card p-6 shadow-[var(--fy-shadow)]">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="h-5 w-5 text-[var(--fy-text)]" />
                      <h2 className="text-base font-semibold">Ringkasan Aturan Pemesanan (K10)</h2>
                    </div>
                    <ul className="mt-3 grid gap-2 text-xs text-muted-foreground">
                      <li>Jam operasional ruang: 08.00 - 21.00 WIB, durasi 1 - 8 jam.</li>
                      <li>Jumlah peserta tidak boleh melebihi kapasitas ruang.</li>
                      <li>Pembatalan kurang dari 2 jam sebelum mulai dikenai denda 50%.</li>
                    </ul>
                  </div>
                </div>
              )}
            </main>
          </div>
        </div>

        {/* Mobile bottom nav */}
        <nav className="fixed inset-x-0 bottom-3 z-40 flex justify-center px-4 lg:hidden">
          <ul className="grid w-full max-w-[380px] grid-cols-4 gap-1 rounded-full bg-card p-1.5 shadow-lg">
            {navItems.map((n) => {
              const Icon = n.icon;
              const on = n.id === view;
              return (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => setView(n.id)}
                    className={`flex h-12 w-full flex-col items-center justify-center gap-0.5 rounded-full text-[10.5px] font-semibold ${
                      on ? "rk-btn-primary text-white" : "text-muted-foreground"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span className="truncate">{n.label.split(" ")[0]}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Booking Modal */}
        <AnimatePresence>
          {bookingModal.open ? (
            <UserBookingModal
              rooms={rooms}
              user={user}
              prefill={bookingModal.prefill}
              onClose={() => setBookingModal({ open: false, prefill: {} })}
              onCreated={(msg) => {
                setBookingModal({ open: false, prefill: {} });
                say(msg);
                setView("my-bookings");
                void loadData();
              }}
            />
          ) : null}

          {cancelTarget ? (
            <UserCancelModal
              booking={cancelTarget}
              onClose={() => setCancelTarget(null)}
              onCancelled={(msg) => {
                setCancelTarget(null);
                say(msg);
                void loadData();
              }}
            />
          ) : null}
        </AnimatePresence>

        {/* Toast */}
        <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-[70] flex justify-center px-4 lg:bottom-6">
          <AnimatePresence>
            {toast ? (
              <motion.p
                key={toast.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                className="rounded-full bg-[var(--fy-950)] px-5 py-2.5 text-sm font-medium text-white shadow-lg"
              >
                {toast.msg}
              </motion.p>
            ) : null}
          </AnimatePresence>
        </div>
      </div>
    </MotionConfig>
  );
}

function UserBookingModal({
  rooms,
  user,
  prefill,
  onClose,
  onCreated,
}: {
  rooms: Room[];
  user: AuthUser;
  prefill: BookingPrefill;
  onClose: () => void;
  onCreated: (msg: string) => void;
}) {
  const [roomId, setRoomId] = useState<number>(prefill.roomId ?? rooms[0]?.id ?? 0);
  const [bookerName, setBookerName] = useState(user.name);
  const [bookingDate, setBookingDate] = useState(prefill.date ?? isoDate(noon()));
  const [startTime, setStartTime] = useState(prefill.startTime ?? "09:00");
  const [endTime, setEndTime] = useState(prefill.endTime ?? "11:00");
  const [participantsCount, setParticipantsCount] = useState("4");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedRoom = useMemo(() => rooms.find((r) => r.id === roomId), [rooms, roomId]);
  const durationHours = Number(endTime.split(":")[0]) - Number(startTime.split(":")[0]);
  const estimatedPrice = selectedRoom && durationHours > 0 ? selectedRoom.hourly_rate * durationHours : 0;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await api.createMyBooking({
        room_id: roomId,
        booker_name: bookerName.trim() || user.name,
        booking_date: bookingDate,
        start_time: startTime,
        end_time: endTime,
        participants_count: Number(participantsCount),
        notes: notes.trim() || undefined,
      });
      onCreated(res.message);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Gagal membuat booking.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.div className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <button type="button" tabIndex={-1} aria-label="Tutup dialog" onClick={onClose} className="fixed inset-0 bg-black/45 backdrop-blur-sm" />
      <div className="relative z-10 w-full max-w-[460px] rounded-[22px] bg-card p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold">Booking Ruang Baru</h2>
          <button type="button" onClick={onClose} aria-label="Tutup" className="grid h-9 w-9 place-items-center rounded-full hover:bg-muted">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="grid gap-3.5">
          {error ? (
            <div className="flex items-start gap-2 rounded-xl bg-[var(--fy-rose-bg)] p-3 text-xs text-[var(--fy-rose)]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}

          <label className="grid gap-1 text-xs font-medium text-muted-foreground">
            Ruang Meeting
            <select value={roomId} onChange={(e) => setRoomId(Number(e.target.value))} className="h-11 rounded-xl border border-border bg-muted px-3 text-sm text-foreground">
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.code}) · Maks {r.capacity} org · {formatRupiah(r.hourly_rate)}/jam
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1 text-xs font-medium text-muted-foreground">
            Nama Pemesan / Tim
            <input
              required
              value={bookerName}
              onChange={(e) => setBookerName(e.target.value)}
              className="h-11 rounded-xl border border-border bg-muted px-3 text-sm text-foreground"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="grid gap-1 text-xs font-medium text-muted-foreground">
              Tanggal
              <input type="date" required value={bookingDate} onChange={(e) => setBookingDate(e.target.value)} className="h-11 rounded-xl border border-border bg-muted px-3 text-sm text-foreground" />
            </label>
            <label className="grid gap-1 text-xs font-medium text-muted-foreground">
              Mulai
              <select value={startTime} onChange={(e) => setStartTime(e.target.value)} className="h-11 rounded-xl border border-border bg-muted px-3 text-sm text-foreground">
                {START_HOURS.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-xs font-medium text-muted-foreground">
              Selesai
              <select value={endTime} onChange={(e) => setEndTime(e.target.value)} className="h-11 rounded-xl border border-border bg-muted px-3 text-sm text-foreground">
                {END_HOURS.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-xs font-medium text-muted-foreground">
              Peserta {selectedRoom ? `(maks. ${selectedRoom.capacity})` : ""}
              <input type="number" min={1} required value={participantsCount} onChange={(e) => setParticipantsCount(e.target.value)} className="h-11 rounded-xl border border-border bg-muted px-3 text-sm text-foreground" />
            </label>
            <label className="grid gap-1 text-xs font-medium text-muted-foreground">
              Catatan
              <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Agenda meeting" className="h-11 rounded-xl border border-border bg-muted px-3 text-sm text-foreground" />
            </label>
          </div>

          <div className="rounded-xl bg-[var(--fy-soft)] p-3 text-xs">
            <div className="flex items-center justify-between font-semibold text-[var(--fy-text)]">
              <span>Estimasi Biaya</span>
              <span>{durationHours > 0 ? `${durationHours} jam · ${formatRupiah(estimatedPrice)}` : "Jam tidak valid"}</span>
            </div>
          </div>

          <div className="mt-1 flex justify-end gap-2">
            <button type="button" onClick={onClose} className="h-10 rounded-full border border-border px-5 text-sm font-medium">
              Batal
            </button>
            <button type="submit" disabled={submitting} className="rk-btn-primary h-10 rounded-full px-6 text-sm font-semibold disabled:opacity-60">
              {submitting ? "Memproses..." : "Konfirmasi Booking"}
            </button>
          </div>
        </form>
      </div>
    </motion.div>
  );
}

function UserCancelModal({
  booking,
  onClose,
  onCancelled,
}: {
  booking: Booking;
  onClose: () => void;
  onCancelled: (msg: string) => void;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const willIncurFee = minutesUntilBookingStart(booking) < 120;
  const estFee = Math.round(booking.total_price * 0.5);

  const handleConfirm = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await api.cancelMyBooking(booking.id);
      onCancelled(res.message);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Gagal membatalkan booking.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.div className="fixed inset-0 z-[60] grid place-items-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <button type="button" tabIndex={-1} aria-label="Tutup dialog" onClick={onClose} className="fixed inset-0 bg-black/45 backdrop-blur-sm" />
      <div className="relative z-10 w-full max-w-[420px] rounded-[22px] bg-card p-6 shadow-2xl">
        <h2 className="text-lg font-semibold">Batalkan Booking</h2>
        {error ? <p className="mt-3 rounded-xl bg-[var(--fy-rose-bg)] p-3 text-xs text-[var(--fy-rose)]">{error}</p> : null}
        <p className="mt-2 text-sm text-muted-foreground">
          {booking.room?.name ?? `Ruang #${booking.room_id}`} · {fmtShortDateId.format(parseIso(booking.booking_date))} ({formatTimeShort(booking.start_time)} - {formatTimeShort(booking.end_time)})
        </p>
        <div className={`mt-4 rounded-xl p-3 text-xs ${willIncurFee ? "bg-[var(--fy-amber-bg)] text-[var(--fy-amber)]" : "bg-[var(--fy-soft)] text-[var(--fy-text)]"}`}>
          {willIncurFee
            ? `Pembatalan kurang dari 2 jam sebelum mulai dikenai denda 50% (${formatRupiah(estFee)}).`
            : "Pembatalan minimal 2 jam sebelum mulai bebas denda dan slot akan kembali tersedia."}
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="h-10 rounded-full border border-border px-4 text-sm font-medium">
            Kembali
          </button>
          <button type="button" disabled={submitting} onClick={handleConfirm} className="h-10 rounded-full bg-[var(--fy-rose)] px-5 text-sm font-semibold text-white">
            {submitting ? "Membatalkan..." : "Ya, Batalkan"}
          </button>
        </div>
      </div>
    </motion.div>
  );
}
