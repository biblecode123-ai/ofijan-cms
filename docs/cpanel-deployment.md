# Deploying the CMS to cPanel

The CMS uses Next.js server features, including API routes. Deploy it as a
Node.js application; a static-only cPanel document root is not sufficient.

## Configure cPanel

1. In cPanel's **Setup Node.js App**, create a production application using
   Node.js 20. Set its application root to the directory you will use for
   `CPANEL_FTP_SERVER_DIR`, and set the startup file to `server.js`.
2. Assign the `cms.ofijan.com` domain to this Node.js application in cPanel.
   Do not use the domain's static `public_html` directory as the application
   root unless cPanel explicitly configures it as the Node.js app root.
3. Configure the application's runtime environment variables in cPanel. Set
   `NODE_ENV=production`, `NEXT_PUBLIC_API_URL` and `API_URL` to the Laravel
   API URL, `NEXT_PUBLIC_APP_URL` and `NEXTAUTH_URL` to the CMS URL, and set
   `JWT_SECRET` and `NEXTAUTH_SECRET` to strong, private values. Add any other
   runtime variables required by the CMS. Do not commit these secrets.
4. Confirm the application root is writable by the cPanel application user
   and that the cPanel Node.js application can be started and restarted.

## Configure GitHub

Add these **Actions secrets** to the repository's `production` environment:

- `CPANEL_FTP_SERVER`: the cPanel FTP hostname (hostname only)
- `CPANEL_FTP_USERNAME`: the FTP account username
- `CPANEL_FTP_PASSWORD`: the FTP account password

Add these **Actions variables** to the same environment:

- `CPANEL_FTP_SERVER_DIR`: the FTP-visible path to the Node.js application
  root, with a trailing slash. Use the FTP account's actual visible path; it
  may differ from the filesystem path shown in cPanel.
- `NEXT_PUBLIC_API_URL`: the public Laravel API URL
- `NEXT_PUBLIC_APP_URL`: the public CMS URL, for example
  `https://cms.ofijan.com`

The workflow builds a Next.js standalone bundle and deploys it over explicit
FTPS when code is pushed to `master`. It uploads `tmp/restart.txt` to request
an application restart from cPanel's Passenger integration. If your cPanel
setup does not automatically restart the app when this file changes, restart
the application in **Setup Node.js App** after deployment.

The server-side environment variables must also be set in cPanel; GitHub
Actions secrets are not uploaded to the server.
