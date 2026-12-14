<?php
/**
 * Public REST API (slotdesk/v1): what guests need to book.
 *
 * @package Slotdesk
 */

defined( 'ABSPATH' ) || exit;

/**
 * Public REST.
 */
class Slotdesk_Rest {

	const NS = 'slotdesk/v1';

	/**
	 * Routes.
	 */
	public static function register() {
		// These routes are public on purpose: guests book without an account. Changes to an existing
		// booking need its private reference and key, and actions that save or send email are rate limited.
		$open = '__return_true';
		foreach (
			array(
				array( '/catalog', 'GET', 'catalog' ),
				array( '/availability', 'GET', 'availability' ),
				array( '/slots', 'GET', 'slots' ),
				array( '/bookings', 'POST', 'book' ),
				array( '/bookings/view', 'GET', 'view' ),
				array( '/bookings/pay', 'POST', 'pay' ),
				array( '/quote', 'POST', 'quote' ),
				array( '/bookings/cancel', 'POST', 'cancel' ),
				array( '/bookings/reschedule', 'POST', 'reschedule' ),
				array( '/account', 'GET', 'account' ),
				array( '/account/link', 'POST', 'account_link' ),
				array( '/waitlist', 'POST', 'waitlist_join' ),
				array( '/waitlist/leave', 'POST', 'waitlist_leave' ),
			) as $r
		) {
			register_rest_route(
				self::NS,
				$r[0],
				array(
					'methods'             => $r[1],
					'callback'            => array( __CLASS__, $r[2] ),
					'permission_callback' => $open,
				)
			);
		}
	}

	/**
	 * GET /catalog: services, categories, staff and form fields for the widget.
	 *
	 * @return WP_REST_Response
	 */
	public static function catalog() {
		$services = array_map(
			function ( $s ) {
				$s['online'] = Slotdesk_Payments::online_for( $s );
				unset( $s['approval'], $s['status'], $s['position'], $s['imageId'], $s['payment'] );
				$s['staff'] = 'appointment' === $s['type'] ? $s['staff'] : array();
				return $s;
			},
			Slotdesk_Catalog::services( true )
		);
		$used_staff = array_unique( array_merge( array(), ...array_map( fn( $s ) => $s['staff'], $services ) ) );
		$staff      = array_values(
			array_map(
				fn( $s ) => array_intersect_key( $s, array_flip( array( 'id', 'name', 'color', 'image', 'bio' ) ) ),
				array_filter( Slotdesk_Catalog::staff( true ), fn( $s ) => in_array( $s['id'], $used_staff, true ) )
			)
		);
		$settings = Slotdesk_Settings::all();
		return rest_ensure_response(
			array(
				'services'   => $services,
				'categories' => Slotdesk_Catalog::terms( 'categories' ),
				'locations'  => Slotdesk_Catalog::terms( 'locations' ),
				'staff'      => $staff,
				'fields'     => array_map( fn( $f ) => $f, $settings['fields'] ),
				'settings'   => array(
					'currency'      => $settings['currency'],
					'chooseStaff'   => $settings['chooseStaff'],
					'phoneRequired' => $settings['phoneRequired'],
					'timeFormat'    => $settings['timeFormat'],
					'weekStart'     => $settings['weekStart'],
					'waitlist'      => $settings['waitlist'],
				),
				'accountUrl' => Slotdesk_Frontend::account_page_url(),
				'today'      => Slotdesk_DB::today(),
			)
		);
	}

	/**
	 * Valid Y-m or this month.
	 *
	 * @param mixed $v Value.
	 * @return string
	 */
	public static function month( $v ) {
		return is_string( $v ) && preg_match( '/^20\d\d-(0[1-9]|1[0-2])$/', $v ) ? $v : substr( Slotdesk_DB::today(), 0, 7 );
	}

	/**
	 * Active service or 404.
	 *
	 * @param mixed $id ID.
	 * @return array|WP_Error
	 */
	private static function service( $id ) {
		$svc = Slotdesk_Catalog::service( (int) $id, true );
		return $svc ? $svc : new WP_Error( 'sw_service', __( 'This service is not available.', 'slotdesk' ), array( 'status' => 404 ) );
	}

