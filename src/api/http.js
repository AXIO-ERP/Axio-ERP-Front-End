import axios from "axios";
import {
  getAccessToken,
  setAccessToken,
  clearAccessToken,
  getTokenVersion,
  getSessionGeneration,
} from "@/features/auth/tokenStore.js";

// Single shared Axios instance. The base URL comes from the environment
// (.env.development), and the Vite dev proxy forwards /api to the backend.
export const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  withCredentials: true,
});

// Returns the payload of the standard envelope { success, data, meta, error }.
// 204 responses have no body, so they yield undefined.
export const unwrap = (response) =>
  response.status === 204 ? undefined : response.data?.data;

// Error for work that belongs to a session that no longer exists.
export function supersededError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

const SESSION_CHANGED = "SESSION_CHANGED";

// Requests that set `skipAuth: true` (login, refresh, logout) never carry the
// Bearer token and never trigger the refresh-and-retry logic below.
//
// Every authenticated request records the session generation it was sent under.
http.interceptors.request.use((config) => {
  if (config.skipAuth) return config;

  const token = getAccessToken();

  // A replay is allowed only inside the very session the request started in.
  // This re-check runs at send time, so a logout or login between the decision
  // to retry and the actual re-send cannot slip through.
  if (config._retry) {
    if (config.sessionGeneration !== getSessionGeneration() || !token) {
      throw supersededError(
        SESSION_CHANGED,
        "Session changed before the retry",
      );
    }
    config.headers.Authorization = `Bearer ${token}`;
    config.sentVersion = getTokenVersion();
    return config;
  }

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
    config.hadToken = true; // this request really carried an access token
    config.sessionGeneration = getSessionGeneration(); // the session it belongs to
    config.sentVersion = getTokenVersion(); // token version at send time
  }
  return config;
});

// Single-flight refresh PER SESSION GENERATION.
//  - Callers of the same generation share one POST /auth/refresh.
//  - A caller from a newer generation never joins an older generation's refresh.
//  - A result is applied only if the generation AND the token version are unchanged
//    since the request started; otherwise it is discarded (REFRESH_SUPERSEDED) and
//    can neither store a token nor clear newer state.
let refreshState = null; // { generation, promise }

export function refreshSession() {
  const generation = getSessionGeneration();
  if (refreshState && refreshState.generation === generation) {
    return refreshState.promise;
  }

  const startVersion = getTokenVersion();
  const isCurrent = () =>
    getSessionGeneration() === generation && getTokenVersion() === startVersion;

  const promise = http
    .post("/auth/refresh", null, { skipAuth: true }) // no body; the HttpOnly cookie is sent by the browser
    .then((response) => {
      if (!isCurrent()) {
        throw supersededError(
          "REFRESH_SUPERSEDED",
          "Refresh superseded by a newer authentication change",
        );
      }
      const data = unwrap(response);
      if (!data?.accessToken) throw new Error("Unexpected refresh response");

      setAccessToken(data.accessToken); // same session: generation unchanged
      return {
        user: data.user,
        accessTokenExpiresAtUtc: data.accessTokenExpiresAtUtc,
      };
    })
    .catch((error) => {
      if (isCurrent()) clearAccessToken(); // a stale failure never clears newer state
      throw error;
    })
    .finally(() => {
      if (refreshState?.promise === promise) refreshState = null;
    });

  refreshState = { generation, promise };
  return promise;
}

// Successful responses: an authenticated response that belongs to a session that
// has since ended or been replaced is rejected, so stale data can never reach
// application code or the query cache of a newer session. Requests without
// `hadToken` (login, refresh, logout and any token-less request) are never touched.
//
// On an eligible 401: refresh once (shared per session), then retry the original
// request once, and only if it still belongs to the active session.
http.interceptors.response.use(
  (response) => {
    const config = response.config;
    if (
      config?.hadToken &&
      config.sessionGeneration !== getSessionGeneration()
    ) {
      return Promise.reject(
        supersededError(
          SESSION_CHANGED,
          "Session changed before the response arrived",
        ),
      );
    }
    return response;
  },
  async (error) => {
    const config = error.config;
    const eligible =
      error.response?.status === 401 && // never for 403 or other statuses
      config &&
      !config.skipAuth && // never for login, refresh or logout
      config.hadToken && // never when the request carried no access token
      !config._retry; // at most one retry per request

    if (!eligible) return Promise.reject(error);

    // Session identity decides, never the token string. A request from an ended
    // or replaced session is rejected and never replayed under another identity.
    const generation = config.sessionGeneration;
    if (generation !== getSessionGeneration()) return Promise.reject(error);

    config._retry = true;

    // Refresh unless the token has already been renewed since this request was sent.
    if (getTokenVersion() === config.sentVersion) {
      try {
        await refreshSession();
      } catch {
        // Failed or superseded: the outcome is read from the stores below.
      }
    }

    if (generation !== getSessionGeneration() || !getAccessToken()) {
      return Promise.reject(error);
    }

    try {
      return await http(config);
    } catch (retryError) {
      // The retry was refused because the session changed: report the original 401.
      if (retryError?.code === SESSION_CHANGED) return Promise.reject(error);
      throw retryError;
    }
  },
);
