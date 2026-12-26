# Database
- Work only in the Neon project `sfu-roadmap`. Never open or change any other project.
- Ask before any change to the live database. Show the exact SQL and say what it affects.
- Never delete or overwrite a person's data unless the user names exactly what to delete. Accounts ending in `@example.com` are for tests, but still ask.
- Save every change to the database's structure as a `.sql` file in `db/`, so it can be reviewed and repeated.
- Every table with personal data needs row-level security. Test with two accounts that neither can see or change the other's rows.
- Don't read people's grades, names or emails unless the task needs it. Use test accounts instead.
- Never put passwords, connection strings or secret keys in code, commits or replies.