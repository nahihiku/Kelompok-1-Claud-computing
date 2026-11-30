export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: "admin" | "user";
  avatar: string | null;
  has_google: boolean;
}

export interface Room {
  id: number;
  code: string;
  name: string;
  capacity: number;
  facilities: string[];
  hourly_rate: number;
  is_active: boolean;
  confirmed_bookings_count?: number;
  created_at?: string;
  updated_at?: string;
}

export interface Booking {
  id: number;
  booking_code: string;
  user_id?: number | null;
  room_id: number;
  booker_name: string;
  booker_email: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  duration_hours: number;
  participants_count: number;
  total_price: number;
  status: "confirmed" | "cancelled";
  cancelled_at: string | null;
  cancellation_fee: number;
  notes: string | null;
  room?: Room;
  created_at?: string;
}

export interface AvailabilitySlot {
  start_time: string;
  end_time: string;
  available: boolean;
  booking: {
    id: number;
    booking_code: string;
    booker_name: string;
    start_time: string;
    end_time: string;
    participants_count: number;
  } | null;
}

export interface AvailabilityResponse {
  room: Room;
  date: string;
  operating_hours: {
    open: string;
    close: string;
    min_duration_hours: number;
    max_duration_hours: number;
  };
  summary: {
    total_slots: number;
    available_slots: number;
    booked_slots: number;
  };
  slots: AvailabilitySlot[];
  bookings: Booking[];
}

export interface CalendarResponse {
  month: string;
  start_date: string;
  end_date: string;
  total_bookings: number;
  bookings: Booking[];
  by_date: Record<string, Booking[]>;
}

export interface WeeklyDayStat {
  date: string;
  short: string;
  full: string;
  booked_hours: number;
  bookings_count: number;
  occupancy_pct: number;
  is_today: boolean;
  is_future: boolean;
}

export interface DashboardResponse {
  app_version: string;
  stats: {
    total_rooms: number;
    active_rooms: number;
    confirmed_bookings: number;
    cancelled_bookings: number;
    today_bookings: number;
    total_revenue: number;
    confirmed_revenue: number;
    cancellation_fees: number;
    confirmed_pct: number;
  };
  weekly_analytics: WeeklyDayStat[];
  next_booking: Booking | null;
  recent_bookings: Booking[];
  rooms: Room[];
  rules: {
    open_hour: number;
    close_hour: number;
    min_duration_hours: number;
    max_duration_hours: number;
    late_cancel_hours: number;
    late_cancel_fee_percent: number;
  };
}

export interface HealthResponse {
  status: string;
  app: string;
  version: string;
  database: string;
  timestamp: string;
}

export interface InitialAppState {
  appVersion: string;
  activeBookingsCount: number;
  rooms: Room[];
  authUser: AuthUser | null;
  googleEnabled: boolean;
  initialPath?: string;
}

export interface RoomPayload {
  code: string;
  name: string;
  capacity: number;
  facilities: string[];
  hourly_rate: number;
  is_active: boolean;
}

export interface BookingPayload {
  room_id: number;
  booker_name: string;
  booker_email: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  participants_count: number;
  notes?: string;
}

export interface MyBookingPayload {
  room_id: number;
  booker_name?: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  participants_count: number;
  notes?: string;
}

export class ApiRequestError extends Error {
  status: number;
  fieldErrors: Record<string, string[]>;

  constructor(message: string, status: number, fieldErrors: Record<string, string[]> = {}) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

function getCsrfToken(): string {
  if (typeof document === "undefined") return "";
  return document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? "";
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const csrf = getCsrfToken();
  const method = (options.method ?? "GET").toUpperCase();
  const extraHeaders: Record<string, string> = {};
  if (csrf && method !== "GET" && method !== "HEAD") {
    extraHeaders["X-CSRF-TOKEN"] = csrf;
  }

  const response = await fetch(url, {
    credentials: "same-origin",
    ...options,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      ...extraHeaders,
      ...(options.headers ?? {}),
    },
  });