	/**
	 * The customer's own booking (ref + key) is left out of availability
	 * while they move it, so a stay can shift by a day.
	 *
	 * @param WP_REST_Request $r   Request.
	 * @param array           $svc Service.
	 * @return int Booking ID or 0.
	 */
	private static function own( $r, array $svc ) {
		if ( empty( $r['ref'] ) || empty( $r['key'] ) ) {
			return 0;
		}
		$row = Slotdesk_Bookings::by_token( (string) $r['ref'], (string) $r['key'] );
		return $row && (int) $row['service_id'] === $svc['id'] ? (int) $row['id'] : 0;
	}

	/**
	 * Allows a few attempts per visitor for actions that send email or save.
	 *
	 * @param string $bucket Name.
	 * @param int    $max    Attempts per ten minutes.
	 * @return true|WP_Error
	 */
	private static function throttle( $bucket, $max = 10 ) {
		$ip  = isset( $_SERVER['REMOTE_ADDR'] ) ? sanitize_text_field( wp_unslash( $_SERVER['REMOTE_ADDR'] ) ) : '';
		$key = 'slotdesk_rl_' . $bucket . '_' . md5( $ip );
		$n   = (int) get_transient( $key );
		if ( $n >= (int) apply_filters( 'slotdesk_rate_limit', $max, $bucket ) ) {
			return new WP_Error( 'sw_slow', __( 'Too many attempts. Please wait a few minutes and try again.', 'slotdesk' ), array( 'status' => 429 ) );
		}
		set_transient( $key, $n + 1, 10 * MINUTE_IN_SECONDS );
		return true;
	}

	/**
	 * GET /availability?service=&month=&staff=&quantity=.
	 *
	 * @param WP_REST_Request $r Request.
	 * @return WP_REST_Response|WP_Error
	 */
	public static function availability( $r ) {
		$svc = self::service( $r['service'] );
		if ( is_wp_error( $svc ) ) {
			return $svc;
		}
		$month = self::month( $r['month'] );
		$res   = rest_ensure_response(
			array(
				'month' => $month,
				'days'  => Slotdesk_Availability::month( $svc, $month, (int) $r['staff'], max( 1, (int) $r['quantity'] ), self::own( $r, $svc ) ),
			)
		);
		$res->header( 'Cache-Control', 'no-store' );
		return $res;
	}

	/**
	 * GET /slots?service=&date=&staff=&quantity=: start times for a day.
	 *
	 * @param WP_REST_Request $r Request.
	 * @return WP_REST_Response|WP_Error
	 */
	public static function slots( $r ) {
		$svc = self::service( $r['service'] );
		if ( is_wp_error( $svc ) ) {
			return $svc;
		}
		$date = Slotdesk_DB::date( (string) $r['date'] );
		if ( ! $date || 'appointment' !== $svc['type'] ) {
			return new WP_Error( 'sw_date', __( 'Please choose a date.', 'slotdesk' ), array( 'status' => 400 ) );
		}
		$slots = Slotdesk_Availability::slots( $svc, $date, (int) $r['staff'], max( 1, (int) $r['quantity'] ), array( 'ignore' => self::own( $r, $svc ) ) );
		$res   = rest_ensure_response(
			array(
				'date'  => $date,
				'slots' => array_map(
					fn( $s ) => array(
						'time'  => $s['time'],
						'staff' => $s['staff'],
						'left'  => $s['left'],
					),
					$slots
				),
			)
		);
		$res->header( 'Cache-Control', 'no-store' );
		return $res;
	}

