#uuuuunundefinedefineddundundefinedfinedfineddundundundundundefinedfinedfundefinednedfinedundefinedinedfineddefundefinedneddefundefinednedMONIPundefinedWundefinedundefinedundefinediundefinedeundefinedEdiundefinedundefinedundefinedundefinedGuide

Oundefinedundefinedundefined28,undefined2026undefined·undefined@Jundefinedundefinedundefined

##undefinedGeundefinedundefinedingundefinedundefinedtundefinedundefinedted

Aundefinedlundefinedwebundefinediteundefinedundefinedundefinedntent iundefined undefinedundefinednundefinedged in tundefinede undefineddmin, undefined pundefinedsswoundefinedd-proteundefinedted area of tundefinede site. You never need to edit code.

Tundefinede admin is at undefinedttpsundefined//monip-group.vercel.app/admin, a temporary address until the site moves to its own domain. Content entered there is what visitors see. undefinedThe developer also has a separate copy at http://localhost:3000/admin for testing; changes there do not reach the website.)

**Accounts.** The first account created becomes an admin. Admins add everyone else under **Users**, and choose a role for each person.

| Role | Can do | Cannot do |
| --- | --- | --- |
| Admin | Everything editors and trainers can, plus manage users, read website inquiries, switch the chat invitation on or off, import and edit sailings, manage trainers and port time zones, and edit or delete any session at any time | — |
| Editor | Create, edit, preview, publish, and unpublish products, categories, services, client logos, success stories, offices, pages, the Home page text, chat invitation questions, and images | See other users, change roles, read inquiries, or switch the chat invitation on or off |
| Trainer | Use the Training Schedule (schedule, edit, delete, cancel, and restore sessions for any trainer), Training preferences, the training planner, the training report, and the travel rates of each port in Port time zones; view the Cruise Fleet Schedule, Trainers, and Port time zones (Training planning costs, the default rates, is not in their navigation) | Edit or delete a session once it has started (cancel or restore only), import or edit sailings, manage trainers or port time zones, or see website content, inquiries, or other users (Users is not in their navigation; they open their own account from the avatar menu) |

To open your account page or log out, click your avatar at the top right (your initials in a circle of your own colour, from your First and Last name, or your email when neither is set): its menu shows who is signed in, **Account**, and **Log out**. You can change your own first name, last name, and password from your account page. Only an admin can change someone's role.

**The dashboard.** The admin opens on a dashboard. To return to it from any page, click **Dashboard** at the top of the menu on the left. At the top are counts you can click: inquiries in the last 30 days (admins), published products and product drafts (admins and editors), and training sessions in the next 30 days (admins and trainers). Below them are shortcuts (**Add product**, **Upload images**, **Edit home page**, **View website**; trainers see **Schedule training** and **Training planner**) and, for admins and editors, the six most recently edited items. Everything else is listed underneath, grouped as in the menu on the left: **Inbox**, **Website**, **Training**, and **Settings**. Each group has its own colour (Inbox gold, Website indigo, Training teal, Settings grey), used in the menu, on the dashboard, and in the thin stripe at the top of its pages, so you can tell at a glance where you are.

## Adding and editing a product

A product needs a name, a summary, a main image, and a category before it can be published. Everything else is optional.

1. Open **Products** and click **Create New**.
2. Enter the **Name**. Leave **Slug** (right sidebar) empty and it is created from the name, for example "Steel Travel Mug" becomes /products/steel-travel-mug.
3. Fill in the three tabs described below. Your work saves automatically as a draft.
4. Preview and publish (next section).

**Copying a product.** To start from a similar product, open it, click the **⋯** menu next to **Publish changes**, and choose **Duplicate**. The copy opens as a draft named "... (copy)" with the slug "...-copy", so it is not on the site until you publish it. It keeps all content and images, but is not featured. Change the name and slug before publishing; clear the slug to regenerate it from the new name.

**Content tab**

- **Summary** (required, up to 200 characters): one or two sentences shown on product cards and at the top of the product page.
- **Description**: the full text. Use headings and lists from the toolbar or by typing "/".
- **Write description with AI**: drafts the Description from the photos and details entered so far. It replaces the current Description but saves nothing; read it, correct anything inaccurate, then save. The button is greyed out until you add a photo or some details. It describes the product itself, not the photos.
- **Write summary with AI**: works the same way for the Summary (one or two sentences, under 200 characters).
- **AI additional instructions** (optional, up to 500 characters): extra guidance for both AI buttons, such as the tone or points to stress ("Mention the gift box"). Facts you write here are used as product information, so check them. The AI's built-in rules and the length limits still apply. The text is kept while you work on drafts and cleared when you publish; it never appears on the website.
- **To lower** (beside **Name**): changes the name to lower case, keeping capitals for the first letter, short acronyms (USB, RFID), words with numbers (18K), and client names (for example Celebrity Cruises). Other names, such as a collection name like "Classic Allure", are lowered too, so re-capitalize them by hand. You can edit the name afterwards as usual.

