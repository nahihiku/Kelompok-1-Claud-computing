import React, { useState } from "react";
import { ArrowLeft, Building2, Eye, EyeOff, AlertCircle } from "lucide-react";

const GoogleIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 48 48">
    <path
      fill="#FFC107"
      d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s12-5.373 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-2.641-.21-5.236-.611-7.743z"
    />
    <path
      fill="#FF3D00"
      d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z"
    />
    <path
      fill="#4CAF50"
      d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238C29.211 35.091 26.715 36 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z"
    />
    <path
      fill="#1976D2"
      d="M43.611 20.083H42V20H24v8h11.303c-.792 2.237-2.231 4.166-4.087 5.571l6.19 5.238C42.022 35.026 44 30.038 44 24c0-2.641-.21-5.236-.611-7.743z"
    />
  </svg>
);

export interface Testimonial {
  avatarSrc?: string;
  initials: string;
  tint: string;
  name: string;
  handle: string;
  text: string;
}

export interface AuthFormValues {
  mode: "login" | "register";
  name: string;
  email: string;
  password: string;
  passwordConfirmation: string;
  rememberMe: boolean;
}

interface SignInPageProps {
  mode?: "login" | "register";
  title?: React.ReactNode;
  description?: React.ReactNode;
  heroImageSrc?: string;
  testimonials?: Testimonial[];
  errorMessage?: string | null;
  infoMessage?: string | null;
  googleEnabled?: boolean;
  submitting?: boolean;
  onModeChange?: (mode: "login" | "register") => void;
  onSubmitAuth?: (values: AuthFormValues) => void | Promise<void>;
  onGoogleSignIn?: () => void;
  onBackHome?: () => void;
}

const GlassInputWrapper = ({ children }: { children: React.ReactNode }) => (
  <div className="rounded-2xl border border-border bg-card/80 backdrop-blur-sm transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20">
    {children}
  </div>
);

