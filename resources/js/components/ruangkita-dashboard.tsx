import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import {
  AnimatePresence,
  MotionConfig,
  animate,
  motion,
  useAnimate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  type Variants,
} from "motion/react";
import {
  Activity,
  AlertCircle,
  ArrowUpRight,
  Bell,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Database,
  DoorOpen,
  Ellipsis,
  Home,
  LogOut,
  Moon,
  Palette,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Trash2,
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
  type AvailabilityResponse,
  type Booking,
  type CalendarResponse,
  type DashboardResponse,
  type HealthResponse,
  type Room,
  type WeeklyDayStat,
} from "@/lib/api";

/* ------------------------------------------------------------------ types */

type View = "dashboard" | "rooms" | "bookings" | "calendar" | "settings";
type Theme = "light" | "dark";
type RoomFilter = "all" | "active" | "inactive";
type BookingFilter = "all" | "confirmed" | "cancelled" | "today";
type SetTab = "look" | "rules" | "health";

export interface RuangKitaDashboardProps {
  workspaceName?: string;
  userName?: string;
  userEmail?: string;
  appVersion?: string;
  accent?: string;
  theme?: Theme;
  initialRoomId?: number;
  onGoLanding?: () => void;
  onLogout?: () => void;
}

interface BookingPrefill {
  roomId?: number;
  date?: string;
  startTime?: string;
  endTime?: string;
}

/* ----------------------------------------------------------------- consts */

const E_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];
const E_P4: [number, number, number, number] = [0.16, 1, 0.3, 1];
const E_IN: [number, number, number, number] = [0.4, 0, 1, 1];
const E_INOUT: [number, number, number, number] = [0.65, 0, 0.35, 1];

const NAV_GROUPS: { id: string; label: string; items: { id: View; label: string; icon: LucideIcon }[] }[] = [
  {
    id: "menu",
    label: "Menu Utama",
    items: [
      { id: "dashboard", label: "Dashboard", icon: Activity },
      { id: "rooms", label: "Ruang Meeting", icon: Building2 },
      { id: "bookings", label: "Booking & Slot", icon: DoorOpen },
      { id: "calendar", label: "Kalender", icon: CalendarDays },
    ],
  },
  {
    id: "system",
    label: "Sistem",
    items: [{ id: "settings", label: "Pengaturan", icon: Settings }],
  },
];

const ALL_NAV = NAV_GROUPS.flatMap((g) => g.items);

const ACCENTS: { id: string; label: string; hex: string }[] = [
  { id: "#1d7347", label: "Forest", hex: "#1d7347" },
  { id: "#1f4fa8", label: "Ocean", hex: "#1f4fa8" },
  { id: "#0f766e", label: "Teal", hex: "#0f766e" },
  { id: "#b1491d", label: "Ember", hex: "#b1491d" },
];

const START_HOURS = Array.from({ length: 13 }, (_, i) => `${String(8 + i).padStart(2, "0")}:00`);
const END_HOURS = Array.from({ length: 13 }, (_, i) => `${String(9 + i).padStart(2, "0")}:00`);
const ROOM_COLOR_CLASSES = ["fy-k-meeting", "fy-k-team", "fy-k-review", "fy-k-social", "fy-k-deadline"];
const PICO_CLASSES = ["fy-pico-api", "fy-pico-flow", "fy-pico-dash", "fy-pico-speed", "fy-pico-qa", "fy-pico-new"];
const AVATAR_TINTS = ["#f4c9b4", "#f6c6c2", "#cdeccf", "#cfd6f7", "#f5dfb5", "#e5d3f5", "#c9ebf0"];

/* ---------------------------------------------------------------- helpers */

const noon = () => {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  return d;
};

const isoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const monthKeyOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

const parseIso = (k: string) => new Date(`${k}T12:00:00`);

const fmtMonthId = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" });
const fmtDayFullId = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const fmtDayLongId = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long" });
const fmtDowId = new Intl.DateTimeFormat("id-ID", { weekday: "long" });
const fmtDowShortId = new Intl.DateTimeFormat("id-ID", { weekday: "short" });
const fmtMonShortId = new Intl.DateTimeFormat("id-ID", { month: "short" });
const fmtShortDateId = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" });

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

function minutesUntilBookingStart(booking: Booking): number {
  const start = new Date(`${booking.booking_date}T${formatTimeShort(booking.start_time)}:00`);
  return Math.floor((start.getTime() - Date.now()) / 60000);
}

/* ----------------------------------------------------------------- styles */

const STYLE = `
.fy-root{
  --fy-950:color-mix(in srgb,var(--fy-a) 46%,#000);--fy-800:color-mix(in srgb,var(--fy-a) 76%,#000);
  --fy-700:var(--fy-a);--fy-600:color-mix(in oklab,var(--fy-a) 86%,#fff);
  --fy-400:color-mix(in oklab,var(--fy-a) 60%,#fff);--fy-100:color-mix(in oklab,var(--fy-a) 13%,#fff);
  --background:#e9ebe9;--muted:#f5f6f5;--card:#fdfdfc;--card-foreground:#131a15;--foreground:#131a15;
  --muted-foreground:#646d67;--border:#e3e7e4;--ring:var(--fy-600);
  --fy-faint:#6c756f;--fy-hatch:#8d9a92;--fy-text:var(--fy-800);--fy-mark:var(--fy-700);--fy-strong:var(--fy-950);
  --fy-line:var(--fy-950);--fy-soft:var(--fy-100);--fy-mark-bg:#cdeedb;
  --fy-amber:#b06d0a;--fy-amber-bg:#fdf3e2;--fy-rose:#c23b3b;--fy-rose-bg:#fdeceb;
  --fy-shadow:0 1px 2px rgb(19 26 21/.04),0 8px 24px -12px rgb(19 26 21/.10);
  --fy-pop:0 0 0 1px var(--border),0 24px 60px -20px rgb(19 26 21/.35);
  --fy-deep:color-mix(in srgb,var(--fy-950) 55%,#000);--fy-swirl:color-mix(in srgb,var(--fy-400) 22%,transparent);
  font-family:"Plus Jakarta Sans",ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;
  font-size:15px;line-height:1.45;color:var(--foreground);background:var(--background);
  font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased;color-scheme:light;
}
.fy-root.fy-dark{
  --background:#0a0e0b;--muted:#111712;--card:#172019;--card-foreground:#e7eee9;--foreground:#e7eee9;
  --muted-foreground:#9ba69f;--border:#243029;--fy-faint:#8d9891;--fy-hatch:#5f6d65;
  --fy-text:var(--fy-400);--fy-mark:var(--fy-400);--fy-strong:color-mix(in oklab,var(--fy-400) 38%,#eef4f0);
  --fy-line:color-mix(in oklab,var(--fy-400) 60%,transparent);--fy-soft:color-mix(in oklab,var(--fy-a) 24%,#172019);
  --fy-mark-bg:color-mix(in oklab,var(--fy-a) 45%,transparent);
  --fy-amber:#f0b45a;--fy-amber-bg:rgb(240 180 90/.12);--fy-rose:#f39191;--fy-rose-bg:rgb(243 145 145/.12);
  --fy-shadow:0 1px 2px rgb(0 0 0/.3),0 14px 30px -16px rgb(0 0 0/.7);
  --fy-pop:0 0 0 1px var(--border),0 24px 60px -20px rgb(0 0 0/.8);color-scheme:dark;
}
.fy-root *,.fy-root *::before,.fy-root *::after{box-sizing:border-box}
.fy-focus:focus-visible{outline:none;box-shadow:0 0 0 3px var(--card),0 0 0 5px var(--fy-600)}
.fy-focus-in:focus-visible{outline:none;box-shadow:inset 0 0 0 2px var(--fy-600)}
.fy-scroll{scrollbar-width:thin;scrollbar-color:color-mix(in srgb,var(--fy-hatch) 55%,transparent) transparent}
.fy-noscroll{scrollbar-width:none}.fy-noscroll::-webkit-scrollbar{display:none}
.fy-primary{color:#f2f8f4;background:linear-gradient(180deg,var(--fy-700),var(--fy-950))}
.fy-primary:hover{background:linear-gradient(180deg,var(--fy-600),var(--fy-800))}
.fy-ghost{color:var(--foreground);background:var(--card);box-shadow:inset 0 0 0 1.5px var(--fy-line)}
.fy-ghost:hover{background:var(--fy-soft)}
.fy-chip{box-shadow:inset 0 0 0 1.5px var(--fy-line)}.fy-chip:hover{background:var(--fy-soft)}
.fy-hero{color:#f1f8f3;background:linear-gradient(135deg,var(--fy-800) 0%,var(--fy-950) 100%);box-shadow:0 14px 30px -16px color-mix(in srgb,var(--fy-950) 70%,transparent)}
.fy-hero::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:radial-gradient(90% 80% at 100% 100%,color-mix(in srgb,var(--fy-400) 28%,transparent),transparent 60%)}
.fy-swirl{position:relative;isolation:isolate;overflow:hidden;color:#eef6f1;background:var(--fy-deep)}
.fy-swirl::before{content:"";position:absolute;inset:-40%;z-index:-1;background:
  repeating-radial-gradient(circle at 78% 70%,transparent 0 14px,var(--fy-swirl) 15px 16px),
  radial-gradient(70% 60% at 85% 85%,var(--fy-700),transparent 70%),
  radial-gradient(60% 50% at 10% 0%,var(--fy-950),transparent 70%)}
.fy-hatch{background:repeating-linear-gradient(-45deg,var(--fy-hatch) 0 2.4px,transparent 2.4px 8px);box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--fy-hatch) 35%,transparent)}
.fy-sw-hatch{background:repeating-linear-gradient(-45deg,var(--fy-hatch) 0 2px,transparent 2px 5px);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--fy-hatch) 40%,transparent)}
.fy-stem::after{content:"";position:absolute;left:50%;top:100%;width:1px;height:10px;transform:translateX(-50%);background:var(--fy-hatch)}
.fy-grid{display:grid;gap:12px;grid-template-columns:repeat(2,minmax(0,1fr));
  grid-template-areas:"s1 s2" "s3 s4" "an an" "re re" "pr pr" "tm tm" "pg pg" "tr tr"}
.fy-side{display:contents}
@media (min-width:768px){.fy-grid{gap:16px;grid-template-areas:"s1 s2" "s3 s4" "an an" "re pr" "tm tm" "pg tr"}}
@media (min-width:1280px){
  .fy-grid{grid-template-columns:repeat(12,minmax(0,1fr));grid-template-areas:
    "s1 s1 s1 s2 s2 s2 s3 s3 s3 s4 s4 s4" "an an an an an an re re re sd sd sd" "tm tm tm tm tm pg pg pg pg sd sd sd"}
  .fy-grid{flex:1}
  .fy-side{display:flex;flex-direction:column;gap:16px;grid-area:sd;min-width:0}
  .fy-side>.fy-grow{flex:1}
}
.fy-cal{display:grid;gap:12px;grid-template-columns:minmax(0,1fr);grid-template-areas:"month" "agenda" "next"}
@media (min-width:768px){.fy-cal{gap:16px;grid-template-columns:repeat(2,minmax(0,1fr));grid-template-areas:"month month" "agenda next"}}
@media (min-width:1280px){.fy-cal{grid-template-columns:minmax(0,2fr) minmax(300px,1fr);grid-template-rows:auto 1fr;grid-template-areas:"month agenda" "month next";flex:1}}
.fy-pico{position:relative;flex:none;width:28px;height:28px;border-radius:8px}
.fy-pico-api{border-radius:4px;background:repeating-linear-gradient(-60deg,transparent 0 4px,#3b5bdb 4px 7px,transparent 7px 9px)}
.fy-pico-flow{border-radius:50%;background:conic-gradient(#1f9e8f 0 33%,#0b5f6b 0 66%,#6bd1c2 0)}
.fy-pico-dash{background:linear-gradient(#f08c3c,#f08c3c) 50% 0/6px 11px no-repeat,linear-gradient(#4ab6e8,#4ab6e8) 50% 100%/6px 11px no-repeat,linear-gradient(#e64980,#e64980) 0 50%/11px 6px no-repeat,linear-gradient(#40c057,#40c057) 100% 50%/11px 6px no-repeat}
.fy-pico-speed{border-radius:50%;background:conic-gradient(from 200deg,#f59f00 0 50%,#fd7e14 0 75%,transparent 0)}
.fy-pico-qa{background:radial-gradient(circle at 50% 30%,#e8590c 0 6px,transparent 6.5px),radial-gradient(circle at 28% 70%,#6741d9 0 6px,transparent 6.5px),radial-gradient(circle at 72% 70%,#364fc7 0 6px,transparent 6.5px)}
.fy-pico-new{border-radius:50%;background:radial-gradient(circle,var(--fy-400) 0 5px,transparent 5.5px),var(--fy-soft)}
.fy-k-meeting{--c:var(--fy-600)}.fy-k-team{--c:#3b5bdb}.fy-k-review{--c:#b06d0a}.fy-k-deadline{--c:#c23b3b}.fy-k-social{--c:#7a4bc9}
.fy-dark .fy-k-meeting{--c:var(--fy-400)}.fy-dark .fy-k-team{--c:#9db3ff}.fy-dark .fy-k-review{--c:#f0b45a}.fy-dark .fy-k-deadline{--c:#f39191}.fy-dark .fy-k-social{--c:#c7a9ff}
.fy-evt{color:var(--c);background:color-mix(in srgb,var(--c) 13%,transparent)}
.fy-agenda{box-shadow:inset 4px 0 0 var(--c)}
.fy-set{display:grid;gap:12px;grid-template-columns:minmax(0,1fr);align-items:start}
@media (min-width:768px){.fy-set{gap:16px;grid-template-columns:220px minmax(0,1fr)}}
@media (min-width:1280px){.fy-set{grid-template-columns:260px minmax(0,1fr);max-width:1080px}}
.fy-root input[type=date]::-webkit-calendar-picker-indicator{opacity:.6;cursor:pointer}
@media (prefers-reduced-motion:reduce){.fy-root *,.fy-root *::before,.fy-root *::after{transition-duration:.01ms!important;animation:none!important}}
`;

