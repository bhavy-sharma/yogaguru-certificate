# Yogaguru ID cards and certificates

Next.js (JavaScript) platform. Reads students from MongoDB, checks their details, makes the ID card and certificate PDFs, and emails them.

## Start

Needs Node.js 20.9 or newer.

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill it in.
3. The images are already in `assets/images` (1.png to 10.png). `lib/config.js` says what each one is.
4. `npm run dev`, open http://localhost:3000 and sign in with `ADMIN_PASSWORD`.
5. Open **Setup check**. It shows which collections, fields and images are missing.

## When a student is eligible

| Check | ID card | Certificate |
|---|---|---|
| `isFormSubmitted` is true | yes | yes |
| `paymentStatus` is Paid (`REQUIRE_PAID`) | yes | yes |
| Name, email, photo, completion date | yes | yes |
| Phone | yes | |
| Father name, starting date, course of 200/500/1000 hours | | yes |
| Completion date reached | | yes |

Field names are listed in `lib/config.js` under `FIELDS`. The syllabus for each course is there too, under `COURSES`.

## Automatic sending

Set `AUTO_SEND=true` and `AUTO_SEND_FROM` to the date you go live. Older students are never emailed automatically; send theirs from the dashboard.

**ID card, immediately:** in your main website, right after you save `isFormSubmitted: true`, call this from the server:

```js
await fetch(`${process.env.DOCUMENTS_URL}/api/hooks/enrollment`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.CRON_SECRET}` },
  body: JSON.stringify({ enrollmentId: enrollment._id }),
});
```

**Certificates (and any missed ID card):** `/api/cron` must be called regularly.
- Vercel: `vercel.json` already calls it daily at 06:30 India time. Add `CRON_SECRET` to the project's environment variables.
- Own server: after `npm run build` and `npm start`, keep `npm run worker` running too. It checks every 5 minutes.

Each run sends up to 25 emails. The rest go in the next run.

## Numbers

Certificates and ID cards each have their own running number: 2001/2026, 2002/2026 and so on. Sending again keeps the same number.

## Download button on your main website (optional)

From your server: `GET /api/documents/<enrollmentId>/idCard` or `/certificate` with the same `Authorization` header. Returns the PDF once it has been issued. Check that the enrollment belongs to the signed-in student first, and never put `CRON_SECRET` in browser code.

## Data

Your users, enrollments and courses are only read. The platform writes to `tyg_documents`, `tyg_counters` and `tyg_overrides`.
