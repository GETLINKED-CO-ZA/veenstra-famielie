# The Veenstra Family — setup guide

This is a Next.js starter project for GitHub + Vercel. You do not need to edit the code for normal profile additions. You do need to connect the database and image storage once.

## What is included
- Heritage-style family homepage with separate pages for Home, Find Family, Family Members, Family Tree and Celebrations.
- Family name search and profile viewer.
- Separate “Add your profile” and “Add a family member” processes. Family-member entries can be living or deceased and use memory-focused questions.
- Deceased portraits appear in black and white with a blue outline.
- Divorced family profiles are visually softened in the family tree; parent-divorce status and display-only profiles are supported.
- Profile stories show who added the profile and who last updated it.
- Profiles can be hidden from public listings and the family tree without deleting their details or family relationships; hidden profiles can be restored.
- Parent links and family relationship fields.
- Birthday and wedding-anniversary starter list from your message.
- Basic family-tree overview and zoom controls.
- WhatsApp invitation link.
- Vercel Blob image upload endpoint.

## Important before going public
The current starter settings make profiles viewable by anyone with the website link and submissions immediately visible. It does not yet have a private login or family-only access gate. The included database policy permits anonymous additions and edits but does not permit public deletion. This is intentionally simple for a family pilot, but it is not identity verification: anyone who finds the site could submit false information or edit an existing profile. Do not publish private phone numbers, street addresses, sensitive information, or children's details/photos without appropriate permission. Before sharing widely, add stronger edit verification, rate limiting, reporting and backup controls.

## 1. Create the database
1. Go to https://supabase.com and create a project.
2. Open **SQL Editor** in the Supabase dashboard.
3. Open `supabase/schema.sql` from this project, copy all its contents, paste into SQL Editor and run it.
4. If the site shows an `added_by` column or schema-cache error while saving, open `supabase/fix-profile-attribution.sql`, copy all its contents into the Supabase SQL Editor, and run it once. This adds the two profile-credit fields if they are missing and refreshes the API schema cache.
5. In Supabase, open **Project Settings → API**.
6. Copy the Project URL and the `anon` / publishable key.

## 2. Create image storage
1. In Vercel, open your project after importing it (or create a Blob store first).
2. Open **Storage → Create Database → Blob** (menu wording may vary).
3. Create a Blob store and connect it to this project.
4. Vercel should add `BLOB_READ_WRITE_TOKEN` to the project environment variables.

## 3. Put the project on GitHub
1. Sign in to GitHub and create a new repository named `veenstra-family-archive`.
2. Upload the contents of this ZIP (not the ZIP file itself) into the repository.
3. Make sure `package.json`, `app`, `components`, `lib` and `supabase` are at the repository's top level.

## 4. Deploy with Vercel
1. Sign in at https://vercel.com and choose **Add New → Project**.
2. Import the GitHub repository.
3. Before deploying, add these Environment Variables:
   - `NEXT_PUBLIC_SUPABASE_URL` = your Supabase Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = your Supabase anon / publishable key
   - `BLOB_READ_WRITE_TOKEN` = your Vercel Blob token
4. Deploy. If you add or change environment variables after deployment, redeploy the project.

## 5. First test
1. Open your deployed website.
2. Choose **Add your profile**.
3. Add a test profile and save.
4. Check that it appears in the profile section and search.
5. Upload a small profile photo to test Blob storage.
6. Add a parent profile first, then select that person in the Mother or Father dropdown on a child's profile.

## About the starter birthday data
The supplied calendar list is included in `lib/seed.ts`. It is currently displayed as a starter recurring list; it is not automatically inserted as full person records because your list does not contain enough information to safely infer birth years, parentage, locations, or photos. Wedding anniversaries are also included as recurring events. Some dates in the source message were inconsistent; Hendrik is seeded as 19 April based on the later 2026 date, and the 10 September anniversary is used for Tante Geertje and Oom Lammert.

## Current MVP limitations
- The homepage currently uses sample portrait imagery for the decorative animated-style hero illustration; these are not family members.
- The family tree is a simple generation overview, not yet a full genealogical graph with precise branch connectors and a historical timeline.
- The birthday/anniversary section shows the supplied starter dates, but is not yet linked to profile records or editable through an event-management page.
- Search matches full profiles in Supabase and also recognises names in the supplied birthday list. Birthday-list matches are identified as known family members and can be used to start a profile; the list itself does not invent missing details.
- Parent dropdowns let contributors connect people already in the database.
- The public app currently has no account/password system, in keeping with the requested experience.