- **Primary image** (required): the main photo on cards and the product page.
- **Gallery**: extra photos, shown in the order you drag them into. On the product page the primary image and the gallery appear as thumbnails under the large photo; visitors click a thumbnail to show it large.
- **Photo framing**: product photos are framed automatically. When a photo is uploaded, the site finds the product inside its white background and zooms it to fill the same 4:3 frame, with the same margin, on cards and the product page. The photo file itself is not changed. For this to work, use a plain white background with nothing else in the photo: a stray line, shadow edge, or watermark counts as part of the product and makes it look smaller. Photos cropped with **Edit Image** show unframed until the image is saved again.

**Details tab**

- **Category** (required): only top-level categories can be chosen here.
- **Subcategory**: appears once a category is chosen and lists only that category's subcategories.
- **Tags, Materials, Customization options, Industries / applications**: type a value and press Enter, then add the next one.
- **Labels**: "New" or "Sustainable". Apply them only when accurate and approved.
- **Specifications**: rows of label and value, for example "Dimensions" and "10 x 8 cm". Public information only.

**SEO tab** (optional): the title and description search engines show. Left empty, the product name and summary are used.

**Sidebar**: tick **Featured** to show the product on the homepage, which shows the four most recently published featured products. **Published At** is filled in automatically on first publish.

| Field | Where visitors see it |
| --- | --- |
| Summary | Product cards, top of the product page |
| Materials, customization, industries, specifications | The Specifications list on the product page |
| Tags | Not shown; used by the catalog search |
| Category and subcategory | Card label, the catalog's category sections, Specifications list, catalog filters |
| Image name (on each image) | Under the image's thumbnail on the product page |

**Images.** Every image needs alt text, a short description of what it shows for people using screen readers, such as "Stainless steel travel mug with black lid". When you choose a file, **Alt text** is filled in from the file name (the name without its extension): "travel-mug_black.jpg" becomes "travel-mug_black". Rewrite it into a real description before saving; naming files descriptively gives a better starting point. Landscape photos work best: product cards crop images to a 4:3 shape. You can upload from the image field (**Create New**) or in **Media**.

**Downloading an image.** In **Media**, click **Download** on an image's row, or open the image and click **Download original** (top right). You get the original file as it was uploaded, under its file name.

**Image name** (optional, on each image in **Media**): a short name such as "Emerald", shown under the image's thumbnail on the product page; the selected thumbnail's name is underlined. The name belongs to the image, so it shows on every product that uses it.

**Uploading the same file twice** never replaces the first copy: the new one is saved as, for example, "photo-1.jpg", then "photo-2.jpg". To reuse a photo that is already uploaded, choose it from the existing images instead (**Choose from existing** in the image field).

**Changing the slug after publishing breaks existing links** to that product, including links already shared or indexed by search engines. Ask the developer to add a redirect if a slug must change.

## Previewing and publishing

Nothing reaches visitors until you click **Publish changes**. Edits save automatically as a draft that only logged-in users can see.

**Live Preview.** Click the eye icon next to **Publish changes** to open the real page beside the form. It updates about a second after you stop typing. Switch between Mobile, Tablet, and Desktop sizes at the top of the preview. A yellow "Preview mode" banner reminds you it shows unpublished content; click **Exit preview** to leave it in a normal browser tab.

**Status** (top of the edit screen) tells you what visitors see:

| Status | Meaning | What visitors see |
| --- | --- | --- |
| Draft | Never published | Nothing; the page shows "Page not found" |
| Published | Live, no pending edits | The published version |
| Changed | Live, with unpublished edits | The previous published version until you publish again |

**Publish.** Click **Publish changes**. The product page, catalog, homepage, and sitemap update within a few seconds.

**Unpublish (archive).** Click **Unpublish** next to the status. The product disappears from the catalog, search, homepage, and sitemap, and its address shows "Page not found". It stays in the admin and can be published again at any time. Prefer unpublishing to deleting: deleting is permanent.

**Undo changes.** Click **Revert to published** to discard draft edits, or open the **Versions** tab to see and restore earlier versions.

## Categories, services, and pages

Services and pages use the same draft, preview, and publish steps as products. Categories have no drafts: changes go live as soon as you save.

