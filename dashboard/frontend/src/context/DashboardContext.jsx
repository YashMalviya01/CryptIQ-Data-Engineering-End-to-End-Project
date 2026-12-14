import {
  createContext,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { fetchDashboardData } from "../services/dashboardApi.js";
import { shouldReplaceSnapshot } from "../utils/snapshotVersion.js";

export const DashboardContext = createContext(null);

export const REFRESH_INTERVAL_OPTIONS = [
  { value: 60_000, label: "60 seconds" },
  { value: 120_000, label: "2 minutes" },
  { value: 300_000, label: "5 minutes" },
];

const DEFAULT_PREFERENCES = {
  autoRefresh: true,
  refreshIntervalMs: REFRESH_INTERVAL_OPTIONS[0].value,
};
const PREFERENCES_STORAGE_KEY = "cryptiq.refresh-preferences.v1";
const SNAPSHOT_NOTIFICATION = "Dashboard updated — new market snapshot received.";
const NOTIFICATION_DURATION_MS = 5_000;

const initialState = {
  data: null,
  loading: true,
  refreshing: false,
  checking: false,
  error: null,
  lastUpdated: null,
  lastFetchedAt: null,
  notification: null,
};

function readPreferences() {
  if (typeof window === "undefined") {
    return DEFAULT_PREFERENCES;
  }

  try {
    const stored = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (!stored) {
      return DEFAULT_PREFERENCES;
    }

    const parsed = JSON.parse(stored);
    const intervalIsValid = REFRESH_INTERVAL_OPTIONS.some(
      ({ value }) => value === parsed.refreshIntervalMs,
    );
    return {
      autoRefresh:
        typeof parsed.autoRefresh === "boolean"
          ? parsed.autoRefresh
          : DEFAULT_PREFERENCES.autoRefresh,
      refreshIntervalMs: intervalIsValid
        ? parsed.refreshIntervalMs
        : DEFAULT_PREFERENCES.refreshIntervalMs,
    };
  } catch {
    console.warn("Unable to read CRYPTIQ refresh preferences from local storage.");
    return DEFAULT_PREFERENCES;
  }
}

export function DashboardProvider({ children }) {
  const [state, setState] = useState(initialState);
  const [preferences, setPreferences] = useState(readPreferences);
  const [nextCheckAt, setNextCheckAt] = useState(null);
  const requestRef = useRef(null);
  const requestIdRef = useRef(0);
  const dataRef = useRef(null);
  const lastAttemptAtRef = useRef(null);
  const lastSuccessfulCheckAtRef = useRef(null);
  const notificationTimerRef = useRef(null);
  const scheduleNextCheckRef = useRef(null);

  const executeRefresh = useCallback((mode) => {
    if (requestRef.current) {
      return requestRef.current.promise;
    }

    const controller = new AbortController();
    const requestId = ++requestIdRef.current;
    lastAttemptAtRef.current = Date.now();
    setNextCheckAt(null);

    setState((current) => ({
      ...current,
      loading: current.data === null,
      refreshing: mode === "manual" && current.data !== null,
      checking: mode === "automatic" && current.data !== null,
    }));

    const promise = (async () => {
      try {
        const incomingData = await fetchDashboardData({
          signal: controller.signal,
        });
        if (requestId !== requestIdRef.current) {
          return;
        }

        const shouldUpdateData = shouldReplaceSnapshot(
          incomingData,
          dataRef.current,
        );
        const isNewSnapshot = dataRef.current !== null && shouldUpdateData;
        if (shouldUpdateData) {
          dataRef.current = incomingData;
        }

        const checkedAt = new Date().toISOString();
        lastSuccessfulCheckAtRef.current = Date.now();
        setState((current) => ({
          ...current,
          data: shouldUpdateData ? incomingData : current.data,
          loading: false,
          refreshing: false,
          checking: false,
          error: null,
          lastUpdated: shouldUpdateData
            ? incomingData.metadata.extracted_at ?? null
            : current.lastUpdated,
          lastFetchedAt: checkedAt,
          notification: isNewSnapshot
            ? SNAPSHOT_NOTIFICATION
            : current.notification,
        }));

        if (isNewSnapshot) {
          if (notificationTimerRef.current) {
            window.clearTimeout(notificationTimerRef.current);
          }
          notificationTimerRef.current = window.setTimeout(() => {
            setState((current) => ({ ...current, notification: null }));
            notificationTimerRef.current = null;
          }, NOTIFICATION_DURATION_MS);
        }
      } catch (error) {
        if (controller.signal.aborted || requestId !== requestIdRef.current) {
          return;
        }

        setState((current) => ({
          ...current,
          loading: false,
          refreshing: false,
          checking: false,
          error:
            error instanceof Error
              ? error.message
              : "Unable to load dashboard data. Please try again.",
        }));
      } finally {
        if (requestRef.current?.id === requestId) {
          lastAttemptAtRef.current = Date.now();
          requestRef.current = null;
          scheduleNextCheckRef.current?.();
        }
      }
    })();

    requestRef.current = { id: requestId, controller, promise };
    return promise;
  }, []);

  const refresh = useCallback(
    () => executeRefresh("manual"),
    [executeRefresh],
  );
  const refreshAutomatically = useCallback(
    () => executeRefresh("automatic"),
    [executeRefresh],
  );

  const setAutoRefresh = useCallback((autoRefresh) => {
    if (typeof autoRefresh === "boolean") {
      setPreferences((current) => ({ ...current, autoRefresh }));
    }
  }, []);

  const setRefreshIntervalMs = useCallback((refreshIntervalMs) => {
    const interval = Number(refreshIntervalMs);
    if (REFRESH_INTERVAL_OPTIONS.some(({ value }) => value === interval)) {
      setPreferences((current) => ({
        ...current,
        refreshIntervalMs: interval,
      }));
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        PREFERENCES_STORAGE_KEY,
        JSON.stringify(preferences),
      );
    } catch {
      console.warn("Unable to save CRYPTIQ refresh preferences to local storage.");
    }
  }, [preferences]);

  useEffect(() => {
    void executeRefresh("initial");

    return () => {
      const request = requestRef.current;
      if (request) {
        requestIdRef.current += 1;
        request.controller.abort();
        requestRef.current = null;
      }
      if (notificationTimerRef.current) {
        window.clearTimeout(notificationTimerRef.current);
        notificationTimerRef.current = null;
      }
    };
  }, [executeRefresh]);

  useEffect(() => {
    if (!preferences.autoRefresh) {
      setNextCheckAt(null);
      return undefined;
    }

    let timer = null;
    let disposed = false;

    const clearTimer = () => {
      if (timer !== null) {
        window.clearTimeout(timer);
        timer = null;
      }
    };

    const scheduleNextCheck = () => {
      clearTimer();
      if (disposed) {
        return;
      }
      if (document.visibilityState === "hidden") {
        setNextCheckAt(null);
        return;
      }

      const lastAttemptAt = lastAttemptAtRef.current ?? Date.now();
      const elapsed = Date.now() - lastAttemptAt;
      const delay = Math.max(0, preferences.refreshIntervalMs - elapsed);
      setNextCheckAt(Date.now() + delay);

      timer = window.setTimeout(async () => {
        timer = null;
        setNextCheckAt(null);
        if (document.visibilityState === "hidden") {
          return;
        }
        await refreshAutomatically();
      }, delay);
    };
    scheduleNextCheckRef.current = scheduleNextCheck;

    const onVisibilityChange = () => {
      clearTimer();
      if (document.visibilityState === "hidden") {
        setNextCheckAt(null);
        return;
      }

      const lastSuccessfulCheckAt = lastSuccessfulCheckAtRef.current;
      const isOverdue =
        lastSuccessfulCheckAt === null ||
        Date.now() - lastSuccessfulCheckAt >= preferences.refreshIntervalMs;
      if (isOverdue) {
        setNextCheckAt(null);
        void refreshAutomatically();
      } else {
        scheduleNextCheck();
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    scheduleNextCheck();

    return () => {
      disposed = true;
      clearTimer();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      if (scheduleNextCheckRef.current === scheduleNextCheck) {
        scheduleNextCheckRef.current = null;
      }
    };
  }, [
    preferences.autoRefresh,
    preferences.refreshIntervalMs,
    refreshAutomatically,
  ]);

  const value = {
    ...state,
    autoRefresh: preferences.autoRefresh,
    refreshIntervalMs: preferences.refreshIntervalMs,
    refreshIntervalOptions: REFRESH_INTERVAL_OPTIONS,
    nextCheckAt,
    refresh,
    setAutoRefresh,
    setRefreshIntervalMs,
  };

  return (
    <DashboardContext.Provider value={value}>
      {children}
    </DashboardContext.Provider>
  );
}
