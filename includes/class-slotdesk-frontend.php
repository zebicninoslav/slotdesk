<?php
/**
 * Front end: the [slotdesk] shortcode, the Slotdesk block and the booking page.
 *
 * @package Slotdesk
 */

defined( 'ABSPATH' ) || exit;

/**
 * Frontend.
 */
class Slotdesk_Frontend {

	const PAGE_OPTION = 'slotdesk_page_id';

	const ACCOUNT_OPTION = 'slotdesk_account_page_id';

	/**
	 * Hooks.
	 */
	public static function init() {
		add_shortcode( 'slotdesk', array( __CLASS__, 'shortcode' ) );
		add_shortcode( 'slotdesk_account', array( __CLASS__, 'account_shortcode' ) );
		add_filter( 'display_post_states', array( __CLASS__, 'post_state' ), 10, 2 );
		if ( function_exists( 'register_block_type' ) ) {
			register_block_type(
				'slotdesk/booking',
				array(
					'api_version'     => 3,
					'title'           => __( 'Slotdesk booking', 'slotdesk' ),
					'category'        => 'widgets',
					'icon'            => 'calendar-alt',
					'attributes'      => array(
						'service'  => array( 'type' => 'number', 'default' => 0 ),
						'category' => array( 'type' => 'number', 'default' => 0 ),
						'staff'    => array( 'type' => 'number', 'default' => 0 ),
					),
					'supports'        => array( 'autoRegister' => true ),
					'render_callback' => array( __CLASS__, 'shortcode' ),
				)
			);
		}
	}

	/**
	 * Creates the booking page once.
	 */
	public static function create_page() {
		$id = (int) get_option( self::PAGE_OPTION );
		if ( $id && get_post( $id ) ) {
			return;
		}
		$id = wp_insert_post(
			array(
				'post_type'    => 'page',
				'post_status'  => 'publish',
				'post_title'   => __( 'Book online', 'slotdesk' ),
				'post_name'    => 'book',
				'post_content' => '<!-- wp:shortcode -->[slotdesk]<!-- /wp:shortcode -->',
			)
		);
		if ( $id && ! is_wp_error( $id ) ) {
			update_option( self::PAGE_OPTION, (int) $id );
		}
	}

	/**
	 * Creates the "My bookings" page once.
	 */
	public static function create_account_page() {
		$id = (int) get_option( self::ACCOUNT_OPTION );
		if ( ( $id && get_post( $id ) ) || ! function_exists( 'wp_insert_post' ) ) {
			return;
		}
		$id = wp_insert_post(
			array(
				'post_type'    => 'page',
				'post_status'  => 'publish',
				'post_title'   => __( 'My bookings', 'slotdesk' ),
				'post_name'    => 'my-bookings',
				'post_content' => '<!-- wp:shortcode -->[slotdesk_account]<!-- /wp:shortcode -->',
			)
		);
		if ( $id && ! is_wp_error( $id ) ) {
			update_option( self::ACCOUNT_OPTION, (int) $id );
		}
	}

	/**
	 * "My bookings" page URL (the booking page in account mode if there is none).
	 *
	 * @return string
	 */
	public static function account_page_url() {
		$id = (int) get_option( self::ACCOUNT_OPTION );
		return $id && get_post( $id ) ? (string) get_permalink( $id ) : add_query_arg( 'account', '1', self::page_url() );
	}

	/**
	 * [slotdesk_account]: the customer's bookings.
	 *
	 * @return string
	 */
	public static function account_shortcode() {
		return self::mount(
			'booking',
			array(
				'mode'   => 'account',
				'locale' => str_replace( '_', '-', get_locale() ),
			)
		);
	}

	/**
	 * Booking page URL.
	 *
	 * @return string
	 */
	public static function page_url() {
		$id = (int) get_option( self::PAGE_OPTION );
		return $id ? (string) get_permalink( $id ) : home_url( '/' );
	}

	/**
	 * The customer's private link to a booking.
	 *
	 * @param array $row Row with ref and token.
	 * @return string
	 */
	public static function booking_url( array $row ) {
		return add_query_arg(
			array(
				'booking' => rawurlencode( $row['ref'] ),
				'key'     => rawurlencode( $row['token'] ),
			),
			self::page_url()
		);
	}

	/**
	 * Loads one of the apps and returns its mount point.
	 *
	 * @param string $entry  booking | admin.
	 * @param array  $config Data for the app.
	 * @return string
	 */
	public static function mount( $entry, array $config ) {
		$asset = include SLOTDESK_DIR . 'build/' . $entry . '.asset.php';
		wp_enqueue_script( 'slotdesk-' . $entry, SLOTDESK_URL . 'build/' . $entry . '.js', $asset['dependencies'], $asset['version'], true );
		wp_enqueue_style( 'slotdesk-' . $entry, SLOTDESK_URL . 'build/' . $entry . '.css', array(), $asset['version'] );
		wp_set_script_translations( 'slotdesk-' . $entry, 'slotdesk' );
		$accent = Slotdesk_Settings::get( 'accent' );
		return '<div class="sw-root sw-' . esc_attr( $entry ) . '-root" style="--sw-accent:' . esc_attr( $accent ) . '" data-config="' . esc_attr( wp_json_encode( $config ) ) . '"></div>';
	}

	/**
	 * [slotdesk service="3" category="1" staff="2"].
	 *
	 * @param array $atts Attributes.
	 * @return string
	 */
	public static function shortcode( $atts ) {
		$atts = shortcode_atts(
			array(
				'service'  => 0,
				'category' => 0,
				'staff'    => 0,
			),
			(array) $atts,
			'slotdesk'
		);
		return self::mount(
			'booking',
			array(
				'service'  => (int) $atts['service'],
				'category' => (int) $atts['category'],
				'staff'    => (int) $atts['staff'],
				'locale'   => str_replace( '_', '-', get_locale() ),
			)
		);
	}

	/**
	 * Marks the booking page in the pages list.
	 *
	 * @param array   $states States.
	 * @param WP_Post $post   Page.
	 * @return array
	 */
	public static function post_state( $states, $post ) {
		if ( (int) get_option( self::PAGE_OPTION ) === (int) $post->ID ) {
			$states['slotdesk'] = __( 'Slotdesk booking page', 'slotdesk' );
		}
		if ( (int) get_option( self::ACCOUNT_OPTION ) === (int) $post->ID ) {
			$states['slotdesk_account'] = __( 'Slotdesk customer bookings', 'slotdesk' );
		}
		return $states;
	}
}
