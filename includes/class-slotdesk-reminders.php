<?php
/**
 * Reminders before a booking and a thank-you after it, sent by the
 * five-minute background job. Each one goes out once per booking.
 *
 * @package Slotdesk
 */

defined( 'ABSPATH' ) || exit;

/**
 * Reminders.
 */
class Slotdesk_Reminders {

	/**
	 * The background job.
	 *
	 * @return int Emails handled.
	 */
	public static function run() {
		$s     = Slotdesk_Settings::all();
		$count = 0;
		foreach ( array_unique( array_filter( array( $s['reminderHours'], $s['reminder2Hours'] ) ) ) as $hours ) {
			$count += self::reminders( (int) $hours );
		}
		if ( $s['followUpHours'] ) {
			$count += self::follow_ups( (int) $s['followUpHours'] );
		}
		Slotdesk_Waitlist::sweep();
		Slotdesk_Google::refresh_busy();
		return $count;
	}

	/**
	 * Reminders for confirmed bookings starting within the next $hours.
	 * Bookings made inside that window already got their confirmation.
	 *
	 * @param int $hours Hours before the start.
	 * @return int
	 */
	private static function reminders( $hours ) {
		$kind = 'reminder:' . $hours;
		$rows = Slotdesk_DB::rows(
			"SELECT * FROM {bookings} WHERE status = 'approved' AND start_at > %s AND start_at <= %s ORDER BY start_at ASC LIMIT 500",
			array( Slotdesk_DB::now(), Slotdesk_DB::now( '+' . $hours . ' hours' ) )
		);
		$n = 0;
		foreach ( $rows as $row ) {
			$due = ( new DateTimeImmutable( $row['start_at'] ) )->modify( '-' . $hours . ' hours' )->format( 'Y-m-d H:i:s' );
			if ( $row['created_at'] > $due || Slotdesk_Notify::logged( (int) $row['id'], $kind ) ) {
				continue;
			}
			if ( Slotdesk_Notify::booking( 'reminder', $row, array(), $kind ) ) {
				++$n;
			}
		}
		return $n;
	}

	/**
	 * Thank-you emails $hours after a booking ended (up to three days late,
	 * so turning the feature on does not email everyone from the past).
	 *
	 * @param int $hours Hours after the end.
	 * @return int
	 */
	private static function follow_ups( $hours ) {
		$rows = Slotdesk_DB::rows(
			"SELECT * FROM {bookings} WHERE status = 'approved' AND end_at <= %s AND end_at > %s ORDER BY end_at ASC LIMIT 500",
			array( Slotdesk_DB::now( '-' . $hours . ' hours' ), Slotdesk_DB::now( '-' . ( $hours + 72 ) . ' hours' ) )
		);
		$n = 0;
		foreach ( $rows as $row ) {
			if ( Slotdesk_Notify::logged( (int) $row['id'], 'follow_up' ) ) {
				continue;
			}
			if ( Slotdesk_Notify::booking( 'follow_up', $row ) ) {
				++$n;
			}
		}
		return $n;
	}
}