  const text = await response.text();
  let payload: Record<string, unknown> = {};
  if (text) {
    try {
      payload = JSON.parse(text) as Record<string, unknown>;
    } catch {
      payload = { message: text };
    }
  }

  if (!response.ok) {
    const errors = (payload.errors as Record<string, string[]> | undefined) ?? {};
    const firstFieldError = Object.values(errors)[0]?.[0];
    const message =
      firstFieldError ||
      (typeof payload.message === "string" ? payload.message : `Permintaan gagal (HTTP ${response.status}).`);

    throw new ApiRequestError(message, response.status, errors);
  }

  return payload as T;
}

export const api = {
  // Public & health
  getHealth: () => request<HealthResponse>("/health"),
  getDashboard: () => request<DashboardResponse>("/api/dashboard"),
  getRooms: (params?: { includeInactive?: boolean; search?: string }) => {
    const qs = new URLSearchParams();
    if (params?.includeInactive) qs.set("include_inactive", "1");
    if (params?.search) qs.set("search", params.search);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<{ data: Room[] }>(`/api/rooms${suffix}`);
  },
  getAvailability: (roomId: number, date: string) =>
    request<AvailabilityResponse>(`/api/rooms/${roomId}/availability?date=${encodeURIComponent(date)}`),
  getCalendar: (month: string, roomId?: number) => {
    const qs = new URLSearchParams({ month });
    if (roomId) qs.set("room_id", String(roomId));
    return request<CalendarResponse>(`/api/calendar?${qs.toString()}`);
  },

  // Auth
  me: () => request<{ user: AuthUser | null; google_enabled: boolean }>("/auth/me"),
  login: (payload: { email: string; password: string; remember?: boolean }) =>
    request<{ message: string; user: AuthUser }>("/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  register: (payload: { name: string; email: string; password: string; password_confirmation: string }) =>
    request<{ message: string; user: AuthUser }>("/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  logout: () =>
    request<{ message: string }>("/auth/logout", {
      method: "POST",
    }),

  // User Portal (session-authenticated, scoped to own bookings)
  getMyBookings: () => request<{ data: Booking[] }>("/my/bookings"),
  createMyBooking: (payload: MyBookingPayload) =>
    request<{ message: string; data: Booking }>("/my/bookings", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  cancelMyBooking: (id: number) =>
    request<{ message: string; fee_applied: boolean; cancellation_fee: number; data: Booking }>(
      `/my/bookings/${id}/cancel`,
      { method: "POST" }
    ),

  // Admin Portal (role: admin)
  createRoom: (payload: RoomPayload) =>
    request<{ message: string; data: Room }>("/admin/rooms", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateRoom: (id: number, payload: Partial<RoomPayload>) =>
    request<{ message: string; data: Room }>(`/admin/rooms/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  deleteRoom: (id: number) =>
    request<{ message: string }>(`/admin/rooms/${id}`, {
      method: "DELETE",
    }),
  getBookings: (params?: { date?: string; roomId?: number; status?: string; search?: string }) => {
    const qs = new URLSearchParams();
    if (params?.date) qs.set("date", params.date);
    if (params?.roomId) qs.set("room_id", String(params.roomId));
    if (params?.status) qs.set("status", params.status);
    if (params?.search) qs.set("search", params.search);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<{ data: Booking[] }>(`/admin/bookings${suffix}`);
  },
  createBooking: (payload: BookingPayload) =>
    request<{ message: string; data: Booking }>("/admin/bookings", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  cancelBooking: (id: number) =>
    request<{ message: string; fee_applied: boolean; cancellation_fee: number; data: Booking }>(
      `/admin/bookings/${id}/cancel`,
      { method: "POST" }
    ),
};

export function formatRupiah(amount: number): string {
  return `Rp ${new Intl.NumberFormat("id-ID").format(Math.round(amount))}`;
}

export function formatTimeShort(time: string): string {
  return time.slice(0, 5);
}
