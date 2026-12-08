# Remove a device

When a computer is lost, sold or no longer yours, remove it from your
account in the web interface. From then on the Tabbymail server gives it
nothing more.

## See your devices

Sign in to the web interface (see
[Set up your account](set-up-account.md)) and press **My devices** at the
top. The **My devices** view lists every device signed in to your account,
the one with the latest contact first. Each line shows:

- the name the device was given when it signed in;
- its kind, for example **Desktop app**;
- **First sign-in** and **Last contact**, with date and time.

"Last contact" is updated at most once a minute while the device talks to
the Tabbymail server, and also while it only keeps its connection open.

When no device is signed in, the view says **No devices**. The desktop app
of this version does not sign in yet, so the list stays empty until a
device has signed in to your account.

If the view says **The devices could not be loaded.**, press **Try again**.

## Remove one

1. Press **Remove** in the line of the device.
2. A dialog asks, for example, **Remove Laptop?** and says what the device
   loses.
3. Press **Remove** in the dialog, or **Cancel** to keep the device.

The device leaves the list. From that moment the Tabbymail server refuses
it: it gets no more keys or synced data, and a connection it holds open
ends at once. To use the device again, it has to sign in anew.

A removed device is not shown anywhere any more; there is no list of
removed devices. If someone else removed it in the meantime, the list
simply reloads without it.

## When the account is deactivated

While an administrator has deactivated your account, the Tabbymail server
refuses all its devices as well. They stay signed in: once the account is
reactivated, they continue without signing in again. Deleting the account
removes its devices with everything else.
