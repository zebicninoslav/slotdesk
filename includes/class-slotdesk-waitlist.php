<?php
/**
 * Waiting lists for full dates: event sessions, appointment days and
 * rental dates. When a place frees up, everyone waiting for it gets an
 * email at once and the first to book gets it.
 *
 * @package Slotdesk
 */

defined( 'ABSPATH' ) || exit;

/**
 * Waitlist.
 */
class Slotdesk_Waitlist {

	const OPEN = array( 'waiting', 'notified' );

	/**
	 * Hooks: places that free up are offered straight away.
	 */
	public static function init() {
		add_action( 'slotdesk_booking_status', array( __CLASS__, 'on_status' ), 20, 3 );
		add_action( 'slotdesk_booking_moved', array( __CLASS__, 'on_moved' ), 20, 2 );
		add_action( 'slotdesk_booking_rescheduled', array( __CLASS__, 'on_moved' ), 20, 2 );
		add_action( 'slotdesk_booking_created', array( __CLASS__, 'on_created' ), 20 );
	}

	/**
	 * Adds someone to a waiting list.
	 *
	 * @param array $in serviceId, sessionId | date (+ staffId) | from + to, quantity, name, email, phone.
	 * @return array|WP_Error Entry (public).
	 */
	public static function join( array $in ) {
		if ( ! Slotdesk_Settings::get( 'waitlist' ) ) {
			return new WP_Error( 'sw_waitlist_off', __( 'The waiting list is not open.', 'slotdesk' ), array( 'status' => 400 ) );
		}
		$svc = Slotdesk_Catalog::service( (int) ( $in['serviceId'] ?? 0 ), true );
		if ( ! $svc ) {
			return new WP_Error( 'sw_service', __( 'Please choose a service.', 'slotdesk' ), array( 'status' => 400 ) );
		}
		$customer = Slotdesk_Bookings::customer_input( $in, false );
		if ( is_wp_error( $customer ) ) {
			return $customer;
		}
		$entry = self::target( $svc, $in );
		if ( is_wp_error( $entry ) ) {
			return $entry;
		}
		if ( self::available( $svc, $entry ) ) {
			return new WP_Error( 'sw_available', __( 'Good news: there is a free place, so you can book it now.', 'slotdesk' ), array( 'status' => 409 ) );
		}
		$cid  = Slotdesk_Bookings::save_customer( $customer );
		$same = Slotdesk_DB::rows(
			"SELECT * FROM {waitlist} WHERE customer_id = %d AND service_id = %d AND session_id = %d AND staff_id = %d AND date = %s AND COALESCE(end_date, '') = %s AND status IN ('waiting','notified')",
			array( $cid, $svc['id'], $entry['session_id'], $entry['staff_id'], $entry['date'], (string) $entry['end_date'] )
		);
		if ( $same ) {
			Slotdesk_DB::update( 'waitlist', $same[0]['id'], array( 'status' => 'waiting', 'quantity' => $entry['quantity'] ) );
			return self::format( Slotdesk_DB::find( 'waitlist', $same[0]['id'] ), false );
		}
		$id  = Slotdesk_DB::insert(
			'waitlist',
			$entry + array(
				'token'       => wp_generate_password( 32, false ),
				'service_id'  => $svc['id'],
				'customer_id' => $cid,
				'status'      => 'waiting',
				'created_at'  => Slotdesk_DB::now(),
			)
		);
		$row = Slotdesk_DB::find( 'waitlist', $id );
		self::email( 'waitlist_joined', $row, Slotdesk_Account::account_url( $cid ) );
		do_action( 'slotdesk_waitlist_joined', $row );
		return self::format( $row, false );
	}

