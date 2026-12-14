<?php
/**
 * Editable email templates.
 *
 * A template is a subject and a plain-text body with {placeholders}. Blank
 * lines separate paragraphs; {details} and {contact} insert ready-made
 * blocks. Only the changes the owner made are stored, so improved default
 * wording reaches everyone who kept the default.
 *
 * @package Slotdesk
 */

defined( 'ABSPATH' ) || exit;

/**
 * Templates.
 */
class Slotdesk_Templates {

	const OPTION = 'slotdesk_emails';

	/**
	 * Placeholders that insert HTML blocks rather than text.
	 */
	const BLOCKS = array( 'details', 'contact' );

	/**
	 * Every template with its default wording.
	 *
	 * @return array key => [ group, audience, label, description, subject, body, button ]
	 */
	public static function defaults() {
		$hi = __( 'Hi {first_name},', 'slotdesk' );
		return array(
			'booking_received'     => array(
				'group'       => 'booking',
				'audience'    => 'customer',
				'label'       => __( 'Request received', 'slotdesk' ),
				'description' => __( 'To the customer when a booking waits for your approval.', 'slotdesk' ),
				'subject'     => __( 'We received your booking request', 'slotdesk' ),
				'body'        => $hi . "\n\n" . __( 'Thank you! We received your request and will confirm it shortly.', 'slotdesk' ) . "\n\n{payment_line}\n\n{details}",
				'button'      => __( 'View your booking', 'slotdesk' ),
			),
			'booking_confirmed'    => array(
				'group'       => 'booking',
				'audience'    => 'customer',
				'label'       => __( 'Booking confirmed', 'slotdesk' ),
				'description' => __( 'To the customer when a booking is confirmed, straight away or after approval or payment.', 'slotdesk' ),
				'subject'     => __( 'Your booking is confirmed', 'slotdesk' ),
				'body'        => $hi . "\n\n" . __( 'Good news: your booking is confirmed.', 'slotdesk' ) . "\n\n{payment_line}\n\n{details}\n\n{manage_line}",
				'button'      => __( 'View your booking', 'slotdesk' ),
			),
			'booking_changed'      => array(
				'group'       => 'booking',
				'audience'    => 'customer',
				'label'       => __( 'Booking changed by you', 'slotdesk' ),
				'description' => __( 'To the customer when you move their booking.', 'slotdesk' ),
				'subject'     => __( 'Your booking was changed', 'slotdesk' ),
				'body'        => $hi . "\n\n" . __( 'Your booking has been changed. Here are the new details:', 'slotdesk' ) . "\n\n{details}",
				'button'      => __( 'View your booking', 'slotdesk' ),
			),
			'booking_cancelled'    => array(
				'group'       => 'booking',
				'audience'    => 'customer',
				'label'       => __( 'Booking cancelled by you', 'slotdesk' ),
				'description' => __( 'To the customer when you cancel their booking.', 'slotdesk' ),
				'subject'     => __( 'Your booking was cancelled', 'slotdesk' ),
				'body'        => $hi . "\n\n" . __( 'Your booking has been cancelled. Get in touch if you would like to book another time.', 'slotdesk' ) . "\n\n{details}",
				'button'      => __( 'Book another time', 'slotdesk' ),
			),
			'booking_rejected'     => array(
				'group'       => 'booking',
				'audience'    => 'customer',
				'label'       => __( 'Request declined', 'slotdesk' ),
				'description' => __( 'To the customer when you decline a booking request.', 'slotdesk' ),
				'subject'     => __( 'We cannot accept your booking', 'slotdesk' ),
				'body'        => $hi . "\n\n" . __( 'Unfortunately we cannot accept this booking. Please choose another time.', 'slotdesk' ) . "\n\n{details}",
				'button'      => __( 'Choose another time', 'slotdesk' ),
			),
			'customer_cancelled'   => array(
				'group'       => 'self',
				'audience'    => 'customer',
				'label'       => __( 'Customer cancelled', 'slotdesk' ),
				'description' => __( 'To the customer after they cancel online.', 'slotdesk' ),
				'subject'     => __( 'Your booking is cancelled', 'slotdesk' ),
				'body'        => $hi . "\n\n" . __( 'As you asked, we cancelled your booking {ref}.', 'slotdesk' ) . "\n\n{refund_line}\n\n{details}",
				'button'      => __( 'Book another time', 'slotdesk' ),
			),
			'customer_rescheduled' => array(
				'group'       => 'self',
				'audience'    => 'customer',
				'label'       => __( 'Customer moved a booking', 'slotdesk' ),
				'description' => __( 'To the customer after they move their booking online.', 'slotdesk' ),
				'subject'     => __( 'Your booking was moved', 'slotdesk' ),
				'body'        => $hi . "\n\n" . __( 'Your booking is now on {when}.', 'slotdesk' ) . "\n\n{details}",
				'button'      => __( 'View your booking', 'slotdesk' ),
			),
			'account_link'         => array(
				'group'       => 'self',
				'audience'    => 'customer',
				'label'       => __( 'Sign-in link', 'slotdesk' ),
				'description' => __( 'To a customer who asks to see their bookings.', 'slotdesk' ),
				'subject'     => __( 'Your bookings at {business_name}', 'slotdesk' ),
				'body'        => $hi . "\n\n" . __( 'Use the button below to see and manage your bookings. The link works for 90 days.', 'slotdesk' ) . "\n\n" . __( 'If you did not ask for this email, you can ignore it.', 'slotdesk' ),
				'button'      => __( 'Open my bookings', 'slotdesk' ),
			),
			'reminder'             => array(
				'group'       => 'reminders',
				'audience'    => 'customer',
				'label'       => __( 'Reminder', 'slotdesk' ),
				'description' => __( 'To the customer before a confirmed booking. Set when in Settings.', 'slotdesk' ),
				'subject'     => __( 'Reminder: {service} on {date}', 'slotdesk' ),
				'body'        => $hi . "\n\n" . __( 'This is a friendly reminder of your booking. We look forward to seeing you!', 'slotdesk' ) . "\n\n{details}\n\n{manage_line}",
				'button'      => __( 'View your booking', 'slotdesk' ),
			),
			'follow_up'            => array(
				'group'       => 'reminders',
				'audience'    => 'customer',
				'label'       => __( 'Thank-you after the visit', 'slotdesk' ),
				'description' => __( 'To the customer after the booking ends. Set when in Settings.', 'slotdesk' ),
				'subject'     => __( 'Thank you for visiting {business_name}', 'slotdesk' ),
				'body'        => $hi . "\n\n" . __( 'Thank you for choosing us. We hope you enjoyed your {service}.', 'slotdesk' ) . "\n\n{review_line}",
				'button'      => __( 'Book again', 'slotdesk' ),
			),
			'waitlist_joined'      => array(
				'group'       => 'waitlist',
				'audience'    => 'customer',
				'label'       => __( 'Added to the waiting list', 'slotdesk' ),
				'description' => __( 'To the customer when they join a waiting list.', 'slotdesk' ),
				'subject'     => __( 'You are on the waiting list', 'slotdesk' ),
				'body'        => $hi . "\n\n" . __( 'You are on the waiting list for {service} on {when}. We will email you as soon as a place opens up.', 'slotdesk' ),
				'button'      => __( 'See my waiting list', 'slotdesk' ),
			),
			'waitlist_open'        => array(
				'group'       => 'waitlist',
				'audience'    => 'customer',
				'label'       => __( 'A place opened up', 'slotdesk' ),
				'description' => __( 'To everyone waiting when a place becomes free. The first to book gets it.', 'slotdesk' ),
				'subject'     => __( 'A place opened up for {service}', 'slotdesk' ),
				'body'        => $hi . "\n\n" . __( 'Good news: a place opened up for {service} on {when}.', 'slotdesk' ) . "\n\n" . __( 'Places go to whoever books first, so book soon if you would still like to come.', 'slotdesk' ),
				'button'      => __( 'Book now', 'slotdesk' ),
			),
			'team_new'             => array(
				'group'       => 'team',
				'audience'    => 'team',
				'label'       => __( 'New booking', 'slotdesk' ),
				'description' => __( 'To you and the staff member for a new online booking.', 'slotdesk' ),
				'subject'     => __( '{new_label} – {ref}', 'slotdesk' ),
				'body'        => "{contact}\n\n{details}",
				'button'      => __( 'Open in Slotdesk', 'slotdesk' ),
			),
			'team_request'         => array(
				'group'       => 'team',
				'audience'    => 'team',
				'label'       => __( 'Booking to approve', 'slotdesk' ),
				'description' => __( 'To you and the staff member when a booking waits for approval.', 'slotdesk' ),
				'subject'     => __( '{new_label} request – please approve – {ref}', 'slotdesk' ),
				'body'        => "{contact}\n\n{details}",
				'button'      => __( 'Open in Slotdesk', 'slotdesk' ),
			),
			'team_cancelled'       => array(
				'group'       => 'team',
				'audience'    => 'team',
				'label'       => __( 'Cancelled by the customer', 'slotdesk' ),
				'description' => __( 'To you and the staff member when a customer cancels.', 'slotdesk' ),
				'subject'     => __( 'Booking cancelled by the customer – {ref}', 'slotdesk' ),
				'body'        => __( '{customer_name} cancelled booking {ref}.', 'slotdesk' ) . "\n\n{reason_line}\n\n{refund_line}\n\n{contact}\n\n{details}",
				'button'      => __( 'Open in Slotdesk', 'slotdesk' ),
			),
			'team_rescheduled'     => array(
				'group'       => 'team',
				'audience'    => 'team',
				'label'       => __( 'Moved by the customer', 'slotdesk' ),
				'description' => __( 'To you and the staff member when a customer moves a booking.', 'slotdesk' ),
				'subject'     => __( 'Booking moved by the customer – {ref}', 'slotdesk' ),
				'body'        => __( '{customer_name} moved booking {ref} from {old_when} to {when}.', 'slotdesk' ) . "\n\n{contact}\n\n{details}",
				'button'      => __( 'Open in Slotdesk', 'slotdesk' ),
			),
		);
	}

