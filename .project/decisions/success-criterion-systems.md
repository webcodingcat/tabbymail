# Decision: on which systems the success criterion must pass

Status: decided by the user on 2026-12-08.

## Question

On which operating systems must the success criterion of the first version
pass, and who checks there? And should the criterion exercise more of the
scope (recovery, password reset, second factor, administrator workflows)?

## Decision

1. Automated tests run the walk-through of the success criterion (set up on
   device A, sign in on device B, start with the service stopped, lock,
   deletion of local data) on Windows, Linux and macOS with every build.
   This holds independently of any manual check.
2. Manual checks of the criterion are an addition and happen once, before
   the first version is published; they are not repeated in every phase.
3. In that manual check the user runs the walk-through so that each of the
   three systems is device B once; device A runs on a different system each
   time, so every run also checks sync across systems. The user has all
   three: a Mac (work laptop), a Windows laptop (private) and a Linux laptop
   (development machine). The Mac is used for the check.
4. The two weeks as the only mail program run on macOS and Windows. Linux is
   voluntary there and not part of the criterion.
5. The criterion gets one additional sentence for the administrator
   workflows, the second factor and recovery. These run in the browser
   against the service and are checked by hand once, not per operating
   system.

## Agreed wording for the success criterion

To add after the existing walk-through (replacing the last sentence about
the two weeks):

> The administrator invites a second user, deactivates that account (its
> device gets no more data) and deletes it. The user switches on the second
> factor and signs in with it. After "forgot password" with the reset link
> and the recovery code, all synced data is still there, the devices keep
> working, and the notification arrives.
>
> Automated tests run this walk-through on Windows, Linux and macOS with
> every build. Before the first version is published, the user runs it by
> hand once, so that each of the three systems is device B once and device A
> runs on a different system each time; the administrator, second-factor and
> recovery steps are done by hand once. And the user works with the desktop
> app on macOS and Windows as their only mail program for two weeks without
> having to fall back on another.

## Reasons

- The systems differ exactly where automated tests see little: installing
  the unsigned installers (warnings on Windows and macOS), where the device
  credential of the local lock is kept, notifications on new mail, and look
  and handling. A manual run on each system catches these once before
  publication.
- The user has access to all three systems, so no system has to be
  published as "tested automatically only".
- Two weeks of daily use are only meaningful on systems the user reads mail
  on every day; that is the Mac and the Windows laptop.
- Keeping the manual run to one occasion before the first version keeps the
  manual work of the phases small; the automated tests carry all three
  systems in between.
- Recovery, the second factor and the administrator workflows are part of
  the first version, and a fault in recovery loses data. Without the added
  sentence the version could count as done with these broken, and nobody
  would have seen them work with real mail delivery.

## Rejected alternatives

- By hand only on some of the user's systems, the others only automated:
  not needed, since the user has all three; it would leave installer, look
  and notification faults on the unchecked systems undiscovered.
- All three systems by hand throughout, including every phase and two weeks
  of daily use on each: triples the manual work of every phase, and daily
  use on three systems is not realistic.
- One system for the criterion, the others only "builds and starts":
  "starts" says nothing about sync, locking and encryption, and it does not
  fit the constraint that the app runs on all three systems from the first
  version.
- Leaving recovery, second factor and administrator workflows to the
  automated tests alone: rejected in favour of the one added sentence.
- Checking the reset without the recovery code (account starts empty) by
  hand: left to the automated tests.

## Consequences

- The CI needs runners for Windows, Linux and macOS from the first phase and
  an end-to-end test of the walk-through on each.
- The manual checks during the phases are not bound to all three systems by
  this decision; on which system they run is not settled here.
- In IDEA.md the entry under "In clarification" can be removed and the
  success criterion extended with the wording above.
