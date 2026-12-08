# Backup

Everything the service keeps lies in its data folder
(`TABBYMAIL_DATA_DIR`, see [Configuration](configuration.md)), currently
the database `tabbymail.db`.

To make a backup:

1. Stop the service.
2. Copy the whole data folder to the backup location.
3. Start the service again.

To restore, stop the service, replace the data folder with the copy and
start the service.

Copy the folder only while the service is stopped; a copy taken while it
runs may hold a half-written database.
