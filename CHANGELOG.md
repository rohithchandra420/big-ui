# Changelog

All notable changes to big-ui will be documented here.
Format based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

---

## [Unreleased]

### Development
- New end-to-end test `e2e/back-closes-panel.spec.ts`: Back closes the Bookings side panel and a Hospitality › Stay slide panel, on desktop and phone.
- New end-to-end test `e2e/hospitality-layout.spec.ts`: side column share on Serving Desk and Setup at 1440, 1024, 960 and 901 px, and no cut-off names in the Expected list. On a phone it checks the reason line is shown in full.
- Product Guide screenshots: sample Workshops data for the isolated e2e stack (`e2e/seed-workshops.js`: Workshop department and team, venue map with areas, venues, workshops and sessions placed around the current time, pre-registration lists and wrist bands). The sample event now runs yesterday to tomorrow.
- 11 new screens in `e2e/screens.spec.ts`: Venue Map, a Workshop area, a booking's band history, the Workshop Planner, a session's panel, Setup, the session lists and door, Reports and its panel, and the Departments panel.

---

## [1.101.0] - 2027-01-01

### Added
- Admin › Users: Email. Write to everyone ticked, or to one person from their panel, with preview and a test copy to yourself. Each person gets their own email with their name, department or joining date filled in.
- Templates for these emails: two ready-made texts (Volunteer confirmed, Joining details), and Save as template to keep your own for next time. DEV, DIR and ADMIN save and delete templates.
- Applicants: Send confirmation email for a selected person, from their panel or the Decision meeting. The Volunteer Team Lead can send it too.
- Email history on a user and on a selected applicant.
- Email Report: new type User email, and "See in Email Report" on a user shows only their emails.

---

## [1.100.0] - 2027-01-01

### Added
- Admin › Users: Reset password for someone who forgot theirs. A one-time password is shown once, with Copy, and works for 24 hours. The panel says so until they choose their own.
- Sign in: someone with a one-time or default starting password chooses their own before the app opens.

### Changed
- Admin › Users: people with a role above your own can't be edited, and roles above your own are not offered in Add, Bulk Add or Edit.

### Fixed
- Edit user shows the reason when the server refuses a change.

---

## [1.99.1] - 2027-01-01

### Changed
- Hospitality › Stay: Moved out with nights still booked asks "Free the bed?". Free the bed ends the stay, so someone else can have the nights left; Keep it booked only marks them out. Someone already marked out can have their bed freed later.
- More nights in the same unit are added to the stay they already have there.
- Change stay: a shorter stay shows which nights will have no bed.

---

## [1.99.0] - 2027-01-01

### Added
- Hospitality › Stay: Change stay. Give someone another unit or other dates, move them from a night on, or send them elsewhere for only some nights. The panel offers only units with a free bed and shows the resulting stays before saving. Opens from a person on Allocate (each of their stays), from a unit's panel and from a Calendar night.
- "All their stays": Moved out on an earlier stay they are still moved in to.

### Changed
- "Allocate another range" is now "Add more nights" and starts on their first night without a bed.
- Allocating over nights where a staff member already has a bed shows what changes and offers "Replace those nights" instead of an error.

---

## [1.98.1] - 2026-12-29

### Changed
- Volunteers › Applicants › Select panel: a "Use the default password" choice, on by default when the server has a default starting password. The password field shows only when it is turned off. Other add-user forms are unchanged.

---

## [1.98.0] - 2026-12-28

### Added
- Applicants › Decision meeting (header button): a full-width view that steps through interviewed people in priority order, with the queue on the left (To decide, Deferred, All interviewed), both scores, the interviewer's notes and answers, Why, Check on the call and every form answer. Reject, Defer and Select sit at the bottom; after a decision it moves on to the next person. Arrow keys step through on a computer; on phones the queue opens from a Queue button.
- Reject and Defer ask for a reason (chips) and an optional note ("Other" needs one). The reason shows under the status in the list.
- Select checks the email first. With no login it fills a form from the application (name, email, phone) with the department (the Unassigned pool by default, never Medical), joining date (the event's start), a starting password, food and gender. With an active Volunteer login it links that login instead; any other login is refused with the reason.
- The applicant panel gets a Decision block with Select, Defer and Reject (Select after a finished interview).
- Volunteer story on Admin › Users and on the Volunteers profile: a button with the latest round, decision and both scores that opens in place, with a tab per round, the interview, all form answers and the decision history. Only Developers, Directors, Admins and the Volunteer department's Team Lead see it.

---

## [1.97.0] - 2026-12-28

### Added
- Volunteers › Applicants (new tab): everyone who applied to volunteer, in priority order: Shortlist, Maybe, Young – hold, No, then Not scored, and by form score within each list. The page follows the event picked in the sidebar; a Round picker opens earlier rounds, archived events too. Filter by list and status, and search by name, email or phone. Not scored (repeat form entries) is hidden until you turn it on.
- Each row shows the rank, name and email, list, form score, the five signals as small bars (Effort, Responsibility, Life stage, Motivation, Hands-on), past Bloom, top preferences, vehicle and status. A tooltip on the Signals column explains the scoring, and each row's bars show that person's numbers. Click a row for the full details in a side panel: contact, score card with the signals, why, what to check on the call, preferences, vehicle, Excel, every form answer (each question marked Q, its answer in its own box; open one or all) and the history. On a computer only the table scrolls; its header row stays in view.
- Import sheets: download the form responses and the scoring workbook from Google Sheets as Microsoft Excel (.xlsx), pick both, check the counts, then import. Applicants go into the event picked in the sidebar. Importing again updates the sheet data and never changes an applicant's status or history.
- On phones the list shows as cards with the pinned search and Sort & filter bar; the details open as a bottom sheet.
- Only Developers, Directors, Admins and the Volunteer department's Team Lead see the tab.
- Interview questions (header button): the round's questions, with the answer type (short, long, yes / no, choice, 1–5 rating) and Required. Developers and Directors add, edit, reorder (up / down arrows) and remove them; everyone else reads them. A question with answers is hidden, not removed, and can be shown again.
- Schedule interviews: tick people in the list (table or cards), then "Schedule interviews". Pick the interviewer (you by default), the date, From / To and the call length (10, 15, 20 or 30 min), call or in person, and an optional note. The panel shows each call in priority order, with the interviewer's booked times greyed out, and who is left out and why. Someone with a call can't be ticked; their row shows a lock with the time and interviewer.
- New columns Interview (score out of 10) and Interview slot, both sortable, and a "My interviews" filter.
- Applicant panel: an Interview block with the call, Start / Continue / Edit interview, and Move call / Cancel call for the interviewer or a top role until the interview is finished. The score card shows the interview score next to the form score.
- Interview form: each question with a matching input (chips for yes / no, choice and rating), the interview score as 1–10 chips, and notes. Save draft, or Finish (needs the score and the required answers); a finished interview can be changed later.

---

## [1.96.2] - 2026-12-23

### Changed
- The browser tab icon (staff app and public page) is now a white "B" on the BiG green, instead of the framework's default icon. Sizes 16, 32 and 48 px in one file. Installed-app and phone icons are unchanged.

---

## [1.96.1] - 2026-12-22

### Added
- Production build configuration (`hivewise`) for the staff app and the public page. It is used together with `production` and changes only the server address the app talks to. UAT builds are unchanged.

### Development
- Tests: each app's Production settings differ from UAT only in the server address.

---

## [1.96.0] - 2026-12-06

### Changed
- Accommodation › Setup:
  - The create form moved into a slide panel (a side panel on desktop, a bottom sheet on phones), opened with **Add units** in the page header.
  - Each Stay Pass type card can be clicked. It opens the panel with that type already picked (Beds per unit and Quantity stay empty) and shows the type's numbers: beds per pass, codes, and the same counts as the card. People who can only view see the details without the form.
  - The panel stays open after a create and lists the new units.
  - "about N units of M" now reads "about N units of M beds".
- "Capacity" is now **Beds** across Accommodation: Setup ("Beds per unit", "Beds vacant/total"), Inventory (card line, edit field, table column and sort) and Fields ("n of m beds taken", "beds free").
- Accommodation › Fields:
  - **New field** sits in the page header and opens a slide panel, with a live size line ("10 × 10 = 100 squares").
  - Field cards hover and focus like the other cards.
  - Each field card shows a **mini map** of the field: its real shape, the tents coloured by how full they are (white empty, amber partly, green full) and the walkways in sand.
- One field:
  - Show on map, Field settings and Edit layout are pill buttons in the header.
  - **Field settings** opens a slide panel with the field's counts, Name / Rows / Columns, the Camping zone link, and a Danger zone with Delete field.
  - On phones and tablets a tent's details open in the standard slide panel (the Back button closes it) instead of the page's own sheet. On desktop the side column stays.
- Phones: a single header button keeps its own size next to the page title; two or more still share one row.

---

## [1.95.0] - 2026-12-06

### Changed
- Admin › Departments panel shows much more:
  - Four numbers at the top: Team Leads, Volunteers against the number needed, how many have Reported, and attendance marked today per slot.
  - Team Leads and Volunteers are rows with photo, role, Reported date and today's marks, with a search box when there are more than 10 volunteers.
  - New **Extra access** list: people from other departments with access through this department's key.
  - New **Linked** list: open tasks, Venue Map pins and areas, and a link to Volunteers.
  - When the department was created and last changed.
  - **Delete** is now also in the panel.
  - Department cards keep many Team Leads on one line (up to 3 photos, two names, "+N more"); a long description wraps instead of running off the card. In the panel, long Team Lead and Volunteer lists show 8 rows with **Show all**.
  - **Assign volunteers** link explains that volunteers are added, moved and freed on the Volunteers page.
  - The Edit / Create panel has the same look: Details, Access (a card with what the key opens and that it is fixed), Volunteers needed, Team Leads as rows with a Remove button (new ones marked "Added — saved with Save").
- Admin › Events › event page redesigned:
  - Header card with four tiles: when (with "In 5 days" / "Day 2 of 4" / "Ended"), bookings by kind, admitted with a percentage, staff on the list.
  - Each pass type shows sold, admitted, bands, units and allocated, with cancelled passes shown apart.
  - Pass types can be filtered by kind (All / Festival Pass / Stay Pass / Add-on, with counts) and searched by name, code or sales system code (shown when there are more than 3).
  - Pass type rows: the name on its own line, its chips in a row under it, actions on the right (under the rest on narrow screens).
  - A **Setup checklist** with a link to each setup page (it picks the event first).
  - Who created the event and when.
  - A Danger zone card for Delete.
- **Edit event** now opens in a slide panel (a side panel on desktop, a bottom sheet on phones) instead of replacing the page.

---

## [1.94.0] - 2026-12-06

### Added
- My Profile: **Change password**. It opens a panel (a side panel on desktop, a bottom sheet on phones) with the current password, the new one and a confirm box, plus a show / hide eye. A checklist under the new password ticks each rule as it is met. The button is off with no connection. After the change, your other devices are signed out.

### Changed
- My Profile redesigned to match the other pages: full width, a header card with your photo, role, department and "Member since", and four facts (Reported, Attendance today, Stay, Staff band). Below it: Details, Joining (Expected and Reported time) and Access on the left; Meal QR, My stay, Notifications, Location sharing and Attendance on the right. One column on tablets and phones.
- Photo picker (profile photos and every other photo upload): **Upload photo** and **Take photo** are now the app's own choice tiles with icons instead of emoji.
- **Edit profile** and **Change password** sit in the page header. Edit opens a panel for your name, phone, gender and food. Your email is read-only there (an admin changes it).

### Fixed
- Volunteers could not save their own profile ("Error saving profile").
- The phone number was shown twice on My Profile.

---

## [1.93.0] - 2026-12-05

### Changed
- Announcements moved out of Admin into its own sidebar section, **Helpdesk**. Same people see it as before (top roles and the Helpdesk team). The old Admin › Announcements address still opens it.
- Dashboard: the Announcements link opens the Helpdesk page.

---

## [1.92.0] - 2026-12-05

### Changed
- Bulk Upload: the Box Office Team Lead and people with Box Office Manage can create a missing pass type right there, like Directors and Admins (External Booking Import and the sales system panel follow the server). Editing pass types stays in Admin › Events.

---

## [1.91.0] - 2026-12-05

### Added
- Backup gate phones (PWA Phase 4). On Registration, a Box Office Team Lead, someone with Box Office Manage, or a Director / Admin / Developer turns on "Backup gate" for the phone in their hand. The card lists the backup phones on now, out of the event's limit; when all are in use it offers to switch one off in its place. Any of them can also be switched off from there.
- A backup phone shows a green "This phone is the backup gate" banner on Registration and Booking Found. While online it saves the bookings and wrist band list every 5 minutes and shows how fresh they are.
- With no connection, a backup phone can still Admit, Link band and Replace band. Admit first asks staff to check the person's ID matches the booking name, then the band scan as usual. The band is checked against the saved list (already used, replaced, the person's own band). The change shows at once as "Saved · sends when online" and is sent when the connection is back, after a short random wait so several backup phones don't all send at the same moment.
- Other phones with no connection say "Gate offline" and name the backup phones to use.
- "Possible duplicate entries" on Registration (red count, same Box Office leads): when two phones admitted the same person or used the same band, the first one is kept; the list shows both sides with bands, times and who, an "Open booking" button to check the person or replace the band, and each can be marked Resolved. A phone whose saved action clashed says so.
- Admin › Events: "Backup gate phones" (1–10, default 3).
- Wrist band scanner (Admit, Link band, Replace band): "Can't scan? Type the band code" — a typed code or band link is checked exactly like a scan (online, or against the saved list on a backup phone offline).

