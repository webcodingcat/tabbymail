# Administration

Administrators invite people and manage the accounts in the
**Administration** view of the web interface. Sign in (see
[Set up your account](set-up-account.md)) and press **Administration** at
the top. Only accounts with the administrator right see it.

## Invite someone

1. Under **Invite**, enter the **User name** and the **Contact address**.
   User names have 1 to 64 lower-case letters, digits, dots, dashes or
   underscores.
2. Press **Send invitation**.

The page says **The invitation went to** the address, and shows the
**Invitation link** with **Copy link**. The link works once and for 7
days. The invitation mail is written in the language the web interface
shows at that moment.

If the page says that the mail could not be sent, the invitation exists
anyway: copy the link and pass it on yourself. This is always the case
when the service has no mail server configured.

Inviting a user name that is still only invited sends a new link; the old
one stops working. A user name whose account is already set up is
refused with **This user name is already taken.**

## Manage accounts

Under **Accounts** every account is listed with its contact address and
its state: **Active**, **Deactivated** or **Invited** (the link was not
used yet). Administrators carry the badge **Administrator**.

Open the menu of an account with the button **...** beside it
(**Actions for** the name) and choose:

| Action                         | What happens                                                                                            |
| ------------------------------ | ------------------------------------------------------------------------------------------------------- |
| **Deactivate**                 | The account can no longer sign in, and whoever is signed in with it is signed out. Its data stays.      |
| **Reactivate**                 | A deactivated account can sign in again.                                                                |
| **Make administrator**         | The account gets the administrator right.                                                               |
| **Remove administrator right** | The account loses the right.                                                                            |
| **Delete**                     | Everything the Tabbymail server stores for the account is removed for good; an invitation is withdrawn. |

A deactivated account's devices are refused by the Tabbymail server until
the account is reactivated; then they continue without signing in again.

**Deactivate**, **Remove administrator right** and **Delete** ask first;
deactivating and deleting also say what is lost. A deleted user name can
be invited again.

The only active administrator has no menu; the line **Last administrator:
cannot be deactivated, deleted or demoted.** stands under it. Make a
second account an administrator first. If you remove your own
administrator right, **Administration** disappears and **My account**
opens.

The operator of the server can do the same from the command line, see
[Commands](../operations/commands.md).
