# TrustBuy Admin Panel

A redesigned, premium admin dashboard for the TrustBuy platform — connected live to Firebase (Auth + Firestore) and Cloudinary.

## Setup

```bash
npm install
cp .env.example .env   # already filled with your Cloudinary cloud name + preset
npm start
```

The app runs on `http://localhost:3000`. Log in with an existing Firebase Auth admin account (the one whose `users/{uid}` Firestore document you want to appear as the logged-in admin in the top bar).

## What's inside

- `src/firebase/config.js` — your existing Firebase project config (unchanged).
- `src/component/Layout.js`, `Sidebar.js`, `Topbar.js` — shared shell used by every page (sidebar nav, live notification bell, profile menu).
- `src/component/ui.js` — shared design system: cards, buttons, modals, badges, avatars, toasts, form fields.
- `src/pages/*` — every screen, rebuilt with the new design, still reading/writing the same Firestore collections (`users`, `requests`, `depositRequests`, `withdrawalRequests`, `notifications`, `disputes`, `activityLogs`, and the `transactions` subcollection under each user) and Cloudinary uploads exactly as before, so it plugs straight into your existing data.

## Notes

- Nothing about your Firestore schema or security rules needs to change — this is a UI layer rewrite only.
- Tailwind theme (`tailwind.config.js`) now defines the `brand` and `ink` color scales used across the new design.