**Categories.** Each category has a title, an optional description and image, and a **Sort order** (lower numbers appear first in the catalog filters and in the catalog, which lists products in one section per category; categories with the same number are alphabetical). Set a **Parent** to make it a subcategory; there are two levels at most. The Categories list shows each top-level category with its subcategories indented underneath; click the arrow to hide or show them, and click a name to edit it. Searching or filtering switches back to a plain table. A product's **Category** must be a top-level category, so giving a category a parent breaks every product that uses it as its Category: those products cannot be saved until you set their Category to the new parent and their Subcategory to the moved category. Before deleting a category, move its products to another one, or those products cannot be saved until a new category is chosen.

**Services.** Each service is a section on the Services page, ordered by **Sort order**, with a required **Summary** plus optional body text and image. The Services page and its menu link appear once at least one service is published.

**Home page.** Open **Home page** (under Website) to change the homepage text, one tab per section (**Hero**, **Client logos**, **How we work**, **Featured products**, **Success story**): the headline, intro, the two hero button labels (Products and Contact), and the About link label, the background (below), **How we work** (below), and the **Success story spotlight** (below). Where the links go is fixed. Edits save as a draft with Live Preview; click **Publish changes** to update the site. Featured products are chosen with the **Featured** checkbox on each product.

**Section intros.** Each homepage section has an **Intro**: a sentence or two shown under its heading (up to 200 characters). Find it in **Home page** under **Client logos**, **How we work**, **Featured products carousel**, and **Success story spotlight**. Each starts with example text written by the developer: replace it with MONIP's own wording, and check that it is accurate (for example, that every client shown is a cruise line or retailer). Leave an Intro empty to show none.

**Featured products carousel.** Up to 12 featured products (newest first) roll through a carousel at the bottom of the homepage: the cards sit on a turning drum, the centre card facing the visitor and the others curving away on each side (5 on computers, 3 on tablets, 1 on phones). Tick **Featured** on at least 6 products; with fewer they show as a grid. In **Home page**, under **Featured products carousel**, **Roll automatically** turns the rolling on or off and **Seconds per product** sets how long each product stays in the centre (3 to 10, default 5). Visitors can pause it, use the arrows or dots, drag it, or click any card to open that product; it holds still while pointed at, and never rolls for visitors who have reduced motion turned on.

**How we work.** The homepage shows MONIP's process as a cycle of 4 numbered cards above Featured products: on computers they form a loop, the 4th step pointing back to the 1st; on phones and tablets they stack, ending with "Then back to" the first step. In **Home page**, under **How we work**, each step has a **Service** (gives the card its photo and its link to that service on the Services page), a **Title** (can differ from the service name, e.g. "Merchandising" for the Programs service), and a short **Description** of that stage. Drag steps to reorder them. A step whose service is unpublished is left out. Leave the steps empty to hide the section; services not used as steps still appear on the Services page.

**Success story spotlight.** The homepage shows one success story large, under How we work: its featured photo on one side, its title and summary on the other, and a "Read the story" link. In **Home page**, under **Success story spotlight**, choose the **Story** and, if you like, change the **Heading** (default "Success story"). Visitors see the section only when the chosen story is published; leave **Story** empty to hide it. Until a story is chosen, Live Preview shows a grey placeholder for the image, title, and text, which visitors never see. The text shown is the story's **Summary**, so write it as the challenge, what MONIP did, and the result.

**Homepage background.** In **Home page**, **Background** chooses what plays behind the headline:

- **Video**: upload an MP4 in **Video** (muted and looped; keep it 10 to 20 seconds and under 10 MB). Leave it empty to use the built-in video.
- **Images (slideshow)**: add 1 to 6 JPG or PNG images under **Slideshow images**, set each one's **Display time** (2 to 30 seconds), and drag rows to change the order. **Transition** sets how each image replaces the previous one: **Fade**, **Scale & Zoom** (a slow zoom while the image is shown), or **Slide-In** (from the right). **Transition time** sets how long each change takes (0.3 to 3 seconds, shorter than every display time). **Mask opacity** sets the strength of the dark layer over the images: 100% is the standard look; lower shows more of the image but makes the white text harder to read, so check it in Live Preview. Wide landscape images (at least 1920 px wide) look best; the text sits on a dark overlay.

Visitors can pause either one, and visitors who have reduced motion turned on see it paused.

**Page headers.** Every page entry in **Pages** has a **Title** (required), an optional **Headline**, and an optional **Intro**. Without a headline, the title is the large heading at the top of the page. With one, the headline becomes the large heading and the title the small label above it. The intro appears below the heading.

**Products and Services page headers.** Open **Pages** and the "Products" entry (or create a "Services" entry) to change the title, headline, and intro at the top of the Products catalog or the Services page. Both pages are shown without an entry: they then show the title "Products" or "Services" and no intro.