## Next recommended iteration
Once the project is deployed and the first family profiles have been entered, extend it with a true connected tree (including spouses, siblings and multiple generations), a date-aware celebration calendar, profile invitation links, edit verification, and a family timeline.

## Family tree relationships (one-time)

After deploying the updated project, open **Supabase → SQL Editor** and run `supabase/connect-veenstra-family.sql` once. It connects the existing profiles using the family relationships supplied: Hendrikje and Willem are Berto's parents; Carien and Berto are Henri's biological parents; Marinda is Henri's stepmother. It does not replace Carien as Henri's mother. The script only updates profiles whose exact full names match.

For additional relatives, select the correct mother and father in each profile. Siblings share the same parents; cousins connect through their parents' shared grandparents; aunts and uncles connect as siblings of a parent. The tree then groups profiles into generations. Use the expandable sections in the profile form to keep the questionnaire compact.

## Hide and restore family profiles (one-time)

Run `supabase/hide-profile.sql` once in Supabase SQL Editor. This adds a reversible `is_hidden` field. To hide someone, open the Family Tree page, choose **Show hidden** if needed, open the person's profile and choose **Hide profile for now**. To restore them later, use **Show hidden**, open the archived profile and choose **Restore profile**. Hiding does not delete their profile, story, or parent/spouse relationships.

Important: the current family pilot has no sign-in system, and existing database policies allow visitors to update profiles. Add private family sign-in and edit permissions before sharing the site widely.

## Spouse and former-spouse relationships (existing database)
Run `supabase/spouse-relationships.sql` once in Supabase SQL Editor. This creates the separate relationship table (so one person can have multiple spouses over time), links Berto to Carien as divorced and to Marinda as current, and allows spouse links to influence generation placement. New spouse links can be added from the Family connections section by entering the spouse's existing name and choosing the relationship status.


## Family relationships, Veenstra connection and the admin page (update)

### What is new
- **Pick people, don't retype them.** Mother, father, stepparents, spouse and the new "Other family connections" (sibling, half-sibling, step-sibling, guardian, godparent, other) use a search box that lists existing profiles. If someone is not listed you can add them as a **preliminary profile**, or add them and **invite** them (WhatsApp link or copy link). When they open the link, their preliminary profile opens so they can complete it.
- **No duplicates.** Typing a name that already exists (or is very similar, e.g. a typo, a missing middle name, or a maiden name) shows a warning with the existing profile. The database also refuses a second profile with the same name and birthday.
- **Your Connection to the Veenstra Family.** Original Veenstra, Veenstra Branch, Adopted or Married Into, plus original surname and the Veenstra ancestor the person is connected to.
- **/admin** for the administrator: search, edit and delete profiles, fix parents/spouses/other links, merge duplicates, and manage preliminary profiles.

### Steps to switch it on (in this order)
1. **Supabase → SQL Editor:** open `supabase/family-connections-and-admin.sql`, paste it all in and run it once. (Run it *before* deploying: the new website code saves the new fields.) It is safe to run again, and it deletes nothing.
2. **Supabase → Project Settings → API:** copy the **service_role** key. This key is secret: only put it in Vercel, never in GitHub or the website code.
3. **Vercel → your project → Settings → Environment Variables**, add:
   - `SUPABASE_SERVICE_ROLE_KEY` = the service_role key
   - `ADMIN_PASSWORD` = a long password only you know (this is the sign-in for `/admin`)
   - `ADMIN_DELETE_PASSWORD` = `Veenstra Profile Delete` (optional; this is also the default)
4. Upload these files to GitHub (replace the old ones) and let Vercel redeploy, or press **Redeploy** after adding the variables.
5. Open `https://your-site/admin`, sign in, and check the Profiles, Preliminary and Duplicates tabs.

### How the admin page is protected
- `/admin` shows only a sign-in form until the correct `ADMIN_PASSWORD` is entered. Sessions last 8 hours and are kept in a secure, HTTP-only cookie. After 5 wrong tries the sign-in pauses for 15 minutes.
- Every admin action runs on the server and re-checks the sign-in. The public website still cannot delete anything.
- **Deleting a profile, or merging a duplicate away, also needs the delete password** (`Veenstra Profile Delete`). A safety copy of every deleted profile is saved in the `profile_deletions` table in Supabase.
- Hiding a profile (existing feature) remains the gentler option when you only want someone off the tree.

### Existing "Pre-profile" entries
The SQL marks every existing "Pre-profile — awaiting completion" person as a preliminary profile. They appear on the admin **Preliminary** tab.

### Still true from before
Anyone with the website link can still add and edit profiles (there is no family sign-in yet). The duplicate checks reduce accidents, but they are not identity verification. The admin tools are the place to correct mistakes.
