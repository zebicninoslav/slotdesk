import { __, sprintf, _n } from '@wordpress/i18n';
import { useResource, go } from '../shared/hooks';
import { put, errorMessage } from '../shared/api';
import { money, time, formatDate, longDate } from '../shared/format';
import { Button, Spinner, ErrorBox } from '../shared/ui';
import { PageHead, StatusBadge, Avatar } from './common';

function Row( { b, ctx, actions } ) {
	return (
		<li className="sw-brow">
			<button type="button" className="sw-brow__main" onClick={ () => ctx.openBooking( b.id ) }>
				<span className="sw-brow__time">
					{ b.type === 'rental' ? formatDate( b.date, { day: 'numeric', month: 'short' } ) : time( b.start ) }
				</span>
				<span className="sw-dot" style={ { background: b.service.color } } />
				<span className="sw-brow__text">
					<strong>{ b.customer ? b.customer.name : '—' }</strong>
					<span className="sw-muted">
						{ b.service.name }
						{ b.staff && ` · ${ b.staff.name }` }
						{ b.quantity > 1 && ` · × ${ b.quantity }` }
					</span>
				</span>
			</button>
			{ actions || <StatusBadge status={ b.status } /> }
		</li>
	);
}

export default function Dashboard( { ctx } ) {
	const { data, error, reload } = useResource( '/admin/overview' );
	ctx.onBookingsChanged.current = () => reload( true );
	if ( error ) {
		return <ErrorBox message={ error } onRetry={ () => reload() } />;
	}
	if ( ! data ) {
		return <Spinner />;
	}
	const decide = ( b, status ) =>
		put( '/admin/bookings/' + b.id, { status } )
			.then( () => {
				ctx.toast( status === 'approved' ? __( 'Approved. The customer was told.', 'slotdesk' ) : __( 'Rejected.', 'slotdesk' ) );
				reload( true );
			} )
			.catch( ( e ) => ctx.toast( errorMessage( e ), true ) );
	const setup = ! data.counts.services;

	return (
		<div className="sw-stack">
			<PageHead title={ longDate( data.today ) } subtitle={ __( 'Your bookings at a glance.', 'slotdesk' ) }>
				<Button onClick={ () => ctx.newBooking() }>+ { __( 'New booking', 'slotdesk' ) }</Button>
			</PageHead>

			{ setup && (
				<section className="sw-card sw-welcome">
					<h3>{ __( 'Welcome to Slotdesk', 'slotdesk' ) }</h3>
					<p className="sw-muted">{ __( 'Three steps and you are taking bookings:', 'slotdesk' ) }</p>
					<ol>
						<li>
							<a href="#/settings/hours">{ __( 'Set your business hours', 'slotdesk' ) }</a>
						</li>
						<li>
							<a href="#/staff">{ __( 'Add staff (optional)', 'slotdesk' ) }</a>
						</li>
						<li>
							<a href="#/services">{ __( 'Add your first service', 'slotdesk' ) }</a>
						</li>
					</ol>
				</section>
			) }

			<div className="sw-stats">
				<a className="sw-stat" href={ '#/calendar/day/' + data.today }>
					<span className="sw-stat__value">{ data.todayList.length }</span>
					<span className="sw-stat__label">{ __( 'Bookings today', 'slotdesk' ) }</span>
				</a>
				<a className={ `sw-stat ${ data.stats.pending ? 'sw-stat--warn' : '' }` } href="#/bookings?status=pending">
					<span className="sw-stat__value">{ data.stats.pending }</span>
					<span className="sw-stat__label">{ __( 'Waiting for approval', 'slotdesk' ) }</span>
				</a>
				<div className="sw-stat">
					<span className="sw-stat__value">{ data.stats.bookings }</span>
					<span className="sw-stat__label">{ sprintf( __( 'Approved this month · %d people', 'slotdesk' ), data.stats.people ) }</span>
				</div>
				<div className="sw-stat">
					<span className="sw-stat__value">{ money( data.stats.revenue, data.stats.currency ) }</span>
					<span className="sw-stat__label">{ __( 'Booked revenue this month', 'slotdesk' ) }</span>
				</div>
			</div>

			<div className="sw-two-col">
				<section className="sw-card">
					<div className="sw-card__head">
						<h3 className="sw-card__title">{ __( 'Today', 'slotdesk' ) }</h3>
						<a href={ '#/calendar/day/' + data.today }>{ __( 'Open day', 'slotdesk' ) } →</a>
					</div>
					{ data.todayList.length ? (
						<ul className="sw-blist">
							{ data.todayList.map( ( b ) => (
								<Row key={ b.id } b={ b } ctx={ ctx } />
							) ) }
						</ul>
					) : (
						<p className="sw-empty">{ __( 'Nothing booked for today.', 'slotdesk' ) }</p>
					) }
				</section>
				<div className="sw-stack">
					{ data.pending.length > 0 && (
						<section className="sw-card sw-card--attention">
							<div className="sw-card__head">
								<h3 className="sw-card__title">{ __( 'Waiting for approval', 'slotdesk' ) }</h3>
							</div>
							<ul className="sw-blist">
								{ data.pending.map( ( b ) => (
									<Row
										key={ b.id }
										b={ b }
										ctx={ ctx }
										actions={
											<span className="sw-row-actions">
												<Button className="sw-button--small" onClick={ () => decide( b, 'approved' ) }>
													{ __( 'Approve', 'slotdesk' ) }
												</Button>
												<Button variant="secondary" className="sw-button--small" onClick={ () => decide( b, 'rejected' ) }>
													{ __( 'Reject', 'slotdesk' ) }
												</Button>
											</span>
										}
									/>
								) ) }
							</ul>
						</section>
					) }
					<section className="sw-card">
						<div className="sw-card__head">
							<h3 className="sw-card__title">{ __( 'Next 7 days', 'slotdesk' ) }</h3>
							<a href="#/bookings">{ __( 'All bookings', 'slotdesk' ) } →</a>
						</div>
						{ data.upcoming.length ? (
							<ul className="sw-blist">
								{ data.upcoming.map( ( b ) => (
									<Row key={ b.id } b={ { ...b, start: b.type === 'rental' ? b.start : b.start } } ctx={ ctx } actions={ <span className="sw-muted">{ formatDate( b.date, { weekday: 'short', day: 'numeric' } ) }</span> } />
								) ) }
							</ul>
						) : (
							<p className="sw-empty">{ __( 'No bookings in the next week yet.', 'slotdesk' ) }</p>
						) }
					</section>
				</div>
			</div>
		</div>
	);
}