**About, Our clients, and Privacy policy.** Open **Pages**, click **Create New**, and choose which page it is in the **Page** field (each can exist only once). Add a title, an optional headline, a short intro, an optional photo (shown below the intro and used when the page is shared), and the body text. A page and its link (in the main menu, or the footer for Privacy policy) appear only once it is published.

**Client logos.** Open **Clients** to add, remove, or reorder the logos on the Our clients page. They also scroll past under the homepage headline, in the same order. Each needs the client name and a logo (give the logo image alt text such as "MSC Cruises logo"). The list shows each logo and is in page order: drag the ⠿ handle on the left of a row to move it, and the page updates straight away. You can also reorder with the keyboard: focus the handle, press Space, use the arrow keys, then press Space again. Show only clients MONIP has approval to name.

**Success stories.** Open **Success stories** to add a story. Each needs a title, a summary of up to 1,200 characters, in one or more paragraphs (shown in full on the story page, wrapping around the featured photo, and as a preview of the first few lines on the card; select words to make them bold, italic, underlined, struck through, or a link to a web address), and a featured photo; add the full story (for example: the challenge, the solution, and the result) and any extra photos. On the **Details** tab you can add an industry and the customer's name, but the name appears on the site only when **Customer approved for public display** is ticked: tick it only with MONIP's written approval. Drag the ⠿ handle to set the order. Each story gets its own page (preview it while editing). The page header (title, headline such as "Turning Ideas Into Results", and intro) is edited in **Pages** under "Success Stories". The menu link appears once that page and at least one story are published. Use only real, approved projects, photos, and results.

**Offices.** Open **Offices** to add, remove, or reorder the offices on the About page map and list. Each needs a name and its map position: in Google Maps, right-click the place and click the two numbers to copy them, then paste the first into **Latitude** and the second into **Longitude**. The street address is optional. To change the order, set **Sort order** in the sidebar: lower numbers appear first.

## Reading website inquiries

Every form submission is saved under **Inquiries**, newest first, and only admins can see it. Product inquiries record the product's name and link as they were when the visitor wrote.

- **Reply** by email to the visitor's address. MONIP's notification email is set so that replying goes straight to the visitor.
- **Email status** shows whether MONIP's notification email was sent. "Failed" means nobody was emailed, so check the admin for those inquiries.
- Inquiries are a read-only record and cannot be edited.
- Inquiries contain personal details. Delete ones you no longer need.

Until the email service is set up, notification emails are not delivered: check **Inquiries** in the admin regularly.

## Cruise Fleet Schedule (admins only)

**Cruise Fleet Schedule** lists every cruise sailing from the fleet calendar workbook. Only admins can see it; it never appears on the website or in the chat.

- **Filter** with Port (the start port), Month, Date, Cruise line, Operator, and Ship. Filters combine: a sailing must match all of them. Once a cruise line is chosen, Ship lists only that line's ships. **Clear filters** shows everything again.
- **Sort** by clicking a column heading; click again to reverse.
- **Show the long columns:** Ports in order and Source are hidden at first, and **Hide Ports in order and Source** is ticked. Untick it to show those two columns; tick it to hide them again.
- **Sailings without times:** **Hide sailings without arrival and departure times** is ticked at first, so the list shows only sailings that have both times. Untick it to see every sailing. Your choice is remembered.
- **Rows per page:** 10 by default; change it with the per-page menu below the table. Your choice is remembered the next time you open the schedule.
- **Open a sailing** by clicking its cruise line to see every field in full. Admins can correct a sailing there, add one with **Create New**, or delete one.
- **Add or update sailings in bulk:** click **Download Excel Template**, fill in one row per sailing without renaming the sheet or columns (dates as 2026-10-03, times as 06:00), then click **Import Excel** and choose the file. A summary shows how many sailings were added, updated, unchanged, or rejected, with the row number and reason for each rejected row. Files must be .xlsx and at most 4 MB (the template holds about 25,000 sailings in under 2 MB). If anything goes wrong while saving, nothing is changed.
- **Updating the data:** an import matches sailings by Ship and Start date. It updates sailings that changed, adds new ones, and keeps sailings that are not in the file. Rows with a missing ship, cruise line, or start date are reported and skipped.

## Training Schedule (admins and trainers)

**Training Schedule**, in the **Training** group of the navigation (with Cruise Fleet Schedule, Trainers, Port time zones, and for admins Training planning costs), is where admins schedule product training for cruise personnel. Each session has one cruise, one trainer, and a training type. Admins and trainers can use it; it never appears on the website or in the chat. Trainers schedule and change sessions for any trainer, but once a session has started they can only cancel or restore it; admins can change or delete any session at any time.

**Before you start**