	/**
	 * What the customer waits for, as columns.
	 *
	 * @param array $svc Service.
	 * @param array $in  Request.
	 * @return array|WP_Error
	 */
	private static function target( array $svc, array $in ) {
		$qty = max( 1, min( (int) ( $in['quantity'] ?? 1 ), 'rental' === $svc['type'] ? $svc['capacity'] : $svc['maxPerBooking'] ) );
		$out = array(
			'session_id' => 0,
			'staff_id'   => 0,
			'date'       => '',
			'end_date'   => null,
			'quantity'   => $qty,
		);
		$late = new WP_Error( 'sw_late', __( 'This date can no longer be booked online.', 'slotdesk' ), array( 'status' => 400 ) );
		if ( 'event' === $svc['type'] ) {
			$s = Slotdesk_DB::find( 'sessions', (int) ( $in['sessionId'] ?? 0 ) );
			if ( ! $s || (int) $s['service_id'] !== $svc['id'] || 'active' !== $s['status'] ) {
				return new WP_Error( 'sw_session', __( 'Please choose a date for this event.', 'slotdesk' ), array( 'status' => 400 ) );
			}
			if ( $s['start_at'] < Slotdesk_Availability::earliest( $svc ) ) {
				return $late;
			}
			$out['session_id'] = (int) $s['id'];
			$out['date']       = substr( $s['start_at'], 0, 10 );
			return $out;
		}
		if ( 'appointment' === $svc['type'] ) {
			$date = Slotdesk_DB::date( $in['date'] ?? '' );
			if ( ! $date ) {
				return new WP_Error( 'sw_date', __( 'Please choose a date.', 'slotdesk' ), array( 'status' => 400 ) );
			}
			if ( $date < Slotdesk_DB::today() || $date > Slotdesk_Availability::latest( $svc ) ) {
				return $late;
			}
			$staff           = (int) ( $in['staffId'] ?? 0 );
			$out['staff_id'] = in_array( $staff, Slotdesk_Availability::staff_for( $svc ), true ) ? $staff : 0;
			$out['date']     = $date;
			return $out;
		}
		$from  = Slotdesk_DB::date( $in['from'] ?? '' );
		$to    = Slotdesk_DB::date( $in['to'] ?? '' );
		$until = $to && 'day' === $svc['rental']['unit'] ? Slotdesk_DB::add_days( $to, 1 ) : $to;
		if ( ! $from || ! $until || $until <= $from ) {
			return new WP_Error( 'sw_dates', __( 'Please choose your dates.', 'slotdesk' ), array( 'status' => 400 ) );
		}
		// Only a full place is worth waiting for; other problems (too short, too late) are explained.
		$check = Slotdesk_Availability::check_stay( $svc, $from, $until, $qty );
		if ( is_wp_error( $check ) && ! in_array( $check->get_error_code(), array( 'sw_full', 'sw_closed' ), true ) ) {
			return $check;
		}
		$out['date']     = $from;
		$out['end_date'] = $until;
		return $out;
	}

	/**
	 * Whether what an entry waits for can be booked now.
	 *
	 * @param array $svc   Service.
	 * @param array $entry Entry columns.
	 * @return bool
	 */
	public static function available( array $svc, array $entry ) {
		$qty = (int) $entry['quantity'];
		if ( 'event' === $svc['type'] ) {
			$s = Slotdesk_Availability::session_left( $svc, (int) $entry['session_id'] );
			return ! is_wp_error( $s ) && $s['left'] >= $qty;
		}
		if ( 'appointment' === $svc['type'] ) {
			return (bool) Slotdesk_Availability::slots( $svc, $entry['date'], (int) $entry['staff_id'], $qty );
		}
		return true === Slotdesk_Availability::check_stay( $svc, $entry['date'], $entry['end_date'], $qty );
	}

	/**
	 * Offers free places to everyone waiting for them.
	 *
	 * @param string $from Only entries from this date (default today).
	 * @param string $to   Only entries until this date.
	 * @return int Emails sent.
	 */
	public static function check( $from = '', $to = '' ) {
		$from = $from ? $from : Slotdesk_DB::today();
		$sql  = "SELECT * FROM {waitlist} WHERE status = 'waiting' AND date >= %s AND ( date >= %s OR end_date > %s )";
		$args = array( Slotdesk_DB::today(), $from, $from );
		if ( $to ) {
			$sql   .= ' AND date <= %s';
			$args[] = $to;
		}
		$sent     = 0;
		$services = array();
		foreach ( Slotdesk_DB::rows( $sql . ' ORDER BY id ASC LIMIT 300', $args ) as $row ) {
			$sid = (int) $row['service_id'];
			if ( ! array_key_exists( $sid, $services ) ) {
				$services[ $sid ] = Slotdesk_Catalog::service( $sid, true );
			}
			if ( $services[ $sid ] && self::available( $services[ $sid ], $row ) ) {
				self::notify( $row );
				++$sent;
			}
		}
		return $sent;
	}

	/**
	 * Tells one person a place is free.
	 *
	 * @param array $row Entry row.
	 * @return array Entry row.
	 */
	public static function notify( array $row ) {
		Slotdesk_DB::update(
			'waitlist',
			$row['id'],
			array(
				'status'      => 'notified',
				'notified_at' => Slotdesk_DB::now(),
			)
		);
		self::email( 'waitlist_open', $row, self::book_url( $row ) );
		return Slotdesk_DB::find( 'waitlist', $row['id'] );
	}