	/**
	 * What each placeholder means, for the editor.
	 *
	 * @return array name => description
	 */
	public static function placeholders() {
		return array(
			'first_name'     => __( 'Customer first name', 'slotdesk' ),
			'customer_name'  => __( 'Customer full name', 'slotdesk' ),
			'customer_email' => __( 'Customer email', 'slotdesk' ),
			'customer_phone' => __( 'Customer phone', 'slotdesk' ),
			'service'        => __( 'Service name', 'slotdesk' ),
			'date'           => __( 'Date', 'slotdesk' ),
			'time'           => __( 'Start time', 'slotdesk' ),
			'when'           => __( 'Date and time, or the dates of a stay', 'slotdesk' ),
			'old_when'       => __( 'When it was before a move', 'slotdesk' ),
			'staff'          => __( 'Staff member', 'slotdesk' ),
			'location'       => __( 'Location', 'slotdesk' ),
			'ref'            => __( 'Booking reference', 'slotdesk' ),
			'quantity'       => __( 'Guests, seats or units', 'slotdesk' ),
			'total'          => __( 'Total price', 'slotdesk' ),
			'paid'           => __( 'Amount paid', 'slotdesk' ),
			'due'            => __( 'Amount left to pay', 'slotdesk' ),
			'business_name'  => __( 'Your business name', 'slotdesk' ),
			'booking_link'   => __( 'Link to the booking', 'slotdesk' ),
			'account_link'   => __( 'Link to all the customer’s bookings', 'slotdesk' ),
			'payment_line'   => __( '"We received your payment of …" when something was paid', 'slotdesk' ),
			'manage_line'    => __( '"You can cancel or change it online until …" when allowed', 'slotdesk' ),
			'refund_line'    => __( 'A note about the refund when something was paid', 'slotdesk' ),
			'reason_line'    => __( 'The reason the customer gave, if any', 'slotdesk' ),
			'review_line'    => __( 'Your review link from Settings, if set', 'slotdesk' ),
			'new_label'      => __( '"New booking" or "New paid booking"', 'slotdesk' ),
			'details'        => __( 'Table with all the booking details', 'slotdesk' ),
			'contact'        => __( 'Customer contact details and answers (team emails)', 'slotdesk' ),
		);
	}