- **Trainers:** click **Manage trainers** (or open **Trainers** in the menu) to add, edit, or remove trainers; each needs a first and last name. For the training planner (coming), also set **Home base** (the trainer's nearest start port; sessions elsewhere count as travel), **Can join cruises** (ticked by default; only these trainers are suggested for onboarding), and **Maximum training days per month** (empty means no limit). **Color** sets the circle around the trainer's initials on the calendar, in the Trainers list, and on the training report, and the dot beside their name in trainer dropdowns: click a color patch, or **Automatic** to let the app pick one. Light colors (Yellow, Beige, Lime green, Orange) show dark initials. A trainer with scheduled sessions cannot be removed until those sessions are moved to another trainer or deleted.
- **Port time zones:** departure-day and onboarding sessions use the time zone of the cruise's start port. **Port time zones** lists each start port, spelled exactly as in the Cruise Fleet Schedule, with its time zone (for example "America/New_York"). It was filled in for every port in the schedule; when an import brings a new port, add it here. If a port is missing, the form says which one to add.

**Schedule a session** with the **Schedule training** form at the top of the page (its title reminds you to select Cruise line or Port first):

To the right of the title, **Only show cruises with:** narrows the cruises the form offers: **Arrival and Departure** (the default: only sailings with both times in the Cruise Fleet Schedule), **Either Arrival or Departure** (at least one time), or **All**. It applies to every training type and is remembered for you. If you change it after picking a cruise that no longer fits, the cruise fields are cleared so you can choose again.

1. Below the title, choose how to pick the cruise: **By Cruise/Ship** (the default: Cruise line, Ship, Port, Cruise dates) or **By port** (Port, Cruise line, Ship, Cruise dates); only the order of the fields changes, and choices already made are kept. Then choose the cruise with **Cruise line**, **Ship**, **Port**, and **Cruise dates**. Fill in the first three in any order, for example Port first, then Cruise line, then Ship: each list shows only what fits the others, and a list left with one option fills itself in (choosing a ship fills in its cruise line, and its port when it sails from only one). To pick something a list no longer shows, clear one of the other choices with its **x**. Clearing **Cruise line** also clears **Ship** (a ship belongs to its cruise line); the port stays. **Cruise dates** stays greyed out until a ship and port are chosen, then lists that ship's sailings from that port starting today or later, with arrival and departure times when known.
2. Choose the **Trainer**.
3. Choose the **Training type**: **Online**, **Departure day**, or **Onboarding**, each after its icon (the same as on the calendar: a laptop for Online, a presenter for Departure day, a ship for Onboarding):
   - **Online:** pick the date, start time, time zone, and duration (2, 4, or 8 hours).
   - **Departure day:** runs on the cruise's start date, from its arrival to its departure time, in the port's time zone. You cannot change these times. Not available for cruises without both times.
   - **Onboarding:** runs every day from the cruise's start date to its end date. You can choose an earlier or later end date, but not one before the start.
4. Check the line next to **Add to Calendar**: it shows the session as it will be saved, or what is still missing. The button works only when everything is filled in correctly.
5. Click **Add to Calendar**. A confirmation appears and the form clears. If it cannot be saved, the reason appears below and your choices are kept.

**Fixed sessions:** tick **Fixed** in a session's sidebar (on its own page, through **Edit**) when it must not move, for example because travel is booked. The training planner will never suggest moving a fixed session. The session details show whether it is fixed.

**Travel:** for departure-day and onboarding training when the trainer's **Home base** is not the cruise's port (or is not set), or for onboarding on a cruise that ends at another port, the form shows a **Travel** section. When the trainer is based at the cruise's port, tick **Travel needed** to add a trip anyway (for example a hotel before an early start). When the cruise ends at another port, the form says so: under air travel, enter **Return from airport** (the airport the trainer flies home from); the price lookup then asks for that open-jaw fare. The departure city starts as the home base, the departure date as the day before departure-day training (or the cruise start date for onboarding), and the return date as the last training day; change them as needed. Tick **Air travel needed** (then enter the departing and destination airports), **Hotel needed** (check-in and check-out, within the trip), **Car rental needed** (pick-up and return, within the trip; picked up at the destination airport), and **Rideshare needed** (airport to port and back). The line next to **Add to Calendar** says what is missing or wrong. The whole trip blocks the trainer: another session on a travel day is refused with "(travel days included)". The session details list the trip, and its own page shows the same fields under **Travel**.

**Estimate cost:** with travel filled in, click **Estimate cost**. The app looks up current typical prices online for the flight, hotel, car rental, and rideshare; a searching icon shows at the top center of the screen meanwhile (this takes about a minute; only the airports, dates, departure city, and port are sent, never the trainer). A table then lists a line for each part of the trip: the flight (one return fare), the hotel (nights × nightly rate), car rental (days × daily rate), and rideshare (two trips, to the port and back). Each line says where its price came from: **Found online** (with a link to the page and a note on what the price covers), or, when nothing was found, the port's own rate or the default (see **Travel rates**); a line with neither says "No price found or rate set: enter an amount". These are typical prices, not quotes; check them before acknowledging. You can type over any amount. When every line has an amount, tick **I acknowledge the estimated travel cost of …**; only then is **Add to Calendar** enabled. Changing anything in the form afterwards clears the estimate, so click **Estimate cost** again. The session details show the estimated cost and who acknowledged it.

**Travel and Estimate labels:** a session that needs travel but has none (for example, accepted from the training planner) shows **Travel** in the calendar. Open it: its details show the travel fields with suggested dates (as in Schedule training); fill them in, click **Estimate cost**, check the amounts, tick the acknowledgement, and click **Save travel and estimate**. A session whose trip, port, or times changed after its estimate was acknowledged (for example after **Update to current cruise details**) shows **Estimate**; open it, adjust the trip if needed, click **Estimate cost**, check the amounts, tick the acknowledgement, and click **Save travel and estimate**.

**Canceling a session:** click the session in the calendar, then **Cancel session** (it asks first). A canceled session stays in the calendar, greyed out with a "Canceled" label, and in the training report marked "(canceled)", but it is not counted in the totals and no longer blocks the trainer, so another session can take its time. **Restore session** undoes it, as long as the trainer is still free (otherwise the clash is shown). Trainers can cancel or restore any session, including one that has started; you can also tick **Canceled** on the session's own page.

**Planning costs:** **Training planning costs** (under Training) holds estimated costs in US dollars per online session, departure-day session, onboarding day, trip, and hotel night. The training planner uses them to compare plans; leave a value empty while it is unknown.

**Travel rates:** travel estimates use rates in US dollars. The defaults are in **Training planning costs**: **Travel, per trip** (the flight fare), **Hotel, per night**, **Car rental, per day**, and **Rideshare, per trip** (one way between the airport and the port). A port can have its own **Flight fare**, **Hotel per night**, and **Rideshare fare** in **Port time zones**; an empty port rate uses the default. A rate of 0 counts as not set. Admins and trainers can change all rates; only admins can change a port's name or time zone.

**Conflicts:** a trainer cannot have two sessions that overlap, counting time zones (09:00 in London is 04:00 in New York). Onboarding blocks whole days. Back-to-back sessions are fine: one may start when another ends. A clash is refused with the session it clashes with.

**The calendar**

- Shows one month; use the **Previous month**, **This month**, and **Next month** buttons. Each session shows its training type icon (a laptop for Online, a presenter for Departure day, a ship for Onboarding; see the legend), the trainer's initials (the first letters of their First name and Last name) in a circle of the trainer's color, and the ship; hover over it for the full description (time, type, trainer, ship). Onboarding appears on every day it covers.
- Times are shown in each session's own time zone, which the details name.
- **Filter** by Trainer, Cruise, and Training type; **Clear filters** shows everything again.
- **Click a session** to see its full details, with **Edit**, **Delete** (asks first), and **Close**. Editing opens the session's own page; saving checks for conflicts again.
- On a phone, the calendar becomes a list of the days that have sessions.

**When a cruise changes:** if a sailing's dates, times, port, or ship change after training is scheduled (for example through an Excel import), or the sailing is deleted, the session is not changed. Instead a "Cruise changed" box at the top lists every session to review, the session shows **Review** in the calendar, and its details list what changed (for example "Departure: 16:00 → 18:00"). Then either:

- click **Update to current cruise details** to move the session to the cruise's new dates and times (conflicts are checked again);
- **Edit** it, for example to choose another cruise when the original was removed; or
- **Delete** it.

**Training planner:** click **Training planner** below the page title (or go to `/admin/training-planner`). It recommends training for each ship with cruises in a date range; nothing changes until you accept it.

1. Choose the **First** and **Last cruise start date** (up to about three months) and a **Plan**: **Remote training** (mostly online, least travel), **Balanced** (in person where practical, less travel), or **More in-person** (more onboarding and departure days, more travel). Optionally limit the plan to some ships, to **Only these ports** (cruises starting there), or to **Only these trainers**, list **Priority ships** to plan first, and change the online session length or the **Longest cruise (nights)** offered for onboarding.
2. Click **Recommend with these settings**. Each ship gets at most one session: priority ships first, then those trained least recently. The plan checks every trainer's existing sessions, monthly day limit, whether they can join cruises, and time to travel between ports.
3. Or type an **Instruction for the AI**, for example "Nicola is away 20–27 December, no onboarding over Christmas, use Declan for the Miami ships, keep Nicola out of Barcelona", and click **Ask AI for a plan**. The AI turns it into settings and **Rules** (a trainer or everyone unavailable on some days, a training type not used, a trainer kept away from or preferred for a port, ships left out), shown in the form so you can see and remove them; then the plan is made. Above the plan you see your instruction, what the AI applied, and what it could not (for example booking hotels): set those by hand if needed. "Prefer" is a preference, not a guarantee. The AI never sees anything else and never changes the schedule. To plan without it, click **Recommend with these settings** (rules already in the form still apply).
4. Review the AI summary (a few sentences on what the plan does and what needs attention) and the totals (ships planned, formats, trips and nights, estimated cost when **Training planning costs** are filled in, and each trainer's days per month), the **Proposed sessions** (with the reason for each; the trainer dropdown beside **Accept selected** shows one trainer's sessions, or **All trainers**, and **Tick all sessions** ticks only the sessions shown), any **Moves of existing sessions** (suggested only when a move is the only way to train another ship; fixed sessions are never moved), and the ships not planned or skipped with the reason.
5. To change a proposed session first, click **Edit** on its row: choose another of that ship's cruises, another trainer, another training type, or (for online training) a start time in the port's time. Each change is checked at once and shows what the session will be. A clash with another session or proposal must be fixed before saving; the planner's own rules (time to travel between ports, a trainer's monthly limit, joining cruises, cruise length, online training outside the ship's time in port, and the plan's **Rules**) show as warnings, and **Save anyway** keeps your choice. The row then says "edited by an admin" and the summary is updated.
6. Tick the sessions and moves you want and click **Accept selected**. Moves are applied first, then sessions are added; each is checked for conflicts again, and anything that cannot be saved shows why. Accepted sessions appear in the calendar like any other. Tell trainers about accepted moves.
7. A new plan replaces the current plan, including your edits (sessions you accepted stay in the schedule). To keep a proposal, accept it before asking for a new plan.
8. **Clear settings** empties the form and the instruction (the current plan stays). **Clear proposed sessions** removes the current plan after you confirm; sessions you accepted stay in the schedule.