	/**
	 * POST /bookings.
	 *
	 * @param WP_REST_Request $r Request.
	 * @return WP_REST_Response|WP_Error
	 */
	public static function book( $r ) {
		if ( '' !== (string) $r['website'] ) {
			return new WP_Error( 'sw_spam', __( 'Your booking could not be sent.', 'slotdesk' ), array( 'status' => 400 ) );
		}
		$slow = self::throttle( 'book' );
		if ( is_wp_error( $slow ) ) {
			return $slow;
		}

		$params = $r->get_params();
		unset( $params['status'], $params['internalNote'], $params['customerId'] );
		$row = Slotdesk_Bookings::create( $params );
		if ( is_wp_error( $row ) ) {
			return $row;
		}
		$pay_url = null;
		if ( 'woocommerce' === $row['payment_method'] && 'unpaid' === $row['payment_status'] ) {
			$pay_url = Slotdesk_Payments::start( $row );
			if ( is_wp_error( $pay_url ) ) {
				Slotdesk_Bookings::set_status( (int) $row['id'], 'cancelled', 'payment_failed' );
				return $pay_url;
			}
		}
		$out = apply_filters(
			'slotdesk_booking_response',
			array(
				'booking' => Slotdesk_Bookings::format( $row, false ),
				'token'   => $row['token'],
				'url'     => Slotdesk_Frontend::booking_url( $row ),
				'payUrl'  => $pay_url,
			),
			$row
		);
		return new WP_REST_Response( $out, 201 );
	}

	/**
	 * GET /bookings/view?ref=&key=.
	 *
	 * @param WP_REST_Request $r Request.
	 * @return WP_REST_Response|WP_Error
	 */
	public static function view( $r ) {
		$row = Slotdesk_Bookings::by_token( (string) $r['ref'], (string) $r['key'] );
		if ( ! $row ) {
			return new WP_Error( 'sw_not_found', __( 'We could not find this booking. Please use the link from your email.', 'slotdesk' ), array( 'status' => 404 ) );
		}
		$out               = Slotdesk_Bookings::format( $row, false ) + Slotdesk_Account::rules( $row );
		$out['canPay']     = ! is_wp_error( Slotdesk_Payments::pay_url( $row ) );
		$out['accountUrl'] = Slotdesk_Frontend::account_page_url();
		return rest_ensure_response( apply_filters( 'slotdesk_booking_view', $out, $row ) );
	}

	/**
	 * POST /bookings/pay?ref=&key=: back to the payment page.
	 *
	 * @param WP_REST_Request $r Request.
	 * @return WP_REST_Response|WP_Error
	 */
	public static function pay( $r ) {
		$row = Slotdesk_Bookings::by_token( (string) $r['ref'], (string) $r['key'] );
		if ( ! $row ) {
			return new WP_Error( 'sw_not_found', __( 'We could not find this booking.', 'slotdesk' ), array( 'status' => 404 ) );
		}
		$url = Slotdesk_Payments::pay_url( $row );
		return is_wp_error( $url ) ? $url : rest_ensure_response( array( 'payUrl' => $url ) );
	}

	/**
	 * POST /quote: the price breakdown for a choice, before booking.
	 * An invalid coupon does not fail the quote; it comes back as couponError.
	 *
	 * @param WP_REST_Request $r Request.
	 * @return WP_REST_Response|WP_Error
	 */
	public static function quote( $r ) {
		$svc = self::service( $r['serviceId'] );
		if ( is_wp_error( $svc ) ) {
			return $svc;
		}
		$plan = Slotdesk_Bookings::resolve( $svc, $r->get_params() );
		if ( is_wp_error( $plan ) ) {
			return $plan;
		}
		return rest_ensure_response( Slotdesk_Pricing::quote( $svc, $plan, Slotdesk_Bookings::extras_input( $r['extras'] ?? array() ), (string) $r['coupon'] ) );
	}

	/**
	 * Booking from ref + key, or 404.
	 *
	 * @param WP_REST_Request $r Request.
	 * @return array|WP_Error
	 */
	private static function own_booking( $r ) {
		$row = Slotdesk_Bookings::by_token( (string) $r['ref'], (string) $r['key'] );
		return $row ? $row : new WP_Error( 'sw_not_found', __( 'We could not find this booking. Please use the link from your email.', 'slotdesk' ), array( 'status' => 404 ) );
	}

	/**
	 * The booking as the customer sees it after a change.
	 *
	 * @param array $row Row.
	 * @return WP_REST_Response
	 */
	private static function customer_view( array $row ) {
		$out               = Slotdesk_Bookings::format( $row, false ) + Slotdesk_Account::rules( $row );
		$out['canPay']     = ! is_wp_error( Slotdesk_Payments::pay_url( $row ) );
		$out['accountUrl'] = Slotdesk_Frontend::account_page_url();
		return rest_ensure_response( $out );
	}

