# Backup

Everything the service keeps lies in its data folder
(`TABBYMAIL_DATA_DIR`, see [Configuration](configuration.md)): the
database `tabbymail.db` with the accounts and pending invitations, and the
server secret key `secret.key`. If you set `TABBYMAIL_SECRET_KEY` instead,
keep that value with the backup.

To make a backup:

1. Stop the service.
2. Copy the whole data folder to the backup location.
3. Start the service again.

To restore, stop the service, replace the data folder with the copy and
start the service.

Copy the folder only while the service is stopped and no
[command](commands.md) runs; a copy taken while one of them runs may hold
a half-written database.
