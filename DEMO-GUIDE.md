# Site Progress: a first demo for you to try

**Please read this first.** This is an early demonstration, not a finished product. We have not yet
agreed your requirements in detail, so this shows *one possible way* a house-progress portal could
work. Everything in it is sample data. Nothing here is final: please tell us what to keep, change,
or remove. Your feedback decides what is built next.

It works best on a phone, and also on a computer.

**App address:** `https://construction-galery.vercel.app`

Two logins, so you can see both sides (the password is the same for both):

| Side | Email | Password |
|---|---|---|
| Company / site team (admin) | `<ADMIN EMAIL>` | `<PASSWORD>` |
| Client (owns "House 6") | `<CLIENT EMAIL>` | `<PASSWORD>` |

## 1. Be the site team (about 3 minutes)
1. Open the address and sign in with the **admin** login. You land on the **Overview**: every house at a glance.
2. On **House 6** tap **New report**. Set the build stage and move the **"How far is this stage?"** slider. The whole-house percentage is worked out automatically.
3. Tick today's activities and which part of the house the work was on.
4. Add a few photos (they are shrunk automatically so they upload fast on weak data).
5. Write a short note and press **Send report**.

## 2. Be the client (about 4 minutes)
1. Press **Sign out**, then sign in with the **client** login.
2. You see only House 6: a drawing of the house showing how far along it is, the build stages
   with dates, and the updates with photos.
3. Open **Photos** and tap a picture to view it full screen.
4. Open **Issues** and report a problem (with a photo). This is the *snag list*.
5. Open **Messages** and ask a question.

## 3. Be the company again (about 2 minutes)
1. Sign in as the admin. On the **Overview**, tap **Open house** on House 6.
2. In **Issues**, mark the client's problem as fixed. In **Messages**, reply.
3. Sign back in as the client and confirm the fix. Only the client can confirm it.

## 4. See how a new client would join (optional, 2 minutes)
A real client creates their own account and links their house with a short code.
1. Sign out and open `https://construction-galery.vercel.app/signup`. Create an account with any email and password.
2. When asked for the **house code**, enter `2MWR39`. You will now see House 4 only.
   (As admin you can see every house's code on the **Overview**.)

## 5. The public website feed
Open `https://construction-galery.vercel.app/feed`. No login is needed. This is how selected updates could appear on your own
website. You choose per update, with a tick box on the report form, whether it is shown publicly.

## What we need from you
Answer in whatever way is easiest. Short answers are fine:
1. Who should see a house: just the owner, or also family, a bank or an agent?
2. Which updates should appear on your public website? Automatic, or approved first?
3. Should clients see payment schedules, receipts or invoices?
4. Which documents should each client have (agreement, plans, title, warranty)?
5. Should clients get alerts (SMS, WhatsApp or email) when there is a new update?
6. How do you handle defects and handover today? Does the issue list and checklist fit?
7. Should the 3D model match each client's real house design? Do you have plans or 3D models?
8. How many houses and site staff should this support, and who would manage the accounts?
9. What would you remove because it is not useful?