/* ---------------------------------------------------------------- variants */

const viewV: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06, delayChildren: 0.08 } },
  exit: { opacity: 0, y: 12, transition: { duration: 0.2, ease: E_IN } },
};
const cardV: Variants = {
  hidden: { opacity: 0, y: 28, scale: 0.988 },
  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.7, ease: E_OUT } },
};
const fileV: Variants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: E_OUT } },
};

/* ------------------------------------------------------------------ atoms */

function Logo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} fill="none" stroke="currentColor" strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3.5" y="3.5" width="25" height="25" rx="8.5" />
      <path d="M10.5 22V10h6.2c2.5 0 4.3 1.4 4.3 3.7 0 2.2-1.7 3.6-4.1 3.7L21.5 22" />
      <path d="M10.5 17.4h6.4" />
    </svg>
  );
}

function Avatar({ name, tint, size = 42 }: { name: string; tint: string; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="grid flex-none place-items-center rounded-full font-semibold tracking-[0.02em] text-[rgb(19_26_21/0.8)]"
      style={{ width: size, height: size, background: tint, fontSize: Math.round(size * 0.31) }}
    >
      {initials(name)}
    </span>
  );
}

function Magnetic({ children, className = "", onClick, label }: { children: ReactNode; className?: string; onClick: () => void; label?: string }) {
  const reduce = useReducedMotion();
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const x = useSpring(mx, { stiffness: 260, damping: 26, mass: 0.6 });
  const y = useSpring(my, { stiffness: 260, damping: 26, mass: 0.6 });
  return (
    <motion.button
      type="button"
      aria-label={label}
      onClick={onClick}
      style={{ x, y }}
      onPointerMove={(e) => {
        if (reduce || e.pointerType !== "mouse") return;
        const r = e.currentTarget.getBoundingClientRect();
        mx.set((e.clientX - r.left - r.width / 2) * 0.2);
        my.set((e.clientY - r.top - r.height / 2) * 0.25);
      }}
      onPointerLeave={() => {
        mx.set(0);
        my.set(0);
      }}
      className={`fy-focus inline-flex h-12 items-center justify-center gap-2.5 whitespace-nowrap rounded-full px-6 text-[15px] font-medium transition-[background-color,box-shadow,color] duration-200 ${className}`}
    >
      {children}
    </motion.button>
  );
}

function RiseTitle({ text, id }: { text: string; id: string }) {
  return (
    <motion.h1
      id={id}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, ease: E_P4 }}
      className="text-[28px] font-semibold leading-[1.12] tracking-[-0.035em] sm:text-[34px] xl:text-[38px]"
    >
      {text}
    </motion.h1>
  );
}

function ViewHead({ title, sub, id, children }: { title: string; sub: string; id: string; children?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 px-1 sm:mb-6 sm:px-0">
      <div>
        <RiseTitle text={title} id={id} />
        <motion.p variants={fileV} className="mt-1.5 text-muted-foreground">
          {sub}
        </motion.p>
      </div>
      {children ? (
        <motion.div variants={fileV} className="flex w-full flex-wrap gap-3 sm:w-auto [&>*]:flex-1 sm:[&>*]:flex-none">
          {children}
        </motion.div>
      ) : null}
    </div>
  );
}

function useCountUp(to: number, { duration = 1.0, delay = 0.2 }: { duration?: number; delay?: number } = {}) {
  const reduce = useReducedMotion();
  const [v, setV] = useState(reduce ? to : 0);
  const cur = useRef(reduce ? to : 0);
  const first = useRef(true);
  useEffect(() => {
    if (reduce) {
      cur.current = to;
      setV(to);
      return;
    }
    const c = animate(cur.current, to, {
      duration,
      delay: first.current ? delay : 0,
      ease: E_OUT,
      onUpdate: (x) => {
        cur.current = x;
        setV(x);
      },
    });
    first.current = false;
    return () => c.stop();
  }, [to, reduce, duration, delay]);
  return v;
}

function CountUp({ value, suffix = "" }: { value: number; suffix?: string }) {
  const v = useCountUp(value);
  return (
    <>
      {Math.round(v)}
      {suffix}
    </>
  );
}

function Card({
  children,
  className = "",
  area,
  label,
  lift,
  as = "section",
}: {
  children: ReactNode;
  className?: string;
  area?: string;
  label?: string;
  lift?: boolean;
  as?: "section" | "article";
}) {
  const Comp = as === "article" ? motion.article : motion.section;
  return (
    <Comp
      variants={cardV}
      aria-label={label}
      whileHover={lift ? { y: -4, transition: { duration: 0.4, ease: E_OUT } } : undefined}
      style={area ? { gridArea: area } : undefined}
      className={`relative min-w-0 rounded-[20px] bg-card p-[18px] shadow-[var(--fy-shadow)] sm:p-5 ${className}`}
    >
      {children}
    </Comp>
  );
}

function CardTitle({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <h2 id={id} className="text-[18px] font-medium tracking-[-0.02em]">
      {children}
    </h2>
  );
}

function Chip({ children, onClick, icon: Icon }: { children: ReactNode; onClick: () => void; icon: LucideIcon }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="fy-chip fy-focus inline-flex h-9 flex-none items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-sm font-medium transition-colors"
    >
      <Icon className="h-[15px] w-[15px]" strokeWidth={2} />
      {children}
    </button>
  );
}

