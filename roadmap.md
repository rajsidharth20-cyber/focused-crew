# Combined startup reads and lightweight Home
- [x] Install and connect two owner-scoped startup reads
- [x] Replace startup-reachable framer-motion animations with CSS
- [x] Build OK; 103 tests pass including combined reads, cache failure, recurring copies, 60-day streak and on-demand history
- [x] Signed-in Home: two successful startup calls, no launch framer-motion, no failed HTTP requests or runtime errors; guest start/pause/resume/reopen/stop saves one session
- [x] Confirm both calls require signed-in access, run as caller, explicitly scope records to their owner and leave RLS enabled
- [ ] Measure physical-device startup latency — not measured; request count and launch imports were verified

# Daily study target motivation
- [x] Show large target and achieved hours on Home with hour-based target editing and progress-based encouragement
- [x] Preserve paused session progress and prevent rounded-up target completion
- [x] Prepare and test afternoon/evening target-nudge and daily achievement rules; activation waits on private target storage
- [ ] Save private account targets and connect target-based scheduled pushes — blocked: Cloud read and migration both fail; no schema changes applied, existing reminders preserved
- [x] Build OK; all 96 tests pass; browser verified hour editing, guest reload persistence, saved-time progress, motivation and mobile fit
- [ ] Verify signed-in syncing and closed-phone target pushes — blocked by Cloud connection; browser also reports existing push-config connection failure

# Approved main startup optimization
- [x] Share one account profile read across auth, theme and day boundary
- [x] Replace periodic call inbox polling with open/foreground/reconnect recovery
- [x] Defer announcement badge reads and existing push setup until after paint/idle
- [x] Combine planner/study startup reads into two owner-scoped calls; keep recurring materialization and history on demand
- [x] All 84 regression tests pass; guest home/timer start, pause, resume, reopen and stop save exactly one session; build OK
- [ ] Live signed-in data/push verification and startup latency measurements — blocked: Cloud hostname resolution fails; browser push-config requests fail for the same reason

# Story replies and study privacy
- [ ] Reply to stories through existing private messages
- [ ] Hide subject breakdowns from other users at the data boundary and profile
- [ ] Test and verify replies and privacy

# Private chat attachments
- [x] Add private photos/files with secure participant-only access, previews and downloads
- [x] Seven tests passed; signed-in photo/file sends, reload, image rendering, exact download bytes, mobile fit and anonymous denial verified; temporary messages/files removed (physical phone picker and recipient-side access not exercised)

# Audio calls
- [x] Add friend-only audio call signaling, global incoming dialog, active controls and full cleanup
- [x] Test call states, microphone failures and authenticated calling controls: 15 tests pass; live friend authorization and mobile denial checked
- [ ] Verify a connected call between two real active friends on phones; sandbox native peers exchanged descriptions/tracks but ICE networking never connected, so live two-account signaling/audio remains unverified

# Social notifications
- [x] Add story-like and friend/followed-public post alerts with separate preferences and saved-action privacy checks; deployed and live post request accepted three device sends, switches verified (story-like live delivery and physical phone display unverified)

# Photo sharing
- [x] Read all pickers: profile compression also needed independent bytes and is corrected; group uploads and Copilot immediately read bytes, while private chats and background jobs have no photo picker
- [x] Snapshot post/story picker bytes immediately and reject unreadable selections; four tests passed, signed-in photo post upload/render/reload verified, temporary content removed (physical phone picker and story playback unverified)

# Social performance
- [x] Share cached friends/groups/feed reads and eliminate loading waterfalls
- [x] Split Social tabs and verify signed-in switching, chat, and live presence regressions

# Startup performance
- [x] Hydrate returning auth and planner snapshots synchronously without blocking revalidation
- [x] Split hidden dialogs, defer push/live subscriptions, and configure query caching
- [x] Persist optimistic objective changes with rollback; verify signed-in and guest startup/timers

# Chat notifications
- [x] Verify recipient preferences and registration; prevent automatic token refresh when push is disabled
- [ ] Verify real device delivery where authorized; recipient accounts without registered devices still require on-device setup
- [x] Fix silent send failures, group reply authorization and delivery tracking
- [x] Verify signed-in private/group send requests and reminder tests; test recipient has no registered device, so physical delivery remains unverified
- [x] Fix preference updates to save one setting without overwriting other saved choices

# Backend reminders
- [x] Recheck automatic scheduling authentication, fair user batches and delivery outcomes (13:15 UTC automatic run verified; 23 tests passed)
- [ ] Verify closed-phone reminder display and save the remaining registered user's timezone (requires that user to open the app; seven accounts have no registered devices)
- [x] Finish secured backend reminder processing and bounded delivery retries
- [x] Activate one five-minute schedule and verify automatic execution
- [x] Remove duplicate signed-in reminder sends; preserve guests and social notifications
- [x] Test timing, preferences, concurrency, delivery failures and worker behavior
- [x] Report phone-only verification limitations

# Study performance
- [x] Scope subject timer ticks to clock displays and progress card
- [x] Load recent sessions on boot; defer full history and preserve all-time streaks
- [x] Verify timer rendering, recent queries, history and totals

# Planner updates
- [x] Add confirmed permanent removal of repeating objectives and all occurrences
- [x] Add saved weekly-target notes in Planner
- [x] Test removal and weekly notes, including signed-in persistence

# Timer blank screen
- [x] Fix shared Presence subscriptions when starting or reopening the timer
- [x] Verify signed-in fresh start and mid-session reopening without runtime errors

# FocusBot roadmap
- [x] Apply transactional reporting, four-reporter restrictions, and global messaging enforcement
- [x] Enable high-confidence automatic moderation without command bypasses
- [x] Verify restriction expiry, report privacy, and moderation actions
- [x] Add secured bot database tables, policies, triggers, and rate limits
- [x] Add server-side FocusBot processing and AI calls
- [x] Add group bot settings, privacy, commands, polls, focus status, and moderation UI
- [x] Add the saved private FocusBot conversation
- [x] Verify private reports never appear in group chat or notify ordinary members
- [x] Verify authorization, build, and key user flows

# Realtime scaling
- [x] Apply Realtime row changes locally for feed, friendships, groups, and member lists
- [x] Share one user-events subscription across user-facing hooks
- [x] Replace study-presence writes and reads with group and friend Realtime Presence
- [x] Pause the safety refresh while hidden
- [ ] Verify live presence with two authenticated users (requires two active users in a shared study group)

# Loading performance
- [x] Defer objective and expired-target history until requested in Planner or weekly report
- [x] Load PDF rendering only when exporting
- [x] Select only displayed planner columns on initial and calendar reads
- [x] Verify boot, history, calendar, and PDF exports