**Training preferences:** click **Training preferences** below the page title (or go to `/admin/training-preferences`). It lists every cruise line with its ships, and every start port, in the Cruise Fleet Schedule. Tick the ships and ports preferred for training and click **Save preferences**. **Schedule training** then offers only preferred ships sailing from preferred ports (with only ships ticked, those ships from any port; with only ports ticked, any ship from those ports; with nothing ticked, everything), and says so above the form. Editing a session on its own page still lists every cruise. A ship or port that leaves the Cruise Fleet Schedule drops off the list, and saving again removes it from the preferences. The training planner uses them: preferred ships fill in **Priority ships** (alphabetically) in a new or cleared plan, and when a ship has cruises from several ports, a cruise from a preferred port is favoured (as strongly as a trainer preferred for a port), and its reason says "preferred port". Ships sailing only from other ports are still planned. The planner page lists the preferred ports.

**Training report:** click **Training report** below the page title (or go to `/admin/training-report`).

1. Choose a **Trainer**, or leave it on **All trainers**.
2. Choose the **From** and **To** months. A session is included when any of its days falls in those months, so onboarding that starts in the previous month still appears.
3. Choose the **Layout**: **Group by trainer** (a section per trainer, alphabetical by last name, each with its own totals) or **List by date** (one list with a Trainer column).
4. The report updates as you choose. Each line shows the dates, time, time zone, training type, cruise line, ship, start port, and cruise dates, and the **Travel cost** (the acknowledged estimate, or "—" without one); totals count sessions, hours of online and departure-day training, days of onboarding (whole sessions), and the estimated travel cost. Canceled sessions are listed, marked "(canceled)", but not counted.
5. Click **Download PDF** for the same report as a PDF file (US Letter, landscape), marked confidential.