	/**
	 * The booking page with the service and date chosen.
	 *
	 * @param array $row Entry row.
	 * @return string
	 */
	public static function book_url( array $row ) {
		$args = array_filter(
			array(
				'service'  => (int) $row['service_id'],
				'session'  => (int) $row['session_id'],
				'staff'    => (int) $row['staff_id'],
				'quantity' => (int) $row['quantity'] > 1 ? (int) $row['quantity'] : 0,
			)
		);
		if ( $row['end_date'] ) {
			$svc          = Slotdesk_Catalog::service( (int) $row['service_id'] );
			$args['from'] = $row['date'];
			$args['to']   = $svc && 'day' === $svc['rental']['unit'] ? Slotdesk_DB::add_days( $row['end_date'], -1 ) : $row['end_date'];
		} else {
			$args['date'] = $row['date'];
		}
		return add_query_arg( $args, Slotdesk_Frontend::page_url() );
	}

	/**
	 * Waiting-list email.
	 *
	 * @param string $key  Template.
	 * @param array  $row  Entry row.
	 * @param string $link Button URL.
	 */
	private static function email( $key, array $row, $link ) {
		$c = Slotdesk_DB::find( 'customers', (int) $row['customer_id'] );
		if ( ! $c || ! is_email( $c['email'] ) ) {
			return;
		}
		$e    = self::format( $row, true );
		$vars = array(
			'first_name'     => (string) strtok( $c['name'], ' ' ),
			'customer_name'  => $c['name'],
			'customer_email' => $c['email'],
			'customer_phone' => $c['phone'],
			'service'        => $e['service']['name'],
			'date'           => date_i18n( get_option( 'date_format' ), strtotime( $row['date'] ) ),
			'when'           => $e['when'],
			'staff'          => $e['staff'] ? $e['staff']['name'] : '',
			'quantity'       => (string) $row['quantity'],
			'business_name'  => Slotdesk_Notify::business_name(),
			'_customer_id'   => (int) $c['id'],
		);
		Slotdesk_Notify::send_template( Slotdesk_Templates::get( $key ), array( $c['email'] ), $vars, $link, 0, $key . ':' . $row['id'] );
	}

	/**
	 * Leaving a list (the customer, by key, or staff).
	 *
	 * @param int $id Entry.
	 * @return array|WP_Error
	 */
	public static function remove( $id ) {
		$row = Slotdesk_DB::find( 'waitlist', (int) $id );
		if ( ! $row ) {
			return Slotdesk_Catalog::not_found();
		}
		Slotdesk_DB::update( 'waitlist', $id, array( 'status' => 'removed' ) );
		return self::format( Slotdesk_DB::find( 'waitlist', $id ) );
	}

	/**
	 * Old entries close; places that freed up for any reason (time off
	 * removed, more seats) are offered. Runs with the reminders.
	 */
	public static function sweep() {
		Slotdesk_DB::exec( "UPDATE {waitlist} SET status = 'expired' WHERE status IN ('waiting','notified') AND date < %s", array( Slotdesk_DB::today() ) );
		self::check();
	}

	// ------------------------------------------------------------------
	// Hooks
	// ------------------------------------------------------------------

	/**
	 * A cancelled or declined booking frees its place.
	 *
	 * @param array  $row Row.
	 * @param string $old Old status.
	 */
	public static function on_status( $row, $old ) {
		if ( in_array( $old, Slotdesk_Bookings::ACTIVE, true ) && ! in_array( $row['status'], Slotdesk_Bookings::ACTIVE, true ) ) {
			self::check( substr( $row['start_at'], 0, 10 ), substr( $row['end_at'], 0, 10 ) );
		}
	}

	/**
	 * A moved booking frees its old place.
	 *
	 * @param array $row New row.
	 * @param array $old Old row.
	 */
	public static function on_moved( $row, $old = null ) {
		if ( is_array( $old ) && in_array( $row['status'], Slotdesk_Bookings::ACTIVE, true ) ) {
			self::check( substr( $old['start_at'], 0, 10 ), substr( $old['end_at'], 0, 10 ) );
		}
	}