### Still online only
- Fill at the Counter and tent allocation (tent allocation offline needs the business team's input first).

---

## [1.90.0] - 2026-12-05

### Added
- Venue Map offline (PWA Phase 3). Opening the Venue Map online saves the event's pins, areas, live statuses and the Workshop schedule on the device (removed on logout, when the session expires, and 3 days after the event). With no connection the map shows them with the red "Offline copy · as of 10:42" bar; statuses (Mess Hall, Box Office, WASH, Medical Bay, tasks) are as of that time.
- Map background offline: street and satellite tiles you have already looked at online are kept on the device (up to about 3,000 tiles, for 30 days). Areas never viewed show a plain background; pins and areas are still drawn.
- With no connection, nothing on the map can be changed: adding or moving pins, drawing, editing, deleting, the boundary and KML import are turned off. A map opened online that loses its connection says so and stops editing too.
- The once-a-minute refresh pauses while offline; back online, the map loads the latest on its own.

## [1.89.0] - 2026-12-05

### Added
- Box Office lookup offline (PWA Phase 3). Opening Bookings or Registration online saves the event's bookings on the device (removed on logout, when the session expires, and 3 days after the event). With no connection, both pages show the saved bookings with the red "Offline copy · as of 10:42" bar.
- Registration offline: Look Up searches the saved bookings by name, email, phone, order number, Booking ID or payment ID, the same way as online, and says the search used the copy on the device. If the connection drops during a Look Up, it searches the saved copy too.
- Ticket QR offline: the booking opens from the saved copy with "QR not checked offline". The QR can only be fully checked online, so check the person matches the booking. A QR whose order number does not match its booking is not opened.
- With no connection (a saved copy, or a page opened online that then lost its connection), bookings are read-only. Admit, Link / Replace Band, Fill at the Counter, Edit, Allocate / Vacate Tent and emails are turned off with "Admit needs a connection". Export, Import and Email on Bookings, and Spot Registration, are turned off too.
- Wrist band scans need a connection: offline, the scanner says to search by name, email or phone instead.
- Back online, both pages load the latest bookings on their own.

## [1.88.0] - 2026-12-01

### Added
- Offline app, groundwork (PWA Phase 3). New notices: "Slow connection" when answers are slow or don't arrive; "n changes waiting to send" with Send now; "Couldn't send" listing changes the server refused, with the reason and Dismiss. The Offline notice says that changes saved there are sent once back online. No page saves changes offline yet; that comes with the next Phase 3 stories.
- Connection pill, always visible: Online (green), Slow (yellow) or Offline (red), with the number of changes waiting and, in red, the number that couldn't be sent. On a computer it sits under your name at the bottom of the menu, next to the version; on a phone, at the right end of the top bar. Tapping it shows any notes you closed.
- Every note now has a close button. Notes appear in the bottom-right corner on a computer (where the alerts show) and at the bottom of the screen on a phone, together with the email sending progress.
- A read that gets no answer at all is tried once more after a moment. Changes are never sent twice automatically.
- Logging out while changes are still waiting asks first, because logging out removes them. When a session expires, the waiting changes stay and are sent after the same person logs in again. If someone else logs in on the phone, the previous person's offline data is removed.
- Read offline: Dashboard, My Profile (including the meal QR), Billboard and My Department keep the last copy you saw on this phone. Offline they show it with a red "Offline copy · as of 10:42" bar; a page never opened online says "Not available offline yet". The event list is kept too, so the app still knows your event offline.
- Dashboard, My Profile and Billboard open at once with the last copy on a slow connection (yellow "Showing the copy from 10:42" bar) and switch to the latest numbers when they arrive. My Department always waits for the latest when online, so attendance is marked from current data.
- Dashboard: the first load shows placeholder cards in the page's layout instead of "Loading…"; a failed refresh keeps the numbers on screen ("Couldn't update — showing 10:42") instead of an error; it stops refreshing while offline and refreshes as soon as you are back online.
- Changes tried while offline get one clear message: "You're offline — this needs a connection." A Billboard note opened offline shows as read and is marked read once you are back online.
- Workshop door offline: opening a session's door online saves its lists and the event's door list on the phone (removed 3 days after the event, and on logout). Offline, scanning or searching works as usual; the phone applies the door rules and shows the result at once with "Saved · sends when online", and the lists and numbers update. Rows not sent yet say "not sent". Replaced and staff bands are recognised; a band linked after the list was saved asks you to search by name. If the connection drops in the middle of a scan, the scan is saved the same way. Anything the server refuses later shows under "Couldn't send".
- Serving desk offline: the desk saves its desk list on the phone while online. Offline, scanning a meal QR, wrist band or Meal Pass, or tapping a name, works as usual: the phone applies the desk rules, the plate is saved with "Saved · sends when online", and the served count and "Just served" update (unsent rows say "not sent"). Notify TLs, the walk-in guest pass, Link band and Close Mess Hall need a connection. If the connection drops in the middle of a scan, it is saved the same way.
- My Department attendance offline: on a day opened while online, Save works without a connection. Only the ticks you changed are kept on the phone and sent later; they show a small clock until sent, and the save bar says how many are waiting. If another department marked one of those slots in the meantime, the usual "Overwrite attendance" question appears the next time My Department is open.

## [1.87.2] - 2026-11-28

### Changed
- The site deploy workflow uses the current versions of its GitHub actions (Node 24). No change in the app.

---

## [1.87.1] - 2026-11-28

### Fixed
- B-066 WASH Setup / Stock: too-big numbers are stopped in the form with the allowed range (up to 1,000,000), before saving.
- B-070 Medical Desk / Records: the Serious card turns red when there are serious visits.

## [1.87.0] - 2026-11-28

### Added
- WASH Monitor: tasks sent to the WASH team move with the job (Start → In Progress, Finished / Done now → Closed). The panel marks them "Moves with the job"; the confirmation says when a task moved.

## [1.86.0] - 2026-11-28

### Added
- WASH Monitor: Start refill / Start cleaning, then Finished (or Cancel). A running job shows in teal with who started it and for how long, and turns amber ("Taking long") after an hour. "Done now" logs a job that is already finished. New "In progress" tile in the state strip.
- WASH Monitor panel: a timer for the running job; the history shows how long each job took.
- Venue Map: WASH pins have a colour for In progress.
- WASH Report: "took … min" in the day's log and a "Took (min)" column in the export.
- Public page map: "Being cleaned" / "Being refilled".

### Changed
- WASH Monitor cards: Empty and Out of order moved to the title row as icon buttons; the two everyday buttons sit side by side at the bottom of each card, so cards in a row line up.
- WASH Monitor panel: the main button full width, then Done now / Cancel, then "Report a problem" with Empty and Out of order as an even pair.

## [1.85.1] - 2026-11-28

### Fixed
- Venue Map: opening the Venue Map from the sidebar after "Draw on map" in Workshops › Setup now leaves "Workshop areas only" mode (before, it stayed on until the page was reloaded).
- Venue Map, Workshop areas: the Responsible department list now offers only Workshop departments (it listed every department without a special role). An area that already has another department keeps it.
- Directors, Developers and Admins without a remembered event now start on the active event, not the newest draft.
- WASH Monitor: the selected status tile keeps its highlight after it is clicked.

### Development
- Announcements styles partly moved to the global stylesheet (the page was over its style size warning).
- Admin menu styles: a nested rule the build skipped is written out in plain CSS (removes a build warning).

## [1.85.0] - 2026-11-28

### Added
- Medical Desk and Workshop session lists: search by Booking ID too. Results and the session lists show the Booking ID (older passes show their order number); the list column is now "Booking · band".

### Changed
- Workshop Reports export: the "Order ID" column is now "Booking ID".

## [1.84.0] - 2026-11-26

### Added
- Phone cards: on a phone (below 768 px), six lists show cards instead of a table: Box Office › Bookings, Admin › Users, Admin › Email Report, Volunteers › List, Volunteers › Deposits and Accommodation › Inventory. Tablets and desktops keep the table.
  - Tap a card to open what the row opens (booking, user, email, profile, deposit). On Inventory a card opens in place to show who is in the unit, with Vacate, Edit and Delete as before.
  - Tick boxes stay where the table has them (Bookings, Users, Volunteers List); ticking never opens the card.
  - Each card carries every column, labelled, and a coloured left edge for what needs a look.
  - Bookings card: name, email, phone and Booking ID; Admitted, Ticket email, Check-In and Details; passes, payment and paid at, source and beds.
  - Infinite scroll instead of the page picker: 25 cards first; at the end of the list a "Loading more…" spinner shows for a second, then the next 25 appear (Email Report fetches them from the server then).
- On a phone, one compact toolbar replaces each list's filter bar and stays pinned under the page header while scrolling: search, "Sort & filter", the applied filters as chips (× to remove one, Clear all), and, where rows can be ticked, a selection line with the page's own actions (Bookings: Selected only and Email; Users: one Actions menu for staff list add / remove and delete; Volunteers: Ask location).
- "Sort & filter" opens a bottom sheet with the sort column and order, the page's filters, a Cards / Table switch and the live count. The Cards / Table choice is remembered per page on that phone (default Cards) and stays until UAT decides which view to keep.
- On a phone, the stat tiles of Bookings, Users, Email Report, Volunteers and Deposits become one row that scrolls sideways; a tapped tile also shows as a chip in the toolbar.

---

## [1.83.2] - 2026-11-25

### Fixed
- Hospitality › Today › Who's counted: names and departments are visible again. A long reason such as "Expected to join … late, not reported yet" squeezed them to nothing in the panel, mostly on phones. Each person now takes three lines: name, food and status; then department; then the reason.

---

## [1.83.1] - 2026-11-25

### Fixed
- Phone Back button closes an open side panel instead of leaving the page (B-086). This covers every slide panel in the staff app and the side panels of Bookings, Admin › Users, Departments and Email Report, Medical patient, and Workshops Planner, Reports and Setup. With two panels open, Back closes the top one first. Closing a panel with ✕, Esc or a tap outside leaves Back working as before. A department opened from a direct link still goes back to where you came from.
- Hospitality › Serving Desk and Setup keep the desktop layout on a tablet (B-087): the side column (Just served, Mess Hall on the map) stays about a quarter to a third of the width instead of half.
- Serving Desk: names in the Expected list are readable on a tablet (B-088). When the list is narrow, each person takes two lines: name, food and status on the first, department and reason on the second.
- Serving Desk on a phone: the Expected list now shows why each person is expected (B-089), in full on its own line under the department. Before, phones showed only name, food, status and department. The Today page's list shows it on phones too.

### Changed
- Box Office › Bookings: the Amount column is removed from the table (user request). The amount still shows in the booking's side panel and in the export.

---

## [1.83.0] - 2026-11-24

### Fixed
- Spot Registration and Bulk Upload now load the event's pass types for every Box Office member who may use them (B-085). Before, only Developers, Directors and Admins got the list: a Box Office Team Lead or volunteer saw an empty pass type picker in Spot Registration, and Bulk Upload showed "Error loading pass types" and could not spot new pass names in the file.

## [1.82.0] - 2026-11-24

### Changed
- Hospitality › Stay › Allocate, a person's stay panel: **All their stays** now lists the newest stay first, as cards on a small timeline (B-084). Each card shows the unit, first night → leaving morning with weekdays, the number of nights, Moved in / Moved out when known, and This night / Upcoming / Past against the night being viewed (This night highlighted). The heading counts their stays and nights. Responsive.

## [1.81.0] - 2026-11-24

### Added
- Bookings: **pass type filter** (B-083). A dropdown with every pass type of the event, grouped under Festival Passes / Stay Passes / Add-ons, each with how many bookings it shows. Tick several at once: a booking shows when it, or a booking linked to it, holds any of the ticked pass types (switched-off passes count, like the Passes column). Combines with search, the tiles and the other filters. Responsive.
- Bookings: **Selected only** chip next to the selection count. It shows just the ticked bookings (search, tiles and filters still apply), is greyed out until a booking is ticked, and switches itself off when the last tick is removed.
- New shared multi-choice dropdown (`app-multi-select`): looks like the other dropdowns, rows are ticked on / off and the list stays open while picking, with a "clear" row.

## [1.80.0] - 2026-11-24

### Added
- Venue Map: a **Helpdesk** pin type (support agent icon). The KML import picks it for places named "Help desk" / "Information desk".
- Participant page map: Helpdesk pins, roads (thick grey) and fences (thin dashed), with their legend chips (B-082).

### Changed
- Participant page Home, "Find your way": the four shortcuts are now Water, First aid, Toilets and **Helpdesk** (Box Office left the shortcuts; its pin stays on the map).

## [1.79.0] - 2026-11-24

### Changed
- "Tent Pass" is now called **Stay Pass** everywhere (Bookings, Booking Found, Admin › Events, Bulk Upload, the import panels, Accommodation, Dashboard). Pass kinds in the category pickers and on Admin › Events show as Festival Pass / Stay Pass / Add-on. Works with big-api 1.68.0 only (new stored values `festival_pass` / `stay_pass` / `addon_pass`).

### Added
- Accommodation › Setup: **beds needed vs set up**. A line above the cards shows, for every Stay Pass type together, how many beds are still to set up (or that there are enough), with the number of Stay Passes, beds needed and beds set up. Each type's card gets a "Needed from passes" row: Stay Passes, beds set up / needed, and how many beds are still to set up with about how many units that takes (at the size most of that type's units have, or the pass type's beds per pass when none exist yet). Responsive.
- Bookings: **Beds** column, a **Beds don't match** tile and filter, and a Beds box in the booking panel. People (active Festival Passes) and beds (active Stay Pass beds; add-ons add none) are counted over the booking together with every booking it links to or that links to it, so all bookings of one group show the same totals; a link icon marks a group with linked bookings, and the hint names them (and any linked booking not in BiG yet). A booking is flagged when people and beds differ either way, a Festival-only booking with no linked stay included. Searching "beds" finds the same bookings. The column sorts beds-short first.

## [1.78.0] - 2026-11-24

### Added
- Participant page: the **Early Check-In form**, opened from the link in the Early Check-In email. It shows only the form (no other part of the page) and works while the Public Page is switched off. One card per Festival Pass, filled in with what the booking already has and editable. Gender is picked from tiles. Admitted passes are shown with a lock and can't be changed. A progress bar shows how many passes are ready, each field says what is wrong, and "Check and send" shows a summary first ("you can send this only once"). After sending, a thank-you screen, and the link is taken out of the address bar. Clear screens for a link that has expired, was already used or does not work. Responsive, phone first.

## [1.77.0] - 2026-11-23

### Added
- Box Office › Bookings: **Email ▾ › Send Early Check-In** emails the selected bookings a personal link to fill in their Festival Pass details. The dialog shows how many have details missing or all filled and which are skipped, lets you pick how many days the link works (7 / 14 / 30 or your own, up to 60; default 14) and whether to send only to bookings with details missing (default) or to all. Preview, "Send test to me" and test mode as for the Ticket Email. Shown to Developers, Directors, Admins and the Box Office Team Lead.
- New **Early Check-In** column (Not sent, Sending, Sent, Submitted, Expired, Failed, No email; the reason on hover) with its own filter, sortable. The booking panel shows the status, when it was sent and until when the link works.
- Admin › Events: subject and intro for the event's Early Check-In email.
- Email Report and a booking's email history: new type "Early Check-In".

---

## [1.76.0] - 2026-11-23

### Added
- Box Office › Bookings: new **Festival details** column (`2 / 4` = Festival Passes with name, phone, email and gender filled, out of the booking's Festival Passes; green when all are filled, amber when not, "—" with no Festival Pass). Sortable. The same count shows in the booking panel.
- New **Details missing** tile: the number of bookings with a Festival Pass still to fill; tap it to list them. Searching "details missing" finds them too. First step of Early Check-In.

---

## [1.75.0] - 2026-11-23

### Added
- Box Office › **Sales Sync Report** tab: every live update, pull, check and fetch in one table (time, source, what, new / changed / cancelled / no change / not stored, Booking IDs, alert, who ran it). Sort by any count, filter by source, "Only with problems" and dates; tap a row for every reason. Same people as the pull.
- Sales system panel: **Waiting to be stored** box (each booking with its reason, always shown while not empty); missing pass types can be created from it without pulling first; log lines show the missing pass type and the alert; "Full report" link.

---

## [1.74.0] - 2026-11-23

### Added
- Bookings › Import › **Pull from sales system**: a panel showing whether this event takes the sales system's bookings, whether live updates and the pull are set up, a **Pull now** button with a report (new, changed, cancelled, up to date, problems, pass types missing, bookings to check) and the latest activity.
- Pass types the pulled bookings need but the event doesn't have: Directors and Admins create them right in the panel (pre-filled from the sales system, editable) and pull again; others see the list and are asked to contact an admin.
- **Check & repair** in the same panel, closed until tapped: **Check all bookings** (sales system paid vs in BiG, missing ones stored and listed, bookings in BiG not paid there listed, or "Everything matches") and **Fetch one booking** by Booking ID.
- Admin › Events: **Sales system** switch on the event details. Only one event can have it on; switching it on asks first and names the event that loses it.
- Bookings: a **Cancelled** badge for bookings cancelled in the sales system, a flag on bookings with something to check, and in the booking panel the cancel note and the "To check" list.

---

## [1.73.0] - 2026-11-22

### Added
- Form fields say what is wrong with them (red outline + a small message under the field). Save stays clickable and shows every problem instead of silently doing nothing. Users and Volunteers add / edit form first; other forms follow (B-041).
- Bulk Add template: Role, Home department, food_preference and gender are dropdowns filled from the live roles and departments; the phone column is text (B-036, B-038). Uses the `exceljs` package (4.4.0), loaded only when the template is downloaded.
- New alert design: a light card with a coloured icon and a close button (B-043).
- Show / hide button on password fields (Users form and Login) (B-080).
- Confirm dialogs can show labelled lines; the "Send announcement?" confirm uses them (Title, Type, To, Departments, Event, Public page) (B-056).
- Setting the active event to Draft or Archived asks first (B-052).

### Changed
- The sidebar header shows the selected event's name and dates instead of fixed text (B-029).
- Login page: no fixed festival dates; username and password have a maximum length; a badly formed email gets a clear message (B-025, B-027, B-028).
- Names are 2 to 60 characters; a long name in the Users table is cut with "…" and shown in full on hover (B-034, B-040).
- The Reported Time picker only offers 15 days before or after the Expected Join Time (B-032).
- Maximum lengths on the department, event and pass type forms (B-046, B-050).
- Thin green scroll bars app-wide; side panels (e.g. Admin › Departments) scroll when their content is long (B-047).
- Long names on department cards and on the Volunteers board end in "…" or stay within two lines, with the full text on hover (B-048, B-049, B-063).
- Public Page › Through the years: the icon list opens wider and shows each icon's name (B-058).
- Email Report: Export with no emails listed says so instead of looking disabled (B-055).
- Alerts: success closes by itself after 4 s (a thin bar shows the time left; hovering pauses it). Errors stay until closed (B-043).

### Fixed
- Dropdowns: hovering the already selected option no longer turns its text unreadable (B-031).
- Admin › Departments: after renaming a department, the panel shows the new name everywhere (B-044).
- Hospitality › Today on a phone: the "Count due" / "Count saved" chip sits above the meal title instead of covering it (B-022).
- WASH › Report on a phone: facility names no longer break in the middle of a word (B-023).

---

## [1.72.0] - 2026-11-22

### Added
- **Bookings: Paid at and Source columns** (both sortable). Source is Sales system, Spot registration or Bulk Upload.
- **Bookings search** also finds bookings by payment method, source and the date paid (e.g. "10 nov").
- **Booking details:** a Source box with the payment method; the payment's order and payment IDs under the Booking ID.
- **Go to a linked booking.** In the booking details, tapping a linked booking opens it in the same panel (a booking not in BiG yet is shown but can't be opened). In Allocate Tent, a linked pass's Booking ID opens that booking, from Bookings and from Booking Found.

### Changed
- **Bookings header:** Bulk Upload and Import from sales system are now one **Import** menu.

### Fixed
- After allocating or vacating a bed, moving to another booking showed its old tent and bed. The booking and its tents are now read again.

---

## [1.71.0] - 2026-11-22

### Added
- **Allocate Tent: linked bookings.** The Festival Passes of the bookings a stay is linked to are listed right after the booking's own passes, tagged "Linked booking <Booking ID>". A note says how many of them still need their details.
- **Booking details: both directions of a link.** "Linked bookings" now shows each booking's buyer name next to its Booking ID. A new "Linked from" row lists the bookings that link to this one. Tap one to find it.

---

## [1.70.0] - 2026-11-21

### Added
- **Bookings › Import bookings:** upload the sales system's CSV or Excel export in a slide panel (bottom sheet on phones). A preview lists what will be created, skipped or changed since the last import, rows with errors and unknown pass types (an admin can create these on the spot). Then **Import**, and a report.
- **Bookings and booking details:** the Booking ID, payment method (Online / Offline / Guest list), when it was paid and the linked bookings. A Tent Pass shows an **Extra bed** tag when the booking bought one.
- **Admin › Events › Pass Types:** "Sales system code".

### Changed
- **Allocate Tent:** each suggestion shows its **Booking ID** (or the order number) next to the name. The booking's own people come first, tagged **This booking**. When some of the booking's Festival Passes still need their details, the panel says how many, to be filled at the counter first. The booking's own people are also listed when the Tent Pass and the buyer have no details to search on.
- Places that showed "Order #" now handle a booking that has no order number.

### Fixed
- **Booking details:** an add-on (Extra bed, Car Pass…) showed **Allocate Tent**, which could only fail. Only a Tent Pass has Allocate / Vacate now.
- **Allocate Tent:** the title and "Choose Tent" showed empty brackets for an imported Tent Pass; they now show the pass type.

---

## [1.69.0] - 2026-11-20

### Changed
- **Bookings / Booking Found:** a Tent Pass row shows **Beds 2 / 3**, its unit and the people in its beds. **Allocate next bed** shows while a bed is free. With one bed taken, **Vacate** frees it; with several, each person has their own × to vacate their bed.
- **Admin › Events › Pass Types:** Add and Edit open in a slide panel (side panel on desktop, bottom sheet on phones). Every field has a label. Code and Beds per pass show only for tent pass types.
- **Bulk Upload, new pass names:** a new tent pass type now also gets **Beds per pass**. The number is taken from the name where it says so ("(3 guests)", "2 beds"), otherwise 1, and can be changed before confirming. Category uses the app's own dropdown. Only admins can create pass types here; anyone else is asked to have an admin add them in Admin › Events first, and Upload stays blocked until then (it used to fail half way).
- **Booking details, each pass:** the icon shows the type of pass (ticket = festival, hotel = tent, plus = add-on), followed by the pass name. Add-ons get their own icon instead of the tent icon.
- **Allocate Tent:** shows **Bed 2 of 3** and who is already in. The automatic choice is "Same unit as the other beds", and the button reads "Allocate bed 2". A different unit asks "This stay's other beds are in CR1. Put this bed in CR2 anyway?" with **Cancel / Allocate anyway**.

### Added
- **Admin › Events:** "Beds per pass" on tent pass types (shown as "3 beds").

### Fixed
- **Booking details:** the pass name was missing next to the icon for passes made at the Box Office. It now shows the same name as the Passes column.

---

## [1.68.0] - 2026-11-20

### Added
- **Public page, live map:** each place with a status gets a coloured label on the map. Workshop areas show the session's state (Walk in, Reg open, Waitlist, Reg closed…). Stages show who is playing. The Medical Bay shows Open / Closed. Toilets and washrooms show Cleaned / Open / Closed, water stations Filled / Empty, and the Box Office Open / Closed. Tap a place for the full line.
- **Public page, an icon on every area** (stage, workshops, first aid, toilets, camping, parking, no entry…). Where an area has a live label, its icon sits inside the label. Paths, routes and the festival ground have no icon.
- **Public page, Live now includes music:** the act playing right now gets a card in Live now, next to the workshops running (artist, genre, stage, times). Live now also shows when only music is on.
- **Public page, festival ground:** everything outside the festival boundary is greyed out, and the boundary is a strong dark-green line. The map opens fitted to the ground.
- **Public page, Home as in the approved V2 design:**
  - the chosen hero photo behind the title;
  - a "session you starred has changed" banner that opens My plan;
  - on desktop, two columns (sessions and music on the left, Find your way and a small live map card on the right, which sticks while you scroll);
  - Find your way is always shown;
  - **Need a hand?** tiles now come after Through the years.
- **Medical Desk: Medical Bay Open / Closed switch** in the page header, with a confirm step. It shows who changed it last.
- **Music › Setup: stage amenities.** The stage panel has a chip for each amenity in the fixed list and an "Other amenities" field (up to 5, Enter to add). The Stages table has a new Amenities column (icons only on phones). Staff only.
- **Admin › Public Page › Photos: "Use as hero"** on each photo (one per event).

### Changed
- The small map card on Home loads the map only when it scrolls into view, so the page stays light on mobile data.
- Music › Setup: the Stages and Acts tables now run edge to edge.

---

## [1.67.0] - 2026-11-20

### Added
- **New Music section** in the sidebar, with two tabs:
  - **Planner:** the event's slots on a day calendar with one column per stage. Drag a slot to another stage or time, drag its bottom edge to change its length, or select empty time to add one (on a phone: tap an empty slot). The sound check shows as a light striped band before its slot and moves with it. A clash (same stage at once, or the same act twice) shows an amber border and a "Clash" chip, and is listed in the slot panel before saving — it can still be saved. People who may only view tap a slot for its details (act, stage, times, sound check, genre, contact, notes). A red line marks the current time across every stage and moves each minute. A slot that runs past midnight shows on both days ("Continues after midnight" / "From the day before"), and the calendar starts early enough to show it; its times are changed from its panel.
  - **Setup:** Stages (name, its Stage area on the Venue Map, notes) and Acts (artist / band, genre, contact name and phone, notes), each a sortable table; add and edit in a side panel (bottom sheet on phones).
- **Music access key** in Admin › Users and Departments: Read (see the Planner and Setup), Write (also acts and slots), Manage (also stages). Music department members see the section; Helpdesk sees it read-only.
- **Public page (`/live`): music** — Home shows "On stage today" (playing now and the rest of today; before the festival, Day 1) and the Schedule lists the picked day's music under "Music". Artist / band, genre, stage and times only.

---

## [1.66.0] - 2026-11-19

### Added
- **Hospitality › Today: check the kitchen count before saving it** (B-019). Save count opens Veg and Non-veg boxes with the expected numbers filled in and a running total; change them if needed, then save. It says when the numbers differ from the expected count. A saved count can be changed the same way.
- **Admin › Departments: the details panel shows every department detail** (B-001) — the access key and what it opens, the other departments sharing that key, and for the selected event the volunteers needed against how many are in the department.
- **Sort by any column in every list table** (B-003): tap a header to sort A–Z / lowest first, tap again to flip it. Bookings, Users, Accommodation Inventory, Medical Records, Volunteers (List and Deposits), Workshop Setup (Venues, Workshops, Categories), Workshop Reports (both views), session lists, WASH Setup, WASH Report (Facilities, Stock), My Department (Daily Summary, per-person report) and the Email Report. Empty values stay at the bottom. Session lists keep each person's place on the list in the # column. Date grids and fixed-order tables (Stay calendar, attendance grids, Hospitality Setup and Report meals, the Bulk Add preview) are not sorted. Email Report: Sent by can't be sorted.

### Changed
- **Volunteers tables look like the other tables** — same header row, cells and hover as Bookings and Users.

---

## [1.65.0] - 2026-11-19

### Added
- **Joining Time: Mark reported.** Admin › Users, the Volunteers profile and My Department's member panel show a person's **Expected Join Time** and **Reported Time**, with **Mark reported** (now or an earlier time), **Change time** and **Undo** for the people allowed (DEV / DIR / ADMIN, the Volunteer Team Lead, the person's home-department Team Lead). Reporting marks attendance for the rest of that day.
- **Users and Volunteers: "Expected Join Time" and "Reported Time" columns** (B-008), with a "not reported" tag (late once the expected time has passed). Users filter by one day for each; Volunteers by date ranges and can sort by Reported Time.
- **Stay › Allocate: the night table** (B-021). Everyone who may need a bed on the picked night, with search, status chips (No bed · Booked · Moved in · Moved out) and Staff / Guests. Tap a person with no bed to allocate for that night; tap a booked person for their stay — Moved in, Moved out, Undo, Cancel and "Allocate another range". "Not on this list?" searches everyone.
- **A new date and time picker, app-wide.** One field for date and time where both are needed. On a computer it opens a panel with a calendar, hour and minute columns, a box to type any time, quick picks (Now, Today, Tomorrow), Clear and Done; days outside the allowed dates are greyed. On phones a tap opens the phone's own picker. Every date and time field uses it, and it looks like the other inputs.

### Changed
- **Who's counted says why:** "Reported 11:05", or "Expected to join 11:00 · late, not reported yet". Today's meal card adds how many are expected to join.
- **Stay › Allocate: the search only finds staff who have joined by the picked night** (B-017), and says who has not reported yet. The separate Stays list is gone — its actions are in the night table's stay panel.
- **Add / edit user: Expected Join Time is one date and time field**; a day picked alone means 11:00. Bulk Add keeps a time typed in a date cell. Veg and Non-veg sit on one line.
- **My Department:** hovering an automatic mark says it was made when the person reported.

---

## [1.64.0] - 2026-11-19

### Added
- **My Department: tap a person to see their details** (Team Leads of the department and DEV / DIR / ADMIN) — from Attendance, History or Calendar. The side panel is the Volunteers profile: contact, details, staff band (Link / Replace band), seven days of attendance and location on request. A **Role** section turns a volunteer into a Team Lead of the department, or back, after a confirmation.

### Changed
- **My Department, redesigned.** The department sits in a header card (icon, description, Team Leads, volunteers, volunteers needed, Tasks marker), followed by stat cards for the day — people, marked, **Not marked** (tap to show only them) and open tasks — and pill tabs. The All departments view gets the same stat cards and tabs.
- The Volunteers profile panel is now a shared piece used by both pages; it looks and works the same.
- All departments: the arrow on a department row lines up with its name.
- **My Department › Attendance, restyled** (B-004). Each person has a Morning / Afternoon / Night chip (filled when marked) and a "2/3" count; the date has ‹ › steppers, a calendar on tap and Back to today. Team Leads get **Mark all** per slot and a save bar that counts unsaved changes. Hovering a slot shows **who marked it and when** (or "ticked, not saved yet").
- **My Department: the department's details are on top, and its tasks open in a side panel** (B-005). The card shows a Tasks marker — "Tasks · 2 open" with a red dot, or "No tasks".
- **My Department › All departments: tap a department to open it** (B-006) — in Daily Summary and Department Calendar; the dropdown follows.

---

## [1.63.0] - 2026-11-18

### Changed
- **Serving desk: tapping a name never serves by mistake.** A tap in the Expected list only opens the person's card. If they are marked it says "Marked — not served yet" with a **Serve** button; the meal is recorded only when Serve is pressed. Scanning a meal QR or wrist band still serves at once.
- **Stay: tabs are Allocate · Calendar · Units, and Allocate opens first** (B-013). People with a view-only Stay open on Calendar.
- **Stay: unit dates are "First night → Leaving morning"** (B-016), with the number of nights shown. There is no bed on the leaving morning's night. A new unit starts with today to tomorrow morning; every unit keeps at least one set of dates. An older unit without dates gets the whole mess period filled in when it is edited.
- **Stay: Allocate uses the gender on the person's profile** (B-011) and shows it instead of asking. Only when it is missing does it ask — and says it will be saved to their profile.
- **Stay: allocating opens in a side panel** (a bottom sheet on phones) — from the search, the "without a bed" list, a unit's details or a calendar night.
- **Stay › Units and Calendar: "Fill a vacant bed".** A unit's details and a tapped calendar night list who has no bed that night and a search; picking someone opens Allocate for that unit and night (with "Show all units" to look wider). The calendar's side card is replaced by the panel.
- **Stay › Calendar: 7, 14 or 30 days on screen** (B-012).
- **Stay › Allocate panel: its own Type filter and unit search**, and the units keep their own order — a unit no longer drops down the list after someone is given a bed there (a different gender in a unit is shown as a warning on its row).
- **Stay: an empty "No bed" list says so** — "Every staff member has a bed on the night of …" — instead of showing nothing. The count reads "N staff without a bed" (guests are not counted).
- **Stay › Allocate › Stays: its own search and filters** — find a person or unit, Booked / Moved in / Moved out, and "Night of …" for the stays that hold a bed on the picked night. The page search is not shown on Allocate.
- **Stay › unit details: who stays there, by date** — earliest first, each marked Before / That night / Later against the picked night — and "Night of …: N of M beds taken" in place of the stay count.

---

## [1.62.0] - 2026-11-18

### Changed
- **Serving desk: find people in the Expected list** (B-009). The search box at the top is gone — on phones, Enter in it jumped to the list's own search. Scan QR and the Walk-in guest pass now sit on the Expected card. In "Find a name", Enter closes the keyboard and, when only one person matches, opens them.
- **Serving desk: tap a name to open their card** (B-014). A tap does what picking a search result did. The person's card (serve, reason, block, extra plate, band) and the guest cards now open in a side panel — a bottom sheet on phones — with "Next person · scan" to go straight on. Names can be tapped while the list shows the meal that is open now.
- **Serving desk on phones: the food preference shows again** in the Expected list — the veg / non-veg icon sits between the name and the status (the word is left out to save room; guest plates read "2V · 1NV").
- **Serving desk: the meal on show is highlighted** in the day / meal picker from the start (B-015).
- **Today › Who's counted:** a compact two-line list in the side panel — name, food icon and status on top, department and why below — with no profile photo and the food shown as an icon only, so the names stay readable on desktop (B-002). The Serving desk keeps its table and photos.

---

## [1.61.0] - 2026-11-18

### Added
- **Volunteers List: more columns.** Stay (the bed for the night: Moved in, Bed given or No bed), staff Band (Linked / No band) and Gender. "Today" is now called "Marked".
- **Volunteers: pick a date.** A date above the stat cards (‹ › steppers, tap the date for a calendar, Back to today). It changes only the attendance marks and the bed status for that night; the rest stays as it is.
- **Team Leads in the Volunteers List.** The event's Team Leads show with a TL badge and the departments they lead, plus a filter: Everyone / Volunteers / Team Leads. They are not on the Board, not in the counts and can't be picked or moved. Their profile opens from the List (no moves, location requests or deposits there).
- **Link or replace a staff band from a volunteer's profile** (B-010). The Volunteer Team Lead can now do this for any volunteer or Team Lead on the event, as well as the people who could already.
- **Sort the Volunteers List by any column** (B-003): tap a header for ascending, tap again for descending. Empty values stay at the bottom.

### Changed
- **The Volunteers page opens on the List** (B-018). List comes first in the List / Board toggle.

---

## [1.60.0] - 2026-11-15

### Added
- **Add users from the Volunteers page.** The Volunteer Team Lead, people with the Volunteers Manage grant and top roles get “+ New User” and “Bulk Add” in the page header.
  - Everyone added here is a Volunteer. The form has no role choice and no access chips: the new person gets the access their home department gives, nothing more.
  - Home department: the Unassigned pool by default, or any department except Medical.
  - New people go on the sidebar event's staff list and show on the board straight away.
  - Bulk Add here uses its own template with no role column; an empty home department means Unassigned.
  - Editing, deleting and reactivating users stay on Admin › Users.

---

## [1.59.0] - 2026-11-15

### Changed
- **Box Office buttons follow the new access rule.**
  - A person with only the Box Office Read grant now sees Bookings and Registration without Export, Edit, Spot Registration, Admit, bands or tents (as Helpdesk does).
  - Bulk Upload shows for the Box Office Team Lead, people with the Manage grant and top roles. Box Office volunteers keep everything else.

---

## [1.58.0] - 2026-11-15

### Added
- **A Task can be about a place (Helpdesk story 3).**
  - Announcements: a Task gets an optional Place picker with the sidebar event's Venue Map pins and areas. Picking a WASH facility selects the WASH department as the receiver; it can be taken off again.
  - The place shows on the task panel and the Billboard note with a "Show on map" button, and on task rows. A place that was deleted from the map stays as text.
  - Venue Map: a pin or area with open tasks shows their count, in the colour of the worst status, on the map, in its tooltip and in its side panel. The map opens on a pin from a task's "Show on map".
  - WASH Monitor: a facility's card and panel show its open tasks next to its own state. Refilled / Cleaned does not close them.

### Changed
- Announcements: with Task picked, the Public page card is switched off (a Task goes to staff only).

---

## [1.57.0] - 2026-11-14

### Added
- **Helpdesk read-only access (Helpdesk story 2).** Helpdesk people see these sections in the sidebar and can open them to look things up. Buttons that change something are hidden for them.
  - Box Office: Bookings, Registration and a booking's page, without Export, Bulk Upload, Edit, Spot Registration, Admit, bands or tents.
  - Accommodation: Setup, Inventory and Fields.
  - Workshops: Planner, a session's lists and Reports.
  - WASH: Monitor, Stock and Report.
  - Volunteers: the board, profiles and deposit status.
  - Hospitality: Today, Guests, Report and Stay. No Serving desk or Setup tab.
  - Dashboard: the festival overview, without revenue.
  - Admin: Users (view only) next to Announcements.
- A session's lists also open, read-only, for people who could already see Workshop Reports.

---

## [1.56.0] - 2026-11-14

### Added
- **Helpdesk on Announcements (Helpdesk story 1).** Members of a Helpdesk department, and people granted Helpdesk Manage, see Admin › Announcements (and only that tab of Admin) and can use all of it.
  - New built-in access key Helpdesk in Create Department and the user form.
- **Tasks with a shared status and a timeline.**
  - Announcements: the right panel now switches between Announcements (the Sent list) and Tasks, each using the panel's full height. Tasks load when that view is opened, with status chips (Open, New, Acknowledged, In Progress, Blocked, Closed, All). A task opens in a side panel with its timeline.
  - Billboard: a Task note shows its status; the opened note shows the status, the buttons that move it on, and the timeline. Blocked asks for a reason.
  - My Department: a "Tasks for <department>" card with the same list, shown once the department has a task.
  - Only Helpdesk and DEV / DIR / ADMIN see Reopen on a Closed task.

### Changed
- Announcements page subtitle and the Task type's hint.

---

## [1.55.0] - 2026-11-14

### Added
- **Location on request** for volunteers.
  - My Profile: a "Location sharing" switch (off by default) with a plain explanation. Nobody is tracked.
  - When someone on the Volunteer team asks, a card appears at the bottom of BiG (and a notification arrives): **Share location** sends the phone's position once; **Decline** closes the request.
  - Volunteers page, for people with Manage access: a pin on volunteers who share, **Ask location** in the picked-volunteers bar (many at once) and in the profile panel. In the List layout, pick volunteers one by one or everyone shown at once and press **Ask location** next to the search box; the last answer on a small map with an Open in Maps link, and the request log.

---

## [1.54.0] - 2026-11-14

### Added
- **Volunteers › Deposits tab.** The security deposit of every volunteer on the event.
  - Stat cards (Collected, Not collected, Refunded, with money totals) filter the table; search by name or phone.
  - Tap a volunteer to record a deposit (amount, Cash / UPI / Bank transfer / Other, date, note), correct it, refund it in full, or remove an entry made by mistake. Each deposit keeps its history.
  - A standard deposit amount for the event pre-fills the form and can be changed per volunteer.
  - People who left the event or were deactivated while a deposit is held stay on the list, flagged, until refunded.
  - Export to Excel of what is on screen.
  - Who sees what: the status for everyone who opens Volunteers; amounts and the export need Volunteers Write access; changes need Manage. The Volunteer Team Lead and DEV / DIR / ADMIN have all of it.
- The volunteer profile panel shows the deposit status.

---

## [1.53.0] - 2026-11-14

### Added
- **Volunteers section** (sidebar). A board of every volunteer on the event's staff list: department cards next to an **Unassigned** pool that stays in view.
  - Opens for DEV / DIR / ADMIN, the Volunteer department's Team Lead, and people granted Volunteers access. Being in the Volunteer department does not open it (it is the pool every unassigned volunteer sits in).
  - Assign, reassign or free: drag a volunteer onto a department or back onto the pool (desktop), or pick one or more and choose the destination in the bar at the bottom (any device). For people with Write access or higher.
  - Each volunteer shows marked / not marked today. Attendance is view only here; marking stays in My Department.
  - The (i) button opens the complete profile in a side panel: contact, department, date of joining, food, gender, bed, staff band, meals served and seven days of attendance. No medical information.
  - Stat cards filter the page (Unassigned, Still needed, Not marked today); search by name or phone; Board or List layout.
- **Volunteers needed.** A department's own Team Lead sets how many volunteers the department needs for the event, in My Department or on its card. DEV / DIR / ADMIN can set it too, including while creating or editing a department in Admin › Departments. The board shows have / needed with "2 short" or "Met", and a Still needed total.
- **Phone number** for users: on the user form, on My Profile (people set their own), in the Users side panel, and as an optional `phone` column in Bulk Add.
- New built-in access key **Volunteers** (Read: see the page and profiles; Write: also assign; Manage: for the coming deposits and location stories).

### Changed
- **Admin › Departments no longer adds or removes volunteers.** The panel still lists them; assigning moved to the Volunteers page. Team Leads are managed there as before.
- Picking the Volunteer department as a home department on the user form no longer picks Read access by default.

---

## [1.52.0] - 2026-11-14

### Changed
- **Access keys are now a built-in list.** A key only does something when a page uses it, so keys are no longer typed in: General (no page access), Box Office, Accommodation, Workshops, Hospitality, Medical Desk and WASH. A new key arrives together with its page.
  - **Admin › Departments › Create:** the key is picked from a dropdown, with a line saying what that key gives the department's members. It starts on General. As before, the key can't be changed later, and several departments can share one.
  - **Admin › Users › user form:** "Extra access" shows one row per key, always — even before a department uses it — and only the levels that key really has (Hospitality: Manage only; Medical Desk: Use). The picked level says what it gives. General has no row, since it gives nothing.
  - Picking a user's home department picks **Read** on that department's key by default (when the key has a Read level); the rest is extra access. Changing the department moves that default.
  - A new user no longer gets a "General: Read" entry. It gave nothing.
- **Box Office staff are recognised by their department's key, not its name.** The Box Office menu, its pages, Accommodation › Inventory and Fields, and Replace band used to look for a department called "Box Office"; renaming it would have hidden them. A renamed (or second) Box Office department now keeps its access, and a department that is only named "Box Office" gets none.
- **Accommodation has its own key ("tenting").** Until now Setup was for DEV / DIR / ADMIN only and nobody else could change inventory.
  - **Read** — every member of a Tenting department, and Accommodation Read: see Setup, Inventory and Fields.
  - **Write** — the Tenting Team Lead, and Accommodation Write: also create units in Setup, edit and delete units and vacate occupants in Inventory.
  - **Manage** — the Tenting Team Lead, and Accommodation Manage: also create, change and lay out tent fields.
  - Setup shows the summary cards to everyone who can open it; the create form only with Write. A pass type without a code still needs a Director or Admin to set it under Admin › Events.
  - Box Office keeps what it had: Inventory, Fields and Vacate (with Box Office Write). Edit and Delete of units in Inventory now follow the Accommodation rule, where they belong.
- A department is read by its key only. A department without a built-in key counts as General until its key is set.

### Development
- The e2e sample data gives departments built-in keys.

---

## [1.51.0] - 2026-11-13

### Added
- **WASH — Water, Sanitation & Hygiene** (new sidebar section, story WA1). For the WASH team, DEV / DIR / ADMIN and anyone given WASH access.
  - **Monitor:** every water station and toilet block of the event with its state — Not started, OK, Due soon, Overdue, Empty (water) or Out of order. A ring on each card shows how much of the refill / cleaning time has gone. Tap a count to filter; filter by Water / Toilets; search.
  - **Refilled / Cleaned any time:** the moment it is done becomes the last one, and the next one is due that many hours later. **Empty** (water) and **Out of order** (with a note) are marked by hand; **Back in service** ends Out of order. Each facility's history opens in the side panel.
  - **Setup** (WASH Team Lead, DEV / DIR / ADMIN): pick a Water or Toilets pin or a Washroom area from the Venue Map (washrooms can be either), or drop a new pin here, and set how often it is refilled / cleaned (every 1–24 hours) and, for water, its capacity in litres. Remove takes it out of WASH; the pin stays on the map.
  - **QR stickers:** Setup prints one sticker per facility. Scanning it — with the phone's camera or the **Scan QR** button on Monitor — opens that facility, and what is logged then is marked "via QR" in its history. **Require a QR scan** (per event, off by default) makes Refilled / Cleaned ask for the facility's sticker first; Empty and Out of order can still be reported from anywhere.
  - **Stock:** the event's central store — toilet paper, soap, sanitiser and so on. Each item shows what is in store, a level bar and a Low / Out mark once it reaches its "Low at" number; low items come first. The WASH Team Lead (and DEV / DIR / ADMIN) record **Received** and **Used** and manage the items; everyone else with WASH access views. Using more than the store holds is allowed with a warning — the item goes to 0. Each item keeps its history.
  - **Alerts:** the WASH team on the event (Team Leads and Volunteers) and DEV / DIR / ADMIN get a notification, and a note on their Billboard, when a facility goes overdue, is marked Empty or Out of order, or a stock item starts running low. Tapping it opens that facility (or Stock). Mute them under My Profile › Notifications › **WASH alerts**.
  - **Report:** one festival day at a time (India time), with a day stepper and Back to today — refills, cleanings, how many facilities went overdue, problems reported and logs made via QR; per facility how often it was done and how long it stood overdue or empty / out of order, with that day's log in the side panel; stock used and received. **Export** saves the day as an Excel file (Facilities, Log, Stock).
- **Dashboard** (DEV / DIR / ADMIN): a WASH card — facilities working, overdue, empty / out of order and stock items running low — and a line in the attention strip when a facility needs attention or stock is low.
- **Public page map:** toilets and washrooms the WASH team looks after show **Open** or **Closed**; water stations show **Refilled** or **Empty**.
- **Venue Map:** WASH facilities show their state as a coloured dot on the pin or the Washroom area, with the last and next refill / cleaning in the tooltip.

---

## [1.50.1] - 2026-11-13

### Changed
- **Details slide in instead of opening inside the page.** On desktop a panel slides in from the right; on phones it slides up from the bottom. Close it with ✕, Esc or a tap outside.
  - **Hospitality › Stay:** tapping a unit shows its availability, notes, the people staying and Edit / Delete / On the map. **One unit**, **Many at once** and **Edit** open their form in the panel too.
  - **Hospitality › Report:** tapping a meal row shows its Veg / Non-veg split, guests, people without attendance, refused plates, the kitchen figures and the breakdown by department, with Add or Edit kitchen figures.
  - **Hospitality › Today:** Who's counted opens the expected list in the panel.
  - **Hospitality › Guests:** Add guest and a guest's details (passes, Issue pass, Edit, Delete) open in the panel; the guest list now uses the full width.
- **Hospitality › Serving desk › Expected:** the day is picked with the same ‹ date › stepper as the Report (starting on today) instead of a date box. On phones the four meals share one row.
- **Back to today** on every day stepper that is away from today: Today, Report, Serving desk, and Stay's night counts and calendar.

### Fixed
- **Phones: the tab row under the page title flickered** while scrolling (seen on real phones, not in a desktop browser's phone view). It now hides only after a steady scroll down, comes back after a steady scroll up, ignores the bounce at the end of a page, and stays put on pages that barely scroll.
- **Phones: the date steppers were misaligned** on Hospitality › Today, Report and Stay. ‹ date › now stays together on one centred row; on Report the Day / Date range switch, the dates and the other filters each get their own row.
- **Phones: Hospitality › Stay filters** — the Type and Night filters now share one row under the search.

---

## [1.50.0] - 2026-11-12

### Added
- **Accommodation › Fields (Tent Fields).** A map-like layout of each camping field, square by square:
  - **Fields** tab: every field of the event with its size, how full it is (empty / partly / full) and how many tents of each type are on it (e.g. SH 12 · SO 4). Admins add a field with a name, rows and columns (up to 60 × 60).
  - **A field's page:** tents drawn as small houses with their number, coloured by how full they are and outlined by tent type; walkways in sand. Zoom in, out and Fit. Search by tent number (any style, e.g. "sh-014") or a person's name. Tap a tent to see its row and column and the same details as Inventory for each person in it (gender, phone, email, order, Admitted / Not admitted), with **Vacate** for people who can vacate in Inventory. On phones the details slide up from the bottom.
  - **Edit layout** (Developers, Directors, Admins): Place tents (tap a square or drag across several; tents drop in number order, or pick a specific one), Path, Move, Remove, Undo and **Remove all tents** (one click, walkways stay), with a one-line hint for the tool in use. Nothing is stored until Save; Discard drops the changes, and leaving with unsaved changes asks first.
  - Field settings: rename, resize, delete, and link the field to its **Camping zone on the Venue Map**. A linked field has **Show on map**.
- **Venue Map:** a Camping zone linked to a field shows the field's counts (places free, empty / partly / full) and an **Open field layout** button.
- **Box Office › Allocate Tent: Pick on field.** Next to the tent list, open the field layout and tap the tent: only tents of this pass's type with a free place are bright, tents with someone of another gender inside get an amber dot, and tapping one shows who is in it. Choosing it fills the tent in the form; Allocate then works as before (same checks, same gender confirmation).

---

## [1.49.0] - 2026-11-12

### Changed
- **Navigation Tabs.** The sidebar now shows Main (Dashboard, Billboard, SOS, Venue Map, My Department) and one item per section: Box Office, Accommodation, Workshops, Hospitality, Medical Desk and Admin. A section's pages are tabs in the page header, below the page title:
  - Every tab keeps its own address, so refreshing, the browser's Back button, bookmarks and notification links stay on the same page.
  - Clicking a section opens the tab you used last there (remembered in this browser). Signing in still lands on the Dashboard.
  - A thin Back strip on the left of the tab row: on a page opened from a tab (a booking, a workshop session, a patient, an event) it goes up to that tab; elsewhere it goes to the previous page; it is hidden when there is no earlier page.
  - Tabs a person may not open are not shown; with only one tab left, the tab row is hidden.
  - On phones, long tab rows scroll sideways, and the tab row hides while scrolling down and slides back on scroll up.
- Sidebar items have icons instead of dots.
- Session lists and Event details: their own back links are replaced by the Back strip. Event details now has a page header.
- Header links that only repeated a tab are gone: Medical Desk, Records and Desk on the Medical pages, and Back to Today on Hospitality Setup.
- Full width, like Bookings and Users: Dashboard, SOS, My Department, Admin › Departments, Events (and an event's details), Public Page, and Accommodation › Setup no longer sit in a centred column.

---

## [1.48.0] - 2026-11-12

### Added
- **Medical Desk (release 1).** A new sidebar group for the medical team (Developers, Directors, the Medical department and people given medical access — not Admins):
  - **Desk:** find the patient by scanning their wrist band, by search, or add a walk-in (with a parent or guardian for under-18s), then open their report. Shows visits today, who is resting in the Medical camp and open follow-ups.
  - **Records:** every patient report on the event, full width, with search, quick-filter cards (today, resting, follow-ups, serious) and filters for type, severity, outcome and dates.
  - **Patient report:** allergies and conditions highlighted at the top, guardian details with a "contacted" switch, a new-visit form (complaint, vitals with unusual readings highlighted, severity, diagnosis, medicines with suggestions, notes, outcome, follow-up), the visit timeline with Change / Delete, "Left the camp" and "Follow-up done", and an audit log for Directors and Developers.
  - **Report:** pick a festival day — visits, new patients, serious cases, hospital / ambulance, bars for severity, outcome, patient type, common complaints and medicines given, visits by hour, and the list of people sent to hospital.
  - **Export** (Medical Team Lead, Directors, Developers): the full visit list for the day or the whole event as an Excel file, after a reminder that it holds health data.
  - Edit details, Email report and the Audit log open in a side panel that slides in from the right, so the report stays in place.
  - **Email report:** on a patient's report, send the full report as a password-protected PDF — address editable (a ticket's email is often the buyer's), password from the phone's last 6 digits or typed, with a reminder to tell it in person.
- The Medical pages lock after a period without activity and ask for the password again; a Lock button hides them at once.
- **Dashboard:** a Medical Desk card under Comms & safety (visits, serious, to hospital, resting now — numbers only).
- **Venue Map:** Medical camp areas show how many are resting and today's visits.
- **SOS:** "Start medical visit" (Medical Desk users) opens the Desk with the SOS message and phone filled in; the first visit starts with the SOS message.
- **Email Report:** new type "Medical report" (address, sender and time only).

### Fixed
- Hospitality pages (Today, Serving desk, Guests, Report, Stay, Setup) had extra padding inside the page; they now line up edge to edge like Bookings.

---

## [1.47.0] - 2026-11-06

### Added
- **Serving desk: Expected for <meal>.** A table under the scan area listing everyone behind the expected number, so Hospitality can cross-check it: staff marked for the meal's slot, people always counted, guest Meal Passes (plates used), and — greyed, not counted — staff on the event without a mark or served anyway. Shows expected / served / not yet, how the number adds up, a name search and filters (All, Not yet, Served, Not marked, Guests). Refreshes with the desk; a day picker and meal chips show any other meal (Now goes back). On phones each row folds to name, status and department.
- **Hospitality › Today: Who's counted.** The Kitchen count card has a Who's counted (N) button that opens the same list for the day and meal selected there — tomorrow included.

---

## [1.46.0] - 2026-11-06

### Changed
- **New Dashboard.** Developers, Directors and Admins get a festival overview of the event picked in the sidebar: a "Needs attention now" strip (open SOS, staff not marked for the next meal, failed ticket emails, sessions over capacity, passes still to admit), headline tiles, and sections for the Gate, Accommodation, People, Hospitality, Workshops and Comms & safety with charts. Every panel links to its page. Revenue shows for Directors only. It refreshes every minute while the tab is open.
- Team Leads and Volunteers get a simple view: their team's (or own) attendance today, the next meal, their latest Billboard notes and their bed tonight.
- The old dashboard (fixed pass names, counts that didn't match Bookings) is gone.

---

## [1.45.1] - 2026-11-06

### Changed
- **Site publishing:** the site is now published by its own deployment workflow, which uploads the release build exactly as built. GitHub's built-in publishing run got stuck and blocked the 1.45.0 release from going live. No change inside the app.

---

## [1.45.0] - 2026-11-06

### Changed
- **Access is given by department key.** Several departments can now share a key — e.g. *Music Stage A* and *Music Stage B* both with key `music` — and get the same access.
  - **User form**: one access row per key (just the key — hover it for the departments that use it), with None / Read / Write / Manage. A grant on a key covers every department with that key, including ones added later.
  - **Create Department**: the key field suggests the keys already in use; picking one shows "Shared with: … — same access". Reusing a key is no longer refused.
  - **Users side panel**: access rows show the key (hover for its departments).
  - A Team Lead's automatic Manage applies to their department's key, so it covers every department sharing it. Attendance in My Department stays per department.

---

## [1.44.0] - 2026-11-06

### Changed
- **Counts and lists follow the event's staff list** (the event picked in the sidebar):
  - **My Department** — marking, history, calendar and the All-departments reporting views show only the event's staff (the header says so); attendance can only be marked for them. Recorded attendance is unchanged. Switching the sidebar event reloads the page.
  - **Admin › Departments** — cards and the department panel count the event's staff, with "Not on <event>" / "N more members … not on <event>'s staff list".
  - **Hospitality** — expected plates, Today, the kitchen count, "not marked", bed counts and the Stay search cover only the event's staff; reminders, Notify TLs and the Mess Hall messages go only to them.
  - **Serving desk** — someone not on the event's staff list gets a red **"Not on the staff list — no meal"** card (scan or search).
  - **Announcements** — new **"Only <event> staff"** chip, on by default; the audience line and the Sent list say so. Off = everyone in the roles / departments, like before.

---

## [1.43.0] - 2026-11-06

### Added
- **Staff list per event.** Each event now has its own staff list: who works that event. People keep one account, one role and one department across all events. Developers, Directors and Admins are always on every event.
  - **Admin › Users** (Developers, Directors, Admins), for the event picked in the sidebar: a filter (Everyone / On the event / Not on it), a column showing each person's status, check boxes with **Add to event** / **Remove from event** (select all takes the whole filtered list), and an Add / Remove button in the side panel. The page header shows how many people are on the event.
  - The list opens on **On <event>**; Clear goes back to it.
  - **+ New User** also puts the new person on the event picked in the sidebar.
  - **Bulk Add**: "Also add them to <event>'s staff list", on by default.
- **Bulk delete on Admin › Users** (Developers, Directors, Admins): tick Team Leads / Volunteers and press **Delete**. One confirm shows what will happen — deleted for good when they have no records, deactivated when they do (Developers / Directors can reactivate them), and who is skipped and why. Same rules as deleting one person.
  - **Admin › Events** detail: how many people work the event, with a link to manage them on the Users page.

### Changed
- **Team Leads and Volunteers only see events they are on.** The sidebar event picker lists only those, and their event pages (Box Office, Venue Map, Workshops, Hospitality) open only for those events. Someone on no current event sees: "You're not on the staff list of any current event. Ask an Admin to add you." Their profile and the Billboard still work. ⚠️ Nobody is on any staff list yet — add people before Team Leads and Volunteers use the app.

---

## [1.42.0] - 2026-11-06

### Added
- **Admin › Users › Bulk Add** (Developers, Directors, Admins): add many staff users at once from an Excel file. **Download template** gives the columns (name, email, password, role, home department; optional food preference, gender, date of joining) plus a "How to fill" sheet. Drop the file (pick the sheet when there are several): every row is checked first and shown as **Ready**, **Problem** (with the reason) or **Duplicate** (the email is already a user, deactivated ones included, or appears earlier in the file). **Add N users** adds only the ready rows; the rest are skipped. The result can be downloaded (without passwords). Up to 500 rows per file. Each new user gets read access to their home department; the date of joining stays empty when not given. Only a Developer can add Developers. A reminder asks to delete the file afterwards, since it holds passwords.

---

## [1.41.0] - 2026-11-06

### Added
- **Venue Map: pins are locked.** Every time the map opens, pins can't be dragged, so scrolling on a phone no longer moves them by accident. A lock button next to Street / Satellite (for people who may edit) unlocks moving; a pin being edited in its form can still be moved. Areas still move only in their own Edit.

### Notes
- 978/978 staff unit tests.

---

## [1.40.0] - 2026-11-06

### Added
- **Public festival page — My plan:** a star on every session keeps it in **My plan** on the phone; a changed time, place or status is marked there.
- **Festival alerts:** a "Get festival alerts" card on Home (and a one-time offer after the first star). With alerts on, the organisers' alerts arrive on the phone; tapping one opens News. On iPhone this works from the installed app.
- **Highlights and "through the years"** on Home: a photo mosaic with a full-size viewer, and the numbers of each edition with a switcher.
- **Announcements:** for a public post, "Also alert participants' phones" — no alert, every phone with alerts on, or phones that starred a chosen session; the history shows how many phones were alerted.
- **Admin › Public Page:** Photos (add several at once; they are shrunk and re-saved in the browser first, which removes GPS and other hidden data; caption, layout, order, show / hide, delete) and Through the years.

### Notes
- 975/975 staff unit tests, 74/74 public page unit tests.

---

## [1.39.0] - 2026-11-06

### Added
- **SOS page** (sidebar, with a red count of open alerts) for Directors, Admins, Developers and the chosen departments: each help request with the time, a small map, directions, "outside the venue" when it is, the participant's message and call-back phone, and **Mark handled** with a note. Refreshes every 15 seconds; tapping the alert opens it.
- **Admin › Public Page:** an SOS On / Off switch (off by default) and which departments get SOS alerts.
- **Public festival page — Send SOS to the festival team** in the Emergency sheet (only when switched on): a "Send SOS?" step with the location found, an optional message and call-back phone, then "Help is on the way". Calling and sharing by SMS / WhatsApp stay available.
- Billboard: SOS notes in red.

### Notes
- 968/968 staff unit tests, 63/63 public page unit tests.

---

## [1.38.0] - 2026-11-06

### Added
- **Public festival page — Map tab:** a street map of the festival with its public places and areas (no-go zones in red), a legend, "Show my location", and a tap for the name, the Box Office's open / closed status and walking directions. The map loads only when the tab is opened.
- **Find your way** on Home: the nearest water, first aid, toilets and Box Office, with walking minutes once the phone shares its location; each opens the map there.
- **Need a hand?** help tiles on Home, written by staff.
- **Emergency button** during the festival: call the festival emergency line and other contacts, share your location by SMS or WhatsApp, find the nearest first aid, or call 112. The location is only sent through your own phone's messages.
- **Admin › Public Page:** new Emergency (up to 3 contacts, the first is the main line, plus a note) and Help tiles (up to 4, with an icon) sections.

### Notes
- 961/961 staff unit tests, 56/56 public page unit tests.

---

## [1.37.0] - 2026-11-06

### Added
- **Announcements › Public page:** a new audience tile to also post on the public festival page (for General, Urgent, Schedule and Weather posts), with or without staff. The confirmation says where it goes; the sent history shows a Public badge, a **Remove from public page** button and a Removed badge.
- **Public festival page — news:** a rotating news strip on Home (the last 24 hours, urgent posts first for 6 hours) and the **News** tab with every post, newest first, urgent ones in red. Works offline with the last news it had.

### Notes
- 957/957 staff unit tests, 43/43 public page unit tests.

---

## [1.36.0] - 2026-11-06

### Added
- **UAT Reset (temporary, testing only):** a Developer-only page under Admin to clear one event's test data, so the testing team can reuse the same wrist bands: wrist bands (and admission), workshop activity, Venue Map pins and areas, Hospitality activity, and staff attendance marked on the event's days, each as its own choice with counts shown first and the event name typed to confirm. It only appears when the server has it switched on, and it will be removed before Production.

### Notes
- 952/952 staff unit tests.

---

## [1.35.0] - 2026-11-05

### Added
- **Public festival page — what's on:** Home now shows **Live now** (workshops running right now) and **Up next** (the rest of today), with category filters. Before the festival it shows the first day as a preview.
- **Schedule tab:** pick a festival day and a category to see the whole day; finished sessions are greyed and cancelled ones marked.
- **Session details:** tap a session to see who leads it, the description, age, language and what to bring.
- Each session shows its status in plain words (registration open at the venue, entry opens at…, walk in, full, entry closed…) and how many places are left once everyone can walk in, when staff show that number.

### Notes
- 36/36 public page unit tests. Staff app unchanged.

---

## [1.34.0] - 2026-11-05

### Added
- **Public festival page (first part):** a new, separate app for participants at `/live`, with no sign-in. It shows the festival's name, a countdown before the event, the festival days with today highlighted during it, and a thank-you after it. Schedule, map, news and "My plan" tabs are in place and say "coming soon" for now. It is installable as its own app ("BiG Festival"), refreshes every 30 seconds while on screen, opens offline with the last information it had, and has a "resting" screen when it is switched off.
- **Admin › Public Page** (Directors, Admins, Developers): switch the public page on or off, pick the event it shows, and how many days before and after the event it can be seen. It is off until someone switches it on.

### Changed
- The staff app's offline support now leaves the `/live` address to the public page.

### Development
- The public page is a second app in this workspace (`projects/public`): `npm run start:public` (port 4201), `npm run build:public`, `npm run test:public`. Production builds to `docs/live/`.

### Notes
- 946/946 staff unit tests, 21/21 public page unit tests.

---

## [1.33.0] - 2026-11-04

### Changed
- **Workshop times in a clear order:** registration opens → registration closes → cut-off → start. The cut-off is now always **before** the start; left empty it is 15 minutes before the start, and registration then closes at the cut-off. The session form explains this and checks it before saving.
- **Registration switch shows the real state:** its buttons are now **Open** / **Closed** and light up whatever is true right now, whether that comes from the times or from staff (before, "Follow times" stayed lit while registration was already open by the times). "Following the times" or "Set by hand · Back to times" is written underneath, and the closing time is shown while it's open.
- **The door opens when registration closes:** people on the list go in from then; from the cut-off, the waitlist and walk-ins too. Before registration closes, the door refuses everyone.
- **Registration closing time shown everywhere:** on the Planner's session cards ("Reg open till 10:45"), in the session panel, on the session's lists page and on the Venue Map.
- **A new session comes with its times filled in:** registration opens 1 hour before the start, closes 30 minutes before, cut-off 15 minutes before (all can be changed).
- **Moving a session moves its times:** changing the start in the form moves the end, registration and cut-off by the same amount; dragging a session on the Planner moves registration and the cut-off with it.
- **The Planner's Now row is always there:** sessions running now, then the rest of today in order, scrolling sideways, with the same status words as the Venue Map (and "Nothing else today" when that's it).

### Added
- **Entry open / closed by hand.** Staff can close a session's entry at any time (nobody else is let in, scanning and Let in are switched off, shown in red) and open it again, or hand it back to the times — from the session panel in the Planner.
- **Show places left on the map:** a switch per session, for sessions whose entry closes once they start.
- **Venue Map — one status per Workshop area:** the session running now, otherwise the next one today: **Reg opens 10:00**, then **12/30** (or **Waitlist 5**) while registration is open, **9/30 in** while entry is open for the list, **24/30 in** with "Session starts at 10:00" after the cut-off, **Open** once it has started, and a red **Entry closed** when staff closed entry ("Entry closed at 11:20 · 24 inside"). The badge pulses from registration open to the end. The tooltip is 3 short lines in one format for every state: the area; a dot in the state's colour (pulsing until the session ends) with the session; then "State · numbers · time" — e.g. "Reg opens at 10:00 · 0/30 · closes 10:45", "Reg open · 12/30 · closes 10:45", "Admitting list · 9/12 in · walk-ins from 11:00", "Admitting all · 24/30 in · starts 11:15", "Open · 24/30 in · 6 places left", "Entry closed · 24 inside · since 11:20".
- **Planner — current-time line** across every venue on today's calendar, moving every minute.
- **Venue Map — Box Office pin:** a new pin type, one per event, with an open / closed dot and a note (e.g. "Queue ~10 min"). The Box Office Team Lead and Directors, Admins and Developers set it from the top of **Box Office › Registration**; everyone sees it on the map.

### Fixed
- **Map info on phones:** tapping a pin, an area or its badge now shows its info in a small popup (hover tooltips closed straight after a tap).
- **Adding a session on a phone:** tap an empty slot in the Planner to add a session there (one hour, change it in the form). Dragging to select time still works with a mouse.

### Notes
- "Gate / Box Office" pins are now called "Gate"; the Box Office has its own pin type.
- The Planner refreshes its schedule once a minute while it's open (for the Now row and the time line).
- 939/939 unit tests.

---

## [1.32.0] - 2026-11-03

### Added
- **Hospitality › Stay** (sidebar, between Report and Setup), with three tabs:
  - **Units**: types with an icon, one unit or many at once, beds, "Only on certain days", the Venue Map area, and each unit's busiest night.
  - **Allocate**: find a staff member or guest, pick Stay from / Stay to and gender, and choose from the units with a free bed every night (a different gender there is flagged and asks to confirm). The list of stays has **Moved in** / **Moved out** and cancel.
  - **Calendar**: units against nights — beds taken of beds, full nights dark, unavailable nights hatched; tap a night to see who is there (shown beside the calendar, above it on phones). **No bed** counts every staff member.
  - **Counts for a night** above the tabs (‹ › to change night): staff with a bed, **No bed** (with the list and an Allocate button for each), guests with a bed, moved in.
  - A **search** next to the tabs: units (by name, type, area, or who sleeps there on the night picked above — on the Calendar, during the week on screen) and stays (by person or unit). **Filters**: Type (on every tab — on Allocate it narrows the free units and the stays), and Empty / Has room / Full / Not available on the picked night (Units, Calendar).
  - The calendar's nights header and unit column stay in place while it scrolls; the Stays list scrolls under its header.
  - Guests: **How many people** for a group. Stays list: undo **Moved in**; moving someone in while they're still in another unit is refused.
- **Gender** in the user form, on My Profile and on the Guests page.
- **My stay** on My Profile: your unit, dates and a link to its area on the Venue Map.

---

## [1.31.0] - 2026-11-03

### Added
- **Staff wrist bands:** **Link band** / **Replace band** on the Serving desk's person card and in the Users page side panel (for the event picked in the sidebar, with the band history). A staff band scanned at the desk serves like the meal QR.
- Box Office gate and Workshop door: a staff band is recognised ("This is a staff band" / "Staff band") instead of "unknown band".

### Changed
- **Sidebar groups collapse.** Each group title (Main, Box Office, Accommodation, Workshops, Hospitality, Admin) opens and closes with a tap. Main starts open, the others closed, the group of the page you're on always opens, and your choice is remembered in this browser. When Main is closed, the Billboard's unread count shows on its title.

---

## [1.30.0] - 2026-11-03

### Added
- **Hospitality › Report** (sidebar, between Guests and Setup): Day or Date range, Whole mess period and a Department filter; tiles for Prepared, Served, Left over and Count accuracy; a table with a block per day, a **day total** and a **grand total**; open a meal to see it by department; **Add kitchen figures** right in the table; the left-over trend per day against the goal; and an **Excel** file with three sheets — Meals (by day, with day totals and a grand total), Served and Flagged.
- Today: **Add kitchen figures** (or Edit) on a meal that has closed.
- Setup: **Left-over goal (%)**.

---

## [1.29.0] - 2026-11-03

### Added
- **Hospitality › Guests** (sidebar, between Serving desk and Setup): guest list with search and All / Valid today / No active pass filters; add, edit and delete guests; issue Meal Passes (One Meal / One Day / Date Range tiles, Veg and Non-veg plate steppers); per pass **Download** a QR card, **Share** it (phone share sheet) or **Print** it, and **Revoke**.
- Serving desk: a purple guest card for Meal Passes with Veg / Non-veg plate steppers, Block / Allow extra once the plates are used, and **Walk-in guest? Issue a pass** for the open meal. The search finds guests too (shown with their pass), when their pass is valid for the open meal.
- Today: real guest plates in the Veg / Non-veg split, and in the WhatsApp message. Each meal card now says where its count comes from (e.g. Breakfast: "Count: previous night's attendance + guest passes").
- Venue Map: new area type **Mess Hall** with an open / closed dot on its badge and the status in its tooltip and panel, refreshed once a minute while the map is open.

### Changed
- The Mess Hall is drawn as an area, not placed as a pin; Setup picks the Mess Hall area.
- Today: **Send count to kitchen** is now **Save count** (and **Save updated count**), since it only saves the count — the kitchen gets it through Copy for WhatsApp. The badge reads "Count saved".

---

## [1.28.0] - 2026-11-03

### Added
- **Hospitality › Serving desk** (sidebar, between Today and Setup): the open meal with plates served and Close Mess Hall; a big **Scan QR** button and staff search; a coloured card for each case — **Enjoy your meal** (marked), **No attendance marked** (pick a reason and Serve, or Refuse), **Already ate** (Block or Allow a second plate) — with the Found / Not Found sounds; a **Just served** log and **Notify TLs** for people who ate without attendance.
- **My meal QR** on My Profile, with **Get a new QR**.
- Setup: **Remind TLs automatically** N minutes before the count is due.
- Today: plates served on the open meal, and a shortcut to the Serving desk.

---

## [1.27.0] - 2026-11-03

### Added
- **Hospitality** in the sidebar (Today and Setup), for Directors, Admins, Developers, the Hospitality Team Lead and anyone with Hospitality "manage" access.
  - **Today**: the day's four meals with their times and open / closed status; the kitchen count for the chosen meal in big Veg / Non-veg numbers with when it's due; **Send count to kitchen** and **Copy for WhatsApp**; who isn't marked yet per department with **Remind TLs** (each Team Lead gets a private Task on their Billboard, shown as "To: Only you"); close or reopen the Mess Hall, change one day's meal time, and send a meal alert to all staff. Look at other days with the day arrows.
  - **Setup**: mess dates, usual meal times, how long the Mess Hall stays open, which attendance slot the Snacks count uses, when the kitchen count is due, and which Venue Map pin is the Mess Hall.
- **Food preference** (Veg / Non-veg): in the user form, and on My Profile for everyone to set their own.
- **Mess Hall** place type on the Venue Map, with a green / grey dot for open / closed and the current status on the pin.
- **Meals** switch in My Profile › Notifications; meal alerts show on the Billboard.

---

## [1.26.2] - 2026-11-03

### Fixed
- **Warning banners are readable again.** Banners with plain text only (for example "Pre-registration is closed…" on a session's List tab, and the banner on Workshops › Setup) showed their text in a very faint colour. Their text now uses the same dark amber as banner titles.

---

## [1.26.1] - 2026-11-03

### Fixed
- **Dropdowns no longer get cut off.** A dropdown inside a short table or panel (for example the Tent Pass Type filter on Accommodation › Inventory when only one unit is listed) had its list clipped by the box around it. Every dropdown in the app now opens its list above the page: as wide as its box, below it (or above it when there's no room below), and moving with the page when you scroll.

### Notes
- No new dependencies (uses Angular's built-in overlay, already part of Angular Material). 2 new unit tests (864/864), 22/22 end-to-end tests.

---

## [1.26.0] - 2026-11-03

### Added
- **Workshops › Reports** (the Workshop team and Workshop "read" access): totals (sessions, on the lists, attended, no-shows), one row per session or per workshop with a turnout bar, a side panel listing who came and who didn't, and **Export to Excel** (Sessions, Workshops and People sheets).
- **Planner › Now:** sessions running right now, each with a capacity meter and places left; refreshes by itself. Tap one to open it.
- **Venue Map:**
  - A Workshop area with a session running shows its count ("28/40") on the map.
  - Selecting a Workshop area shows a timeline of its workshop sessions: on now, then upcoming (list and registration status), then past (dimmed, how many attended). It keeps itself up to date.
  - **Locations** and **Areas & lines** can be folded away with an arrow button (remembered in this browser).

### Notes
- No new dependencies. 12 new unit tests (862/862).
- Build size warning raised to 2.4 MB (the app is 2.37 MB with the Workshops pages; the calendar and map libraries load separately).

---

## [1.25.0] - 2026-11-03

### Added
- **Workshops › session lists and door** (for the Workshop team), opened from a session in the Planner with **Open lists & door**:
  - The session's numbers at the top: on the list (and its limit), waitlist, walk-ins, attended (and the venue's capacity), plus whether pre-registration is open.
  - **List** and **Door** modes. In both, find a person by **scanning their wrist band** or **searching** by name, email, phone or order number.
  - A large, colour-coded result card with the Found / Not found / Error sounds: added to the list or the waitlist; let in; already in; on the waitlist (Let in anyway); a walk-in or a late arrival after the cut-off (Let in now / Keep waiting); a replaced band (Checked: continue with its owner); not admitted at the gate; unknown band; connection trouble.
  - The pre-registration list, waitlist and walk-ins in order, with who's in and when, Let in for those waiting, and Remove. Removing someone from the list says who moved up from the waitlist.
- **Planner:** each session shows how many are on its list (and waiting) on the calendar, and its numbers in the side panel.

### Notes
- No new dependencies. 13 new unit tests (850/850).

---

## [1.24.0] - 2026-11-03

### Added
- **Workshops › Planner** (everyone signed in): the event's sessions on a calendar, one tab per event day, with the workshop venues as columns.
  - The Workshop Team Lead, Directors, Admins and Developers drag a session to another venue or time, drag its edge to change its length, or select empty time to add one. Warnings (two sessions in one venue at once, the same workshop twice in a day, a limit above capacity, outside the event's dates) show but never block.
  - A session opens a side panel: venue, facilitators (a substitute for this session shows as such), registration window, cut-off and list limit, with Edit and Delete for the Workshop Team Lead and above.
  - **Pre-registration switch** for the Workshop team: Follow times / Open now / Close now.
  - On phones the venue columns scroll sideways.
- **Workshops › Setup** (the Workshop Team Lead, Directors, Admins, Developers and Workshop "manage" access): venues, workshops and categories, each a list with a side panel to view, edit or add.
  - A venue can draw a new Workshop area, or change its own, straight from its form: the Venue Map opens for Workshop areas only, and the form comes back filled in with the area selected. The responsible department there is Workshop or General.
  - Categories have a colour and an icon, picked from swatches and tiles.
- **Venue Map:** a "Workshop areas only" mode (opened from Workshops › Setup), and links that open the map on a given area.
- **Departments:** each department has a fixed key, set when it's created and shown on its panel, so a rename never changes anyone's access.

### Changed
- **Admin › Departments:** a card opens a side panel with the department's details and an Edit button; Create Department opens the same panel. The separate department page and the create dialog are gone.
- **Buttons in panels and dialogs, app-wide:** Close / Cancel always on the left and the main action on the right, on phones too (buttons share the row, labels centred). Every side panel has a Close button at the bottom as well as the ✕ at the top.
- The search boxes and suggestion lists for adding team leaders and volunteers to a department match the rest of the app, with photos in the suggestions.

### Notes
- New dependency: DayPilot Lite 6.1.0 (open source, Apache-2.0) for the Planner calendar. It loads only when the Planner opens.
- 60 new unit tests (837/837).

---

## [1.23.0] - 2026-11-03

### Added
- **Wrist bands** (Workshops epic, first part):
  - **Admit** now opens the wrist band scanner: scan the person's band to admit them and link the band in one step.
  - **Link Band** (now saved) for people admitted before bands existed.
  - **Replace Band** with a reason, for a lost or broken band (Box Office staff, Directors, Admins, Developers).
  - A band badge on each admitted Festival Pass opens its band history: current and replaced bands, who linked or replaced them and when.
  - A band already linked to someone else is refused, naming who has it. A replaced band shows a red "Replaced band" card: whose it was, why, and their band now.
- **Scan Ticket QR or Band** on Registration: the scanner now also reads wrist bands and opens that person's booking.

### Changed
- Link Band is no longer a demo: it saves the band to the Festival Pass.

### Notes
- No new dependencies. 777/777 unit tests, 22/22 end-to-end tests.

---

## [1.22.0] - 2026-11-02

### Added
- **Venue Map — areas and lines:** draw the festival boundary, zones and lines on the map, each with a name, kind, responsible department and notes.
  - **Draw boundary / Draw area / Draw line**, with corner handles to adjust the shape afterwards, and **Undo point** (or Ctrl+Z) while drawing.
  - Each kind has its own colour and icon: the boundary is a dashed light-green outline; roads are thick dark grey and walkable paths thin beige; Medical camp has a red cross.
  - Each area shows its kind's icon in the middle on the map (tap it to select the area).
  - **Directions** and **Street View** for areas and lines too (to the middle of an area, or halfway along a line).
  - Areas show their size. The **Areas & lines** list sits beside the map, with a Shown/Hidden switch (the boundary always stays visible).
  - Locations show which zone they're in, and a warning when they're outside the festival boundary.
  - **Import KML** now also reads areas and lines, with the kind guessed from the name and a review list before importing.
  - Team Leads draw only for their own department and only inside the festival boundary; the boundary itself is for Directors, Admins and Developers.
  - **Admin › Events:** each event shows whether its venue boundary is drawn, with a button to draw or view it on the Venue Map.
- New location type **Entry point**.

### Removed
- Location types **Workshop venue** and **First aid**: draw a Workshop area or Medical camp instead.

### Changed
- Venue Map on desktop: the page fits the screen — the map stays in place and only the side panel scrolls.
- Venue Map on phones: picking a location, area or line from a list scrolls back up to the map.
- The **Go to** coordinates box shows only for people who can add or draw.

### Notes
- New dependency: Leaflet-Geoman (free edition, exact version) for drawing; it loads only when the Venue Map is opened, like the map itself.
- Requires big-api 1.15.0.

---

## [1.21.0] - 2026-11-01

### Added
- **Venue Map** (new, under Main for everyone signed in): places on the festival ground for the active event, on a street map or satellite view.
  - Coloured pins by type (Workshop venue, Water station, First aid, Toilets, Stage, Gate / Box Office, Tent field, Other) with a name tooltip, type filters with counts, and a list beside the map (below it on phones).
  - **Add a location** by tapping the map or with **Use my location** (shows how accurate the phone's position is); drag a pin to fine-tune it; edit name, type, responsible department and notes; delete with a confirmation.
  - **Directions** and **Street View** open Google Maps at that spot. **Go to** jumps to pasted coordinates.
  - **Import KML** (DEV, DIR, ADMIN): pins exported from Google My Maps or Google Earth, shown as a review list first so each type can be checked or a place left out. Clear messages for KMZ files, online-only (network link) exports and files with shapes but no pins.
  - Directors, Admins and Developers can change any location; Team Leads add and change locations of their own department; Volunteers view.
  - The map library loads only when the Venue Map is opened, so the rest of the app stays as light as before.
- Requires big-api 1.14.0.

### Development
- Guide screenshots: the sample announcements now record who they went to and who opened them, plus a sample "Emails sent" note, so the Billboard shows notes; new Billboard shots (board, opened note, phone menu with the unread count) taken as a sample volunteer.
- Optional sharper `.png` screenshots (`SHOT_FORMAT=png`, `SHOT_SCALE=2`) for team updates; the guide keeps `.webp`.
- The sample volunteer account was renamed to a new invented name.
- Bundle size warning raised from 2.2 MB to 2.3 MB (user decision); the map library is a separate on-demand file.

---

## [1.20.0] - 2026-11-01

### Added
- **Billboard** (under Main, for everyone): every announcement sent to you, as post-it notes on a board — newest first.
  - Each note is in its type's colour (General, Urgent, Schedule, Weather, Reminder, Task), with a push-pin, a slight tilt, a handwritten title and a **NEW** sticker until you open it.
  - Tap a note to open it as a large post-it with the full message, who sent it, who it went to and when.
  - **All / Unread** tabs, **Mark all read**, and **Show older** after the newest 100.
  - A red **unread count** on the sidebar link, refreshed after sign-in, when a notification arrives and when you come back to the app.
  - Tapping a notification now opens that note on the Billboard.
  - Shows announcements even if you never turned notifications on or muted them. When an email batch you started finishes, a private "Emails sent" note appears there too.
  - Announcements sent before this release are not on the Billboard.
- Full width, like Bookings; two notes per row on phones.
- Requires big-api 1.13.0.

### Development
- 17 new tests (713/713).

---

## [1.19.1] - 2026-11-01

### Fixed
- **My Profile → Notifications** had no section heading and ran straight into "My Attendance" — it now has its heading and spacing like the other sections.

### Development
- Guide screenshots: sample announcements in the test data, the Announcements page added to the screenshot run, and the My Profile shot stops above the Notifications card (the screenshot server can't show its real state).

---

## [1.19.0] - 2026-11-01

### Added
- **Push notifications (installable app, part 2).**
  - **My Profile → Notifications:** shows whether notifications are on for this device (with clear guidance when the browser blocks them, or on iPhone where BiG must be installed first), a **Turn on / Turn off** button, **Send test**, and switches for "Email batch finished" and "Announcements".
  - **One-time prompt** after signing in: "Get BiG notifications on this device · Turn on" — dismissible, never shown again on that device.
  - **Admin → Announcements** (DEV, DIR, ADMIN): pick a **type** from colour-coded icon tiles (General, Urgent / Safety, Schedule change, Weather, Reminder, Task), write a title and message, choose **roles and/or departments** with toggle chips (with Select all / Clear) — a "Goes to:" line spells out the audience (e.g. "Volunteers in Box Office") — see a lock-screen preview, confirm and send. Urgent sends are shown in red and confirmed as such.
  - On the phone, each type has its own coloured icon (Android and desktop) and its name at the start of the title (e.g. "Weather: Heat advisory"), so it's clear on iPhone too.
  - **Layout:** full width on desktop — the form on the left, **Sent announcements** on the right in its own scrolling column (stacked on tablets and phones).
  - **Sent announcements** show their type, audience, sender and device count, each with **Send again** (a new copy, marked "Resent") and **Copy to form** (to change it before sending). A **search box** (title and message) and **Type / Department / Role** filters narrow the list, with "Showing x of y" and Clear filters.
  - "Developers" is only offered as an audience to Developers.
  - Tapping a notification opens the right page. Signing out turns notifications off for that device first.
- Requires big-api 1.12.0.

### Changed
- **New icon set across the whole app:** Material Symbols Rounded (Google's successor to the previous Material Icons) — a softer, more modern look, outlined by default. Same icons in the same places.
- New reusable styles: choice tiles (coloured single-select tiles), toggle chips (multi-select pills), pill buttons, a search field, and a screen-reader-only helper.

### Development
- End-to-end tests reuse one sign-in per account (the server allows only a few sign-ins per 15 minutes); new tests for Announcements and the Profile settings.

### Notes
- 40 new unit tests (696/696); end-to-end 16/16; installable-app checks 10/10.

---

## [1.18.0] - 2026-10-24

### Added
- **BiG is now an installable app (PWA, part 1).**
  - **Install it:** on Android (and desktop Chrome) an **Install** prompt appears; on iPhone/iPad a hint explains **Share → Add to Home Screen**. Both can be dismissed for good. Installed, BiG opens full-screen from its own home-screen icon (the "BiG" icon in the brand green).
  - **Opens without signal:** the app itself is kept on the device, so it starts quickly and still opens when the connection drops. An **Offline** notice shows while there's no connection; anything that needs the server still says so. Booking and other data are not stored on the device in this release.
  - **New version available:** when a new release goes out, open apps show a **Reload** banner instead of silently running the old version.
  - Notices sit bottom-left on desktop and at the top (under the menu bar) on phones.
- App name in the browser tab is now "BiG · Bloom in Green".

### Development
- **End-to-end tests and guide screenshots with Playwright** (development tooling only — not part of the app users download). `npm run e2e` starts a fully separate copy of the app with its own throwaway database of invented sample data, signs in and clicks through real screens on desktop and phone sizes; `npm run e2e:screens` captures the Product Guide screenshots the same way. First tests: sign-in, the signed-in redirect away from the login page, and the Bookings panel showing the right booking after Allocate Tent.
- `npm run e2e:pwa` builds the production app and checks the install files, the service worker and starting offline, on desktop and phone sizes — with the browser unable to reach anything but the test machine.

### Notes
- 18 new unit tests (656/656) and 10 PWA end-to-end tests; the main end-to-end suite still passes (10/10).

---

## [1.17.2] - 2026-10-24

### Changed
- The app now reaches the server through its own address on the BiG domain, instead of the hosting provider's address. This keeps sign-in working reliably as browsers tighten their cookie rules, and prepares for the installable app (PWA). **Everyone needs to sign in once more after this update.**

### Fixed
- **Signed-in users could open the login page** by typing its address. They are now taken to the home page instead.

---

## [1.17.1] - 2026-10-24

### Changed
- Remaining "checked in" wording replaced with "admitted": the Booking Found subtitle ("3 of 4 admitted") and the Dashboard's accommodation card. A festival pass not yet admitted now shows **Not admitted** instead of "Not arrived".

### Fixed
- **Booking panel showed the previous booking's tent allocation.** After opening Allocate Tent (or Fill at the Counter) in a booking's side panel, closing the panel and opening another booking still showed that screen from the earlier booking. Opening a booking now always starts on its own attendee list. Moving between bookings on Booking Found behaves the same way.

### Notes
- 7 new tests; 636/636 passing. Pairs with big-api 1.11.2 (matching admission messages).

---

## [1.17.0] - 2026-10-16

### Added
- **Link Band** (demo) — a new button on each Festival Pass row (Booking Found and the Bookings panel), next to Admit. It opens the gate QR scanner to read the wrist band handed out at admission and shows what was scanned. Shown once the attendee's details are complete, before and after admission. Same scanner as Scan QR: back camera, one Found sound per read, mute toggle respected. Nothing is saved yet — linking the band to the pass comes once the band ID format is decided.

### Changed
- **"Check In" is now "Admit".** Box Office's admission button, the attendee status badge ("Admitted"), the success/error messages, the Registration header stat and Accommodation Inventory's occupant detail now all say Admit/Admitted. "Check In" is reserved for the planned online pre-arrival form.

### Notes
- 14 new tests; 629/629 passing. No big-api change (stays 1.11.1).

---

## [1.16.1] - 2026-10-16

### Fixed
- **QR scanner beeped non-stop.** The scanner's built-in beep (and, on phones, vibration) went off on every camera frame showing a QR code, up to 30 times a second, until the booking opened. It drowned out the gate sounds, so Found, Not Found and Error were hard to tell apart. The built-in beep and vibration are now off; each scan plays exactly one gate sound.

### Changed
- Clearer gate sounds:
  - **Found** — a bright "ding-DING", with one short vibration.
  - **Not Found** — two harsh buzzes, with two vibrations.
  - **Error** — unchanged (three falling notes, one long vibration).

### Notes
- 1 new test; 615/615 passing. No big-api change (stays 1.11.1).

---

## [1.16.0] - 2026-10-15

### Added
- **Gate sound and vibration** on Registration, so staff know the result without reading the screen:
  - **Found** (Look Up finds exactly one booking, or a scanned QR is accepted) — a bright rising chime and one short vibration.
  - **Not Found** (no booking matches, or the QR is invalid) — a low buzz and three quick vibrations.
  - **Error** (the lookup itself failed — no connection or a server problem) — three falling notes and one long vibration.
  - Several Look Up matches play nothing, since that isn't a result yet.
  - Sounds are generated in the browser (no audio files). iPhones get the sound only; iOS does not support web vibration.
- **Sound on/off toggle** in the Registration page header, remembered on each device.
- **QR scanner retries** — when a scan can't be checked because of the connection or a server problem, it retries up to 3 times with a short pause each time, showing the progress. If it still fails, it plays the Error sound once and offers **Scan again**. Invalid codes are not retried.

### Changed
- Look Up and the QR scanner now say what went wrong when a check fails — no connection, server problem, expired session or no access — in an amber message, instead of "No booking found".
- Admin › Email Report no longer names the mail provider: the Sent card now reads "accepted for delivery".

### Notes
- 31 new tests; 614/614 passing.
- Pairs with big-api 1.11.1 (searching with "+" and other special characters).

---

## [1.15.0] - 2026-10-14

### Added
- **Email on the Bookings page.** The placeholder "Bulk action" button is now an **Email ▾** menu for the selected bookings: **Send Ticket Email** and **Send Custom Email**. **Send Ticket Email** is shown to DEV, DIR, ADMIN, Box Office Team Leads and anyone with Box Office Manage access; **Send Custom Email** to DEV, DIR and ADMIN only.
- **Ticket Email dialog** — shows how many selected bookings are not sent yet, already sent, or have no buyer email; choose "send only to the not-sent" or "resend to all"; shows what is left of today's email allowance; "Send test to me".
- **Custom Email dialog** — subject, a small formatting editor (bold, italic, lists, links), clickable placeholders (`{name}`, `{first_name}`, `{last_name}`, `{order_id}`, `{event}`), optional ticket details + QR, a live preview of the exact email, and "Send test to me".
- **Background sending with a progress card** that stays visible while moving between pages; Bookings refreshes itself when a send finishes. Sends with failures stay on screen until dismissed.
- **Booking detail panel and Booking Found** get "Send Ticket Email" / "Custom Email" buttons and the booking's **Email history**.
- **Spot Registration** — "Email ticket to buyer" option (on by default) sends the new booking's ticket email straight after registering.
- **Test mode** — when the server is in test mode, every send asks for a tester email address and goes only there, with a clear banner.
- **Admin › Events** — per-event Ticket Email subject and intro, with the default wording shown as a hint.
- **Admin › Email Report** (DEV, DIR, ADMIN only) — every email the platform has sent, in the Bookings layout: summary cards (Sent, Delivered, Bounced, Failed, Opened), search, filters (type, send status, delivery, event, sender, date range), a paged table, and a side panel with the full details, the delivery timeline and — for custom emails — the message as written. **Export** downloads the filtered list as Excel (up to 5,000 rows).
- **Delivery status** — once the mail provider reports back, email history shows Delivered / Bounced / Marked spam etc. instead of just "Sent", with the reason for a bounce and an approximate "opened" time.
- **Ticket Email status filter** on Bookings (Not sent / Sending / Sent / Bounced / Failed / No email), alongside search and the summary cards.
- Reusable `app-rich-text-editor` component (`shared/`).

### Changed
- The **Email Sent** column and stat card are now **Ticket Email**, with statuses Not sent / Sending… / Sent / Bounced / Failed (hover for the reason) / No email.
- The gate **QR scanner** now checks every scanned code with the server; edited or made-up codes are rejected with a message and the scanner keeps running.
- Booking email state renamed from `hasEmailSent` to `ticketEmail` (matches big-api 1.11.0).
- Production build: the initial bundle's warning budget was raised from 2.1 MB to 2.2 MB (the error limit is unchanged).

### Notes
- 101 new tests; 583/583 passing. Production bundle about 2.10 MB (warning budget 2.2 MB).
- Requires big-api 1.11.0.

---

## [1.14.1] - 2026-10-13

### Fixed
- **Users page could freeze the whole app.** Opening Admin > Users often left the browser tab unresponsive. The Department filter rebuilt its option list as brand-new objects on every screen update, so the dropdown's options were torn down and re-created endlessly and the page locked up. The Role and Department filter options are now built once each time the user list loads, and both dropdowns track their options by value.
- Same pattern fixed in the user edit form's locked Role dropdown, the one a Team Lead sees when editing a user.

### Notes
- 6 new regression tests. 482/482 passing.
- Sidebar version marker bumped to `v1.14.1`.

---

## [1.14.0] - 2026-10-10

### Added
- **Users page redesign** (Admin > Users), now laid out like Bookings:
  - full-width page;
  - a summary row of tappable cards that filter the table: Admins, Team Leads, Volunteers, No Department, and Deactivated (DEV/DIR only);
  - search by name or email, plus Role, Department and Status (Active / Deactivated / All, DEV/DIR only) filters, and a Clear button;
  - a paged table, sorted by name;
  - a right-side panel that shows the user's full details first (department, access level, dates, per-department access), with **Edit**, **Delete** and **Reactivate** actions. "+ New User" opens the same panel in create mode.
- **Delete user** with a confirmation that explains the outcome before anything happens: either a permanent delete (no records), or deactivation (has records, which are kept). DEV/DIR can **Reactivate** a deactivated user.
- **Profile photos.**
  - Upload from the device or take one with the camera, then drag and zoom to position a round crop. The photo is compressed in the browser to about 3–6 KB.
  - Shown in the Users table and panel, the sidebar, My Profile, Departments (cards and detail chips) and My Department (TL row and every people table). The person's initial remains the fallback.
  - Users change their own photo on My Profile; admin roles can change anyone's from the Users panel.
  - Photos load once and are cached, so they aren't downloaded again on later views.
- Reusable building blocks for future features: an image cropper (circle or square crop) and a photo picker dialog (upload or camera, then crop), both in `shared/`.

### Changed
- The Users page's create/edit form moved into its own `UserFormComponent`. It also now checks that the password and confirm-password fields match, which it didn't before.
- Production build: the initial bundle's warning budget was raised from 2 MB to 2.1 MB. The error limit is unchanged.

### Removed
- The non-functional "Change photo" placeholder on My Profile (it previewed a file but never saved it), replaced by the real photo feature.

### Notes
- Paired with big-api 1.10.0, which adds delete/deactivate/reactivate and the profile photo endpoints.
- 476/476 tests passing (70 new); production build clean.

---

## [1.13.0] - 2026-10-04

### Removed
- **Orphaned `app/registration/` folder** — never declared in `app.module.ts` or routed; was importing the `TicketsService` removed in 1.12.0.
- **Retired legacy Tenting page** (`AccomodationComponent` + `OccupantPopupComponent`) — unrouted since 1.10.0, superseded by Accommodation Setup/Inventory. `AccomodationService` is kept (still used by Accommodation and Box Office); the old `/accomodation` URL still redirects to Inventory.
- **Ticket Registry placeholder** (`/admin/tickets` and its "Tickets" admin sidebar link) — an empty scaffold page with no functionality.
- Unused service methods with no remaining callers: `BoxOfficeService.createTicket`, `getTicketsById`, `uploadExcel`; `AccomodationService.getAllFestivalTickets`, `removeOccupant` (vacating a tent slot goes through `vacateTentSlot`, unchanged).

### Fixed
- Sidebar version marker was stuck at `v1.9.1` (not bumped in 1.10.0–1.12.0); now `v1.13.0`.

### Notes
- 13 files deleted, 6 trimmed. 406/406 tests passing, production build clean.
- Paired with big-api 1.9.0, which removes the matching unused backend endpoints.

---

## [1.12.0] - 2026-10-03

### Removed
- **Legacy Tickets module** (`/tickets`, `/tickets/details/:id`) — ticket lookup, QR admission scanning, tent allocation, and the "Tickets" sidebar link. Fully superseded by Box Office's registration/check-in/tent-allocation flow; confirmed with stakeholders that no tickets from the pre-Introducing-Events era still need to be viewable through this screen. Backend (`ticket.js`/`excelUpload.js`) deliberately left in place for now.
- **Bare `/box-office` dashboard** (the old, pre-restructure landing page) — already had no nav link pointing to it (orphaned, reachable only by direct URL); removed alongside Tickets since it shared `TicketsService`.
- **Calendar module** (`/calendar`, Task Pool, Task Edit, and the "Calendar" sidebar link) — was never wired to a real backend (`task.service.ts`/`calendar.service.ts` only ever had commented-out placeholder API calls, no `/calendar` or `/task` route exists in big-api), carried unremoved demo-scaffold leftovers (placeholder text, the stock Angular logo, an unfinished "Angular Calendar Scheduler Demo" title, Italian button labels) from the third-party `angular-calendar`/`angular-calendar-scheduler` starter it was built from. Not being pursued further.

### Notes
- 24 files deleted, 3 trimmed (`app.module.ts`, `core/app-routing.module.ts`, `header/header.component.html`). 406/406 tests passing (unchanged — none of the removed components had test coverage), both dev and production builds clean; production bundle size dropped and is no longer over the configured budget.
- One pre-existing, unrelated issue surfaced in passing: the already-orphaned `app/registration/` folder (not declared in `app.module.ts`, not routed, already flagged for manual deletion) imports from the now-removed `tickets/tickets.service.ts`. Harmless — it was never part of the compiled app either way — but left as-is pending its own decision.

---

## [1.11.0] - 2026-10-02

### Added
- **Inventory: vacate an occupant directly** — closes out the Accommodation Restructure's parked follow-up #3. Vacate-only (no reassignment/swap — that still goes through Box Office's Allocate Tent, which owns the gender/linked-pass logic), reusing the existing `vacateTentSlot` endpoint with no new backend surface, so a concurrent action from Box Office resolves exactly as it already does between two Box Office staff.
- **Generic confirm-dialog component** (`app-confirm-dialog`/`ConfirmationService`, `shared/confirm-dialog/`) replacing `window.confirm()` app-wide (Inventory's Vacate and Delete, Event Detail's Delete Event and Delete Pass Type, My Department's attendance-conflict overwrite prompt, Task Pool's Delete Task) — styled consistently via the app's existing global MatDialog overrides, no new CSS needed for the dialog shell itself.

### Changed
- Dialog title bar is now the brand dark green with white text, app-wide (every `MatDialog` in the app shares this one global style) — was plain text on a light background with a thin border.

---

## [1.10.0] - 2026-08-20

### Added
- **Accommodation Restructure** — replaces the legacy, broken `/accomodation` "Tenting" page with a new top-level "Accommodation" section:
  - **Setup** page — pick an existing Tent-category PassType, batch-create numbered physical units (capacity + quantity); one-time inline Code prompt for a PassType that doesn't have one yet
  - Setup's per-PassType occupancy summary cards — Units open/total and Slots vacant/total as ratios, Wholly Vacant and Full as plain counts, and a matching Male/Female/Mixed breakdown for both Partially Filled and Filled units
  - **Inventory** page — searchable/filterable list of every physical unit (search by Accom No or occupant name; filter by Type and by Occupancy status), natural/numeric Accom No sort (SH1, SH2 … SH9, SH10), row colour-coding by occupancy, a Gender column, a per-event-persisted type filter, and inline Edit (rename/recapacity) / Delete
  - Inventory rows with occupants expand to a colour-coded detail card per occupant (name, gender, phone, email, order #, admission status)
  - Allocated tent now shown directly on the Festival Pass row in Box Office's attendee list, mirroring the tent-pass side
- **Custom dropdown component** (`app-select`/`app-option`) replacing native `<select>` across the app (Users, Department/Event edit, Setup, Inventory, Header's event picker, Allocate Tent, Spot Registration, Counter Form, Bulk Upload, My Department, Calendar) — native dropdown panels can't be reliably width-constrained via CSS in any browser, so this is a from-scratch, native-styled replacement with a panel guaranteed to match its trigger's width, rather than adopting Angular Material's `mat-select`
- **Design consistency pass** — Users and Setup's create forms, and their pages generally, are now properly centered (were sitting flush-left); every form across the app now shares the same card treatment (background, rounded corners, shadow) as Users' "Register New User" form, including Department Edit and Event Edit which previously had none

### Changed
- Bookings' detail panel now shows "Attendees (N) / Passes (M)" instead of a single ambiguous count — N is actual people (Festival Passes), M is total items including Tent Passes
- Allocate Tent's Festival Pass auto-suggestion now falls back to the booking's own buyer details when the Tent Pass item itself has none to search on, instead of showing nothing

### Fixed
- Allocate Tent's vacant-tents picker was silently always empty — it queried by a stale free-text item name instead of the real PassType id, so staff could never pick a specific tent (allocation itself still worked via the backend's auto-pick fallback)
- Allocate Tent's Festival Pass auto-suggestion could return unrelated attendees — it searched using the Tent Pass item's own (blank) details, which after the `boxOffice.js` pre-fill fix could exact-match every other blank item event-wide
- Allocate Tent's Festival Pass checkbox occasionally didn't visually mark despite the click registering — a decorative checkbox nested inside an already-clickable row could double-fire the same toggle, cancelling itself back out
- Removed the internal ShopCart id from two attendee-facing displays (Box Office's attendee list, Allocate Tent's suggestion list) — no operational value, was just confusing
- Dropdown boxes app-wide now have consistent rounded corners, borders, and a focus highlight matching every other input

### Notes
- The old `/accomodation` route still redirects to the new Inventory page
- Full plan and decision history in ACCOMMODATION_CONTEXT.md

---

## [1.9.1] - 2026-08-19

### Fixed
- Allocate Tent's "suggest matching Festival Pass" lookup was silently returning zero matches always — the backend's `/suggestFestivalPassMatches` endpoint requires `eventId` (added when Events/PassTypes were introduced), but the frontend caller never sent one, so every call failed validation and the error was swallowed. Now sends the active event's id.
- The active Event selection didn't survive a page refresh, always resetting to the first event in the list — a startup race cleared the persisted selection before the restored session was recognized. Now persists correctly until manually changed.

---

## [1.9.0] - 2026-08-18

### Added
- **Introducing Events** — new Admin > Events page (list/create/edit Events, inline PassType add/edit/delete) and an active-Event selector in the sidebar, driving which event Box Office/Bookings/Dashboard are scoped to
- Spot Registration's item picker is now a live PassType dropdown sourced from the active event, replacing the old hardcoded list
- Bulk Upload: unrecognized item names from the Excel file are now cross-checked against the active event's real PassTypes as soon as the file is parsed — staff can confirm + assign a category to any unrecognized ones right there ("Create N Pass Types & Upload") instead of hitting a hard validation error and having to go create them separately first
- Dashboard's summary stat row now correctly counts bookings created via the reworked Box Office flow too

### Changed
- Bookings/Registration search and listing are now scoped to the active event
- Bookings' Export button (see [1.8.0] below) now also recognizes passes created via the current Box Office flow, not just the legacy format

### Notes
- The legacy Tickets module (`ticket.details`, old registration form) is unaffected — it still runs on the older, unscoped model, deliberately left untouched
- Full plan and decision history in INTRODUCING_EVENTS_CONTEXT.md

---

## [1.8.0] - 2026-08-18

### Added
- Bookings page: new "Export" button next to Bulk Upload — exports all currently-loaded bookings as an .xlsx file, one row per pass, in the same column format Bulk Upload imports (so the file can be re-uploaded as-is later). Intentionally minimal for now; expected to be extended.

---

## [1.7.0] - 2026-08-03

### Added
- App version now shown as a small, unobtrusive marker in the sidebar footer, kept in sync with this changelog
- Dashboard: new summary stat row (Tickets Sold, Admitted, Pending Admission, Accommodation Bookings, and — for DEV/DIR/ADMIN — Volunteers by department)
- Dashboard: a "Sign In" prompt is now shown to anonymous visitors instead of attempting to load data they don't have access to
- The app now detects an expired/invalidated session on any API call and redirects to `/login` with a notice, instead of silently failing while appearing to still be logged in

### Changed
- Dashboard layout revamped: charts resized and moved into a responsive grid with proper page margins (previously fixed-size canvases with minimal spacing)

---

## [1.6.0] - 2026-08-02

### Added
- **My Department page** (`/my-department`) — accessible by every role, scoped to what each can see/do: DEV/DIR/ADMIN pick any department or an "ALL" cross-department view (Daily Summary / Department Calendar / All Users tabs); TL sees their own department(s); VOL sees their own department read-only
  - **Attendance** tab — date navigation, per-slot marking with a bulk Save and a conflict-confirmation flow when a slot is already claimed by another department
  - **History** tab — per-member attendance summary over a date range
  - **Calendar** tab — a full users-x-dates grid with three-state (marked/unmarked/not-applicable) cells, defaulting scrolled to today
- `DepartmentService`, `department.utils.ts` (`deptShortCode`)
- `TooltipDirective` (`[data-tooltip]`) — on-brand tooltip that positions itself to stay within the viewport, replacing the native `title` attribute on the new attendance dots
- `/profile` — new "My Attendance" section, a compact history of the signed-in user's own attendance since their date of joining
- Admin > Users create/edit — new required Date of Joining field

### Changed
- Design-system checkbox styling applied to the new attendance grid (existing `.cb-wrap` pattern, extended with a disabled state)
- Data tables: cell content centered by default, first column sticky, generalized from the Calendar-style tables to every table on the new page
- Page header layout fixed on My Department and admin Departments pages so it spans edge-to-edge, matching the rest of the app

---

## [1.5.0] - 2026-07-27

### Added
- **Bookings page** (`/box-office/bookings`) — stats row (Emails Sent, Admitted, Spot Registrations — each a tappable filter), searchable/paginated table, a fully interactive slide-in detail panel (booking summary, inline Edit Ticket form, live attendee actions, "Open in Registration"), and a Bulk Upload dialog (drag-and-drop or click-to-select, sheet picker for multi-sheet workbooks, inline validation/duplicate-order-id feedback)
- **Registration page** (`/box-office/registration`) — header stats (Checked In, Pending Admits, Incomplete Details, Spot Registrations), multi-field search/lookup, QR scan auto-navigate, and Spot Registration (on-the-spot multi-item ticket creation for walk-ins, with server-assigned order/transaction ids)
- **Booking Found** (`/box-office/registration/:id`) — primary booker summary plus the shared attendee list (see below)
- `AttendeeListComponent` — shared Check In / Allocate Tent / Vacate / Fill-at-Counter / Edit actions per attendee row, used by both Booking Found and the Bookings panel so this logic lives in exactly one place; an `allowEdit` input controls whether the Edit action (re-opens Counter Form on an already-complete pass, for corrections) is shown
- `AllocateTentComponent` — gender-aware tent picker with best-effort cross-ticket Festival Pass linking and a gender-mismatch confirm step
- `CounterFormComponent` — fills or edits a pass's name/phone/email/gender; wording adapts ("Edit attendee details" vs "Complete attendee details") depending on which
- `TicketEditFormComponent`, `SpotRegistrationComponent`, `BulkUploadComponent` (new components backing the features above)
- `box-office.utils.ts` — shared helpers (`isFestivalPass`, `isSpotRegistration`, pass-grouping/chip helpers) used across the Box Office module
- 152 new Jasmine/Karma tests (222 total, all passing)

### Changed
- `BoxOfficeService` — extended with the new endpoints above, plus `createBoxOfficeTicket()`/`uploadBoxOfficeExcel()` as separate methods from the legacy `createTicket()`/`uploadExcel()` (which still hit the original, untouched Tickets-module routes)
- `AccomodationService` — extended with `allocateTentSlot()`, `vacateTentSlot()`, `suggestFestivalPassMatches()`, `getTentById()` (shared with the future standalone Tenting page, not duplicated into Box Office)

### Notes
- Merge/payment-split/communication-history/internal-notes sections from the original wireframe were intentionally left out of the Bookings panel — no backing data field exists for any of them yet
- The Edit action and Bulk Upload dialog are both deliberate exceptions to (or extensions of) established UI patterns in this module — see in-code comments for the reasoning

---

## [1.4.0] - 2026-07-05

### Added
- `AdminService` — `DeptSummary` and `DeptDetail` interfaces; 5 new methods: `getDepartmentsSummary`, `getDepartmentDetail`, `createDepartment`, `updateDepartment`, `deleteDepartment`
- `DepartmentsComponent` (`/admin/departments`) — department list page with cards showing name, description, TL names, and volunteer count; Create Department dialog; Delete confirm dialog (shows affected users)
- `DepartmentDetailComponent` (`/admin/departments/:id`) — view/edit mode; TL and VOL chip lists with autocomplete user-search pickers; volunteer already-assigned warning banner; save computes add/remove user diff
- `DepartmentCreateDialogComponent` — MatDialog for creating a department (name + description)
- `DepartmentDeleteDialogComponent` — MatDialog showing affected users; force-unassign on confirm
- `MatAutocompleteModule`, `MatSelectModule` added to `CustomMaterialModule`
- 45 new Jasmine tests across all 4 new components (70 total, all passing)

### Changed
- `app-routing.module.ts` — added `/admin/departments` and `/admin/departments/:id` child routes (DEV/DIR/ADMIN only via `AuthPermissionGuard`)
- `admin-menu.component.ts/.html` — added Departments nav link (desktop + mobile) gated by `canSeeManageDepts`; removed `navigateTo()` helper; mobile menu buttons now use `[routerLink]` consistently with desktop

---

## [1.3.0] - 2026-06-20

### Added
- `AuthService.getEffectivePermissionMap(user)` — single source of truth for a user's effective access: merges explicit `permissions[]` strings with a role rule — TL automatically has `manage` tier for any department they belong to, regardless of explicit permission grants
- `AuthService.deptNameToKey(name)` — now public; converts department display name to permission module key (`"Box Office"` → `"box-office"`)
- 6 new Jasmine tests for `getEffectivePermissionMap` and TL auto-manage (`hasPermission` + map contents + cross-dept denial)

### Changed
- `auth.service.ts` — `hasPermission()` now delegates to `getEffectivePermissionMap`; tiered comparison is map-based instead of a `.some()` loop
- `app-routing.module.ts` — `/admin/user` route now allows TL role in addition to DEV/DIR/ADMIN; `/admin/tickets` remains DEV/DIR/ADMIN only
- `header.component.ts/.html` — replaced hardcoded `userRole === 'ADMIN'` gate on the "Admin" nav link with `canSeeAdminMenu` getter (DEV/DIR/ADMIN/TL); added `canSeeTicketRegistry` getter (DEV/DIR/ADMIN) for the Ticket sub-item; applied to both desktop and mobile variants
- `admin-menu.component.ts/.html` — Ticket link gated by new `canSeeTickets` getter (DEV/DIR/ADMIN only)
- `user-registery.component.ts/.html` — form and list now role-aware:
  - `canCreateUsers` (DEV/DIR/ADMIN): gates create form, delete buttons
  - `canViewPage` (+ TL): gates the entire page content
  - `canEditUser(user)`: DEV/DIR/ADMIN always; TL only for users in their own department
  - New **Home Department** single-select dropdown (membership entry, separate from permission chips)
  - For TL: role/department dropdowns skipped (admin-gated endpoints); TL's own department list sourced from their in-memory user object
  - User cards now show Department (home dept name) and Access (highest effective tier via `getEffectivePermissionMap`)
- `profile.component.ts/.html/.css` — department section redesigned:
  - `departments[]` shown as plain membership badges (typically one)
  - `permissions[]` shown as a read-only Department + Tier table driven by `getEffectivePermissionMap` (Read/Write/Manage, colour-coded)
  - Removed old editable Read/Read+Write radio toggle that wrote to `departments[].access` (field no longer read anywhere)
  - DEV/DIR still show "Full Access" banner instead of a table

---

## [1.2.0] - 2026-06-19

### Added
- `src/app/box-office/` — Box Office module (renamed from Registration): component, service, and styles. Route changed from `/register` to `/box-office`.
  - Page visibility: DEV/DIR/ADMIN always; users with `box-office:read` permission; users in the Box Office department
  - Submit button: DEV/DIR/ADMIN always; TL with `box-office:read` permission or Box Office department membership; VOL cannot submit
- `AuthService.hasDepartmentAccess(user, deptName)` — checks `user.departments[].department.name` (populated at login) as a secondary access fallback
- `AuthService.getUserPermissions(user)` — returns `'ALL'` for DEV/DIR (bypasses all checks); returns `user.permissions` string array for all other roles
- Tiered permission checking in `AuthService.hasPermission()` — a higher-tier permission satisfies a lower-tier check (e.g., `write` satisfies a `read` requirement)
- `AuthPermissionGuard` extended to support three OR-combined access criteria via route data: `roles`, `permissions`, and `departments`

### Changed
- `src/app/core/user.model.ts` — `permissions` field changed from object array to `string[]`; removed static `RolePermissions` map (permissions now come from API)
- `src/app/admin/user-registery/` — department access UI replaced with toggle chip rows (Read / Write / Manage pill buttons per department, colour-coded by level); `buildPayload()` produces `permissions: string[]` alongside `departmentIds`; edit mode restores chip state from user's permission strings
- `src/app/header/header.component.*` — navigation link updated from "Register" to "Box Office" (`/box-office`), gated by role, permission, and department membership
- `src/app/core/app-routing.module.ts` — `/box-office` route added with permission guard; `/register` route removed
- `src/app/app.module.ts` — `RegistrationComponent` replaced with `BoxOfficeComponent`

### Fixed
- `src/app/core/auth.service.spec.ts` — updated tests to use string permissions; added tiered permission test
- `src/app/admin/admin.service.ts` — `getRoles()` and `getDepartments()` wired to correct backend endpoints

---

## [1.1.1] - 2026-06-14

### Fixed
- `auth.service.ts` — extract `role.name` from populated role object returned by login API; previously `user.role` was an ObjectId string, breaking `RolePermissions` lookup
- `header.component.html` — admin menu condition corrected from `'admin'` to `'ADMIN'` to match actual role names from DB
- Removed leftover `debugger` statements from `profile.component.ts` and `profile.service.ts`

---

## [1.1.0] - 2026-06-14

### Security
- Migrated authentication from Bearer token in localStorage to httpOnly cookie
  - Token is no longer stored in localStorage or accessible via JavaScript
  - Browser sends cookie automatically on every request (no manual header injection)
- Removed `Authorization: Bearer {token}` header injection from interceptor
- Added `withCredentials: true` to all HTTP requests via `AuthInterceptorService`
- Removed token from `handleAuthentication` — only non-sensitive user data (name, email, role) stored in localStorage

### Added
- `proxy.conf.json` — Angular dev proxy routing `/api/*` to `localhost:3000`
  - Makes cookies work same-origin in development without needing HTTPS
- `auth-interceptor.service.spec.ts` — 3 Jasmine tests: withCredentials, no Authorization header, method preserved
- `auth.service.spec.ts` — 14 Jasmine tests: login flow, logout cleanup, autoLogin, hasPermission, isAuthenticated
- `auth-guard.service.spec.ts` — 2 Jasmine tests: allows authenticated, redirects unauthenticated

### Changed
- `angular.json` — added `proxyConfig: proxy.conf.json` to serve development configuration
- `src/environments/environment.development.ts` — API URL changed from `http://localhost:3000` to `/api` (proxy-compatible)
- `src/app/core/auth-interceptor.service.ts` — replaced Bearer header injection with `withCredentials: true`; removed unused imports
- `src/app/core/auth.service.ts`
  - `logIn` — no longer expects or stores token from response body
  - `handleAuthentication` — stores user without token in localStorage
  - `autoLogin` — restores user from localStorage without token check
  - `logOut` — calls `POST /user/logout` backend endpoint, uses `removeItem` (not `setItem('false')`)

### Production Environment Notes
- Render serves over HTTPS — `SameSite=None; Secure` cookie will work cross-domain
- No frontend environment changes needed for production

---

## [1.0.0] - Initial Release

- Angular 16 SPA for BiG festival ticketing platform
- JWT Bearer token authentication via localStorage
- Role-based UI with permission directives
- Modules: Tickets, Accommodation, Admin, Calendar, Dashboard, Profile, Registration
- Material Design UI with Bootstrap
- QR code scanner for admission
