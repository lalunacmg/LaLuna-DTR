import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { AnimatePresence, motion } from 'motion/react';
import {
  BREAK_CONFIGS,
  EMPLOYEES,
  type BreakSlotNumber,
  type EmployeeName,
  type TimeRecord,
} from './types/dtr';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from './lib/firebase';
import {
  clockInEmployee,
  clockOutEmployee,
  COLLECTION_NAME,
  endEmployeeBreak,
  mapDocToTimeRecord,
  pauseEmployeeBreak,
  resumeEmployeeBreak,
  startEmployeeBreak,
} from './lib/dtrService';
import {
  loadLocalRecords,
  localClockIn,
  localClockOut,
  localEndBreak,
  localPauseBreak,
  localResumeBreak,
  localStartBreak,
} from './lib/localDtrStore';
import {
  formatOverDuration,
  formatTimestamp12h,
  getBreakEffectiveMs,
  getLocalDateString,
} from './lib/timeUtils';
import { ErrorBoundary } from './components/ErrorBoundary';
import { TopBar } from './components/TopBar';
import { MainClockBanner } from './components/MainClockBanner';
import { EmployeeCard } from './components/EmployeeCard';
import { TerminalAuthGate } from './components/TerminalAuthGate';
import { AdminPinModal } from './components/AdminPinModal';
import { AdminPortal } from './components/AdminPortal';

const LOCAL_MODE_PREF_KEY = 'laluna_dtr_local_mode_enabled';

interface ActionNoticeState {
  message: string;
  isAlert: boolean;
}