	/**
	 * All templates with the owner's changes.
	 *
	 * @return array key => [ ..., subject, body, enabled, custom ]
	 */
	public static function all() {
		$stored = get_option( self::OPTION, array() );
		$stored = is_array( $stored ) ? $stored : array();
		$out    = array();
		foreach ( self::defaults() as $key => $d ) {
			$s           = isset( $stored[ $key ] ) && is_array( $stored[ $key ] ) ? $stored[ $key ] : array();
			$out[ $key ] = array_merge(
				$d,
				array(
					'key'            => $key,
					'subject'        => isset( $s['subject'] ) && '' !== $s['subject'] ? $s['subject'] : $d['subject'],
					'body'           => isset( $s['body'] ) && '' !== $s['body'] ? $s['body'] : $d['body'],
					'enabled'        => ! isset( $s['enabled'] ) || (bool) $s['enabled'],
					'custom'         => ( isset( $s['subject'] ) && '' !== $s['subject'] ) || ( isset( $s['body'] ) && '' !== $s['body'] ),
					'defaultSubject' => $d['subject'],
					'defaultBody'    => $d['body'],
				)
			);
		}
		return $out;
	}

	/**
	 * One template.
	 *
	 * @param string $key Key.
	 * @return array|null
	 */
	public static function get( $key ) {
		$all = self::all();
		return $all[ $key ] ?? null;
	}