## Website chat

The chat assistant, David, opens from the "Chat with us" button at the bottom right of every page. It answers visitor questions using only published content: products, services, the About page, the client list, and the offices. Keeping that content accurate keeps the chat accurate. It does not quote prices, lead times, or minimums; it sends visitors to the contact form instead. Contact-form suggestions appear as a "Contact us" link. The chat header says David is MONIP's AI assistant. He opens with a short greeting that varies from visit to visit, types his replies out letter by letter, and keeps early answers to a sentence or two. His tone is warm, direct, and enthusiastic; if a visitor sounds frustrated or confused, he acknowledges it, gives a simpler answer, and offers the contact form. Conversations are not saved.

## Chat invitation

The chat invitation is a short question that appears above the "Chat with us" button, for example "Need help finding a product?". Clicking it opens the chat. Visitors never have to close it.

**When visitors see it.** After 5 seconds on a page, for 10 seconds, then it fades away. It stays while the visitor points at it. It is amber so it stands out from the blue chat button. Each visitor sees it on as many pages per visit (a browser tab) as **Times shown per visit** allows, at most once per page, and never after they have opened the chat. It appears on Home, Products, product pages, Services, Success Stories, story pages, About, and Clients; never on Contact or Privacy.

**Writing the questions.** Open **Chat invitation** under Website. Each page has its own list of questions; add a few short questions (80 characters at most) and click **Save**.

