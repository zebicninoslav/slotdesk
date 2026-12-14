<?php
/**
 * wp-admin: one menu item that opens the Slotdesk app.
 *
 * @package Slotdesk
 */

defined( 'ABSPATH' ) || exit;

/**
 * Admin.
 */
class Slotdesk_Admin {

	const SLUG = 'slotdesk';

	/**
	 * Hooks.
	 */
	public static function init() {
		add_action( 'admin_menu', array( __CLASS__, 'menu' ) );
		add_filter( 'plugin_action_links_' . plugin_basename( SLOTDESK_FILE ), array( __CLASS__, 'links' ) );
		add_action( 'admin_enqueue_scripts', array( __CLASS__, 'media' ) );
	}

	/**
	 * Admin URL at an app route.
	 *
	 * @param string $route Route, e.g. bookings/12.
	 * @return string
	 */
	public static function url( $route = '' ) {
		$url = admin_url( 'admin.php?page=' . self::SLUG );
		return $route ? $url . '#/' . $route : $url;
	}

	/**
	 * Menu with shortcuts into the app.
	 */
	public static function menu() {
		// Placed after the content and WooCommerce menus, with a fraction so no other menu is replaced.
		add_menu_page( 'Slotdesk', 'Slotdesk', Slotdesk_Install::CAP, self::SLUG, array( __CLASS__, 'render' ), 'dashicons-calendar-alt', '58.6' );
		$items = array(
			''         => __( 'Dashboard', 'slotdesk' ),
			'calendar' => __( 'Calendar', 'slotdesk' ),
			'bookings' => __( 'Bookings', 'slotdesk' ),
			'services' => __( 'Services', 'slotdesk' ),
			'staff'    => __( 'Staff', 'slotdesk' ),
			'pricing'  => __( 'Pricing', 'slotdesk' ),
			'settings' => __( 'Settings', 'slotdesk' ),
		);
		foreach ( $items as $route => $label ) {
			add_submenu_page( self::SLUG, $label, $label, Slotdesk_Install::CAP, $route ? self::SLUG . '#/' . $route : self::SLUG, $route ? '__return_null' : array( __CLASS__, 'render' ) );
		}
	}

	/**
	 * Media library for image pickers on our screen.
	 *
	 * @param string $hook Screen hook.
	 */
	public static function media( $hook ) {
		if ( 'toplevel_page_' . self::SLUG === $hook ) {
			wp_enqueue_media();
		}
	}

	/**
	 * The app.
	 */
	public static function render() {
		echo '<div class="wrap sw-wrap"><h1 class="screen-reader-text">Slotdesk</h1>';
		$html = Slotdesk_Frontend::mount(
			'admin',
			array(
				'locale'      => str_replace( '_', '-', get_user_locale() ),
				'currency'    => Slotdesk_Settings::get( 'currency' ),
				'timeFormat'  => Slotdesk_Settings::get( 'timeFormat' ),
				'weekStart'   => Slotdesk_Settings::get( 'weekStart' ),
				'bookingPage' => Slotdesk_Frontend::page_url(),
				'adminUrl'    => admin_url(),
				'today'       => Slotdesk_DB::today(),
				'payment'     => Slotdesk_Payments::has_woocommerce() ? Slotdesk_Settings::get( 'payment' ) : 'none',
			)
		);
		echo $html; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- mount() escapes every attribute it prints.
		echo '</div>';
	}

	/**
	 * Plugin list link.
	 *
	 * @param array $links Links.
	 * @return array
	 */
	public static function links( $links ) {
		array_unshift( $links, '<a href="' . esc_url( self::url() ) . '">' . esc_html__( 'Open', 'slotdesk' ) . '</a>' );
		return $links;
	}
}