	/**
	 * Saves the owner's wording. Text equal to the default is not stored.
	 *
	 * @param string $key Key.
	 * @param array  $in  subject, body, enabled.
	 * @return array|WP_Error Template.
	 */
	public static function save( $key, array $in ) {
		$d = self::defaults()[ $key ] ?? null;
		if ( ! $d ) {
			return Slotdesk_Catalog::not_found();
		}
		$stored = get_option( self::OPTION, array() );
		$stored = is_array( $stored ) ? $stored : array();
		$cur    = $stored[ $key ] ?? array();
		if ( array_key_exists( 'subject', $in ) ) {
			$subject = sanitize_text_field( (string) $in['subject'] );
			if ( '' === $subject ) {
				return new WP_Error( 'sw_subject', __( 'Please enter a subject.', 'slotdesk' ), array( 'status' => 400, 'field' => 'subject' ) );
			}
			$cur['subject'] = $subject === $d['subject'] ? '' : mb_substr( $subject, 0, 190 );
		}
		if ( array_key_exists( 'body', $in ) ) {
			$body = trim( str_replace( "\r\n", "\n", sanitize_textarea_field( (string) $in['body'] ) ) );
			if ( '' === $body ) {
				return new WP_Error( 'sw_body', __( 'Please write the message.', 'slotdesk' ), array( 'status' => 400, 'field' => 'body' ) );
			}
			$cur['body'] = $body === $d['body'] ? '' : mb_substr( $body, 0, 5000 );
		}
		if ( array_key_exists( 'enabled', $in ) ) {
			$cur['enabled'] = (bool) $in['enabled'];
		}
		$stored[ $key ] = $cur;
		update_option( self::OPTION, $stored );
		return self::get( $key );
	}

	/**
	 * Back to the default wording (keeps on/off).
	 *
	 * @param string $key Key.
	 * @return array|WP_Error
	 */
	public static function reset( $key ) {
		if ( ! isset( self::defaults()[ $key ] ) ) {
			return Slotdesk_Catalog::not_found();
		}
		$stored = get_option( self::OPTION, array() );
		$stored = is_array( $stored ) ? $stored : array();
		$keep   = isset( $stored[ $key ]['enabled'] ) ? array( 'enabled' => $stored[ $key ]['enabled'] ) : array();
		$stored[ $key ] = $keep;
		update_option( self::OPTION, $stored );
		return self::get( $key );
	}

	/**
	 * Fills a subject and body.
	 *
	 * @param string $subject Subject with placeholders.
	 * @param string $body    Body with placeholders.
	 * @param array  $vars    name => text (HTML for the block placeholders).
	 * @return array [ subject, html ]
	 */
	public static function render( $subject, $body, array $vars ) {
		$text = function ( $s ) use ( $vars ) {
			return preg_replace_callback(
				'/\{([a-z_]+)\}/',
				function ( $m ) use ( $vars ) {
					if ( in_array( $m[1], self::BLOCKS, true ) ) {
						return '';
					}
					return array_key_exists( $m[1], $vars ) ? (string) $vars[ $m[1] ] : ( isset( self::placeholders()[ $m[1] ] ) ? '' : $m[0] );
				},
				$s
			);
		};
		$subject = trim( preg_replace( '/\s+/', ' ', $text( $subject ) ) );
		$html    = '';
		foreach ( preg_split( "/\n\s*\n/", trim( str_replace( "\r\n", "\n", $body ) ) ) as $para ) {
			$para = trim( $para );
			if ( preg_match( '/^\{(' . implode( '|', self::BLOCKS ) . ')\}$/', $para, $m ) ) {
				$html .= (string) ( $vars[ $m[1] ] ?? '' );
				continue;
			}
			$filled = trim( $text( $para ) );
			if ( '' === $filled ) {
				continue;
			}
			$html .= '<p>' . preg_replace( '~https?://[^\s<]+~', '<a href="$0">$0</a>', nl2br( esc_html( $filled ) ) ) . '</p>';
		}
		return array( $subject, $html );
	}
}