function DtrAppShell() {
  const [now, setNow] = useState<Date>(() => new Date());
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [localMode, setLocalMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(LOCAL_MODE_PREF_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [records, setRecords] = useState<TimeRecord[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<ActionNoticeState | null>(null);

  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [isAdminView, setIsAdminView] = useState(false);

  const isTerminalActive = Boolean(user) || localMode;
  const activeStorageMode: 'cloud' | 'local' = user ? 'cloud' : 'local';

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        setLocalMode(false);
        try {
          window.localStorage.removeItem(LOCAL_MODE_PREF_KEY);
        } catch {
          // ignore
        }
      }
    });
    return unsubscribe;
  }, []);

  // Load records either from Firebase Firestore (Cloud Sync) or Local Device Mode
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady) return;

    if (uid) {
      setDataLoading(true);
      const liveQuery = query(
        collection(db, COLLECTION_NAME),
        where('ownerId', '==', uid),
        limit(120)
      );

      const unsubscribe = onSnapshot(
        liveQuery,
        (snapshot) => {
          const next: TimeRecord[] = [];
          snapshot.forEach((docSnap) => {
            next.push(mapDocToTimeRecord(docSnap.id, docSnap.data()));
          });
          setRecords(next);
          setDataLoading(false);
        },
        (error) => {
          setDataLoading(false);
          handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME);
        }
      );

      return unsubscribe;
    }

    if (localMode) {
      setRecords(loadLocalRecords());
      setDataLoading(false);
      return;
    }

    setRecords([]);
    setIsAdminView(false);
  }, [authReady, uid, localMode]);

  const todayDateStr = getLocalDateString(now);

  const todayRecordsByEmployee = useMemo<
    Record<EmployeeName, TimeRecord | null>
  >(() => {
    const map: Record<EmployeeName, TimeRecord | null> = {
      Jhay: null,
      Bong: null,
    };
    for (const rec of records) {
      if (
        rec.date === todayDateStr &&
        (rec.employee === 'Jhay' || rec.employee === 'Bong')
      ) {
        map[rec.employee] = rec;
      }
    }
    return map;
  }, [records, todayDateStr]);

  const flashNotice = (message: string, isAlert = false) => {
    setActionNotice({ message, isAlert });
    window.setTimeout(() => {
      setActionNotice((curr) => (curr?.message === message ? null : curr));
    }, isAlert ? 4200 : 2800);
  };

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : 'Unable to sign in right now.';
      if (msg.includes('unauthorized-domain')) {
        const host = window.location.hostname;
        setAuthError(
          `To enable Cloud Sync on "${host}", add "${host}" in Firebase Console -> Authentication -> Settings -> Authorized domains (project: southern-flame-j9z5m). Or tap "Use Local Device Mode" below to start right away.`
        );
      } else if (msg.includes('popup-blocked')) {
        setAuthError(
          'Your mobile browser blocked the Google sign-in window. Please allow popups for this site and try again, or use Local Device Mode below.'
        );
      } else if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    }
  };

  const handleEnableLocalMode = () => {
    setAuthError(null);
    setLocalMode(true);
    try {
      window.localStorage.setItem(LOCAL_MODE_PREF_KEY, 'true');
    } catch {
      // ignore
    }
    setRecords(loadLocalRecords());
  };

  const handleSignOut = async () => {
    setIsAdminView(false);
    if (user) {
      await signOutUser();
    }
    setLocalMode(false);
    try {
      window.localStorage.removeItem(LOCAL_MODE_PREF_KEY);
    } catch {
      // ignore
    }
    setRecords([]);
  };

  const handleClockIn = async (employee: EmployeeName) => {
    setBusyAction(`${employee}:login`);
    try {
      const actualMs = Date.now();
      if (uid) {
        await clockInEmployee(uid, employee, actualMs);
      } else {
        setRecords(localClockIn(employee, actualMs));
      }
      flashNotice(`${employee} logged in at ${formatTimestamp12h(actualMs)}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleStartBreak = async (
    record: TimeRecord,
    breakNum: BreakSlotNumber
  ) => {
    setBusyAction(`${record.employee}:breakIn:${breakNum}`);
    try {
      const actualMs = Date.now();
      if (uid) {
        await startEmployeeBreak(record, breakNum, actualMs);
      } else {
        setRecords(localStartBreak(record.id, breakNum, actualMs));
      }
      const cfg = BREAK_CONFIGS.find((b) => b.number === breakNum);
      flashNotice(
        `${record.employee} started ${cfg?.label ?? `Break ${breakNum}`} at ${formatTimestamp12h(actualMs)}`
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handlePauseBreak = async (
    record: TimeRecord,
    breakNum: BreakSlotNumber
  ) => {
    setBusyAction(`${record.employee}:breakPause:${breakNum}`);
    try {
      const actualMs = Date.now();
      if (uid) {
        await pauseEmployeeBreak(record, actualMs);
      } else {
        setRecords(localPauseBreak(record.id, actualMs));
      }
      const cfg = BREAK_CONFIGS.find((b) => b.number === breakNum);
      flashNotice(
        `${record.employee} paused ${cfg?.label ?? `Break ${breakNum}`} at ${formatTimestamp12h(actualMs)}`
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleResumeBreak = async (
    record: TimeRecord,
    breakNum: BreakSlotNumber
  ) => {
    setBusyAction(`${record.employee}:breakResume:${breakNum}`);
    try {
      const actualMs = Date.now();
      if (uid) {
        await resumeEmployeeBreak(record, breakNum, actualMs);
      } else {
        setRecords(localResumeBreak(record.id, breakNum, actualMs));
      }
      const cfg = BREAK_CONFIGS.find((b) => b.number === breakNum);
      flashNotice(
        `${record.employee} resumed ${cfg?.label ?? `Break ${breakNum}`} at ${formatTimestamp12h(actualMs)}`
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleEndBreak = async (
    record: TimeRecord,
    breakNum: BreakSlotNumber
  ) => {
    setBusyAction(`${record.employee}:breakOut:${breakNum}`);
    try {
      // Always log the exact actual timestamp when the break ends
      const actualEndMs = Date.now();
      if (uid) {
        await endEmployeeBreak(record, breakNum, actualEndMs);
      } else {
        setRecords(localEndBreak(record.id, breakNum, actualEndMs));
      }

      const cfg = BREAK_CONFIGS.find((b) => b.number === breakNum);
      const effectiveBreakMs = cfg
        ? getBreakEffectiveMs(record, cfg, actualEndMs)
        : 0;
      if (cfg && effectiveBreakMs > cfg.limitMs) {
        const overLabel = formatOverDuration(effectiveBreakMs - cfg.limitMs);
        flashNotice(
          `${record.employee} ended ${cfg.label} at ${formatTimestamp12h(actualEndMs)} · OVERBREAK (${overLabel})`,
          true
        );
      } else {
        flashNotice(
          `${record.employee} ended ${cfg?.label ?? `Break ${breakNum}`} at ${formatTimestamp12h(actualEndMs)}`
        );
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleClockOut = async (record: TimeRecord) => {
    setBusyAction(`${record.employee}:logout`);
    try {
      const actualMs = Date.now();
      if (uid) {
        await clockOutEmployee(record, actualMs);
      } else {
        setRecords(localClockOut(record.id, actualMs));
      }
      flashNotice(`${record.employee} logged out at ${formatTimestamp12h(actualMs)}`);
    } finally {
      setBusyAction(null);
    }
  };

  const isLockedViewport = !isAdminView && isTerminalActive;

  return (
    <div
      className={`${
        isLockedViewport
          ? 'h-[100dvh] max-h-[100dvh] overflow-hidden'
          : 'min-h-[100dvh]'
      } flex flex-col bg-[#070708] text-[#FAFAFA]`}
    >
      <TopBar
        isAdminView={isAdminView}
        isAuthenticated={isTerminalActive}
        onAdminButtonClick={() => setIsPinModalOpen(true)}
        onExitAdmin={() => setIsAdminView(false)}
        onSignOut={() => void handleSignOut()}
      />

      {/* Floating Action / Overbreak Toast Notice (zero layout shift) */}
      <AnimatePresence>
        {actionNotice && !isAdminView && isTerminalActive && (
          <motion.div
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className={`fixed top-[calc(env(safe-area-inset-top,0px)+3.5rem)] left-1/2 -translate-x-1/2 z-40 pointer-events-none w-[calc(100%-1.5rem)] max-w-md rounded-full px-4 py-2 text-xs sm:text-[13px] font-semibold text-center border shadow-[0_12px_32px_rgba(0,0,0,0.65)] backdrop-blur-md ${
              actionNotice.isAlert
                ? 'bg-[#2A1010]/95 border-[#FF453A]/55 text-[#FF453A]'
                : 'bg-[#18181B]/95 border-white/[0.15] text-[#F5D061]'
            }`}
          >
            {actionNotice.message}
          </motion.div>
        )}
      </AnimatePresence>

      {!authReady ? (
        <main className="flex-1 flex items-center justify-center p-6">
          <p className="text-sm text-[#A1A1AA]">Loading LaLuna Terminal...</p>
        </main>
      ) : !isTerminalActive ? (
        <div className="flex-1 flex flex-col">
          <TerminalAuthGate
            now={now}
            onSignIn={handleSignIn}
            onUseLocalMode={handleEnableLocalMode}
            authError={authError}
          />
        </div>
      ) : isAdminView ? (
        <motion.div
          key="admin-portal"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="flex-1"
        >
          <AdminPortal
            ownerId={uid}
            storageMode={activeStorageMode}
            onLocalRecordsChange={(updated) => setRecords(updated)}
          />
        </motion.div>
      ) : (
        <motion.main
          key="staff-terminal"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-6xl mx-auto flex-1 min-h-0 overflow-hidden flex flex-col gap-[clamp(0.5rem,1.4dvh,1rem)] px-2.5 sm:px-5 pt-[clamp(0.5rem,1.2dvh,1rem)] pb-[max(0.5rem,env(safe-area-inset-bottom,0px))]"
        >
          {/* Main Real-Time Clock Hero with LaLuna Obsidian-Ember Glow */}
          <div className="shrink-0">
            <MainClockBanner
              now={now}
              recordsByEmployee={todayRecordsByEmployee}
            />
          </div>

          {/* Side-by-Side Staff DTR Tiles — Always Fills Exact Remaining Screen Height */}
          {dataLoading && records.length === 0 ? (
            <div className="flex-1 min-h-0 grid grid-cols-2 gap-2 sm:gap-4 md:gap-5 items-stretch">
              {EMPLOYEES.map((emp) => (
                <div
                  key={emp}
                  className="bg-[#111113] rounded-[20px] sm:rounded-[24px] p-4 h-full animate-pulse border border-white/[0.08]"
                />
              ))}
            </div>
          ) : (
            <section
              aria-label="Staff daily time controls"
              className="flex-1 min-h-0 grid grid-cols-2 gap-2 sm:gap-4 md:gap-5 items-stretch"
            >
              {EMPLOYEES.map((employee) => (
                <EmployeeCard
                  key={employee}
                  employee={employee}
                  record={todayRecordsByEmployee[employee]}
                  nowMs={now.getTime()}
                  busyAction={busyAction}
                  onClockIn={handleClockIn}
                  onStartBreak={handleStartBreak}
                  onPauseBreak={handlePauseBreak}
                  onResumeBreak={handleResumeBreak}
                  onEndBreak={handleEndBreak}
                  onClockOut={handleClockOut}
                />
              ))}
            </section>
          )}

          {/* Minimal Break Limits Caption anchored at bottom edge */}
          <footer className="shrink-0 text-center text-[10px] sm:text-xs text-[#71717A] leading-tight truncate">
            Break limits · 1st 30 mins · 2nd 1 hr · 3rd 30 mins
            {activeStorageMode === 'local' && ' · Local Storage'}
          </footer>
        </motion.main>
      )}

      <AdminPinModal
        isOpen={isPinModalOpen}
        onClose={() => setIsPinModalOpen(false)}
        onSuccess={() => {
          setIsPinModalOpen(false);
          setIsAdminView(true);
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <DtrAppShell />
    </ErrorBoundary>
  );
}
