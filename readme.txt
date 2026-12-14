=== Slotdesk – Booking for Appointments, Events and Rentals ===
Contributors: zebicninoslav
Tags: booking, appointments, scheduling, reservations, calendar
Requires at least: 6.4
Tested up to: 7.2
Requires PHP: 8.1
Stable tag: 1.0.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

One booking system for appointments with staff, events with seats and rentals by the night or day. Staff schedules, pricing, emails and calendar sync.

== Description ==

Most booking plugins do one thing well and sell the rest as add-ons. **Slotdesk puts three kinds of booking in one plugin**, so a hairdresser, a tour guide and a cabin owner can all use it, and so can one business that does all three.

* **Appointments with staff.** Haircuts, massages, consultations, lessons and group classes with several places per time slot.
* **Events with seats.** Tours, workshops and classes on set dates, each with its own number of seats.
* **Rentals.** Rooms and cabins by the night, boats, bikes or kayaks by the day, with minimum and maximum stay and arrival days.

= For your customers =

* A booking widget that works on any page, with a month calendar that shows only real free times.
* Choose a person, or "Anyone available".
* Extras such as add-ons or breakfast, a price shown line by line, and discount codes.
* Pay the full amount or a deposit online, or pay on the spot.
* Change or cancel from the link in the email, within the limits you set.
* A "My bookings" page without a password: customers get a private link by email.
* A waiting list for sold-out dates, with an email when a place frees up.

= For you =

* Dashboard, and a day, week and month calendar with one column per staff member.
* Services, staff, working hours, breaks, time off and buffers.
* Price rules (weekends, high season, groups, long stays) and discount codes.
* Sixteen editable emails with placeholders, a live preview, reminders and a thank-you email.
* Customers list, CSV export and a log of every email sent.
* Private iCal links for Apple Calendar, Outlook and Google Calendar.
* Optional two-way Google Calendar sync with **your own** Google Cloud credentials.
* Optional signed webhooks for Zapier, Make, n8n or your own server.
* Optional online payment through WooCommerce, so every gateway your shop has works.

= Built the WordPress way =

* Capability checks on every admin route and nonces on the Google connection.
* Every database query is prepared. Customer text is escaped on output.
* Public booking routes use a private reference and key for existing bookings, a hidden spam field and a limit of attempts per visitor.
* Works with the block editor (Slotdesk block) and with the `[slotdesk]` and `[slotdesk_account]` shortcodes.
* Uses WordPress' own React (`wp-element`). No tracking and no front-end ads.
* Fully translatable.

= External services =

Slotdesk makes no external requests by default. Two features, both off until you set them up, connect to other services:

**Google Calendar (optional).** If you connect a calendar in Slotdesk → Settings → Integrations, the plugin talks to Google using the Google Cloud OAuth client that you create and enter yourself. It sends your bookings (service name, time, customer name and email, and the booking reference) to the calendar you choose, and reads the busy times of that calendar. Nothing goes to the plugin author. Disconnecting revokes the access.
Services: Google OAuth and Google Calendar API (`accounts.google.com`, `oauth2.googleapis.com`, `openidconnect.googleapis.com`, `www.googleapis.com`).
Terms: https://policies.google.com/terms
Privacy: https://policies.google.com/privacy

**Webhooks (optional).** If you add a webhook in Slotdesk → Settings → Integrations, booking details (reference, service, time, customer name, email and phone, price and status) are sent to the web address you enter, each time the events you chose happen. You choose the receiver, for example Zapier, Make or your own server. Each request is signed with a secret that only you and the receiver know.

**WooCommerce (optional).** If WooCommerce is active and you turn on online payment for a service, bookings become WooCommerce orders and payment is handled by the gateways of your shop.

= Privacy =

Slotdesk stores the details customers enter when they book (name, email, phone and your own form answers) in your own WordPress database, and sends them by email as set up in the plugin. It sets no cookies. In the visitor's browser it can remember the name, email and phone they last used, and the private "My bookings" link, in local storage so the form is filled in next time; this stays in the browser and is not sent anywhere. Uninstalling the plugin removes its tables and settings, unless you define `SLOTDESK_KEEP_DATA`.

= Source code =

The readable source of the booking widget and the admin app is in the `src` folder, and `build` contains the compiled files. The development repository, with build instructions and tests, is on GitHub: https://github.com/zebicninoslav/slotdesk

== Installation ==

1. Install Slotdesk from **Plugins → Add New** (search for "Slotdesk") and activate it.
2. A **Book online** page (shortcode `[slotdesk]`) and a **My bookings** page (`[slotdesk_account]`) are created for you.
3. Open **Slotdesk** in the admin menu, add your services and staff, and check your business hours.
4. Optional: for online payment, install WooCommerce and choose the payment option in each service.

== Frequently Asked Questions ==

= How do I put the booking form on a page? =

Use the **Slotdesk** block, or add `[slotdesk]` to any page. Slotdesk creates a "Book online" page when you activate it.

= Can I use it for more than one kind of business? =

Yes. Every service has its own type: appointment, event or rental. You can mix them freely.

= Do I need WooCommerce? =

No. Without it, customers book and pay on the spot. With WooCommerce you can charge the full price or a deposit online.

= How is double booking prevented? =

Every booking is checked again right after it is saved. If two people take the last place at the same moment, the second one gets a clear message and is asked to choose another time.

= Do customers need an account? =

No. They get a private link in every email to view, change or cancel their booking, and a link to "My bookings" by entering their email.

= Does Google Calendar sync need my Google account? =

It needs your own Google Cloud OAuth client. The Integrations screen walks you through it and gives you the redirect address to copy. Slotdesk never uses keys of the plugin author.

= Does it send emails? =

Yes: confirmations, approvals, changes, cancellations, reminders and thank-you emails, and notes to you. You can edit or switch off each one. They are sent with `wp_mail`, so use an SMTP plugin for best delivery.

= What happens to my data if I delete the plugin? =

The tables and settings are removed. To keep them, add `define( 'SLOTDESK_KEEP_DATA', true );` to `wp-config.php` before deleting.

= Can I translate it? =

Yes. All text is translatable through translate.wordpress.org.

== Changelog ==

= 1.0.0 =
* First release.

== Upgrade Notice ==

= 1.0.0 =
First release.
