# Data inventory

Source for `/privacy`, Google Play "Data safety" and Apple's privacy label. Update it whenever
data collection, a third-party SDK or analytics is added.

| Data | Purpose | Where | Deleted when |
| --- | --- | --- | --- |
| Email address | Sign-in | Supabase Auth | Account deleted |
| Trips, legs, itinerary, tasks, packing lists, notes | App features | Supabase Postgres | Trip or account deleted |
| Companion names (typed by the user) | Splitting costs | Supabase Postgres | Member, trip or account deleted |
| Budget and expenses | App features | Supabase Postgres | Expense, trip or account deleted |
| Photos and time taken (GPS removed on the device) | Photo journal | Supabase Storage, private bucket `trip-photos` | Photo, trip or account deleted (kept when the person leaves the trip) |
| Join requests (name, email; seen by the trip's owner) | Approving who joins a trip | Supabase Postgres | Request answered or cancelled, trip or account deleted |
| Requests to change an expense (who asked) | Owner approval | Supabase Postgres | Request answered or cancelled; expense, trip or account deleted |
| Notices (trip, task text, who did it) | Telling members what changed | Supabase Postgres | Notice opened, trip or account deleted |
| Saved packing lists | App features | Supabase Postgres | List or account deleted |
| Copy of trips and unsent changes | Offline use | Device, IndexedDB `maiway` | Sign-out or account deleted |
| Session | Staying signed in | Device, cookies | Sign-out or account deleted |
| Last sign-in email | Filling in the login form | Device, `localStorage` | Account deleted, or site data cleared |
| IP address and request logs | Hosting, security | Vercel, Supabase | Provider's log retention |

## Third parties

| Service | Receives | Notes |
| --- | --- | --- |
| Supabase | All account and trip data | Database, sign-in, file storage, sign-in emails |
| Vercel | Requests to the site | Hosting |
| Google Maps | Place names, when the user taps a map link | Opened as a link; no API, nothing stored |

No ads, analytics or tracking SDKs. Fonts are served from the app's own domain.
