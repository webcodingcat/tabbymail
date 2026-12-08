# Forgot the password

When you no longer know your password, set a new one through a link sent
to your contact address. With your recovery code everything stays as it
was; without it the account starts empty at the Tabbymail server.

## Ask for a link

1. In the **Sign-in** view, press **Forgot password?**.
2. The **Forgot password** view asks for your **User name**. Type it and
   press **Send link**.
3. The page says **Link sent**. A mail "Reset the Tabbymail password"
   reaches your contact address; it also says you can ignore it if you did
   not ask for it.

The page gives the same answer whether the user name exists or not. The
link works once and for 1 hour; asking again makes earlier links invalid.
At most three links are sent per hour. The Tabbymail server can send the
link only when your administrator has set up mail for it.

## Reset with the recovery code

Open the link from the mail. The page **Choose a new password** opens.

1. Type your recovery code in **Recovery code**.
2. Type the new password, at least 10 characters, in **New password** and
   again in **Repeat password**.
3. Press **Set new password**.

The page **New password set** shows a new recovery code; the old one no
longer works. Keep the new code safe (**Copy** or **Print**), then press
**Go to sign-in**.

Your mailbox settings, signatures and keys stay as they are, and devices
that are signed in keep working without anything to type on them. All web
sessions of the account end.

If your second factor was on, the reset needs no code from the
authenticator app; instead the next sign-in asks you to connect a new one
(see [My account](my-account.md#after-a-reset)).

## Reset without the recovery code

Only when the recovery code is lost:

1. Open the link and press **I don't have the recovery code**. The page
   **Reset without recovery code** warns that the account starts empty.
2. Type the new password in **New password** and **Repeat password**.
3. If your second factor is on, type the current code in **Code from the
   authenticator app**. It stays on after the reset.
4. Press **Reset and start empty**. A dialog lists what is lost: the
   mailbox settings, signatures and keys stored on the Tabbymail server,
   and data that no signed-in device holds.
5. Press **Reset and start empty** in the dialog, or **Cancel**.

The page **New password set** shows a new recovery code, as above. Devices
that are signed in to the account are paused: the Tabbymail server gives
them no synced data and takes none from them.

**I have the recovery code** leads back to the reset with the code.

## When something goes wrong

- **The code is not right. Check it and try again.** The recovery code or
  the code from the authenticator app was wrong. After five wrong codes
  the link stops working.
- **Link no longer valid**: the link is older than 1 hour, was already
  used, or a newer one was requested. Press **Request a new link**.

After a reset the Tabbymail server mails a short notice to your contact
address, so you learn of a reset you did not make.
