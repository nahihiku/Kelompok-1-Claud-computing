import "./bootstrap";
import "../css/app.css";

import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import HeroLanding from "@/components/ui/modren-and-stunning-hero-section";
import SignInPage, { type AuthFormValues } from "@/components/ui/sign-in";
import RuangKitaDashboard from "@/components/ruangkita-dashboard";
import UserPortal from "@/components/user-portal";
import { ApiRequestError, api, type AuthUser, type InitialAppState, type Room } from "@/lib/api";

type RoutePage = "landing" | "login" | "register" | "app";

function readInitialState(): InitialAppState {
  const el = document.getElementById("ruangkita-initial-data");
  if (!el?.textContent) {
    return {
      appVersion: "dev",
      activeBookingsCount: 0,
      rooms: [],
      authUser: null,
      googleEnabled: false,
      initialPath: "/",
    };
  }
  try {
    return JSON.parse(el.textContent) as InitialAppState;
  } catch {
    return {
      appVersion: "dev",
      activeBookingsCount: 0,
      rooms: [],
      authUser: null,
      googleEnabled: false,
      initialPath: "/",
    };
  }
}

function pageFromPathname(pathname: string, hasUser: boolean): RoutePage {
  if (pathname === "/login") return hasUser ? "app" : "login";
  if (pathname === "/register") return hasUser ? "app" : "register";
  if (pathname === "/app" || pathname === "/dashboard" || pathname === "/portal") {
    return hasUser ? "app" : "login";
  }
  return "landing";
}

function googleErrorText(code: string | null): string | null {
  if (!code) return null;
  if (code === "not_configured") {
    return "Login Google OAuth belum aktif karena GOOGLE_CLIENT_ID dan GOOGLE_CLIENT_SECRET di file .env belum diisi. Silakan isi kredensial Google Cloud Console di .env atau gunakan login email / akun demo.";
  }
  if (code === "missing_email") {
    return "Akun Google tidak menyertakan alamat email yang valid.";
  }
  if (code === "oauth_failed") {
    return "Autentikasi Google dibatalkan atau gagal. Silakan coba lagi.";
  }
  return "Login Google gagal diproses.";
}

function AppShell() {
  const initial = readInitialState();
  const [authUser, setAuthUser] = useState<AuthUser | null>(initial.authUser);
  const [rooms] = useState<Room[]>(initial.rooms ?? []);
  const [page, setPage] = useState<RoutePage>(() =>
    pageFromPathname(window.location.pathname, Boolean(initial.authUser))
  );
  const [pendingRoomId, setPendingRoomId] = useState<number | undefined>(undefined);
  const [authError, setAuthError] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return googleErrorText(params.get("google_error"));
  });
  const [submitting, setSubmitting] = useState(false);

  const navigate = (nextPage: RoutePage, pathOverride?: string) => {
    setAuthError(null);
    const targetPath =
      pathOverride ??
      (nextPage === "landing"
        ? "/"
        : nextPage === "login"
          ? "/login"
          : nextPage === "register"
            ? "/register"
            : "/app");

    if (window.location.pathname !== targetPath || window.location.search) {
      window.history.pushState({}, "", targetPath);
    }

    if (nextPage === "app" && !authUser) {
      setPage("login");
      return;
    }
    setPage(nextPage);
    window.scrollTo({ top: 0 });
  };

  useEffect(() => {
    const onPopState = () => {
      setPage(pageFromPathname(window.location.pathname, Boolean(authUser)));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [authUser]);

  const handleAuthSubmit = async (values: AuthFormValues) => {
    setAuthError(null);
    setSubmitting(true);
    try {
      const res =
        values.mode === "register"
          ? await api.register({
              name: values.name,
              email: values.email,
              password: values.password,
              password_confirmation: values.passwordConfirmation,
            })
          : await api.login({
              email: values.email,
              password: values.password,
              remember: values.rememberMe,
            });

      setAuthUser(res.user);
      window.history.pushState({}, "", "/app");
      setPage("app");
      window.scrollTo({ top: 0 });
    } catch (err) {
      setAuthError(err instanceof ApiRequestError ? err.message : "Autentikasi gagal.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = () => {
    window.location.href = "/auth/google/redirect";
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // Ignore logout network error and clear local session state
    }
    setAuthUser(null);
    setPendingRoomId(undefined);
    window.history.pushState({}, "", "/");
    setPage("landing");
    window.scrollTo({ top: 0 });
  };

  if (page === "login" || page === "register") {
    return (
      <SignInPage
        mode={page === "register" ? "register" : "login"}
        googleEnabled={initial.googleEnabled}
        errorMessage={authError}
        infoMessage={
          !initial.googleEnabled
            ? "Tips: Tombol Google akan otomatis mengarahkan ke OAuth2 begitu GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET diisi di .env. Sementara itu Anda dapat memakai akun demo di bawah."
            : null
        }
        submitting={submitting}
        onModeChange={(nextMode) => navigate(nextMode)}
        onSubmitAuth={handleAuthSubmit}
        onGoogleSignIn={handleGoogleLogin}
        onBackHome={() => navigate("landing")}
      />
    );
  }

  if (page === "app" && authUser) {
    if (authUser.role === "admin") {
      return (
        <RuangKitaDashboard
          workspaceName="RuangKita"
          userName={authUser.name}
          userEmail={authUser.email}
          appVersion={initial.appVersion}
          initialRoomId={pendingRoomId}
          onGoLanding={() => navigate("landing")}
          onLogout={() => void handleLogout()}
        />
      );
    }

    return (
      <UserPortal
        user={authUser}
        appVersion={initial.appVersion}
        initialRooms={rooms}
        initialRoomId={pendingRoomId}
        onGoLanding={() => navigate("landing")}
        onLogout={() => void handleLogout()}
      />
    );
  }

  return (
    <HeroLanding
      rooms={rooms}
      authUser={authUser}
      appVersion={initial.appVersion}
      onOpenLogin={() => navigate("login")}
      onOpenRegister={() => navigate("register")}
      onOpenPortal={() => navigate("app")}
      onStartBooking={(roomId) => {
        if (roomId) setPendingRoomId(roomId);
        if (authUser) {
          navigate("app");
        } else {
          navigate("login");
        }
      }}
    />
  );
}

const rootEl = document.getElementById("app");
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <AppShell />
    </StrictMode>
  );
}
