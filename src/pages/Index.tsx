import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { Timer, ChevronRight, Pause, Play, Sparkles, ListChecks, Flame, CalendarDays, Settings } from 'lucide-react';
import { SubjectTimerClock } from '@/components/home/SubjectTimerClock';
import { TodayProgressCard } from '@/components/home/TodayProgressCard';
import { TodayObjectiveList } from '@/components/home/TodayObjectiveList';
import { WeeklyTargetsHome } from '@/components/home/WeeklyTargetsHome';
import { TodayTimeline } from '@/components/TodayTimeline';


import { DelayPromptHost, promptDelay } from '@/components/study/DelayPromptDialog';
import { useSubjectTimer } from '@/hooks/use-subject-timer';
import { useDayStart } from '@/hooks/use-day-start';
import { dayKeyFor, getEffectiveToday } from '@/lib/day-boundary';
import { Link } from 'react-router-dom';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';


import { useTheme } from '@/hooks/use-theme';
import appLogo from '@/assets/logo.png.asset.json';


import { PushPermissionPrompt } from '@/components/PushPermissionPrompt';
import { QuoteCard } from '@/components/QuoteCard';
import { useNotificationTriggers } from '@/hooks/use-notification-triggers';
import { UsernamePrompt } from '@/components/UsernamePrompt';
import { StreakCard } from '@/components/StreakCard';
import { JustTellMeMode, JustTellMeToggle } from '@/components/JustTellMeMode';
import { BottomNav, QUICK_ADD_EVENT } from '@/components/shell/BottomNav';
import { AnnouncementsButton } from '@/components/announcements/AnnouncementsButton';

import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { usePlannerStore } from '@/hooks/use-planner-store';
import { useStudyStore } from '@/hooks/use-study-store';
import { useStreak } from '@/hooks/use-streak';
import { useAuth } from '@/hooks/useAuth';
import { useEventReminders } from '@/hooks/use-event-reminders';
import { useNow } from '@/hooks/use-now';

const StartStudyingSheet = lazy(() => import('@/components/home/StartStudyingSheet').then(m => ({ default: m.StartStudyingSheet })));

const FullScreenSubjectTimer = lazy(() => import('@/components/study/FullScreenSubjectTimer').then(m => ({ default: m.FullScreenSubjectTimer })));

const SettingsDialog = lazy(() => import('@/components/SettingsDialog').then(m => ({ default: m.SettingsDialog })));

const ProfileDialog = lazy(() => import('@/components/ProfileDialog').then(m => ({ default: m.ProfileDialog })));

const CalendarAgendaDialog = lazy(() => import('@/components/home/CalendarAgendaDialog').then(m => ({ default: m.CalendarAgendaDialog })));

const greeting = (d: Date) => {
  const h = d.getHours();
  if (h < 5) return 'Still up';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
};