const TestimonialCard = ({ testimonial, delay }: { testimonial: Testimonial; delay: string }) => (
  <div
    className={`animate-testimonial ${delay} flex w-64 items-start gap-3 rounded-3xl border border-white/15 bg-black/55 p-5 text-white backdrop-blur-xl`}
  >
    <span
      className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl text-xs font-bold text-[#131a15]"
      style={{ background: testimonial.tint }}
    >
      {testimonial.initials}
    </span>
    <div className="text-sm leading-snug">
      <p className="font-medium">{testimonial.name}</p>
      <p className="text-xs text-white/65">{testimonial.handle}</p>
      <p className="mt-1.5 text-xs leading-relaxed text-white/85">{testimonial.text}</p>
    </div>
  </div>
);

const DEFAULT_TESTIMONIALS: Testimonial[] = [
  {
    initials: "TP",
    tint: "#cdeccf",
    name: "Tim Produk RuangKita",
    handle: "@produk",
    text: "Cek slot ruang Merapi langsung kelihatan per jam, tidak ada lagi jadwal rapat bentrok.",
  },
  {
    initials: "DE",
    tint: "#cfd6f7",
    name: "Divisi Engineering",
    handle: "@engineering",
    text: "Booking Ruang Bromo buat sprint review tinggal klik slot kosong, langsung terkonfirmasi.",
  },
  {
    initials: "KS",
    tint: "#f4c9b4",
    name: "Komunitas Startup",
    handle: "@coworking",
    text: "Masuk pakai akun member atau Google, seluruh riwayat booking dan aturan denda jelas.",
  },
];

export const SignInPage: React.FC<SignInPageProps> = ({
  mode = "login",
  title,
  description,
  heroImageSrc,
  testimonials = DEFAULT_TESTIMONIALS,
  errorMessage = null,
  infoMessage = null,
  googleEnabled = false,
  submitting = false,
  onModeChange,
  onSubmitAuth,
  onGoogleSignIn,
  onBackHome,
}) => {
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [rememberMe, setRememberMe] = useState(true);

  const isRegister = mode === "register";

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmitAuth?.({
      mode,
      name,
      email,
      password,
      passwordConfirmation,
      rememberMe,
    });
  };

  const fillDemo = (demoEmail: string) => {
    onModeChange?.("login");
    setEmail(demoEmail);
    setPassword("password123");
  };

  return (
    <div className="flex min-h-[100dvh] w-full flex-col bg-background text-foreground md:flex-row">
      {/* Left column: sign-in / register form */}
      <section className="flex flex-1 items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="mb-6 flex items-center justify-between">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-muted-foreground transition hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Kembali ke Beranda
            </button>

            <span className="inline-flex items-center gap-2 text-sm font-bold text-foreground">
              <Building2 className="h-4 w-4 text-primary" />
              RuangKita
            </span>
          </div>

          <div className="flex flex-col gap-5">
            <div>
              <h1 className="animate-element animate-delay-100 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
                {title ?? (isRegister ? "Buat Akun RuangKita" : "Selamat Datang Kembali")}
              </h1>
              <p className="animate-element animate-delay-200 mt-2 text-sm text-muted-foreground">
                {description ??
                  (isRegister
                    ? "Daftar sebagai member untuk memesan ruang meeting dan memantau jadwal Anda."
                    : "Masuk ke workspace RuangKita untuk mengelola ruang atau memesan slot meeting.")}
              </p>
            </div>

            {errorMessage ? (
              <div className="flex items-start gap-2.5 rounded-2xl border border-red-500/30 bg-red-500/10 p-3.5 text-sm text-red-700 dark:text-red-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            ) : null}

            {infoMessage ? (
              <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
                {infoMessage}
              </div>
            ) : null}

            <form className="space-y-4" onSubmit={handleSubmit}>
              {isRegister ? (
                <div className="animate-element animate-delay-200">
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Nama Lengkap
                  </label>
                  <GlassInputWrapper>
                    <input
                      name="name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Masukkan nama lengkap"
                      className="w-full rounded-2xl bg-transparent p-3.5 text-sm focus:outline-none"
                    />
                  </GlassInputWrapper>
                </div>
              ) : null}

              <div className="animate-element animate-delay-300">
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Alamat Email
                </label>
                <GlassInputWrapper>
                  <input
                    name="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@perusahaan.com"
                    className="w-full rounded-2xl bg-transparent p-3.5 text-sm focus:outline-none"
                  />
                </GlassInputWrapper>
              </div>

              <div className="animate-element animate-delay-400">
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Kata Sandi
                </label>
                <GlassInputWrapper>
                  <div className="relative">
                    <input
                      name="password"
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimal 6 karakter"
                      className="w-full rounded-2xl bg-transparent p-3.5 pr-12 text-sm focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                      className="absolute inset-y-0 right-3 flex items-center"
                    >
                      {showPassword ? (
                        <EyeOff className="h-5 w-5 text-muted-foreground transition-colors hover:text-foreground" />
                      ) : (
                        <Eye className="h-5 w-5 text-muted-foreground transition-colors hover:text-foreground" />
                      )}
                    </button>
                  </div>
                </GlassInputWrapper>
              </div>

              {isRegister ? (
                <div className="animate-element animate-delay-500">
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Konfirmasi Kata Sandi
                  </label>
                  <GlassInputWrapper>
                    <input
                      name="password_confirmation"
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={6}
                      value={passwordConfirmation}
                      onChange={(e) => setPasswordConfirmation(e.target.value)}
                      placeholder="Ulangi kata sandi"
                      className="w-full rounded-2xl bg-transparent p-3.5 text-sm focus:outline-none"
                    />
                  </GlassInputWrapper>
                </div>
              ) : (
                <div className="animate-element animate-delay-500 flex items-center justify-between text-sm">
                  <label className="flex cursor-pointer items-center gap-2.5">
                    <input
                      type="checkbox"
                      name="rememberMe"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="custom-checkbox"
                    />
                    <span className="text-foreground/90">Ingat sesi saya</span>
                  </label>
                  <span className="text-xs text-muted-foreground">Akses aman sesi Laravel</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="animate-element animate-delay-600 w-full rounded-2xl bg-primary py-3.5 text-sm font-semibold text-primary-foreground transition hover:opacity-95 disabled:opacity-60"
              >
                {submitting ? "Memproses..." : isRegister ? "Daftar & Masuk" : "Masuk ke Workspace"}
              </button>
            </form>

            <div className="animate-element animate-delay-700 relative flex items-center justify-center py-1">
              <span className="w-full border-t border-border" />
              <span className="absolute bg-background px-4 text-xs font-medium text-muted-foreground">
                Atau lanjutkan dengan
              </span>
            </div>

            <button
              type="button"
              onClick={onGoogleSignIn}
              className="animate-element animate-delay-800 flex w-full items-center justify-center gap-3 rounded-2xl border border-border bg-card py-3.5 text-sm font-medium transition-colors hover:bg-secondary"
            >
              <GoogleIcon />
              Lanjutkan dengan Google
              {!googleEnabled ? (
                <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                  OAuth2
                </span>
              ) : null}
            </button>

            {/* Quick demo helpers */}
            <div className="animate-element animate-delay-800 rounded-2xl border border-border bg-card/70 p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Akun Demo Cepat (Password: password123)
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => fillDemo("admin@ruangkita.local")}
                  className="rounded-xl border border-border bg-muted px-3 py-2 text-left text-xs transition hover:border-primary"
                >
                  <span className="block font-semibold text-foreground">Admin Pengelola</span>
                  <span className="block truncate text-[11px] text-muted-foreground">admin@ruangkita.local</span>
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo("user@ruangkita.local")}
                  className="rounded-xl border border-border bg-muted px-3 py-2 text-left text-xs transition hover:border-primary"
                >
                  <span className="block font-semibold text-foreground">User Member</span>
                  <span className="block truncate text-[11px] text-muted-foreground">user@ruangkita.local</span>
                </button>
              </div>
            </div>

            <p className="animate-element animate-delay-900 text-center text-sm text-muted-foreground">
              {isRegister ? "Sudah punya akun? " : "Belum punya akun? "}
              <button
                type="button"
                onClick={() => onModeChange?.(isRegister ? "login" : "register")}
                className="font-semibold text-primary hover:underline"
              >
                {isRegister ? "Masuk di sini" : "Buat Akun Baru"}
              </button>
            </p>
          </div>
        </div>
      </section>

      {/* Right column: hero visual + testimonials */}
      <section className="relative hidden flex-1 p-4 md:block">
        <div
          className="animate-slide-right animate-delay-300 absolute inset-4 overflow-hidden rounded-3xl"
          style={{
            background:
              "radial-gradient(circle at 20% 20%, #2d8a5b 0%, transparent 45%), radial-gradient(circle at 80% 30%, #4c60ef 0%, transparent 48%), linear-gradient(145deg, #091510 0%, #0d2118 55%, #070b14 100%)",
          }}
        >
          {heroImageSrc ? (
            <img
              src={heroImageSrc}
              alt="RuangKita Coworking Space"
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
              className="h-full w-full object-cover opacity-45 mix-blend-luminosity"
            />
          ) : null}
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
          <div className="absolute left-10 right-10 top-12 text-white">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-medium backdrop-blur">
              RuangKita Coworking Platform
            </span>
            <h2 className="mt-4 max-w-md text-3xl font-bold leading-snug tracking-tight">
              Kelola ruang meeting dan jadwal tim dalam satu alur yang rapi.
            </h2>
          </div>
        </div>

        {testimonials.length > 0 ? (
          <div className="absolute bottom-8 left-1/2 flex w-full -translate-x-1/2 justify-center gap-4 px-8">
            <TestimonialCard testimonial={testimonials[0]} delay="animate-delay-1000" />
            {testimonials[1] ? (
              <div className="hidden xl:flex">
                <TestimonialCard testimonial={testimonials[1]} delay="animate-delay-1200" />
              </div>
            ) : null}
            {testimonials[2] ? (
              <div className="hidden 2xl:flex">
                <TestimonialCard testimonial={testimonials[2]} delay="animate-delay-1400" />
              </div>
            ) : null}
          </div>
        ) : null}
      </section>
    </div>
  );
};

export default SignInPage;