function Seg<T extends string>({
  options,
  value,
  onChange,
  label,
  id,
}: {
  options: { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  id: string;
}) {
  return (
    <div role="group" aria-label={label} className="fy-noscroll relative inline-flex max-w-full gap-0.5 overflow-x-auto rounded-full bg-card p-[5px] shadow-[var(--fy-shadow)]">
      {options.map((o) => {
        const on = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.id)}
            className={`fy-focus-in relative h-10 flex-none whitespace-nowrap rounded-full px-[18px] text-sm font-medium transition-colors duration-200 ${on ? "text-[#f2f8f4]" : "text-muted-foreground hover:text-foreground"}`}
          >
            {on ? <motion.span layoutId={`${id}-pill`} className="fy-primary absolute inset-0 rounded-full" transition={{ type: "spring", bounce: 0, duration: 0.45 }} /> : null}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ----------------------------------------------------------- dashboard view */

function StatCard({
  title,
  value,
  displayText,
  note,
  hero,
  area,
  onOpen,
}: {
  title: string;
  value?: number;
  displayText?: string;
  note: string;
  hero?: boolean;
  area: string;
  onOpen: () => void;
}) {
  return (
    <Card as="article" area={area} lift className={`flex min-h-[150px] flex-col xl:min-h-[164px] ${hero ? "fy-hero" : ""}`}>
      <div className="flex items-start justify-between gap-2.5">
        <h2 className="text-[14.5px] font-medium tracking-[-0.015em] sm:text-[16px]">{title}</h2>
        <button
          type="button"
          onClick={onOpen}
          aria-label={`Buka detail ${title}`}
          className={`fy-focus grid h-[30px] w-[30px] flex-none place-items-center rounded-full transition-[transform,background-color,color] duration-300 [transition-timing-function:cubic-bezier(.22,1,.36,1)] hover:rotate-45 sm:h-[38px] sm:w-[38px] ${
            hero ? "bg-[#f1f8f3] text-[var(--fy-950)] hover:bg-[var(--fy-400)]" : "shadow-[inset_0_0_0_1.5px_currentColor] hover:bg-foreground hover:text-card"
          }`}
        >
          <ArrowUpRight className="h-4 w-4 sm:h-5 sm:w-5" />
        </button>
      </div>
      <p className={`mb-2 mt-auto pt-3 font-semibold leading-none tracking-[-0.04em] ${displayText ? "text-[26px] sm:text-[32px]" : "text-[40px] sm:text-[48px]"}`}>
        {displayText ?? <CountUp value={value ?? 0} />}
      </p>
      <p className={`text-[12px] sm:text-[13px] ${hero ? "text-[#b9e6cb]" : "text-muted-foreground"}`}>{note}</p>
    </Card>
  );
}

function WeeklyBarsCard({ days }: { days: WeeklyDayStat[] }) {
  const cardRef = useRef<HTMLElement | null>(null);
  const barRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const tipRef = useRef<HTMLDivElement | null>(null);
  const defaultIdx = Math.max(
    0,
    days.findIndex((d) => d.is_today)
  );
  const [sel, setSel] = useState(defaultIdx);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [ready, setReady] = useState(false);
  const id = useId();

  useEffect(() => {
    const idx = days.findIndex((d) => d.is_today);
    if (idx >= 0) setSel(idx);
  }, [days]);

  useLayoutEffect(() => {
    const place = () => {
      const c = cardRef.current;
      const b = barRefs.current[sel];
      const t = tipRef.current;
      if (!c || !b || !t) return;
      const cr = c.getBoundingClientRect();
      const br = b.getBoundingClientRect();
      setPos({
        x: Math.max(8, Math.min(cr.width - t.offsetWidth - 8, br.left + br.width / 2 - cr.left - t.offsetWidth / 2)),
        y: br.top - cr.top - t.offsetHeight - 12,
      });
    };
    place();
    const c = cardRef.current;
    if (!c) return;
    const ro = new ResizeObserver(place);
    ro.observe(c);
    return () => ro.disconnect();
  }, [sel, ready, days]);

  useEffect(() => {
    const t = window.setTimeout(() => setReady(true), 500);
    return () => window.clearTimeout(t);
  }, []);

  const current = days[sel];

  return (
    <motion.section
      ref={(el: HTMLElement | null) => {
        cardRef.current = el;
      }}
      variants={cardV}
      style={{ gridArea: "an" }}
      aria-labelledby={`${id}-h`}
      className="relative flex min-w-0 flex-col rounded-[20px] bg-card p-[18px] shadow-[var(--fy-shadow)] sm:p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <CardTitle id={`${id}-h`}>Analitik Pemakaian Mingguan</CardTitle>
        <span className="text-xs text-muted-foreground">Okupansi jam per hari</span>
      </div>
      <ol className="mt-8 grid min-h-[170px] flex-1 grid-cols-7 gap-2 sm:gap-3 xl:min-h-[155px]">
        {days.map((bar, i) => {
          const visualHeight = Math.max(22, bar.occupancy_pct);
          const barClass =
            bar.booked_hours === 0
              ? "fy-hatch"
              : bar.is_today
                ? "bg-[var(--fy-strong)]"
                : bar.occupancy_pct >= 50
                  ? "bg-[var(--fy-700)]"
                  : "bg-[var(--fy-400)]";
          return (
            <li key={bar.date} className="grid min-w-0 grid-rows-[1fr_auto] gap-2.5">
              <button
                ref={(el) => {
                  barRefs.current[i] = el;
                }}
                type="button"
                aria-label={`${bar.full}: ${bar.booked_hours} jam (${bar.occupancy_pct}%)`}
                aria-pressed={sel === i}
                onPointerEnter={() => setSel(i)}
                onFocus={() => setSel(i)}
                onClick={() => setSel(i)}
                style={{ height: `${visualHeight}%` }}
                className="fy-focus relative min-h-10 w-full self-end overflow-hidden rounded-full [-webkit-tap-highlight-color:transparent]"
              >
                <motion.span
                  initial={{ y: "101%" }}
                  animate={{ y: "0%" }}
                  transition={{ duration: 0.85, ease: E_P4, delay: 0.25 + i * 0.06 }}
                  className={`absolute inset-0 rounded-[inherit] transition-[filter] hover:brightness-110 ${barClass}`}
                />
              </button>
              <span aria-hidden="true" className={`text-center text-xs sm:text-sm ${sel === i ? "font-semibold text-foreground" : "text-[var(--fy-faint)]"}`}>
                {bar.short}
              </span>
            </li>
          );
        })}
      </ol>
      {current ? (
        <motion.div
          ref={tipRef}
          aria-hidden="true"
          initial={{ opacity: 0, scale: 0.85 }}
          animate={{ x: pos.x, y: pos.y, opacity: ready ? 1 : 0, scale: ready ? 1 : 0.85 }}
          transition={{ x: { duration: 0.35, ease: E_OUT }, y: { duration: 0.35, ease: E_OUT }, opacity: { duration: 0.25 } }}
          className="fy-stem pointer-events-none absolute left-0 top-0 z-[2] whitespace-nowrap rounded-[7px] bg-card px-2.5 py-[3px] text-[11px] font-semibold shadow-[0_0_0_1px_var(--border),0_6px_16px_-8px_rgb(19_26_21/0.35)]"
        >
          {current.full}: {current.booked_hours} jam ({current.occupancy_pct}%)
        </motion.div>
      ) : null}
    </motion.section>
  );
}

function StatusGauge({ confirmed, cancelled }: { confirmed: number; cancelled: number }) {
  const raw = useId();
  const pid = `fy-hatch-${raw.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const total = confirmed + cancelled;
  const confirmedShare = total > 0 ? (confirmed / total) * 100 : 100;
  const cancelledShare = total > 0 ? (cancelled / total) * 100 : 0;
  const pct = useCountUp(Math.round(confirmedShare), { duration: 1.1, delay: 0.25 });
  const D = "M32 120a98 98 0 0 1 196 0";

  return (
    <div className="relative mx-auto mt-3 grid w-full max-w-[275px] flex-1 place-items-end">
      <svg viewBox="0 0 260 142" className="h-auto w-full overflow-visible" aria-hidden="true">
        <defs>
          <pattern id={pid} patternUnits="userSpaceOnUse" width="8" height="8">
            <rect width="8" height="8" style={{ fill: "var(--card)" }} />
            <path d="M-2 2l4-4M0 8l8-8M6 10l4-4" style={{ stroke: "var(--fy-hatch)", strokeWidth: 2 }} />
          </pattern>
        </defs>
        <path d={D} pathLength={100} fill="none" strokeWidth={42} strokeLinecap="round" style={{ stroke: "var(--muted)" }} />
        <motion.path
          d={D}
          pathLength={100}
          fill="none"
          strokeWidth={42}
          strokeLinecap="round"
          style={{ stroke: `url(#${pid})` }}
          initial={{ strokeDasharray: "0 100", strokeDashoffset: 0, opacity: 0 }}
          animate={{ strokeDasharray: `${cancelledShare} 100`, strokeDashoffset: -confirmedShare, opacity: cancelledShare < 0.5 ? 0 : 1 }}
          transition={{ duration: 1.1, ease: E_INOUT, delay: 0.35 }}
        />
        <motion.path
          d={D}
          pathLength={100}
          fill="none"
          strokeWidth={42}
          strokeLinecap="round"
          style={{ stroke: "var(--fy-700)" }}
          initial={{ strokeDasharray: "0 100", strokeDashoffset: 0, opacity: 0 }}
          animate={{ strokeDasharray: `${confirmedShare} 100`, strokeDashoffset: 0, opacity: confirmedShare < 0.5 ? 0 : 1 }}
          transition={{ duration: 1.1, ease: E_INOUT, delay: 0.25 }}
        />
      </svg>
      <p className="absolute inset-x-0 bottom-0 grid justify-items-center">
        <span className="text-[42px] font-semibold leading-none tracking-[-0.05em] xl:text-[46px]">{Math.round(pct)}%</span>
        <span className="mt-1 text-[13px] text-muted-foreground">Booking Terkonfirmasi</span>
      </p>
    </div>
  );
}

function DashboardView({
  q,
  dashboard,
  health,
  healthLoading,
  onRefreshHealth,
  onNewRoom,
  onNewBooking,
  onOpenRoomSlots,
  onGo,
}: {
  q: string;
  dashboard: DashboardResponse | null;
  health: HealthResponse | null;
  healthLoading: boolean;
  onRefreshHealth: () => void;
  onNewRoom: () => void;
  onNewBooking: (prefill?: BookingPrefill) => void;
  onOpenRoomSlots: (roomId: number) => void;
  onGo: (v: View) => void;
}) {
  const stats = dashboard?.stats;
  const rooms = (dashboard?.rooms ?? []).filter((r) => !q || `${r.name} ${r.code}`.toLowerCase().includes(q));
  const recentBookings = (dashboard?.recent_bookings ?? []).filter(
    (b) => !q || `${b.booking_code} ${b.booker_name} ${b.room?.name ?? ""}`.toLowerCase().includes(q)
  );
  const next = dashboard?.next_booking;

  return (
    <>
      <ViewHead title="Dashboard RuangKita" sub="Pantau ketersediaan ruang meeting, jadwal booking, dan kesehatan sistem." id="fy-h-dashboard">
        <Magnetic className="fy-primary" onClick={() => onNewBooking()}>
          <Plus className="h-5 w-5" />
          Booking Ruang
        </Magnetic>
        <Magnetic className="fy-ghost" onClick={onNewRoom}>
          <Building2 className="h-5 w-5" />
          Tambah Ruang
        </Magnetic>
      </ViewHead>

      <div className="fy-grid">
        <StatCard
          area="s1"
          hero
          title="Ruang Aktif"
          value={stats?.active_rooms ?? 0}
          note={`Dari total ${stats?.total_rooms ?? 0} ruang terdaftar`}
          onOpen={() => onGo("rooms")}
        />
        <StatCard
          area="s2"
          title="Booking Aktif"
          value={stats?.confirmed_bookings ?? 0}
          note={`${stats?.cancelled_bookings ?? 0} booking dibatalkan`}
          onOpen={() => onGo("bookings")}
        />
        <StatCard
          area="s3"
          title="Jadwal Hari Ini"
          value={stats?.today_bookings ?? 0}
          note="Jam operasional 08.00 - 21.00"
          onOpen={() => onGo("calendar")}
        />
        <StatCard
          area="s4"
          title="Total Pendapatan"
          displayText={formatRupiah(stats?.total_revenue ?? 0)}
          note={stats?.cancellation_fees ? `Termasuk denda ${formatRupiah(stats.cancellation_fees)}` : "Booking terkonfirmasi & denda"}
          onOpen={() => onGo("bookings")}
        />

        <WeeklyBarsCard days={dashboard?.weekly_analytics ?? []} />

        <Card area="re" className="flex flex-col" label="Jadwal terdekat">
          <CardTitle>Jadwal Terdekat</CardTitle>
          {next ? (
            <>
              <p className="mt-4 text-[20px] font-semibold leading-[1.2] tracking-[-0.025em] text-[var(--fy-text)]">
                {next.room?.name ?? `Ruang #${next.room_id}`}
              </p>
              <p className="mt-1.5 text-sm font-medium text-foreground">{next.booker_name}</p>
              <p className="mt-1 text-[13.5px] text-muted-foreground">
                {fmtShortDateId.format(parseIso(next.booking_date))} · {formatTimeShort(next.start_time)} - {formatTimeShort(next.end_time)}
              </p>
              <p className="mb-5 mt-1 text-xs text-[var(--fy-faint)]">
                {next.participants_count} peserta · Kode {next.booking_code}
              </p>
              <button
                type="button"
                onClick={() => onGo("calendar")}
                className="fy-primary fy-focus mt-auto inline-flex h-11 w-full items-center justify-center gap-2 rounded-full text-[14.5px] font-medium"
              >
                <CalendarDays className="h-4 w-4" />
                Lihat Kalender
              </button>
            </>
          ) : (
            <>
              <p className="mt-5 text-[15px] text-muted-foreground">Belum ada jadwal booking mendatang.</p>
              <button
                type="button"
                onClick={() => onNewBooking()}
                className="fy-primary fy-focus mt-auto inline-flex h-11 w-full items-center justify-center gap-2 rounded-full text-[14.5px] font-medium"
              >
                <Plus className="h-4 w-4" />
                Buat Booking Pertama
              </button>
            </>
          )}
        </Card>

        <div className="fy-side">
          <Card area="pr" className="fy-grow flex flex-col" label="Daftar ruang">
            <div className="flex items-center justify-between gap-3">
              <CardTitle>Ruang Meeting</CardTitle>
              <Chip icon={Plus} onClick={onNewRoom}>
                Baru
              </Chip>
            </div>
            <ul className="fy-scroll mt-4 grid max-h-[244px] gap-3 overflow-y-auto overscroll-contain pr-1">
              {rooms.map((r, i) => (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => onOpenRoomSlots(r.id)}
                    className="fy-focus flex w-full items-center gap-3 rounded-xl p-1.5 text-left transition-colors hover:bg-muted"
                  >
                    <span aria-hidden="true" className={`fy-pico ${PICO_CLASSES[i % PICO_CLASSES.length]}`} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14.5px] font-medium leading-[1.3]">{r.name}</span>
                      <span className="block text-xs text-[var(--fy-faint)]">
                        {r.capacity} org · {formatRupiah(r.hourly_rate)}/jam
                      </span>
                    </span>
                    <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-[11px] font-semibold text-muted-foreground">{r.code}</span>
                  </button>
                </li>
              ))}
              {rooms.length === 0 ? <li className="text-[13.5px] text-[var(--fy-faint)]">Tidak ada ruang yang cocok.</li> : null}
            </ul>
          </Card>

          <motion.section variants={cardV} style={{ gridArea: "tr" }} aria-label="Status sistem" className="fy-swirl flex min-h-[200px] flex-col rounded-[20px] p-[18px] shadow-[var(--fy-shadow)] sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[17px] font-medium tracking-[-0.02em]">Status Sistem (/health)</h2>
              <button
                type="button"
                onClick={onRefreshHealth}
                aria-label="Muat ulang status health"
                className="grid h-8 w-8 place-items-center rounded-full bg-white/15 text-[#eef6f1] transition-colors hover:bg-white/25"
              >
                <RefreshCw className={`h-4 w-4 ${healthLoading ? "animate-spin" : ""}`} />
              </button>
            </div>
            <div className="mt-4 grid gap-2">
              <div className="flex items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-full ${health?.status === "ok" ? "bg-[#5eead4]" : "bg-[#f87171]"}`} />
                <span className="text-[24px] font-semibold leading-none tracking-[-0.03em]">
                  {health?.status === "ok" ? "200 OK" : healthLoading ? "Memeriksa..." : "Gangguan"}
                </span>
              </div>
              <p className="text-xs text-[#b9d4c3]">
                Database: <b className="font-semibold text-white">{health?.database ?? "-"}</b>
              </p>
              <p className="text-xs text-[#b9d4c3]">
                Versi Image: <b className="font-mono font-semibold text-white">{health?.version ?? dashboard?.app_version ?? "dev"}</b>
              </p>
            </div>
            <a
              href="/health"
              target="_blank"
              rel="noreferrer"
              className="mt-auto inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-white/15 text-[13px] font-semibold text-[#eef6f1] transition-colors hover:bg-white/25"
            >
              Buka Endpoint /health
              <ArrowUpRight className="h-4 w-4" />
            </a>
          </motion.section>
        </div>

        <Card area="tm" label="Booking terbaru">
          <div className="flex items-center justify-between gap-3">
            <CardTitle>Booking Terbaru</CardTitle>
            <Chip icon={Plus} onClick={() => onNewBooking()}>
              Booking
            </Chip>
          </div>
          <ul className="mt-4 grid gap-3">
            {recentBookings.map((b, i) => (
              <li key={b.id} className="flex items-center gap-3">
                <Avatar name={b.booker_name} tint={AVATAR_TINTS[i % AVATAR_TINTS.length]} size={40} />
                <span className="grid min-w-0 flex-1">
                  <span className="truncate text-[14.5px] font-medium">
                    {b.booker_name} · <span className="text-[var(--fy-text)]">{b.room?.name ?? `Ruang #${b.room_id}`}</span>
                  </span>
                  <span className="truncate text-[12.5px] text-[var(--fy-faint)]">
                    {fmtShortDateId.format(parseIso(b.booking_date))} ({formatTimeShort(b.start_time)} - {formatTimeShort(b.end_time)}) · {formatRupiah(b.total_price)}
                  </span>
                </span>
                <span
                  className={`flex-none rounded-md px-2 py-0.5 text-[11px] font-medium shadow-[inset_0_0_0_1px_currentColor] ${
                    b.status === "confirmed" ? "bg-[var(--fy-soft)] text-[var(--fy-text)]" : "bg-[var(--fy-rose-bg)] text-[var(--fy-rose)]"
                  }`}
                >
                  {b.status === "confirmed" ? "Aktif" : b.cancellation_fee > 0 ? "Batal (Denda 50%)" : "Dibatalkan"}
                </span>
              </li>
            ))}
            {recentBookings.length === 0 ? <li className="text-[13.5px] text-[var(--fy-faint)]">Belum ada data booking.</li> : null}
          </ul>
        </Card>

        <Card area="pg" className="flex flex-col" label="Rasio status booking">
          <CardTitle>Rasio Booking</CardTitle>
          <StatusGauge confirmed={stats?.confirmed_bookings ?? 0} cancelled={stats?.cancelled_bookings ?? 0} />
          <ul className="mt-5 flex flex-wrap justify-center gap-x-4 gap-y-2 text-[13px] text-muted-foreground">
            <li className="inline-flex items-center gap-2">
              <span aria-hidden="true" className="h-3.5 w-3.5 rounded-full bg-[var(--fy-700)]" />
              Terkonfirmasi ({stats?.confirmed_bookings ?? 0})
            </li>
            <li className="inline-flex items-center gap-2">
              <span aria-hidden="true" className="fy-sw-hatch h-3.5 w-3.5 rounded-full" />
              Dibatalkan ({stats?.cancelled_bookings ?? 0})
            </li>
          </ul>
        </Card>
      </div>
    </>
  );
}

/* ---------------------------------------------------------------- rooms view */

function RoomsView({
  q,
  rooms,
  onCreate,
  onEdit,
  onDelete,
  onCheckAvailability,
}: {
  q: string;
  rooms: Room[];
  onCreate: () => void;
  onEdit: (room: Room) => void;
  onDelete: (room: Room) => void;
  onCheckAvailability: (roomId: number) => void;
}) {
  const [filter, setFilter] = useState<RoomFilter>("all");

  const shown = rooms.filter((r) => {
    if (filter === "active" && !r.is_active) return false;
    if (filter === "inactive" && r.is_active) return false;
    if (q) {
      const hay = `${r.code} ${r.name} ${(r.facilities ?? []).join(" ")}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <>
      <ViewHead title="Ruang Meeting" sub="Kelola kapasitas, fasilitas, tarif per jam, dan status ruang coworking." id="fy-h-rooms">
        <Magnetic className="fy-primary" onClick={onCreate}>
          <Plus className="h-5 w-5" />
          Tambah Ruang
        </Magnetic>
      </ViewHead>

      <motion.div variants={fileV} className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <Seg<RoomFilter>
          id="rk-room-filter"
          label="Filter ruang"
          value={filter}
          onChange={setFilter}
          options={[
            { id: "all", label: "Semua" },
            { id: "active", label: "Aktif" },
            { id: "inactive", label: "Nonaktif" },
          ]}
        />
        <p className="px-1 text-sm text-muted-foreground">
          <b className="font-semibold text-foreground">{shown.length}</b> ruang ditampilkan
        </p>
      </motion.div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {shown.map((room, i) => (
          <Card key={room.id} as="article" lift className="flex flex-col gap-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span aria-hidden="true" className={`fy-pico ${PICO_CLASSES[i % PICO_CLASSES.length]}`} />
                <div className="min-w-0">
                  <h2 className="truncate text-[18px] font-semibold tracking-[-0.02em]">{room.name}</h2>
                  <p className="font-mono text-xs font-semibold text-[var(--fy-text)]">{room.code}</p>
                </div>
              </div>
              <span
                className={`flex-none rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${
                  room.is_active ? "bg-[var(--fy-soft)] text-[var(--fy-text)]" : "bg-[var(--fy-rose-bg)] text-[var(--fy-rose)]"
                }`}
              >
                {room.is_active ? "Aktif" : "Nonaktif"}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-2xl bg-muted p-3">
              <div>
                <p className="text-[11.5px] uppercase tracking-[0.04em] text-[var(--fy-faint)]">Kapasitas</p>
                <p className="mt-0.5 inline-flex items-center gap-1.5 text-[15px] font-semibold">
                  <Users className="h-4 w-4 text-[var(--fy-mark)]" />
                  {room.capacity} orang
                </p>
              </div>
              <div>
                <p className="text-[11.5px] uppercase tracking-[0.04em] text-[var(--fy-faint)]">Tarif / Jam</p>
                <p className="mt-0.5 text-[15px] font-semibold text-[var(--fy-text)]">{formatRupiah(room.hourly_rate)}</p>
              </div>
            </div>

            <ul className="flex flex-wrap gap-1.5">
              {(room.facilities ?? []).map((f) => (
                <li key={f} className="rounded-lg border border-border bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
                  {f}
                </li>
              ))}
            </ul>

            <div className="mt-auto flex items-center gap-2 border-t border-border pt-3">
              <button
                type="button"
                onClick={() => onCheckAvailability(room.id)}
                className="fy-primary fy-focus inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium"
              >
                <Clock className="h-3.5 w-3.5" />
                Cek Slot
              </button>
              <button
                type="button"
                onClick={() => onEdit(room)}
                aria-label={`Edit ${room.name}`}
                className="fy-focus grid h-9 w-9 place-items-center rounded-full bg-muted text-foreground transition-colors hover:bg-[var(--fy-soft)]"
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onDelete(room)}
                aria-label={`Hapus ${room.name}`}
                className="fy-focus grid h-9 w-9 place-items-center rounded-full bg-muted text-[var(--fy-rose)] transition-colors hover:bg-[var(--fy-rose-bg)]"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </Card>
        ))}
        {shown.length === 0 ? (
          <Card className="md:col-span-2 xl:col-span-3">
            <p className="text-center text-muted-foreground">Tidak ada ruang meeting yang sesuai filter.</p>
          </Card>
        ) : null}
      </div>
    </>
  );
}

/* ------------------------------------------------------------- bookings view */

function BookingsView({
  q,
  rooms,
  bookings,
  selectedRoomId,
  selectedDate,
  onSelectRoom,
  onSelectDate,
  onNewBooking,
  onCancelRequest,
}: {
  q: string;
  rooms: Room[];
  bookings: Booking[];
  selectedRoomId: number;
  selectedDate: string;
  onSelectRoom: (id: number) => void;
  onSelectDate: (date: string) => void;
  onNewBooking: (prefill?: BookingPrefill) => void;
  onCancelRequest: (booking: Booking) => void;
}) {
  const [filter, setFilter] = useState<BookingFilter>("all");
  const [availability, setAvailability] = useState<AvailabilityResponse | null>(null);
  const [availLoading, setAvailLoading] = useState(false);
  const todayStr = isoDate(noon());

  const loadAvailability = useCallback(async () => {
    if (!selectedRoomId) return;
    setAvailLoading(true);
    try {
      const res = await api.getAvailability(selectedRoomId, selectedDate);
      setAvailability(res);
    } catch {
      setAvailability(null);
    } finally {
      setAvailLoading(false);
    }
  }, [selectedRoomId, selectedDate]);

  useEffect(() => {
    void loadAvailability();
  }, [loadAvailability, bookings]);

  const shown = bookings.filter((b) => {
    if (filter === "confirmed" && b.status !== "confirmed") return false;
    if (filter === "cancelled" && b.status !== "cancelled") return false;
    if (filter === "today" && b.booking_date !== todayStr) return false;
    if (q) {
      const hay = `${b.booking_code} ${b.booker_name} ${b.booker_email} ${b.room?.name ?? ""} ${b.notes ?? ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const inputCls =
    "h-11 rounded-xl border-[1.5px] border-border bg-muted px-3.5 text-sm text-foreground outline-none transition-[border-color,box-shadow] focus-visible:border-[var(--fy-600)]";

  return (
    <>
      <ViewHead title="Booking & Ketersediaan" sub="Cek slot kosong per tanggal (08.00 - 21.00) dan kelola reservasi ruang." id="fy-h-bookings">
        <Magnetic
          className="fy-primary"
          onClick={() => onNewBooking({ roomId: selectedRoomId || rooms[0]?.id, date: selectedDate })}
        >
          <Plus className="h-5 w-5" />
          Buat Booking
        </Magnetic>
      </ViewHead>

      <div className="grid gap-4">
        <Card label="Cek ketersediaan ruang per tanggal">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <CardTitle>Cek Ketersediaan per Tanggal</CardTitle>
              <p className="mt-0.5 text-sm text-muted-foreground">Klik slot tersedia untuk langsung membuka form booking pada jam tersebut.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                aria-label="Pilih ruang"
                value={selectedRoomId}
                onChange={(e) => onSelectRoom(Number(e.target.value))}
                className={inputCls}
              >
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.code} · {r.capacity} org)
                  </option>
                ))}
              </select>
              <input
                type="date"
                aria-label="Pilih tanggal"
                value={selectedDate}
                onChange={(e) => onSelectDate(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          {availability ? (
            <div className="mt-4">
              <div className="mb-3 flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span className="rounded-full bg-[var(--fy-soft)] px-3 py-1 text-[var(--fy-text)]">
                  Tersedia: {availability.summary.available_slots} jam
                </span>
                <span className="rounded-full bg-muted px-3 py-1 text-muted-foreground">
                  Terpakai: {availability.summary.booked_slots} jam
                </span>
                <span className="rounded-full bg-muted px-3 py-1 text-muted-foreground">
                  Tarif: {formatRupiah(availability.room.hourly_rate)}/jam · Kapasitas maks. {availability.room.capacity} org
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-7">
                {availability.slots.map((slot) => (
                  <button
                    key={slot.start_time}
                    type="button"
                    disabled={!slot.available}
                    onClick={() =>
                      onNewBooking({
                        roomId: availability.room.id,
                        date: availability.date,
                        startTime: slot.start_time,
                        endTime: slot.end_time,
                      })
                    }
                    className={`fy-focus flex flex-col items-start rounded-2xl p-3 text-left transition-all ${
                      slot.available
                        ? "bg-[var(--fy-soft)] text-foreground shadow-[inset_0_0_0_1.5px_color-mix(in_srgb,var(--fy-600)_35%,transparent)] hover:-translate-y-0.5 hover:shadow-[inset_0_0_0_2px_var(--fy-600)]"
                        : "fy-hatch cursor-not-allowed bg-muted text-muted-foreground opacity-85"
                    }`}
                  >
                    <span className="text-[13px] font-semibold">
                      {slot.start_time} - {slot.end_time}
                    </span>
                    <span className={`mt-1 truncate w-full text-[11.5px] font-medium ${slot.available ? "text-[var(--fy-text)]" : "text-[var(--fy-rose)]"}`}>
                      {slot.available ? "Tersedia" : slot.booking?.booker_name ?? "Terpakai"}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="mt-4 text-sm text-muted-foreground">{availLoading ? "Memuat ketersediaan..." : "Pilih ruang untuk melihat slot."}</p>
          )}
        </Card>

        <div className="mt-1 flex flex-wrap items-center justify-between gap-4">
          <Seg<BookingFilter>
            id="rk-booking-filter"
            label="Filter booking"
            value={filter}
            onChange={setFilter}
            options={[
              { id: "all", label: "Semua" },
              { id: "confirmed", label: "Terkonfirmasi" },
              { id: "cancelled", label: "Dibatalkan" },
              { id: "today", label: "Hari Ini" },
            ]}
          />
          <p className="px-1 text-sm text-muted-foreground">
            <b className="font-semibold text-foreground">{shown.length}</b> booking ditemukan
          </p>
        </div>

        <Card label="Daftar booking">
          <div className="grid gap-3">
            {shown.map((b) => {
              const isConfirmed = b.status === "confirmed";
              return (
                <div
                  key={b.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-muted p-4 transition-colors"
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
                    <p className="mt-1.5 text-[16px] font-semibold">
                      {b.room?.name ?? `Ruang #${b.room_id}`} · {b.booker_name}
                    </p>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {fmtShortDateId.format(parseIso(b.booking_date))} · {formatTimeShort(b.start_time)} - {formatTimeShort(b.end_time)} ({b.duration_hours} jam) · {b.participants_count} peserta · {b.booker_email}
                    </p>
                    {b.notes ? <p className="mt-1 text-xs text-[var(--fy-faint)]">Catatan: {b.notes}</p> : null}
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="text-xs text-muted-foreground">Total Biaya</p>
                      <p className="text-[16px] font-semibold text-[var(--fy-text)]">{formatRupiah(b.total_price)}</p>
                    </div>
                    {isConfirmed ? (
                      <button
                        type="button"
                        onClick={() => onCancelRequest(b)}
                        className="fy-focus inline-flex h-10 items-center gap-1.5 rounded-full bg-[var(--fy-rose-bg)] px-4 text-sm font-semibold text-[var(--fy-rose)] transition-colors hover:brightness-95"
                      >
                        <XCircle className="h-4 w-4" />
                        Batalkan
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
            {shown.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">Belum ada booking pada filter ini.</p> : null}
          </div>
        </Card>
      </div>
    </>
  );
}

/* ------------------------------------------------------------- calendar view */

function CalendarView({
  q,
  rooms,
  weekStart,
  refreshToken,
  onNewBooking,
}: {
  q: string;
  rooms: Room[];
  weekStart: 0 | 1;
  refreshToken: number;
  onNewBooking: (prefill?: BookingPrefill) => void;
}) {
  const today = useMemo(noon, []);
  const todayIso = isoDate(today);
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1, 12));
  const [dir, setDir] = useState(1);
  const [sel, setSel] = useState(todayIso);
  const [roomFilter, setRoomFilter] = useState<number>(0);
  const [calData, setCalData] = useState<CalendarResponse | null>(null);

  const mKey = monthKeyOf(month);

  useEffect(() => {
    let active = true;
    void api
      .getCalendar(mKey, roomFilter || undefined)
      .then((res) => {
        if (active) setCalData(res);
      })
      .catch(() => {
        if (active) setCalData(null);
      });
    return () => {
      active = false;
    };
  }, [mKey, roomFilter, refreshToken]);

  const roomIndexMap = useMemo(() => {
    const map = new Map<number, number>();
    rooms.forEach((r, idx) => map.set(r.id, idx));
    return map;
  }, [rooms]);

  const roomColor = (roomId: number) => ROOM_COLOR_CLASSES[(roomIndexMap.get(roomId) ?? roomId) % ROOM_COLOR_CLASSES.length];

  const byDay = useMemo(() => {
    const raw = calData?.by_date ?? {};
    if (!q) return raw;
    const filtered: Record<string, Booking[]> = {};
    for (const [dateKey, list] of Object.entries(raw)) {
      const matches = list.filter((b) => `${b.booker_name} ${b.booking_code} ${b.room?.name ?? ""}`.toLowerCase().includes(q));
      if (matches.length) filtered[dateKey] = matches;
    }
    return filtered;
  }, [calData, q]);

  const lead = (month.getDay() - weekStart + 7) % 7;
  const dim = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const totalCells = Math.ceil((lead + dim) / 7) * 7;
  const cells = Array.from({ length: totalCells }, (_, i) => new Date(month.getFullYear(), month.getMonth(), 1 - lead + i, 12));

  const goto = (k: string) => {
    const d = parseIso(k);
    const m = new Date(d.getFullYear(), d.getMonth(), 1, 12);
    if (m.getTime() !== month.getTime()) {
      setDir(m > month ? 1 : -1);
      setMonth(m);
    }
    setSel(k);
  };

  const step = (n: number) => {
    setDir(n);
    const m = new Date(month.getFullYear(), month.getMonth() + n, 1, 12);
    setMonth(m);
    const s = parseIso(sel);
    const day = Math.min(s.getDate(), new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate());
    setSel(isoDate(new Date(m.getFullYear(), m.getMonth(), day, 12)));
  };

  const selDate = parseIso(sel);
  const agenda = byDay[sel] ?? [];
  const upcoming = (calData?.bookings ?? [])
    .filter((b) => b.booking_date >= todayIso && (!q || `${b.booker_name} ${b.room?.name ?? ""}`.toLowerCase().includes(q)))
    .slice(0, 5);
  const dow = Array.from({ length: 7 }, (_, i) => fmtDowShortId.format(new Date(2026, 0, 4 + weekStart + i)));

  return (
    <>
      <ViewHead title="Kalender Pemakaian Ruang" sub="Lihat jadwal reservasi seluruh ruang meeting per bulan dan per hari." id="fy-h-calendar">
        <select
          aria-label="Filter ruang pada kalender"
          value={roomFilter}
          onChange={(e) => setRoomFilter(Number(e.target.value))}
          className="h-12 rounded-full border-[1.5px] border-border bg-card px-4 text-sm font-medium text-foreground outline-none focus-visible:border-[var(--fy-600)]"
        >
          <option value={0}>Semua Ruang</option>
          {rooms.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
        <Magnetic className="fy-ghost" onClick={() => goto(todayIso)}>
          <CalendarDays className="h-5 w-5" />
          Hari Ini
        </Magnetic>
        <Magnetic className="fy-primary" onClick={() => onNewBooking({ roomId: roomFilter || rooms[0]?.id, date: sel })}>
          <Plus className="h-5 w-5" />
          Booking
        </Magnetic>
      </ViewHead>

      <div className="fy-cal">
        <Card area="month" className="flex flex-col" label="Kalender bulan">
          <div className="flex items-center justify-between gap-3">
            <h2 aria-live="polite" className="text-[22px] font-semibold capitalize tracking-[-0.03em]">
              {fmtMonthId.format(month)}
            </h2>
            <div className="flex gap-2">
              <button
                type="button"
                aria-label="Bulan sebelumnya"
                onClick={() => step(-1)}
                className="fy-focus grid h-10 w-10 place-items-center rounded-full bg-muted transition-colors hover:bg-[var(--fy-soft)]"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Bulan berikutnya"
                onClick={() => step(1)}
                className="fy-focus grid h-10 w-10 place-items-center rounded-full bg-muted transition-colors hover:bg-[var(--fy-soft)]"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div aria-hidden="true" className="mb-2 mt-4 grid grid-cols-7 gap-1 md:gap-1.5">
            {dow.map((d) => (
              <span key={d} className="text-center text-xs font-semibold uppercase tracking-[0.06em] text-[var(--fy-faint)]">
                {d}
              </span>
            ))}
          </div>

          <div className="flex-1 overflow-hidden rounded-[14px]">
            <AnimatePresence mode="wait" initial={false} custom={dir}>
              <motion.div
                key={mKey}
                custom={dir}
                variants={{
                  enter: (d: number) => ({ x: `${d * 5}%`, opacity: 0 }),
                  center: { x: "0%", opacity: 1, transition: { duration: 0.4, ease: E_OUT } },
                  out: (d: number) => ({ x: `${-d * 5}%`, opacity: 0, transition: { duration: 0.18, ease: E_IN } }),
                }}
                initial="enter"
                animate="center"
                exit="out"
                className="grid h-full auto-rows-[54px] grid-cols-7 gap-1 md:auto-rows-[minmax(86px,1fr)] md:gap-1.5"
              >
                {cells.map((d) => {
                  const k = isoDate(d);
                  const evts = byDay[k] ?? [];
                  const out = d.getMonth() !== month.getMonth();
                  const isToday = k === todayIso;
                  const on = k === sel;
                  return (
                    <button
                      key={k}
                      type="button"
                      data-date={k}
                      aria-pressed={on}
                      aria-label={`${fmtDayFullId.format(d)}, ${evts.length} booking`}
                      onClick={() => goto(k)}
                      className={`fy-focus relative flex min-w-0 flex-col items-center gap-[3px] rounded-[12px] p-1 text-left transition-[background-color,box-shadow] duration-200 md:items-start md:gap-1.5 md:rounded-[14px] md:p-2 ${
                        on ? "bg-card shadow-[inset_0_0_0_2px_var(--fy-600)]" : out ? "bg-transparent hover:bg-[var(--fy-soft)]" : "bg-muted hover:bg-[var(--fy-soft)]"
                      }`}
                    >
                      <span
                        className={`grid h-7 w-7 place-items-center rounded-full text-[13px] font-semibold md:h-[30px] md:w-[30px] md:text-sm ${
                          isToday ? "bg-[var(--fy-700)] text-[#f2f8f4]" : out ? "text-[var(--fy-faint)] opacity-60" : ""
                        }`}
                      >
                        {d.getDate()}
                      </span>
                      <span aria-hidden="true" className="flex flex-wrap gap-1 md:hidden">
                        {evts.slice(0, 3).map((b) => (
                          <span key={b.id} className={`h-[7px] w-[7px] rounded-full bg-[var(--c)] ${roomColor(b.room_id)}`} />
                        ))}
                      </span>
                      <span aria-hidden="true" className="hidden w-full min-w-0 flex-col gap-1 md:flex">
                        {evts.slice(0, 2).map((b) => (
                          <span key={b.id} className={`fy-evt block max-w-full truncate rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${roomColor(b.room_id)}`}>
                            {formatTimeShort(b.start_time)} {b.room?.name ?? `#${b.room_id}`}
                          </span>
                        ))}
                        {evts.length > 2 ? <span className="px-1.5 text-[11px] font-semibold text-muted-foreground">+{evts.length - 2} lainnya</span> : null}
                      </span>
                    </button>
                  );
                })}
              </motion.div>
            </AnimatePresence>
          </div>

          <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-[12.5px] text-muted-foreground">
            {rooms.slice(0, 5).map((r) => (
              <li key={r.id} className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className={`h-2 w-2 rounded-full bg-[var(--c)] ${roomColor(r.id)}`} />
                {r.name}
              </li>
            ))}
          </ul>
        </Card>

        <motion.section variants={cardV} style={{ gridArea: "agenda" }} aria-labelledby="fy-agenda-h" className="min-w-0 rounded-[20px] bg-card p-[18px] shadow-[var(--fy-shadow)] sm:p-5">
          <p className="text-[13px] font-semibold uppercase tracking-[0.06em] text-[var(--fy-text)]">
            {fmtDowId.format(selDate)}
            {sel === todayIso ? " · Hari Ini" : ""}
          </p>
          <div className="mt-0.5 flex items-center justify-between gap-2">
            <h2 id="fy-agenda-h" className="text-[24px] font-semibold tracking-[-0.03em]">
              {fmtDayLongId.format(selDate)}
            </h2>
            <Chip icon={Plus} onClick={() => onNewBooking({ roomId: roomFilter || rooms[0]?.id, date: sel })}>
              Booking
            </Chip>
          </div>
          {agenda.length ? (
            <ol className="mt-4 grid gap-2.5">
              {agenda.map((b) => (
                <li key={b.id} className={`fy-agenda grid grid-cols-[64px_1fr] gap-3 rounded-[14px] bg-muted p-3 ${roomColor(b.room_id)}`}>
                  <span className="text-[12.5px] font-semibold leading-[1.4] text-muted-foreground">
                    {formatTimeShort(b.start_time)}
                    <small className="block font-medium text-[var(--fy-faint)]">{formatTimeShort(b.end_time)}</small>
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[14.5px] font-semibold leading-[1.3]">{b.room?.name ?? `Ruang #${b.room_id}`}</span>
                    <span className="mt-0.5 block text-xs font-semibold text-[var(--c)]">{b.booker_name}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {b.participants_count} peserta · {b.booking_code}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-4 text-[13.5px] text-[var(--fy-faint)]">Belum ada pemakaian ruang pada tanggal ini.</p>
          )}
        </motion.section>

        <motion.section variants={cardV} style={{ gridArea: "next" }} aria-labelledby="fy-next-h" className="min-w-0 rounded-[20px] bg-card p-[18px] shadow-[var(--fy-shadow)] sm:p-5">
          <CardTitle id="fy-next-h">Jadwal Mendatang Bulan Ini</CardTitle>
          <ol className="mt-3 grid gap-1">
            {upcoming.map((b) => {
              const d = parseIso(b.booking_date);
              return (
                <li key={b.id}>
                  <button
                    type="button"
                    onClick={() => goto(b.booking_date)}
                    aria-pressed={b.booking_date === sel}
                    className={`fy-focus flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-muted ${b.booking_date === sel ? "bg-muted" : ""}`}
                  >
                    <span className="grid h-[46px] w-[46px] flex-none place-items-center content-center rounded-xl bg-[var(--fy-soft)] leading-none text-[var(--fy-text)]">
                      <b className="text-[17px]">{d.getDate()}</b>
                      <small className="text-[10.5px] font-semibold uppercase">{fmtMonShortId.format(d)}</small>
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{b.room?.name ?? `Ruang #${b.room_id}`}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {b.booker_name} · {formatTimeShort(b.start_time)} - {formatTimeShort(b.end_time)}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
            {upcoming.length === 0 ? <li className="p-2 text-[13.5px] text-[var(--fy-faint)]">Tidak ada jadwal mendatang di bulan ini.</li> : null}
          </ol>
        </motion.section>
      </div>
    </>
  );
}

/* ------------------------------------------------------------- settings view */

function Radios<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { id: T; label: string; hex?: string; icon?: LucideIcon }[];
  value: string;
  onChange: (v: T) => void;
}) {
  const gid = useId();
  return (
    <div>
      <p id={gid} className="text-[13.5px] font-semibold text-muted-foreground">
        {label}
      </p>
      <div role="radiogroup" aria-labelledby={gid} className="mt-3 flex flex-wrap gap-2.5">
        {options.map((o) => {
          const on = o.id.toLowerCase() === value.toLowerCase();
          const Icon = o.icon;
          return (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(o.id)}
              className={`fy-focus inline-flex h-11 items-center gap-2.5 rounded-full ${o.hex || o.icon ? "pl-2 pr-4" : "px-5"} text-[14.5px] font-medium transition-[background-color,box-shadow,color] duration-300 ${
                on ? "bg-[var(--fy-soft)] text-foreground shadow-[inset_0_0_0_2px_var(--fy-600)]" : "bg-muted text-muted-foreground shadow-[inset_0_0_0_1.5px_var(--border)] hover:text-foreground"
              }`}
            >
              {o.hex ? (
                <span className="grid h-7 w-7 flex-none place-items-center rounded-full text-white" style={{ background: o.hex }}>
                  {on ? <Check className="h-4 w-4" strokeWidth={2.6} /> : null}
                </span>
              ) : Icon ? (
                <span className={`grid h-7 w-7 flex-none place-items-center rounded-full ${on ? "fy-primary" : "bg-card"}`}>
                  <Icon className="h-4 w-4" strokeWidth={2} />
                </span>
              ) : null}
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function SettingsView({
  theme,
  onTheme,
  accent,
  onAccent,
  weekStart,
  onWeekStart,
  health,
  healthLoading,
  onRefreshHealth,
}: {
  theme: Theme;
  onTheme: (t: Theme) => void;
  accent: string;
  onAccent: (hex: string) => void;
  weekStart: 0 | 1;
  onWeekStart: (w: 0 | 1) => void;
  health: HealthResponse | null;
  healthLoading: boolean;
  onRefreshHealth: () => void;
}) {
  const [tab, setTab] = useState<SetTab>("look");
  const tabs: { id: SetTab; label: string; icon: LucideIcon }[] = [
    { id: "look", label: "Tampilan", icon: Palette },
    { id: "rules", label: "Aturan Bisnis", icon: ShieldCheck },
    { id: "health", label: "Healthcheck", icon: Database },
  ];

  return (
    <>
      <ViewHead title="Pengaturan" sub="Sesuaikan tampilan antarmuka serta pantau aturan bisnis dan status sistem K10." id="fy-h-settings" />
      <div className="fy-set">
        <Card className="!p-2 sm:!p-2.5 md:self-start" label="Menu pengaturan">
          <div role="tablist" className="grid grid-cols-3 gap-1 md:flex md:flex-col">
            {tabs.map((t) => {
              const on = t.id === tab;
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => setTab(t.id)}
                  className={`fy-focus-in relative flex h-11 min-w-0 items-center justify-center gap-2.5 whitespace-nowrap rounded-full px-3 text-[13.5px] font-medium transition-colors md:justify-start md:px-4 md:text-[14.5px] ${
                    on ? "text-[#f2f8f4]" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {on ? <motion.span layoutId="rk-set-pill" className="fy-primary absolute inset-0 rounded-full" transition={{ type: "spring", bounce: 0, duration: 0.45 }} /> : null}
                  <Icon className="relative hidden h-[18px] w-[18px] flex-none sm:block" strokeWidth={1.9} />
                  <span className="relative truncate">{t.label}</span>
                </button>
              );
            })}
          </div>
        </Card>

        <Card label="Detail pengaturan">
          {tab === "look" ? (
            <div className="grid gap-7">
              <div>
                <h2 className="text-[20px] font-semibold tracking-[-0.02em]">Tampilan Workspace</h2>
                <p className="mt-0.5 text-sm text-muted-foreground">Tema dan aksen warna langsung mengubah palet seluruh aplikasi.</p>
              </div>
              <Radios<Theme>
                label="Mode Tema"
                value={theme}
                onChange={onTheme}
                options={[
                  { id: "light", label: "Terang", icon: Sun },
                  { id: "dark", label: "Gelap", icon: Moon },
                ]}
              />
              <Radios<string> label="Warna Aksen" value={accent} onChange={onAccent} options={ACCENTS} />
              <Radios<"0" | "1">
                label="Hari Awal Kalender"
                value={String(weekStart)}
                onChange={(v) => onWeekStart(v === "1" ? 1 : 0)}
                options={[
                  { id: "0", label: "Minggu" },
                  { id: "1", label: "Senin" },
                ]}
              />
            </div>
          ) : tab === "rules" ? (
            <div className="grid gap-4">
              <div>
                <h2 className="text-[20px] font-semibold tracking-[-0.02em]">Aturan Bisnis Inti RuangKita (K10)</h2>
                <p className="mt-0.5 text-sm text-muted-foreground">Seluruh aturan di bawah divalidasi di sisi server Laravel dan teruji via PHPUnit.</p>
              </div>
              <ul className="grid gap-2.5 text-sm">
                <li className="rounded-2xl bg-muted p-3.5">
                  <p className="font-semibold">1. Anti Tumpang Tindih (Termasuk Irisan Sebagian)</p>
                  <p className="mt-0.5 text-muted-foreground">Dua booking aktif pada ruang dan tanggal yang sama tidak boleh saling beririsan. Slot bersebelahan persis (misal 08.00-10.00 dan 10.00-12.00) diperbolehkan.</p>
                </li>
                <li className="rounded-2xl bg-muted p-3.5">
                  <p className="font-semibold">2. Validasi Kapasitas Peserta</p>
                  <p className="mt-0.5 text-muted-foreground">Jumlah peserta wajib minimal 1 orang dan tidak boleh melebihi kapasitas ruang yang dipilih.</p>
                </li>
                <li className="rounded-2xl bg-muted p-3.5">
                  <p className="font-semibold">3. Jam Operasional & Durasi Booking</p>
                  <p className="mt-0.5 text-muted-foreground">Booking hanya diperbolehkan pada jam operasional 08.00 - 21.00 dengan durasi minimal 1 jam dan maksimal 8 jam.</p>
                </li>
                <li className="rounded-2xl bg-muted p-3.5">
                  <p className="font-semibold">4. Denda Pembatalan 50%</p>
                  <p className="mt-0.5 text-muted-foreground">Pembatalan kurang dari 2 jam sebelum waktu mulai dikenai denda 50% dari total harga. Pembatalan minimal 2 jam sebelumnya bebas denda dan slot langsung terbuka kembali.</p>
                </li>
              </ul>
            </div>
          ) : (
            <div className="grid gap-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-[20px] font-semibold tracking-[-0.02em]">Status Endpoint GET /health</h2>
                  <p className="mt-0.5 text-sm text-muted-foreground">Digunakan oleh Docker healthcheck, Jenkins Smoke Test, dan verifikasi auto-rollback K10.</p>
                </div>
                <Chip icon={RefreshCw} onClick={onRefreshHealth}>
                  {healthLoading ? "Memuat..." : "Cek Ulang"}
                </Chip>
              </div>
              <pre className="overflow-x-auto rounded-2xl bg-muted p-4 font-mono text-xs leading-relaxed text-foreground">
                {JSON.stringify(health ?? { status: "loading" }, null, 2)}
              </pre>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ modals */

function ModalShell({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const id = useId();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <motion.div className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <button type="button" tabIndex={-1} aria-label="Tutup dialog" className="fixed inset-0 cursor-default bg-[rgb(13_24_17/0.45)] backdrop-blur-[3px]" onClick={onClose} />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        initial={{ opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.98, transition: { duration: 0.16 } }}
        transition={{ duration: 0.3, ease: E_OUT }}
        className="relative z-10 w-full max-w-[480px] rounded-[22px] bg-card p-6 text-foreground shadow-[0_30px_80px_-20px_rgb(19_26_21/0.45)]"
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id={id} className="text-[21px] font-semibold tracking-[-0.03em]">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="fy-focus grid h-9 w-9 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </motion.div>
    </motion.div>
  );
}

function RoomModal({
  room,
  onClose,
  onSaved,
}: {
  room: Room | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [code, setCode] = useState(room?.code ?? "");
  const [name, setName] = useState(room?.name ?? "");
  const [capacity, setCapacity] = useState(String(room?.capacity ?? 8));
  const [hourlyRate, setHourlyRate] = useState(String(room?.hourly_rate ?? 150000));
  const [facilitiesText, setFacilitiesText] = useState((room?.facilities ?? ["Proyektor", "Whiteboard", "AC", "Wi-Fi"]).join(", "));
  const [isActive, setIsActive] = useState(room?.is_active ?? true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inputCls =
    "h-11 w-full rounded-xl border-[1.5px] border-border bg-muted px-3.5 text-[14.5px] text-foreground outline-none transition-[border-color,box-shadow] focus-visible:border-[var(--fy-600)]";

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const facilities = facilitiesText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    if (facilities.length === 0) {
      setError("Masukkan minimal satu fasilitas ruang.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        code: code.trim().toUpperCase(),
        name: name.trim(),
        capacity: Number(capacity),
        hourly_rate: Number(hourlyRate),
        facilities,
        is_active: isActive,
      };
      const res = room ? await api.updateRoom(room.id, payload) : await api.createRoom(payload);
      onSaved(res.message);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Gagal menyimpan data ruang.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell title={room ? `Edit ${room.name}` : "Tambah Ruang Meeting"} onClose={onClose}>
      <form onSubmit={handleSubmit} className="grid gap-3.5">
        {error ? (
          <div className="flex items-start gap-2 rounded-xl bg-[var(--fy-rose-bg)] p-3 text-sm text-[var(--fy-rose)]">
            <AlertCircle className="mt-0.5 h-4 w-4 flex-none" />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-[13px] font-medium text-muted-foreground">
            Kode Ruang
            <input required maxLength={20} placeholder="RK-E01" value={code} onChange={(e) => setCode(e.target.value)} className={inputCls} />
          </label>
          <label className="grid gap-1 text-[13px] font-medium text-muted-foreground">
            Nama Ruang
            <input required maxLength={120} placeholder="Ruang Kerinci" value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-[13px] font-medium text-muted-foreground">
            Kapasitas Maksimal (Orang)
            <input type="number" required min={1} max={500} value={capacity} onChange={(e) => setCapacity(e.target.value)} className={inputCls} />
          </label>
          <label className="grid gap-1 text-[13px] font-medium text-muted-foreground">
            Harga per Jam (Rp)
            <input type="number" required min={1000} step={5000} value={hourlyRate} onChange={(e) => setHourlyRate(e.target.value)} className={inputCls} />
          </label>
        </div>

        <label className="grid gap-1 text-[13px] font-medium text-muted-foreground">
          Fasilitas (pisahkan dengan koma)
          <input required value={facilitiesText} onChange={(e) => setFacilitiesText(e.target.value)} className={inputCls} />
        </label>

        <label className="inline-flex items-center gap-2.5 text-sm font-medium text-foreground">
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4 accent-[var(--fy-700)]" />
          Ruang aktif dan dapat dibooking
        </label>

        <div className="mt-2 flex justify-end gap-2.5">
          <button type="button" onClick={onClose} className="fy-ghost fy-focus h-11 rounded-full px-5 text-sm font-medium">
            Batal
          </button>
          <button type="submit" disabled={submitting} className="fy-primary fy-focus h-11 rounded-full px-6 text-sm font-medium disabled:opacity-60">
            {submitting ? "Menyimpan..." : room ? "Simpan Perubahan" : "Tambah Ruang"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function BookingModal({
  rooms,
  prefill,
  onClose,
  onCreated,
}: {
  rooms: Room[];
  prefill: BookingPrefill;
  onClose: () => void;
  onCreated: (message: string) => void;
}) {
  const activeRooms = rooms.filter((r) => r.is_active);
  const [roomId, setRoomId] = useState<number>(prefill.roomId ?? activeRooms[0]?.id ?? 0);
  const [bookerName, setBookerName] = useState("");
  const [bookerEmail, setBookerEmail] = useState("");
  const [bookingDate, setBookingDate] = useState(prefill.date ?? isoDate(noon()));
  const [startTime, setStartTime] = useState(prefill.startTime ?? "09:00");
  const [endTime, setEndTime] = useState(prefill.endTime ?? "11:00");
  const [participantsCount, setParticipantsCount] = useState("4");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedRoom = rooms.find((r) => r.id === roomId);
  const startHour = Number(startTime.split(":")[0]);
  const endHour = Number(endTime.split(":")[0]);
  const durationHours = endHour - startHour;
  const estimatedPrice = selectedRoom && durationHours > 0 ? selectedRoom.hourly_rate * durationHours : 0;

  const inputCls =
    "h-11 w-full rounded-xl border-[1.5px] border-border bg-muted px-3.5 text-[14.5px] text-foreground outline-none transition-[border-color,box-shadow] focus-visible:border-[var(--fy-600)]";

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await api.createBooking({
        room_id: roomId,
        booker_name: bookerName.trim(),
        booker_email: bookerEmail.trim(),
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
    <ModalShell title="Buat Booking Ruang" onClose={onClose}>
      <form onSubmit={handleSubmit} className="grid gap-3.5">
        {error ? (
          <div className="flex items-start gap-2 rounded-xl bg-[var(--fy-rose-bg)] p-3 text-sm text-[var(--fy-rose)]">
            <AlertCircle className="mt-0.5 h-4 w-4 flex-none" />
            <span>{error}</span>
          </div>
        ) : null}

        <label className="grid gap-1 text-[13px] font-medium text-muted-foreground">
          Ruang Meeting
          <select required value={roomId} onChange={(e) => setRoomId(Number(e.target.value))} className={inputCls}>
            {activeRooms.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} ({r.code}) · Maks {r.capacity} org · {formatRupiah(r.hourly_rate)}/jam
              </option>
            ))}
          </select>
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-[13px] font-medium text-muted-foreground">
            Nama Pemesan
            <input required maxLength={120} placeholder="Nama lengkap / Tim" value={bookerName} onChange={(e) => setBookerName(e.target.value)} className={inputCls} />
          </label>
          <label className="grid gap-1 text-[13px] font-medium text-muted-foreground">
            Email Pemesan
            <input type="email" required maxLength={150} placeholder="tim@ruangkita.local" value={bookerEmail} onChange={(e) => setBookerEmail(e.target.value)} className={inputCls} />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="grid gap-1 text-[13px] font-medium text-muted-foreground">
            Tanggal
            <input type="date" required value={bookingDate} onChange={(e) => setBookingDate(e.target.value)} className={inputCls} />
          </label>
          <label className="grid gap-1 text-[13px] font-medium text-muted-foreground">
            Jam Mulai
            <select value={startTime} onChange={(e) => setStartTime(e.target.value)} className={inputCls}>
              {START_HOURS.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-[13px] font-medium text-muted-foreground">
            Jam Selesai
            <select value={endTime} onChange={(e) => setEndTime(e.target.value)} className={inputCls}>
              {END_HOURS.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-[13px] font-medium text-muted-foreground">
            Jumlah Peserta {selectedRoom ? `(maks. ${selectedRoom.capacity})` : ""}
            <input type="number" required min={1} value={participantsCount} onChange={(e) => setParticipantsCount(e.target.value)} className={inputCls} />
          </label>
          <label className="grid gap-1 text-[13px] font-medium text-muted-foreground">
            Catatan (opsional)
            <input maxLength={500} placeholder="Agenda meeting" value={notes} onChange={(e) => setNotes(e.target.value)} className={inputCls} />
          </label>
        </div>

        <div className="rounded-2xl bg-[var(--fy-soft)] p-3.5 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Estimasi Durasi & Biaya</span>
            <span className="font-semibold text-[var(--fy-text)]">
              {durationHours > 0 ? `${durationHours} jam · ${formatRupiah(estimatedPrice)}` : "Rentang jam tidak valid"}
            </span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Jam operasional 08.00 - 21.00, durasi 1 - 8 jam. Validasi anti-overlap & kapasitas diproses di server.
          </p>
        </div>

        <div className="mt-1 flex justify-end gap-2.5">
          <button type="button" onClick={onClose} className="fy-ghost fy-focus h-11 rounded-full px-5 text-sm font-medium">
            Batal
          </button>
          <button type="submit" disabled={submitting} className="fy-primary fy-focus h-11 rounded-full px-6 text-sm font-medium disabled:opacity-60">
            {submitting ? "Memproses..." : "Konfirmasi Booking"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function CancelBookingModal({
  booking,
  onClose,
  onCancelled,
}: {
  booking: Booking;
  onClose: () => void;
  onCancelled: (message: string) => void;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const minutesLeft = minutesUntilBookingStart(booking);
  const willIncurFee = minutesLeft < 120;
  const estFee = Math.round(booking.total_price * 0.5);

  const handleConfirm = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await api.cancelBooking(booking.id);
      onCancelled(res.message);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Gagal membatalkan booking.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell title="Konfirmasi Pembatalan" onClose={onClose}>
      <div className="grid gap-4">
        {error ? (
          <div className="rounded-xl bg-[var(--fy-rose-bg)] p-3 text-sm text-[var(--fy-rose)]">{error}</div>
        ) : null}

        <div className="rounded-2xl bg-muted p-4 text-sm">
          <p className="font-mono text-xs font-semibold text-[var(--fy-text)]">{booking.booking_code}</p>
          <p className="mt-1 text-base font-semibold">
            {booking.room?.name ?? `Ruang #${booking.room_id}`} · {booking.booker_name}
          </p>
          <p className="mt-0.5 text-muted-foreground">
            {fmtShortDateId.format(parseIso(booking.booking_date))} · {formatTimeShort(booking.start_time)} - {formatTimeShort(booking.end_time)}
          </p>
        </div>

        <div
          className={`rounded-2xl p-3.5 text-sm ${
            willIncurFee ? "bg-[var(--fy-amber-bg)] text-[var(--fy-amber)]" : "bg-[var(--fy-soft)] text-[var(--fy-text)]"
          }`}
        >
          {willIncurFee ? (
            <p>
              <strong>Perhatian denda 50%:</strong> Waktu mulai kurang dari 2 jam lagi. Pembatalan ini akan dikenai denda sebesar{" "}
              <strong>{formatRupiah(estFee)}</strong>.
            </p>
          ) : (
            <p>
              <strong>Bebas denda:</strong> Pembatalan dilakukan minimal 2 jam sebelum mulai. Slot jam akan otomatis tersedia kembali.
            </p>
          )}
        </div>

        <div className="flex justify-end gap-2.5">
          <button type="button" onClick={onClose} className="fy-ghost fy-focus h-11 rounded-full px-5 text-sm font-medium">
            Kembali
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={handleConfirm}
            className="fy-focus h-11 rounded-full bg-[var(--fy-rose)] px-6 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {submitting ? "Membatalkan..." : "Ya, Batalkan Booking"}
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

function DeleteRoomModal({
  room,
  onClose,
  onDeleted,
}: {
  room: Room;
  onClose: () => void;
  onDeleted: (message: string) => void;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDelete = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await api.deleteRoom(room.id);
      onDeleted(res.message);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Gagal menghapus ruang.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell title="Hapus Ruang Meeting" onClose={onClose}>
      <div className="grid gap-4">
        {error ? <div className="rounded-xl bg-[var(--fy-rose-bg)] p-3 text-sm text-[var(--fy-rose)]">{error}</div> : null}
        <p className="text-sm text-muted-foreground">
          Apakah Anda yakin ingin menghapus <strong className="text-foreground">{room.name}</strong> ({room.code})? Seluruh riwayat booking pada ruang ini juga akan dihapus.
        </p>
        <div className="flex justify-end gap-2.5">
          <button type="button" onClick={onClose} className="fy-ghost fy-focus h-11 rounded-full px-5 text-sm font-medium">
            Batal
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={handleDelete}
            className="fy-focus h-11 rounded-full bg-[var(--fy-rose)] px-6 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {submitting ? "Menghapus..." : "Hapus Ruang"}
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

/* ------------------------------------------------------------------- shell */

function Sidebar({
  view,
  onGo,
  workspaceName,
  activeBookings,
  activeRooms,
  appVersion,
}: {
  view: View;
  onGo: (v: View) => void;
  workspaceName: string;
  activeBookings: number;
  activeRooms: number;
  appVersion: string;
}) {
  const reduce = useReducedMotion();
  const [scope, run] = useAnimate<HTMLSpanElement>();
  const refs = useRef<Partial<Record<View, HTMLButtonElement | null>>>({});
  const lastY = useRef<number | null>(null);

  useLayoutEffect(() => {
    const el = refs.current[view];
    const rail = scope.current;
    if (!el || !rail) return;
    const y = el.offsetTop + (el.offsetHeight - 40) / 2;
    if (lastY.current === null || reduce) {
      run(rail, { y, opacity: 1 }, { duration: 0 });
    } else {
      run(rail, { y }, { duration: 0.45, ease: E_INOUT });
    }
    lastY.current = y;
  }, [view, reduce, run, scope]);

  return (
    <motion.aside
      aria-label="Navigasi utama"
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.55, ease: E_OUT }}
      className="fy-scroll hidden h-full w-[228px] flex-none flex-col overflow-y-auto overscroll-contain rounded-[26px] bg-muted pb-[18px] pt-[22px] lg:flex xl:w-[254px]"
    >
      <div className="flex items-center gap-3 px-[24px]">
        <Logo className="h-10 w-10 text-[var(--fy-mark)]" />
        <div className="min-w-0">
          <span className="block truncate text-[21px] font-semibold tracking-[-0.03em]">{workspaceName}</span>
          <span className="block text-[11px] font-medium text-[var(--fy-faint)]">Coworking Booking K10</span>
        </div>
      </div>

      <div className="relative mt-7">
        <span ref={scope} aria-hidden="true" className="pointer-events-none absolute left-0 top-0 z-[1] h-10 w-[5px] origin-center rounded-r-md bg-[var(--fy-700)] opacity-0" />
        {NAV_GROUPS.map((g, gi) => (
          <nav key={g.id} aria-labelledby={`rk-nav-${g.id}`} className={gi ? "mt-5" : ""}>
            <p id={`rk-nav-${g.id}`} className="px-7 pb-2.5 text-xs font-medium uppercase tracking-[0.06em] text-[var(--fy-faint)]">
              {g.label}
            </p>
            <ul>
              {g.items.map((n) => {
                const on = n.id === view;
                const Icon = n.icon;
                return (
                  <li key={n.id}>
                    <button
                      ref={(el) => {
                        refs.current[n.id] = el;
                      }}
                      type="button"
                      aria-current={on ? "page" : undefined}
                      onClick={() => onGo(n.id)}
                      className={`fy-focus-in relative flex w-full items-center gap-3.5 px-7 py-2.5 text-left text-[15.5px] transition-colors duration-200 ${
                        on ? "font-semibold text-foreground" : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <Icon className={`h-[21px] w-[21px] flex-none transition-colors ${on ? "text-[var(--fy-mark)]" : ""}`} strokeWidth={1.75} />
                      {n.label}
                      {n.id === "bookings" ? (
                        <span className="ml-auto rounded-md bg-[var(--fy-950)] px-[7px] py-0.5 text-[10.5px] font-semibold text-[#f0f7f2]">
                          {activeBookings}
                        </span>
                      ) : n.id === "rooms" ? (
                        <span className="ml-auto rounded-md bg-card px-[7px] py-0.5 text-[10.5px] font-semibold text-muted-foreground shadow-[inset_0_0_0_1px_var(--border)]">
                          {activeRooms}
                        </span>
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
        ))}
      </div>

      <div className="fy-swirl mx-[18px] mt-auto rounded-[20px] px-4 pb-4 pt-[18px]">
        <span className="grid h-[26px] w-[26px] place-items-center rounded-full bg-[#eef6f1] text-[#071a10]">
          <CheckCircle2 className="h-[15px] w-[15px]" strokeWidth={2.2} />
        </span>
        <p className="mt-3 text-[17px] font-semibold leading-[1.2] tracking-[-0.02em]">Jam Operasional</p>
        <p className="mt-1 text-xs text-[#b9d4c3]">08.00 - 21.00 WIB · Durasi 1 - 8 jam</p>
        <p className="mt-2 font-mono text-[11px] text-[#9ec7ad]">Build: {appVersion}</p>
        <button
          type="button"
          onClick={() => onGo("bookings")}
          className="mt-4 block w-full rounded-full bg-[var(--fy-800)] p-2.5 text-center text-[13px] font-semibold text-inherit transition-colors hover:bg-[var(--fy-700)]"
        >
          Cek Ketersediaan
        </button>
      </div>
    </motion.aside>
  );
}

function MobileTabBar({ view, onGo, activeBookings }: { view: View; onGo: (v: View) => void; activeBookings: number }) {
  const [open, setOpen] = useState(false);
  const mainItems = ALL_NAV.slice(0, 3);
  const extraItems = ALL_NAV.slice(3);
  const extraActive = extraItems.some((i) => i.id === view);

  return (
    <div className="lg:hidden">
      <AnimatePresence>
        {open ? (
          <motion.button
            key="scrim"
            type="button"
            aria-label="Tutup menu"
            onClick={() => setOpen(false)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[39] bg-[rgb(13_24_17/0.32)] backdrop-blur-[2px]"
          />
        ) : null}
      </AnimatePresence>
      <AnimatePresence>
        {open ? (
          <motion.div
            key="sheet"
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            className="fixed inset-x-4 bottom-[92px] z-[41] mx-auto max-w-[360px] rounded-[22px] bg-card p-3 shadow-[var(--fy-pop)]"
          >
            {extraItems.map((n) => {
              const Icon = n.icon;
              const on = n.id === view;
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    onGo(n.id);
                    setOpen(false);
                  }}
                  className={`flex h-12 w-full items-center gap-3 rounded-[14px] px-3 text-left text-[15px] ${
                    on ? "bg-[var(--fy-soft)] font-semibold text-foreground" : "text-muted-foreground hover:bg-muted"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  {n.label}
                </button>
              );
            })}
          </motion.div>
        ) : null}
      </AnimatePresence>
      <nav aria-label="Navigasi mobile" className="fixed inset-x-0 bottom-3 z-40 flex justify-center px-4">
        <ul className="grid w-full max-w-[380px] grid-cols-4 gap-1 rounded-full bg-card p-1.5 shadow-[0_0_0_1px_var(--border),0_18px_40px_-14px_rgb(19_26_21/0.35)]">
          {mainItems.map((n) => {
            const Icon = n.icon;
            const on = n.id === view;
            return (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => onGo(n.id)}
                  className={`relative flex h-14 w-full flex-col items-center justify-center gap-1 rounded-full text-[11px] font-semibold ${
                    on ? "text-[#f2f8f4]" : "text-muted-foreground"
                  }`}
                >
                  {on ? <motion.span layoutId="rk-mob-pill" className="fy-primary absolute inset-0 rounded-full" /> : null}
                  <span className="relative">
                    <Icon className="h-5 w-5" />
                    {n.id === "bookings" ? (
                      <span className="absolute -right-3 -top-1.5 rounded-md bg-[var(--fy-950)] px-1 text-[9px] leading-[14px] text-[#f0f7f2]">
                        {activeBookings}
                      </span>
                    ) : null}
                  </span>
                  <span className="relative truncate">{n.label.split(" ")[0]}</span>
                </button>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              className={`relative flex h-14 w-full flex-col items-center justify-center gap-1 rounded-full text-[11px] font-semibold ${
                extraActive ? "text-[#f2f8f4]" : "text-muted-foreground"
              }`}
            >
              {extraActive ? <motion.span layoutId="rk-mob-pill" className="fy-primary absolute inset-0 rounded-full" /> : null}
              <Ellipsis className="relative h-5 w-5" />
              <span className="relative">Lainnya</span>
            </button>
          </li>
        </ul>
      </nav>
    </div>
  );
}

function ActivityTray({
  bookings,
  onSelect,
  onClose,
  bellRef,
}: {
  bookings: Booking[];
  onSelect: () => void;
  onClose: () => void;
  bellRef: RefObject<HTMLButtonElement | null>;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const away = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node) && !bellRef.current?.contains(e.target as Node)) onClose();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", key);
    };
  }, [onClose, bellRef]);

  return (
    <motion.div
      ref={ref}
      role="dialog"
      aria-label="Aktivitas booking terbaru"
      initial={{ opacity: 0, scale: 0.94, y: -8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96, y: -4 }}
      className="fixed inset-x-3 top-[76px] z-50 rounded-[20px] bg-card p-4 shadow-[var(--fy-pop)] sm:absolute sm:inset-x-auto sm:right-[-8px] sm:top-[calc(100%+12px)] sm:w-[350px]"
    >
      <div className="mb-2.5 flex items-center justify-between">
        <p className="font-semibold">Aktivitas Booking</p>
        <button type="button" onClick={onSelect} className="text-xs font-semibold text-[var(--fy-text)] hover:underline">
          Lihat semua
        </button>
      </div>
      <ul className="grid gap-1.5">
        {bookings.slice(0, 4).map((b, i) => (
          <li key={b.id}>
            <button
              type="button"
              onClick={onSelect}
              className="flex w-full items-start gap-3 rounded-[14px] p-2.5 text-left text-[13px] text-muted-foreground transition-colors hover:bg-muted"
            >
              <Avatar name={b.booker_name} tint={AVATAR_TINTS[i % AVATAR_TINTS.length]} size={34} />
              <span className="min-w-0">
                <b className="font-semibold text-foreground">{b.booker_name}</b>{" "}
                {b.status === "confirmed" ? "memesan" : "membatalkan"}{" "}
                <b className="font-semibold text-foreground">{b.room?.name ?? `Ruang #${b.room_id}`}</b>
                <span className="mt-0.5 block text-xs text-[var(--fy-faint)]">
                  {fmtShortDateId.format(parseIso(b.booking_date))} · {formatTimeShort(b.start_time)}-{formatTimeShort(b.end_time)}
                </span>
              </span>
            </button>
          </li>
        ))}
        {bookings.length === 0 ? <li className="p-2 text-xs text-muted-foreground">Belum ada aktivitas.</li> : null}
      </ul>
    </motion.div>
  );
}

/* ----------------------------------------------------------- main component */

export default function RuangKitaDashboard({
  workspaceName = "RuangKita",
  userName = "Muh Naufal",
  userEmail = "admin@ruangkita.local",
  appVersion = "dev",
  accent: initialAccent = "#1d7347",
  theme: initialTheme = "light",
  initialRoomId,
  onGoLanding,
  onLogout,
}: RuangKitaDashboardProps) {
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const [accent, setAccent] = useState(initialAccent);
  const [weekStart, setWeekStart] = useState<0 | 1>(1);
  const [view, setView] = useState<View>(initialRoomId ? "bookings" : "dashboard");
  const [query, setQuery] = useState("");
  const [tray, setTray] = useState(false);

  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthLoading, setHealthLoading] = useState(false);
  const [refreshToken, setRefreshToken] = useState(0);

  const [selectedRoomId, setSelectedRoomId] = useState<number>(initialRoomId ?? 0);
  const [selectedDate, setSelectedDate] = useState<string>(() => isoDate(noon()));

  const [roomModal, setRoomModal] = useState<{ open: boolean; room: Room | null }>({ open: false, room: null });
  const [deleteRoomTarget, setDeleteRoomTarget] = useState<Room | null>(null);
  const [bookingModal, setBookingModal] = useState<{ open: boolean; prefill: BookingPrefill }>({ open: false, prefill: {} });
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [toast, setToast] = useState<{ id: number; msg: string } | null>(null);

  const boardRef = useRef<HTMLElement | null>(null);
  const bellRef = useRef<HTMLButtonElement | null>(null);

  const say = useCallback((msg: string) => setToast({ id: Date.now(), msg }), []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const loadHealth = useCallback(async () => {
    setHealthLoading(true);
    try {
      const res = await api.getHealth();
      setHealth(res);
    } catch {
      setHealth({
        status: "error",
        app: workspaceName,
        version: appVersion,
        database: "disconnected",
        timestamp: new Date().toISOString(),
      });
    } finally {
      setHealthLoading(false);
    }
  }, [workspaceName, appVersion]);

  const loadAll = useCallback(async () => {
    try {
      const [dashRes, roomsRes, bookingsRes] = await Promise.all([
        api.getDashboard(),
        api.getRooms({ includeInactive: true }),
        api.getBookings(),
      ]);
      setDashboard(dashRes);
      setRooms(roomsRes.data);
      setBookings(bookingsRes.data);
      setSelectedRoomId((prev) => {
        if (prev && roomsRes.data.some((r) => r.id === prev)) return prev;
        return roomsRes.data.find((r) => r.is_active)?.id ?? roomsRes.data[0]?.id ?? 0;
      });
      setRefreshToken((n) => n + 1);
    } catch (err) {
      say(err instanceof ApiRequestError ? err.message : "Gagal memuat data RuangKita.");
    }
  }, [say]);

  useEffect(() => {
    void loadAll();
    void loadHealth();
  }, [loadAll, loadHealth]);

  const go = (v: View) => {
    setTray(false);
    setView(v);
    boardRef.current?.scrollTo({ top: 0 });
  };

  const openRoomSlots = (roomId: number) => {
    setSelectedRoomId(roomId);
    go("bookings");
  };

  const dark = theme === "dark";
  const q = query.trim().toLowerCase();
  const rootStyle = { "--fy-a": accent } as CSSProperties;

  return (
    <MotionConfig reducedMotion="user">
      <div className={`fy-root ${dark ? "fy-dark" : ""} w-full`} style={rootStyle}>
        <style>{STYLE}</style>
        <div className="mx-auto flex min-h-[100dvh] w-full max-w-[100rem] gap-[14px] p-2.5 sm:p-[14px] lg:h-[100dvh] lg:min-h-0 lg:overflow-hidden">
          <Sidebar
            view={view}
            onGo={go}
            workspaceName={workspaceName}
            activeBookings={dashboard?.stats.confirmed_bookings ?? 0}
            activeRooms={dashboard?.stats.active_rooms ?? 0}
            appVersion={health?.version ?? dashboard?.app_version ?? appVersion}
          />

          <div className="flex min-w-0 flex-1 flex-col gap-2.5 sm:gap-[14px] lg:min-h-0">
            <motion.header
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: E_OUT }}
              className="relative z-30 flex items-center gap-2 rounded-[22px] bg-muted p-2.5 sm:gap-3 sm:rounded-[26px] sm:px-4 sm:py-3"
            >
              <span className="grid h-11 w-11 flex-none place-items-center lg:hidden" title={workspaceName}>
                <Logo className="h-9 w-9 text-[var(--fy-mark)]" />
              </span>

              <form role="search" className="relative min-w-0 flex-1 sm:max-w-[380px]" onSubmit={(e) => e.preventDefault()}>
                <label htmlFor="rk-search" className="sr-only">
                  Cari ruang atau booking
                </label>
                <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-foreground" aria-hidden="true" />
                <input
                  id="rk-search"
                  type="search"
                  autoComplete="off"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setQuery("");
                  }}
                  placeholder={
                    view === "rooms"
                      ? "Cari nama, kode, atau fasilitas ruang"
                      : view === "bookings"
                        ? "Cari kode booking, pemesan, atau ruang"
                        : "Cari ruang atau booking"
                  }
                  className="h-11 w-full rounded-full border-0 bg-card pl-11 pr-4 text-[14.5px] text-foreground outline-none placeholder:text-[var(--fy-faint)] focus-visible:shadow-[0_0_0_3px_var(--muted),0_0_0_5px_var(--fy-600)] sm:h-12 sm:pl-12 [&::-webkit-search-cancel-button]:hidden"
                />
              </form>

              <div className="ml-auto flex items-center gap-1.5 sm:gap-3">
                <motion.button
                  type="button"
                  whileHover={{ y: -2 }}
                  onClick={() => setTheme(dark ? "light" : "dark")}
                  aria-label={dark ? "Ganti ke tema terang" : "Ganti ke tema gelap"}
                  className="fy-focus grid h-11 w-11 place-items-center rounded-full bg-card sm:h-12 sm:w-12"
                >
                  {dark ? <Sun className="h-5 w-5" strokeWidth={1.8} /> : <Moon className="h-5 w-5" strokeWidth={1.8} />}
                </motion.button>

                <div className="sm:relative">
                  <motion.button
                    ref={bellRef}
                    type="button"
                    whileHover={{ y: -2 }}
                    onClick={() => setTray((o) => !o)}
                    aria-expanded={tray}
                    aria-label="Aktivitas booking terbaru"
                    className="fy-focus relative grid h-11 w-11 place-items-center rounded-full bg-card sm:h-12 sm:w-12"
                  >
                    <Bell className="h-5 w-5" strokeWidth={1.8} />
                    {(dashboard?.stats.today_bookings ?? 0) > 0 ? (
                      <span aria-hidden="true" className="absolute right-[11px] top-[10px] h-2 w-2 rounded-full bg-[var(--fy-rose)] shadow-[0_0_0_2px_var(--card)] sm:right-[13px] sm:top-3" />
                    ) : null}
                  </motion.button>
                  <AnimatePresence>
                    {tray ? (
                      <ActivityTray
                        bookings={bookings}
                        bellRef={bellRef}
                        onClose={() => setTray(false)}
                        onSelect={() => {
                          setTray(false);
                          go("bookings");
                        }}
                      />
                    ) : null}
                  </AnimatePresence>
                </div>

                <button
                  type="button"
                  onClick={() => go("settings")}
                  aria-label={`Pengaturan untuk ${userName}`}
                  className="fy-focus hidden items-center gap-3 rounded-full py-0.5 pl-0.5 pr-1.5 text-left sm:flex"
                >
                  <Avatar name={userName} tint="#f4c9b4" size={44} />
                  <span className="hidden xl:grid">
                    <span className="max-w-[180px] truncate text-[15px] font-medium leading-tight">{userName}</span>
                    <span className="max-w-[180px] truncate text-[12.5px] text-muted-foreground">{userEmail} · Admin</span>
                  </span>
                </button>

                {onGoLanding ? (
                  <button
                    type="button"
                    onClick={onGoLanding}
                    title="Lihat Landing Page"
                    aria-label="Lihat Landing Page"
                    className="fy-focus grid h-11 w-11 place-items-center rounded-full bg-card text-foreground sm:h-12 sm:w-12"
                  >
                    <Home className="h-5 w-5" strokeWidth={1.8} />
                  </button>
                ) : null}

                {onLogout ? (
                  <button
                    type="button"
                    onClick={onLogout}
                    title="Keluar"
                    aria-label="Keluar dari akun"
                    className="fy-focus grid h-11 w-11 place-items-center rounded-full bg-[var(--fy-rose-bg)] text-[var(--fy-rose)] sm:h-12 sm:w-12"
                  >
                    <LogOut className="h-5 w-5" strokeWidth={1.8} />
                  </button>
                ) : null}
              </div>
            </motion.header>

            <motion.main
              ref={(el: HTMLElement | null) => {
                boardRef.current = el;
              }}
              aria-labelledby={`fy-h-${view}`}
              className="fy-scroll min-w-0 flex-1 rounded-[22px] bg-muted px-2.5 pb-28 pt-6 sm:rounded-[26px] sm:px-[22px] lg:min-h-0 lg:overflow-y-auto lg:pb-[22px]"
            >
              <AnimatePresence mode="wait">
                <motion.div key={view} variants={viewV} initial="hidden" animate="show" exit="exit" className="lg:flex lg:min-h-full lg:flex-col">
                  {view === "dashboard" ? (
                    <DashboardView
                      q={q}
                      dashboard={dashboard}
                      health={health}
                      healthLoading={healthLoading}
                      onRefreshHealth={() => void loadHealth()}
                      onNewRoom={() => setRoomModal({ open: true, room: null })}
                      onNewBooking={(prefill = {}) => setBookingModal({ open: true, prefill })}
                      onOpenRoomSlots={openRoomSlots}
                      onGo={go}
                    />
                  ) : view === "rooms" ? (
                    <RoomsView
                      q={q}
                      rooms={rooms}
                      onCreate={() => setRoomModal({ open: true, room: null })}
                      onEdit={(room) => setRoomModal({ open: true, room })}
                      onDelete={(room) => setDeleteRoomTarget(room)}
                      onCheckAvailability={openRoomSlots}
                    />
                  ) : view === "bookings" ? (
                    <BookingsView
                      q={q}
                      rooms={rooms}
                      bookings={bookings}
                      selectedRoomId={selectedRoomId}
                      selectedDate={selectedDate}
                      onSelectRoom={setSelectedRoomId}
                      onSelectDate={setSelectedDate}
                      onNewBooking={(prefill = {}) => setBookingModal({ open: true, prefill })}
                      onCancelRequest={(booking) => setCancelTarget(booking)}
                    />
                  ) : view === "calendar" ? (
                    <CalendarView
                      q={q}
                      rooms={rooms}
                      weekStart={weekStart}
                      refreshToken={refreshToken}
                      onNewBooking={(prefill = {}) => setBookingModal({ open: true, prefill })}
                    />
                  ) : (
                    <SettingsView
                      theme={theme}
                      onTheme={setTheme}
                      accent={accent}
                      onAccent={(hex) => {
                        setAccent(hex);
                        say(`Warna aksen diubah ke ${ACCENTS.find((a) => a.hex === hex)?.label ?? hex}`);
                      }}
                      weekStart={weekStart}
                      onWeekStart={(w) => {
                        setWeekStart(w);
                        say(`Awal minggu diatur ke ${w === 1 ? "Senin" : "Minggu"}`);
                      }}
                      health={health}
                      healthLoading={healthLoading}
                      onRefreshHealth={() => void loadHealth()}
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            </motion.main>
          </div>
        </div>

        <MobileTabBar view={view} onGo={go} activeBookings={dashboard?.stats.confirmed_bookings ?? 0} />

        <AnimatePresence>
          {roomModal.open ? (
            <RoomModal
              room={roomModal.room}
              onClose={() => setRoomModal({ open: false, room: null })}
              onSaved={(msg) => {
                setRoomModal({ open: false, room: null });
                say(msg);
                void loadAll();
              }}
            />
          ) : null}

          {deleteRoomTarget ? (
            <DeleteRoomModal
              room={deleteRoomTarget}
              onClose={() => setDeleteRoomTarget(null)}
              onDeleted={(msg) => {
                setDeleteRoomTarget(null);
                say(msg);
                void loadAll();
              }}
            />
          ) : null}

          {bookingModal.open ? (
            <BookingModal
              rooms={rooms}
              prefill={bookingModal.prefill}
              onClose={() => setBookingModal({ open: false, prefill: {} })}
              onCreated={(msg) => {
                setBookingModal({ open: false, prefill: {} });
                say(msg);
                void loadAll();
              }}
            />
          ) : null}

          {cancelTarget ? (
            <CancelBookingModal
              booking={cancelTarget}
              onClose={() => setCancelTarget(null)}
              onCancelled={(msg) => {
                setCancelTarget(null);
                say(msg);
                void loadAll();
              }}
            />
          ) : null}
        </AnimatePresence>

        <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[84px] z-[70] flex justify-center px-4 lg:bottom-6">
          <AnimatePresence>
            {toast ? (
              <motion.p
                key={toast.id}
                initial={{ opacity: 0, y: 18, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, transition: { duration: 0.25, ease: E_IN } }}
                transition={{ type: "spring", bounce: 0, duration: 0.4 }}
                className="max-w-full rounded-full bg-[var(--fy-950)] px-[18px] py-3 text-sm font-medium text-[#f1f8f3] shadow-[0_16px_40px_-14px_rgb(13_58_35/0.6)]"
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
