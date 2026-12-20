# gabehassan.com

My personal site. HTML, CSS, and JavaScript on Cloudflare Pages, with no build step.

- `index.html` is the homepage. Its CSS is inline and the whole page fits on one screen. The one script asks `/api/now` what I'm listening to or playing. That's a Pages Function in `functions/api/now.js`, which reads my Discord status from Lanyard. It also returns the last film in my Letterboxd diary and my last GitHub push. Spotify and GitHub secrets are set on the Pages project, and in `.dev.vars` locally.
- The project pages are in `pages/`. `_redirects` serves them at short URLs like `/justmonitors`. They share `src/css/pages.css` and `src/js/pages.js`.
- `npm run dev` runs the site locally with Cloudflare's own dev server, so `_redirects` and `_headers` work the same as in production.
- Files in `assets/` are cached for a year, so a changed file needs a new name.
- Photos and the resume aren't in this repo. They live in a separate private folder and a Cloudflare Worker serves them at `/media/...` and `/resume.pdf`.
