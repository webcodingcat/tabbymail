# Update

An update replaces the program and keeps the data folder.

1. Make a [backup](backup.md) of the data folder.
2. Stop the service.
3. Get and build the new version in your source checkout:

   ```sh
   git pull
   pnpm install
   pnpm build
   ```

4. Start the service again with the same settings:

   ```sh
   node packages/service/dist/cli.js serve
   ```

At start the service applies the database changes the new version needs
before it accepts connections.
