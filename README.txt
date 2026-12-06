IMAAM NAWAWI E-LEARNING PORTAL — STARTER PACKAGE (manual payment model)

INCLUDED
- index.html: website pages and forms
- styles.css: responsive styling
- app.js: front-end demonstration interactions
- supabase_schema.sql: database schema, row-level security starting point, and server-side requirements

PREVIEW
1. Open index.html in Chrome, Edge or Firefox, or use a local server such as VS Code Live Server.

HOW ACCESS WORKS
- School pupils: the school issues an admission number and access code.
- External learners: they contact the school, pay UGX 5,000 by MTN Mobile Money or Airtel Money,
  and staff record the payment and send a personal access code.
- The website does not collect or process any payment.

BEFORE GOING LIVE
1. Replace the placeholder phone and WhatsApp numbers in index.html (section id="external").
2. Remove the demo logins in app.js (demoUsers). They are visible in the source and must never be used live.
3. Create a Supabase project for Auth, PostgreSQL and private Storage. Free tier is enough to start.
4. Implement server-side code generation and redemption (hashed codes, expiry, one-time use, lockout, audit log).
5. Enforce roles (admin, teacher, school pupil, external learner) with Row Level Security.
6. Store resources in private Storage and issue short-lived signed download links after checking permissions.
7. Staff record each payment with date, method and reference before a code is issued. Only admins can do this.
8. Add file limits, backups, and avoid displaying pupil contact details publicly.

HOSTING (FREE)
- Static site: GitHub Pages, Cloudflare Pages or Netlify (free tiers).
- Database, login and file storage: Supabase free tier.

IMPORTANT
- This is still a front-end prototype. Generated codes and uploads exist only in the browser session.
- Do not upload real pupil records or confidential material to the demo.
