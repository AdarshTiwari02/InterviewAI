const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "/api";

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new ApiError(`The account service returned an invalid response (${response.status}).`, response.status);
  }
  if (!response.ok) {
    const detail =
      typeof body === "object" &&
      body !== null &&
      "detail" in body &&
      typeof body.detail === "string"
        ? body.detail
        : `Request failed (${response.status}).`;
    throw new ApiError(detail, response.status);
  }
  return body as T;
}

export type AuthUser = {
  user_id: string;
  login_id: string;
  full_name: string;
};

export type SignupPayload = {
  login_id: string;
  password: string;
  full_name?: string;
};

export type LoginPayload = {
  login_id: string;
  password: string;
};

export const api = {
  signup: (payload: SignupPayload) =>
    request<AuthUser>("/auth/signup", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  login: (payload: LoginPayload) =>
    request<AuthUser>("/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  me: () => request<AuthUser>("/auth/me"),

  logout: () =>
    request<{ ok: boolean }>("/auth/logout", {
      method: "POST",
    }),
};

export type ExperienceLevel =
  | "student_intern"
  | "fresher"
  | "mid_level"
  | "senior"
  | "lead_architect";

export type UserProfilePayload = {
  experience_level: ExperienceLevel;
  target_roles: string[];
  target_company_types: string[];
  linkedin_url?: string | null;
  github_url?: string | null;
  project_links: string[];
  preparing_specific_role: boolean;
  company_name?: string | null;
  job_title?: string | null;
  job_description_text?: string | null;
};

export type UserProfileResponse = UserProfilePayload & {
  user_id: string;
};

export const profileApi = {
  upsertProfile: (userId: string, payload: UserProfilePayload) =>
    request<UserProfileResponse>(`/profiles/${userId}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  getProfile: (userId: string) =>
    request<UserProfileResponse>(`/profiles/${userId}`),
};
