# Deploying the CMS with cPanel Git Version Control

This deploy method uses cPanel's Git Version Control and Node.js application.
It does not use a GitHub Actions runner. Deployments are started manually in
cPanel after pushing changes to GitHub.

## One-time cPanel setup

1. In **Setup Node.js App**, create a Node.js 20 production application with
   the application root `/home/ofijancom/cms.ofijan.com` and startup file
   `server.js`. Associate `cms.ofijan.com` with this application.
2. In **Git Version Control**, clone this private GitHub repository into a
   separate directory, not into the Node.js application root. Give cPanel
   read-only access to the repository (for example, with a read-only deploy
   key registered in the GitHub repository).
3. Ensure the account has cPanel Terminal access and that the Node.js
   application has dependencies available. The deployment manifest activates
   `/home/ofijancom/nodevenv/cms.ofijan.com/20` to build the app. If cPanel
   shows a different activation command for this application, update that
   command in `.cpanel.yml`.
4. Configure runtime variables in **Setup Node.js App**. Set
   `NODE_ENV=production`, `API_URL`, `NEXTAUTH_URL`, `JWT_SECRET`, and
   `NEXTAUTH_SECRET`, plus any other variables required by the app. Use
   strong, private secrets. `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_APP_URL`
   are embedded into the frontend at build time, so ensure their public URL
   values are available to `next build` (for example, in `.env.production`).
   These public values are not secrets; do not put credentials or tokens in
   Git.
5. Confirm the application root is writable by the cPanel application user.

## Deploy changes

1. Push changes to the GitHub `master` branch.
2. In cPanel **Git Version Control**, open the cloned repository and update
   its working copy from `master`.
3. Select **Deploy HEAD Commit**. cPanel runs `.cpanel.yml`, installs
   dependencies, builds the standalone Next.js app, copies the runtime bundle
   into `/home/ofijancom/cms.ofijan.com`, and updates Passenger's
   `tmp/restart.txt` restart trigger.
4. Check the deployment log in cPanel. If Passenger does not restart the
   application automatically, restart it in **Setup Node.js App**.

The app remains a Node.js server; it is not deployed as static files. The
separate TypeScript-check workflow may still run on GitHub's included Actions
allowance, but production deployment no longer uses GitHub Actions.
