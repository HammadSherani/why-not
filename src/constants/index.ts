export const API_ROUTES = {
  health: "/api/health",
} as const;

export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_SERVER_ERROR: 500,
  SERVICE_UNAVAILABLE: 503,
} as const;

/** Email OTP timing, shared by the server (enforces it) and the OTP screen (shows countdowns). */
export const OTP = {
  LENGTH: 6,
  TTL_SECONDS: 10 * 60,
  RESEND_COOLDOWN_SECONDS: 60,
  MAX_ATTEMPTS: 5,
} as const;
