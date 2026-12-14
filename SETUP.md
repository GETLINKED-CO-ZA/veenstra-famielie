# The Veenstra Family — setup guide

This is a Next.js starter project for GitHub + Vercel. You do not need to edit the code for normal profile additions. You do need to connect the database and image storage once.

## What is included
- Heritage-style family homepage with separate pages for Home, Find Family, Family Members, Family Tree and Celebrations.
- Family name search and profile viewer.
- Separate “Add your profile” and “Add a family member” processes. Family-member entries can be living or deceased and use memory-focused questions.
- Deceased portraits appear in black and white with a blue outline.
- Divorced family profiles are visually softened in the family tree; parent-divorce status and display-only profiles are supported.
- Profile stories show who added the profile and who last updated it.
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
4. In Supabase, open **Project Settings → API**.
5. Copy the Project URL and the `anon` / publishable key.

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