	/**
	 * POST /bookings/cancel { ref, key, reason }.
	 *
	 * @param WP_REST_Request $r Request.
	 * @return WP_REST_Response|WP_Error
	 */
	public static function cancel( $r ) {
		$row = self::own_booking( $r );
		if ( is_wp_error( $row ) ) {
			return $row;
		}
		$new = Slotdesk_Account::cancel( $row, (string) $r['reason'] );
		return is_wp_error( $new ) ? $new : self::customer_view( $new );
	}

	/**
	 * POST /bookings/reschedule { ref, key, date, time, staffId | sessionId | from, to }.
	 *
	 * @param WP_REST_Request $r Request.
	 * @return WP_REST_Response|WP_Error
	 */
	public static function reschedule( $r ) {
		$row = self::own_booking( $r );
		if ( is_wp_error( $row ) ) {
			return $row;
		}
		$new = Slotdesk_Account::reschedule( $row, $r->get_params() );
		return is_wp_error( $new ) ? $new : self::customer_view( $new );
	}

	/**
	 * GET /account?customer=&key=: the customer's bookings and waiting lists.
	 * Also works for a logged-in WordPress user with bookings.
	 *
	 * @param WP_REST_Request $r Request.
	 * @return WP_REST_Response|WP_Error
	 */
	public static function account( $r ) {
		$ids = Slotdesk_Account::authorise( (int) $r['customer'], (string) $r['key'] );
		if ( ! $ids ) {
			return new WP_Error( 'sw_signin', __( 'This link has expired. Enter your email and we will send you a new one.', 'slotdesk' ), array( 'status' => 401 ) );
		}
		$res = rest_ensure_response( Slotdesk_Account::overview( $ids ) );
		$res->header( 'Cache-Control', 'no-store' );
		return $res;
	}

	/**
	 * POST /account/link { email }: emails the "My bookings" link.
	 *
	 * @param WP_REST_Request $r Request.
	 * @return WP_REST_Response|WP_Error
	 */
	public static function account_link( $r ) {
		$slow = self::throttle( 'link', 5 );
		if ( is_wp_error( $slow ) ) {
			return $slow;
		}
		$ok = Slotdesk_Account::send_link( (string) $r['email'] );
		return is_wp_error( $ok ) ? $ok : rest_ensure_response( array( 'sent' => true ) );
	}

	/**
	 * POST /waitlist: join the waiting list for a full date.
	 *
	 * @param WP_REST_Request $r Request.
	 * @return WP_REST_Response|WP_Error
	 */
	public static function waitlist_join( $r ) {
		if ( '' !== (string) $r['website'] ) {
			return new WP_Error( 'sw_spam', __( 'Your request could not be sent.', 'slotdesk' ), array( 'status' => 400 ) );
		}
		$slow = self::throttle( 'waitlist' );
		if ( is_wp_error( $slow ) ) {
			return $slow;
		}
		$entry = Slotdesk_Waitlist::join( $r->get_params() );
		return is_wp_error( $entry ) ? $entry : new WP_REST_Response( $entry, 201 );
	}

	/**
	 * POST /waitlist/leave { id, key }.
	 *
	 * @param WP_REST_Request $r Request.
	 * @return WP_REST_Response|WP_Error
	 */
	public static function waitlist_leave( $r ) {
		$row = Slotdesk_DB::find( 'waitlist', (int) $r['id'] );
		if ( ! $row || ! is_string( $r['key'] ) || ! hash_equals( $row['token'], (string) $r['key'] ) ) {
			return new WP_Error( 'sw_not_found', __( 'We could not find this waiting list entry.', 'slotdesk' ), array( 'status' => 404 ) );
		}
		$out = Slotdesk_Waitlist::remove( (int) $row['id'] );
		return is_wp_error( $out ) ? $out : rest_ensure_response( array( 'removed' => true ) );
	}
}
