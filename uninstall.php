<?php
/**
 * Removes Slotdesk data. Define SLOTDESK_KEEP_DATA to keep it.
 *
 * @package Slotdesk
 */

defined( 'WP_UNINSTALL_PLUGIN' ) || exit;

if ( defined( 'SLOTDESK_KEEP_DATA' ) && SLOTDESK_KEEP_DATA ) {
	return;
}

global $wpdb;
foreach ( array( 'services', 'categories', 'locations', 'staff', 'service_staff', 'schedules', 'time_off', 'sessions', 'customers', 'bookings', 'coupons', 'price_rules', 'messages', 'waitlist' ) as $slotdesk_table ) {
	$wpdb->query( "DROP TABLE IF EXISTS {$wpdb->prefix}slotdesk_{$slotdesk_table}" ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching, WordPress.DB.DirectDatabaseQuery.SchemaChange, WordPress.DB.PreparedSQL.InterpolatedNotPrepared, PluginCheck.Security.DirectDB.UnescapedDBParameter -- removing the plugin's own tables.
}

foreach ( array( 'slotdesk_page_id', 'slotdesk_account_page_id' ) as $slotdesk_option ) {
	$slotdesk_page = (int) get_option( $slotdesk_option );
	if ( $slotdesk_page ) {
		wp_delete_post( $slotdesk_page, true );
	}
}
foreach ( array( 'slotdesk_settings', 'slotdesk_db_version', 'slotdesk_page_id', 'slotdesk_account_page_id', 'slotdesk_emails', 'slotdesk_feeds', 'slotdesk_webhooks', 'slotdesk_webhook_log', 'slotdesk_google', 'slotdesk_google_busy' ) as $slotdesk_option ) {
	delete_option( $slotdesk_option );
}
wp_clear_scheduled_hook( 'slotdesk_release_holds' );
wp_clear_scheduled_hook( 'slotdesk_reminders' );
$slotdesk_role = get_role( 'administrator' );
if ( $slotdesk_role ) {
	$slotdesk_role->remove_cap( 'manage_slotdesk' );
}
