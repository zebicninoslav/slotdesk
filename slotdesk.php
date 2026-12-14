<?php
/**
 * Plugin Name:       Slotdesk – Booking for Appointments, Events and Rentals
 * Plugin URI:        https://github.com/zebicninoslav/slotdesk
 * Description:       One booking system for appointments with staff, events with seats and rentals by the night or day. Schedules, breaks, time off, buffers, custom booking forms and a full admin calendar.
 * Version:           1.0.0
 * Requires at least: 6.4
 * Requires PHP:      8.1
 * Author:            Ninoslav Zebic
 * Author URI:        https://github.com/zebicninoslav
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       slotdesk
 *
 * @package Slotdesk
 */

defined( 'ABSPATH' ) || exit;

define( 'SLOTDESK_VERSION', '1.0.0' );
define( 'SLOTDESK_DB_VERSION', '4' );
define( 'SLOTDESK_FILE', __FILE__ );
define( 'SLOTDESK_DIR', plugin_dir_path( __FILE__ ) );
define( 'SLOTDESK_URL', plugin_dir_url( __FILE__ ) );

foreach ( array( 'db', 'install', 'settings', 'catalog', 'schedule', 'availability', 'pricing', 'bookings', 'payments', 'templates', 'notify', 'account', 'waitlist', 'reminders', 'feeds', 'webhooks', 'google', 'rest', 'rest-admin', 'frontend', 'admin' ) as $slotdesk_part ) {
	require_once SLOTDESK_DIR . 'includes/class-slotdesk-' . $slotdesk_part . '.php';
}

register_activation_hook( __FILE__, array( 'Slotdesk_Install', 'activate' ) );
register_deactivation_hook( __FILE__, array( 'Slotdesk_Install', 'deactivate' ) );
add_filter( 'cron_schedules', array( 'Slotdesk_Install', 'schedules' ) );
add_action( 'slotdesk_release_holds', array( 'Slotdesk_Payments', 'release_expired' ) );
add_action( 'slotdesk_reminders', array( 'Slotdesk_Reminders', 'run' ) );
add_action( 'plugins_loaded', array( 'Slotdesk_Install', 'maybe_upgrade' ) );
add_action( 'init', array( 'Slotdesk_Frontend', 'init' ) );
add_action( 'rest_api_init', array( 'Slotdesk_Rest', 'register' ) );
add_action( 'rest_api_init', array( 'Slotdesk_Rest_Admin', 'register' ) );

Slotdesk_Notify::init();
Slotdesk_Payments::init();
Slotdesk_Waitlist::init();
Slotdesk_Webhooks::init();
Slotdesk_Google::init();
add_action( 'template_redirect', array( 'Slotdesk_Feeds', 'serve' ) );

if ( is_admin() ) {
	Slotdesk_Admin::init();
}
