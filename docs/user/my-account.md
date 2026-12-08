# My account

The **My account** view of the web interface shows your user name and has
one section each for your password, your contact address, the second
factor and the recovery code, and the **Language** switch. Sign in first
(see [Set up your account](set-up-account.md)).

Changes that matter for the safety of your account are announced by a
short mail to your contact address: a password change, switching the
second factor off, a sign-in with the recovery code and every password
reset. If you did not make the change, tell your administrator.

## Change the password

In **Password**:

1. Type **Current password**, then the new one, at least 10 characters,
   in **New password** and **Repeat new password**.
2. If the second factor is on, also type **Code from the authenticator
   app**.
3. Press **Change password**.

The section says **The password is changed. Other web sessions have
ended.** Your synced data stays readable, and this browser stays signed in.

## Change the contact address

The contact address receives the links for a forgotten password and the
notices about your account.

1. In **Contact address**, type the new address in **New address**.
2. Press **Change address**. The section says that a confirmation link
   went to the new address and is valid for 24 hours.
3. Open the link in the mail "Confirm the new Tabbymail contact address".
   The page says **Contact address confirmed**; you need not be signed in
   for this.

Until you open the link, the old address stays in use. The old address
then gets a notice that the address was changed. Asking for another
address replaces a change still waiting for confirmation. If the page says
**Link no longer valid**, change the address again for a new link.

If the section says **The confirmation mail could not be sent.**, nothing
changed; try again later or ask your administrator whether the Tabbymail
server can send mail.

## Switch on the second factor

With a second factor, signing in also asks for a six-digit code from an
authenticator app on your phone.

1. In **Second factor**, press **Switch on**.
2. Scan the QR code with the authenticator app, or type the key shown
   beside it. The app lists the entry as "Tabbymail" with your user name
   and the server's host name.
3. Type the code the app shows in **Code from the authenticator app** and
   press **Confirm**.

The section shows **On** and **The second factor is on.** Until you
confirm a correct code the second factor stays off. Each code is accepted
only once.

From now on the **Sign-in** view asks, after **Sign in**, for the code:
**Enter the current code from the authenticator app.** Type it and press
**Sign in** again.

## Switch off the second factor

In **Second factor**, type **Current password** and **Code from the
authenticator app**, then press **Switch off**. The section shows **Off**
again.

## Create a new recovery code

The recovery code lets you set a new password without losing your data
(see [Forgot the password](forgot-password.md)) and replaces a lost
second factor.

1. In **Recovery code**, type **Current password**, and the **Code from the
   authenticator app** if the second factor is on.
2. Press **Create new recovery code**.

The section shows the new code once, with **Copy** and **Print**. Keep it
safe; the old code no longer works.

## Sign in without the authenticator app

If you lost the phone with the authenticator app, sign in with the
recovery code instead of the code:

1. In the **Sign-in** view, enter **User name** and **Password** and press
   **Sign in**.
2. Press **No access to the authenticator app? Use the recovery code**.
3. Type the code in **Recovery code** and press **Sign in**.

Two steps follow before anything else opens:

1. **Save your new recovery code** shows a new code, which replaces the
   one you signed in with. Save it, tick **I have saved the recovery code
   somewhere safe.**, type its last four characters in **Last group of the
   code** and press **Continue**. If the page asks for your **Password**
   first (after a reload), type it and press **Continue**.
2. **Connect a new second factor**: the old one has ended. Scan the QR
   code or type the key into the authenticator app, type its code in
   **Code from the authenticator app** and press **Connect**.

Then the **My account** view opens. Until both steps are done, no device
can sign in to the account. If you leave before saving the new code, the
next sign-in asks for the recovery code again (**The last sign-in with the
recovery code was not finished.**); the code you used still works until
the new one is saved.

## After a reset

After a password reset with the recovery code, a second factor that was
on has ended. The next sign-in needs only the new password and then opens
**Connect a new second factor**, as above.
