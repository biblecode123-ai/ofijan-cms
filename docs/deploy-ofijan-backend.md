# Deploying ofijan-backend fixes to the live API

The live API is `https://2019api.ofijan.com`. It runs on LiteSpeed (cPanel host
`ramos.hostns.io`). The `ofijan-backend` repo has **no deploy workflow**, and the
live API is updated **by hand**. A push to GitHub `main` does not change the live
API until someone copies the files to the host.

Do not use a GitHub push as proof that a fix is live. Always check the endpoint.

## Steps

1. **Pull the latest backend code** on the machine you upload from.
   The local clone is `C:\Users\PC\Documents\ofijan-backend`.
   ```bash
   cd C:/Users/PC/Documents/ofijan-backend
   git fetch origin
   git log --oneline -3 origin/main
   git pull origin main
   ```
2. **Back up** the files you will replace, and the database if the fix changes
   the schema. Keep the old file with a `.bak` suffix on the host, outside the
   web root if possible.
3. **Upload only the changed files** to the same paths on the host.
   - Use cPanel File Manager or a host terminal.
   - SSH (port 22) and FTP (port 21) are closed from the office PC, so use the
     cPanel web file manager if no host terminal is open.
   - Keep the file paths exactly as in the repo, for example:
     `app/Http/Controllers/Api/Curriculum/CurriculumController.php`.
4. **Clear Laravel caches** if the host terminal is available.
   ```bash
   php artisan route:clear
   php artisan config:clear
   php artisan cache:clear
   ```
   If the host has no terminal, only skip this when the change is a plain PHP
   edit with no route, config or view changes. Otherwise restart PHP/OPcache in
   cPanel or wait for the host to refresh it.
5. **Schema changes:** the live database came from an import, so
   `php artisan migrate` is not always used. Follow the SQL steps in
   `ofijan-backend/docs/deployment/README.md` and run the SQL by hand
   (phpMyAdmin or the mysql client). Run the steps in order.
6. **Verify the endpoint** with a read-only request.
   ```bash
   curl -s -i https://2019api.ofijan.com/api/curriculum/subtopics/topic/1
   ```
   A `200` with JSON data means the fix is live. A `500` means the new file is
   not live yet, or a database column is missing. A `404` means the route is not
   on the server yet.
7. **Check the CMS page** that uses the endpoint (`/admin/curriculum` for
   curriculum fixes) and make one save or import.
8. **Roll back** by putting the backup file back and clearing caches again.

## Example: sub-topic list 500 (commit `7aa4686`)

- File: `app/Http/Controllers/Api/Curriculum/CurriculumController.php`
- Method: `topicSubTopics`
- Change: `->orderBy('order_index')` → `->orderBy('sort_order')`
- Cause: the `sub_topics` table has `sort_order`, not `order_index`.
- Verify: `GET https://2019api.ofijan.com/api/curriculum/subtopics/topic/1`

## Checklist

- [ ] `origin/main` has the fix commit (`git log --oneline -3 origin/main`)
- [ ] Old files backed up on the host
- [ ] Changed files uploaded with the same paths
- [ ] Caches cleared (or PHP restarted)
- [ ] SQL run by hand, if the fix changes the schema
- [ ] Live endpoint returns 200
- [ ] CMS page works end to end