	/**
	 * Someone on the list booked: their entry is done.
	 *
	 * @param array $row Booking row.
	 */
	public static function on_created( $row ) {
		Slotdesk_DB::exec(
			"UPDATE {waitlist} SET status = 'booked' WHERE customer_id = %d AND service_id = %d AND date = %s AND status IN ('waiting','notified')",
			array( (int) $row['customer_id'], (int) $row['service_id'], substr( $row['start_at'], 0, 10 ) )
		);
	}

	// ------------------------------------------------------------------
	// Reading
	// ------------------------------------------------------------------

	/**
	 * Entries for the admin.
	 *
	 * @param array $q status (open | all | one status), service.
	 * @return array
	 */
	public static function query( array $q = array() ) {
		$where  = array( '1=1' );
		$args   = array();
		$status = (string) ( $q['status'] ?? 'open' );
		if ( 'open' === $status ) {
			$where[] = "status IN ('waiting','notified')";
		} elseif ( in_array( $status, array( 'waiting', 'notified', 'booked', 'expired', 'removed' ), true ) ) {
			$where[] = 'status = %s';
			$args[]  = $status;
		}
		if ( ! empty( $q['service'] ) ) {
			$where[] = 'service_id = %d';
			$args[]  = (int) $q['service'];
		}
		$args[] = 300;
		$rows   = Slotdesk_DB::rows( 'SELECT * FROM {waitlist} WHERE ' . implode( ' AND ', $where ) . ' ORDER BY date ASC, id ASC LIMIT %d', $args );
		return array_map( fn( $r ) => self::format( $r ), $rows );
	}

	/**
	 * Open entries of these customers.
	 *
	 * @param array $ids Customer IDs.
	 * @return array
	 */
	public static function for_customers( array $ids ) {
		$rows = Slotdesk_DB::rows( "SELECT * FROM {waitlist} WHERE status IN ('waiting','notified') AND customer_id IN (" . Slotdesk_DB::in( $ids ) . ') ORDER BY date ASC', $ids );
		return array_map( fn( $r ) => self::format( $r, false ), $rows );
	}

	/**
	 * One entry.
	 *
	 * @param array $r     Row.
	 * @param bool  $staff Include contact details.
	 * @return array
	 */
	public static function format( array $r, $staff = true ) {
		$svc     = Slotdesk_Catalog::service( (int) $r['service_id'] );
		$session = $r['session_id'] ? Slotdesk_DB::find( 'sessions', (int) $r['session_id'] ) : null;
		$person  = $r['staff_id'] ? Slotdesk_DB::find( 'staff', (int) $r['staff_id'] ) : null;
		$df      = get_option( 'date_format' );
		$when    = date_i18n( $df, strtotime( $r['date'] ) );
		if ( $session ) {
			$when .= ', ' . substr( $session['start_at'], 11, 5 ) . '–' . substr( $session['end_at'], 11, 5 );
		} elseif ( $r['end_date'] ) {
			$last = $svc && 'day' === $svc['rental']['unit'] ? Slotdesk_DB::add_days( $r['end_date'], -1 ) : $r['end_date'];
			/* translators: 1: start date, 2: end date */
			$when = sprintf( __( '%1$s – %2$s', 'slotdesk' ), $when, date_i18n( $df, strtotime( $last ) ) );
		}
		$out = array(
			'id'         => (int) $r['id'],
			'service'    => array(
				'id'    => (int) $r['service_id'],
				'name'  => $svc ? $svc['name'] : __( '(deleted service)', 'slotdesk' ),
				'color' => $svc ? $svc['color'] : '#94a3b8',
				'type'  => $svc ? $svc['type'] : '',
			),
			'staff'      => $person ? array( 'id' => (int) $person['id'], 'name' => $person['name'] ) : null,
			'sessionId'  => (int) $r['session_id'],
			'date'       => $r['date'],
			'endDate'    => $r['end_date'],
			'when'       => $when,
			'quantity'   => (int) $r['quantity'],
			'status'     => $r['status'],
			'notifiedAt' => $r['notified_at'],
			'createdAt'  => $r['created_at'],
			'bookUrl'    => self::book_url( $r ),
		);
		if ( $staff ) {
			$c               = Slotdesk_DB::find( 'customers', (int) $r['customer_id'] );
			$out['customer'] = $c ? array(
				'id'    => (int) $c['id'],
				'name'  => $c['name'],
				'email' => $c['email'],
				'phone' => $c['phone'],
			) : null;
		} else {
			$out['key'] = $r['token'];
		}
		return $out;
	}
}