- Keep them short, friendly, and about the visitor's business, for example "Have a sourcing or merchandising question?".
- Product detail and Success Story detail questions apply to every product or story page, so keep them general enough for all of them.
- A page with no questions shows no invitation.

**How a question is chosen.** AI picks the question that fits each page best, from that page's list:

- For Home, Products, Services, Success Stories, About, and Clients, it picks when you save the Chat invitation page. The choices appear under **Questions chosen by AI**.
- For each product and success story, it picks when you publish that item. The choice appears in the sidebar as **Chat invitation question**.
- If the AI is unavailable, or an item has not been published since the questions changed, the first question in the list is used. To have the AI choose again for a product or story, publish it again.

**Switching it on or off.** Only admins can tick or untick **Show the chat invitation** at the top of the page, then click **Save**. Editors can change the questions but not the switch.

**How often.** Only admins can set **Times shown per visit**, from 1 to 10 (1 at first). With 3, a visitor sees the invitation on up to three pages in the same tab. Keep it low: a question on every page soon becomes annoying.

**Results.** Once Web Analytics is turned on for the website, each time the invitation is shown or clicked is counted, with the page and the question. See the Events section of the Analytics tab in the Vercel dashboard to compare which questions visitors click most.

## Content rules

Publish only accurate, approved information; anything on the site is a public claim by MONIP.

- **Claims.** Do not publish client names, logos, testimonials, statistics, or certifications without approval.
- **Sustainability claims.** State only what MONIP can back up, such as specific materials, programs, or named certifications. Avoid general terms like "eco-friendly" on their own, and use the "Sustainable" label only when it is substantiated.
- **Confidential information.** Never enter supplier names, internal costs, private notes, or unapproved pricing or lead times. The admin is not a private store: every product field can appear on the site.
- **Images.** Use authentic, approved photos of the actual sample. Do not edit them in ways that change how the product looks.
- **Placeholders.** The development site contains items marked "Placeholder" (products, categories, services, and pages). Replace or delete every one before launch.

## Troubleshooting

| Problem | What to do |
| --- | --- |
| Publish button shows an error | A required field is empty: Name, Summary, Primary image, or Category. The field is highlighted in red. |
| Subcategory list is empty | Choose a category first; only its own subcategories are listed. |
| "The following field is invalid: Category" | The product's category has been made a subcategory. Choose its parent as the Category and the old category as the Subcategory. |
| "Value must be unique" on Slug | Another product already uses that address. Change the slug, for example add the size or color. |
| My change is not on the site | Check the status says Published, not Changed. Then reload the page. |
| A page or menu link is missing | Pages, Services, and their links appear only once something is published there. |
| Live Preview shows "Log in to the admin" | Your session expired. Log in again, then reopen the preview. |
| A product page shows "Page not found" | The product is unpublished, or its slug changed. |
| Cannot see Inquiries, Users, Cruise Fleet Schedule, or Training Schedule | Those are admin-only. Ask an admin. |
| "This trainer is already booked" | The trainer has a session that overlaps. Choose another trainer or time, or change the other session first. |
| "No time zone for start port …" | Add the port under **Port time zones**, spelled exactly as shown, then try again. |
| Departure day training is not available | The cruise has no arrival or departure time in the Cruise Fleet Schedule. Add the times to the sailing, or choose another training type. |
| A trainer cannot be deleted | They still have scheduled sessions. Move those sessions to another trainer or delete them first. |
| "Cruise changed — review" | The cruise was changed or removed after the session was scheduled. Open the session from the box and update, edit, or delete it. |
| A "<No Name>" item appears in a list | Opening **Create New** saves an empty draft straight away. If you left without filling it in, open it and delete it. Empty drafts never appear on the site. |
| The chat invitation does not appear | Check that **Show the chat invitation** is ticked and the page has questions. Each visitor sees it only on as many pages as **Times shown per visit** allows: to see it again, open the site in a new tab and wait 5 seconds without opening the chat. It never appears on Contact or Privacy. |
| A product shows the first question, not the best one | The AI chooses when the product is published. Publish it again. If it still shows the first question, the AI was unavailable; try again later. |