const Index = () => {
  const store = usePlannerStore();
  useNotificationTriggers();
  const studyStore = useStudyStore();
  const streak = useStreak(studyStore.sessions, studyStore.olderDayTotals);
  const { username, usernameLoading, user, isGuest } = useAuth();
  const { theme } = useTheme();
  useDayStart();
  useEventReminders(store.events, store.commitments);
  const now = useNow(30_000);
  const [focusMode, setFocusMode] = useState(false);
  const [streakOpen, setStreakOpen] = useState(false);
  const [startOpen, setStartOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const dailyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = () => {
      setFocusMode(false);
      if (timerRef.current?.activeSubjectId) setTimerOpen(true);
      else setStartOpen(true);
    };
    window.addEventListener(QUICK_ADD_EVENT, handler);
    return () => window.removeEventListener(QUICK_ADD_EVENT, handler);
  }, []);

  const today = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  

  // ---- subject timers ----
  const subjectName = (id: string | null) => store.subjects.find(s => s.id === id)?.name ?? null;
  const timer = useSubjectTimer(subjectName);
  const timerRef = useRef(timer);
  timerRef.current = timer;
  const [timerOpen, setTimerOpen] = useState(false);

  const todayTotals = useMemo(() => {
    const day = getEffectiveToday();
    const map: Record<string, number> = {};
    for (const s of studyStore.sessions) {
      if (!s.subjectId) continue;
      if (dayKeyFor(new Date(s.startedAt)) !== day) continue;
      map[s.subjectId] = (map[s.subjectId] ?? 0) + s.durationSeconds;
    }
    return map;
  }, [studyStore.sessions]);

  // Only today's events belong on the home schedule (store also holds upcoming ones).
  const todayEvents = useMemo(() => {
    const day = getEffectiveToday();
    const dow = new Date(day + 'T00:00:00').getDay();
    return store.events.filter(e =>
      e.eventDate === day || (e.recurringDays?.includes(dow) ?? false)
    );
  }, [store.events]);


  const activeSubject = store.subjects.find(s => s.id === timer.activeSubjectId) ?? null;

  const delayRef = useRef<number | null>(null);

  const handlePlay = async (subjectId: string) => {
    if (timer.timer && timer.activeSubjectId !== subjectId) {
      const finished = await timer.stop();
      if (finished) {
        await studyStore.addSession({
          subjectId: finished.subjectId, type: 'stopwatch',
          durationSeconds: finished.durationSeconds,
          startedAt: finished.startedAt, endedAt: finished.endedAt,
        });
      }
    }
    delayRef.current = await promptDelay();
    await timer.start(subjectId);
    setStartOpen(false);
    setTimerOpen(true);
  };

  const handleStop = async () => {
    const finished = await timer.stop();
    setTimerOpen(false);
    if (finished) {
      await studyStore.addSession({
        subjectId: finished.subjectId, type: 'stopwatch',
        durationSeconds: finished.durationSeconds,
        startedAt: finished.startedAt, endedAt: finished.endedAt,
        delayMinutes: delayRef.current,
      });
      delayRef.current = null;
      toast.success(`Session saved · ${Math.round(finished.durationSeconds / 60)}m`);
    }
  };

  const minutesToday = useMemo(() => {
    const day = getEffectiveToday();
    return studyStore.sessions.reduce((minutes, session) =>
      dayKeyFor(new Date(session.startedAt)) === day ? minutes + session.durationSeconds / 60 : minutes, 0);
  }, [studyStore.sessions, now]);
  const subjectsActive = Object.keys(todayTotals).length;

  return (
    <div
      className="relative min-h-screen overflow-x-hidden app-surface"
      style={{
        paddingTop: 'env(safe-area-inset-top)',
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)',
      }}
    >
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="aurora animate-float" style={{ width: 360, height: 360, background: 'hsl(var(--primary) / 0.28)', top: -120, left: -100 }} />
        <div className="aurora animate-float" style={{ width: 400, height: 400, background: 'hsl(var(--accent) / 0.22)', top: 240, right: -140, animationDelay: '1.5s' }} />
      </div>

      <DelayPromptHost />
      {(user || isGuest) && !usernameLoading && username === null && <UsernamePrompt />}

      {/* Greeting header */}
      <header className="sticky top-0 z-30 bg-background/70 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-2xl items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src={appLogo.url}
              alt="Focused Crew logo"
              className="h-9 w-9 shrink-0 rounded-2xl object-cover shadow-md"
            />
            <AnnouncementsButton />

            <div className="min-w-0">
              <h1 className="truncate font-display text-[15.5px] font-bold leading-tight tracking-tight">
                {greeting(now)}{username ? `, ${username}` : ''} 👋
              </h1>
              <p className="mt-0.5 truncate text-[10.5px] leading-none text-muted-foreground">{today}</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setCalendarOpen(true)} aria-label="Open calendar">
              <CalendarDays className="h-4 w-4" />
            </Button>
            <button
              onClick={() => setStreakOpen(true)}
              aria-label={`Study streak: ${streak.streak} day${streak.streak === 1 ? '' : 's'}. Tap for details`}
              className={`press mr-1 inline-flex h-8 items-center gap-1 rounded-full border px-2.5 text-[13px] font-bold tabular-nums ${
                streak.streak > 0
                  ? 'border-destructive/30 bg-destructive/10 text-destructive'
                  : 'border-border/60 bg-background/60 text-muted-foreground'
              }`}
            >
              <Flame className="h-3.5 w-3.5" />
              {streak.streak}
            </button>
            <JustTellMeToggle active={focusMode} onClick={() => setFocusMode(v => !v)} />
            <Button variant="ghost" aria-label="Open profile" onClick={() => setProfileOpen(true)} className="h-auto gap-1.5 px-2 py-1.5 text-xs text-muted-foreground">
              <Avatar className="h-6 w-6 border border-border"><AvatarFallback className="text-[10px] bg-primary/20 text-primary font-bold">{(username || 'P').charAt(0).toUpperCase()}</AvatarFallback></Avatar>
              <span className="hidden sm:inline">Profile</span>
            </Button>
            <Button variant="ghost" aria-label="Settings" onClick={() => setSettingsOpen(true)} className="h-auto gap-1.5 p-0 text-xs text-muted-foreground">
              <Settings className="h-3.5 w-3.5" /><span className="hidden sm:inline">Settings</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-6 px-4 py-4">
        <QuoteCard />
        <PushPermissionPrompt />


        <AnimatePresence mode="wait">
          {focusMode ? (
            <motion.div
              key="focus"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.3 }}
            >
              <JustTellMeMode
                subjects={store.subjects}
                objectives={store.dailyObjectives}
                onToggle={store.toggleDailyObjective}
                active={focusMode}
                onExit={() => setFocusMode(false)}
              />
            </motion.div>
          ) : (
            <motion.div
              key="home"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.3 }}
              className="space-y-6"
            >
              <TodayProgressCard
                minutesToday={minutesToday}
                timer={timer.timer}
                goalMinutes={streak.thresholdMinutes}
                onGoalChange={streak.setThreshold}
                streak={streak.streak}
                subjectsActive={subjectsActive}
              />

              {/* Primary action */}
              <button
                onClick={() => (activeSubject ? setTimerOpen(true) : setStartOpen(true))}
                className="press relative flex w-full items-center gap-3 overflow-hidden rounded-[24px] bg-gradient-primary px-5 py-4 text-left text-primary-foreground shadow-lg"
              >
                <Sparkles className="h-5 w-5 shrink-0 opacity-90" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold leading-tight">
                    {activeSubject ? `Back to ${activeSubject.name}` : 'Start studying'}
                  </span>
                  <span className="mt-0.5 block text-[11.5px] opacity-85">
                    {activeSubject ? 'Your session is still open' : 'Pick a subject and the clock starts'}
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 opacity-90" />
              </button>

              {/* Today's objectives (read-only — edit in the Planner) */}
              <div ref={dailyRef} className="scroll-mt-20">
                {store.loading ? (
                  <section className="rounded-[24px] border border-border/50 bg-card/60 p-4 backdrop-blur" aria-busy="true">
                    <div className="flex items-center gap-2">
                      <ListChecks className="h-4 w-4 text-primary" />
                      <h2 className="font-display text-[13px] font-bold uppercase tracking-widest text-primary/80">
                        Today's objectives
                      </h2>
                    </div>
                    <div className="mt-3 space-y-1.5">
                      {[0, 1, 2].map(i => (
                        <div key={i} className="h-11 animate-pulse rounded-2xl border border-border/40 bg-secondary/30" />
                      ))}
                    </div>
                  </section>
                ) : (
                  <TodayObjectiveList
                    subjects={store.subjects}
                    objectives={store.dailyObjectives}
                    onToggle={store.toggleDailyObjective}
                    onCancelToday={store.removeDailyObjective}
                    onAddNote={store.addProgressNote}
                  />
                )}
              </div>

              {/* Weekly targets (edit in the Planner) */}
              {!store.loading && (
                <WeeklyTargetsHome
                  subjects={store.subjects}
                  targets={store.weeklyTargets}
                  onToggle={store.toggleWeeklyTarget}
                />
              )}

              {/* Today's schedule & events (read-only — edit in the Planner) */}
              <section className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <h2 className="font-display text-[13px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Today's schedule
                  </h2>
                  <Link to="/planner" className="flex items-center gap-1 text-[11.5px] text-muted-foreground">
                    Edit in Planner <ChevronRight className="h-3 w-3" />
                  </Link>
                </div>
                <TodayTimeline
                  commitments={store.commitments}
                  events={todayEvents}
                  objectives={store.dailyObjectives}
                />
              </section>


              <Link
                to="/study"
                className="flex items-center gap-2 px-1 pb-2 text-[12px] text-muted-foreground"
              >
                <Timer className="h-3.5 w-3.5" />
                Pomodoro & session history
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <Suspense fallback={null}>
      {profileOpen && <ProfileDialog open={profileOpen} onOpenChange={setProfileOpen} />}
      {settingsOpen && <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />}
      {startOpen && <StartStudyingSheet
        open={startOpen}
        onOpenChange={setStartOpen}
        subjects={store.subjects}
        onStart={handlePlay}
        onCreate={store.addSubject}
      />}
      </Suspense>

      <Dialog open={streakOpen} onOpenChange={setStreakOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-base">Study streak</DialogTitle>
          </DialogHeader>
          <StreakCard sessions={studyStore.sessions} olderDayTotals={studyStore.olderDayTotals} />
        </DialogContent>
      </Dialog>

      <Suspense fallback={null}>
      {calendarOpen && <CalendarAgendaDialog
        open={calendarOpen}
        onOpenChange={setCalendarOpen}
        subjects={store.subjects}
        loadDate={store.loadAgendaDate}
      />}
      </Suspense>

      {/* Compact floating session pill */}
      <AnimatePresence>
        {activeSubject && !timerOpen && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className="pointer-events-none fixed bottom-24 left-0 right-0 z-40 flex justify-center px-4"
          >
            <div
              role="button"
              onClick={() => setTimerOpen(true)}
              className="pointer-events-auto flex items-center gap-2.5 rounded-full border border-border/50 bg-background/85 py-1.5 pl-3 pr-1.5 shadow-xl backdrop-blur-xl"
            >
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ background: activeSubject.color || 'hsl(var(--primary))' }}
              />
              <span className="max-w-[7.5rem] truncate text-[12.5px] font-medium">{activeSubject.name}</span>
              <SubjectTimerClock timer={timer.timer} />
              <button
                onClick={e => { e.stopPropagation(); timer.isRunning ? timer.pause() : timer.resume(); }}
                aria-label={timer.isRunning ? 'Pause timer' : 'Resume timer'}
                className="press grid h-7 w-7 place-items-center rounded-full bg-foreground/10"
              >
                {timer.isRunning ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {timerOpen && activeSubject && (
          <Suspense fallback={null}><FullScreenSubjectTimer
            subjectName={activeSubject.name}
            color={activeSubject.color || 'hsl(var(--primary))'}
            timer={timer.timer}
            isRunning={timer.isRunning}
            onPause={timer.pause}
            onResume={timer.resume}
            onStop={handleStop}
            onClose={() => setTimerOpen(false)}
          /></Suspense>
        )}
      </AnimatePresence>

      <BottomNav />
    </div>
  );
};

export default Index;
