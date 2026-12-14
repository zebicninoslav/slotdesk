import { useState } from '@wordpress/element';
import { __, sprintf, _n } from '@wordpress/i18n';
import { useResource } from '../shared/hooks';
import { money, time, formatDate, addDays } from '../shared/format';
import { Button, Spinner, ErrorBox } from '../shared/ui';
import { PageHead, StatusBadge, Avatar, STATUS } from './common';
import { PayBadge } from './BookingForms';

/**
 * Bookings list: filters, search, paging. Rows open the booking drawer.
 */
export default function Bookings( { query, setQuery, ctx } ) {
	const [ search, setSearch ] = useState( query.search || '' );
	const q = {
		page: Number( query.page || 1 ),
		perPage: 25,
		order: query.order || ( query.when === 'past' ? 'desc' : 'asc' ),
		status: query.status || '',
		service: query.service || '',
		staff: query.staff || '',
		customer: query.customer || '',
		search: query.search || '',
		from: query.when === 'past' ? '' : query.when === 'all' ? '' : ctx.today,
		to: query.when === 'past' ? addDays( ctx.today, -1 ) : '',
	};
	const { data, error, loading, reload } = useResource( '/admin/bookings', q );
	ctx.onBookingsChanged.current = () => reload( true );
	const set = ( patch ) => setQuery( { ...query, page: 1, ...patch } );

	return (
		<div className="sw-stack">
			<PageHead title={ __( 'Bookings', 'slotdesk' ) }>
				<Button onClick={ () => ctx.newBooking() }>+ { __( 'New booking', 'slotdesk' ) }</Button>
			</PageHead>

			<div className="sw-filters">
				<div className="sw-segment" role="group" aria-label={ __( 'When', 'slotdesk' ) }>
					{ [
						[ '', __( 'Upcoming', 'slotdesk' ) ],
						[ 'past', __( 'Past', 'slotdesk' ) ],
						[ 'all', __( 'All', 'slotdesk' ) ],
					].map( ( [ k, l ] ) => (
						<button key={ k } type="button" aria-pressed={ ( query.when || '' ) === k } onClick={ () => set( { when: k } ) }>
							{ l }
						</button>
					) ) }
				</div>
				<select className="sw-input sw-input--auto" aria-label={ __( 'Status', 'slotdesk' ) } value={ q.status } onChange={ ( e ) => set( { status: e.target.value } ) }>
					<option value="">{ __( 'Any status', 'slotdesk' ) }</option>
					{ Object.keys( STATUS ).map( ( s ) => (
						<option key={ s } value={ s }>
							{ STATUS[ s ]() }
						</option>
					) ) }
				</select>
				<select className="sw-input sw-input--auto" aria-label={ __( 'Service', 'slotdesk' ) } value={ q.service } onChange={ ( e ) => set( { service: e.target.value } ) }>
					<option value="">{ __( 'All services', 'slotdesk' ) }</option>
					{ ctx.services.map( ( s ) => (
						<option key={ s.id } value={ s.id }>
							{ s.name }
						</option>
					) ) }
				</select>
				{ ctx.staff.length > 0 && (
					<select className="sw-input sw-input--auto" aria-label={ __( 'Staff', 'slotdesk' ) } value={ q.staff } onChange={ ( e ) => set( { staff: e.target.value } ) }>
						<option value="">{ __( 'All staff', 'slotdesk' ) }</option>
						{ ctx.staff.map( ( s ) => (
							<option key={ s.id } value={ s.id }>
								{ s.name }
							</option>
						) ) }
					</select>
				) }
				<form
					className="sw-search"
					role="search"
					onSubmit={ ( e ) => {
						e.preventDefault();
						set( { search } );
					} }
				>
					<input className="sw-input" type="search" placeholder={ __( 'Name, email, phone or reference', 'slotdesk' ) } aria-label={ __( 'Search bookings', 'slotdesk' ) } value={ search } onChange={ ( e ) => setSearch( e.target.value ) } />
				</form>
				{ q.customer && (
					<button type="button" className="sw-filter-chip" onClick={ () => set( { customer: '' } ) }>
						{ __( 'One customer', 'slotdesk' ) } ×
					</button>
				) }
			</div>

			{ error && <ErrorBox message={ error } onRetry={ () => reload() } /> }
			{ ! data && ! error && <Spinner /> }
			{ data && (
				<div className={ `sw-card sw-card--table ${ loading ? 'is-loading' : '' }` }>
					{ data.items.length ? (
						<table className="sw-table">
							<thead>
								<tr>
									<th>{ __( 'When', 'slotdesk' ) }</th>
									<th>{ __( 'Customer', 'slotdesk' ) }</th>
									<th>{ __( 'Service', 'slotdesk' ) }</th>
									<th>{ __( 'Staff', 'slotdesk' ) }</th>
									<th className="sw-num">{ __( 'Price', 'slotdesk' ) }</th>
									<th>{ __( 'Status', 'slotdesk' ) }</th>
								</tr>
							</thead>
							<tbody>
								{ data.items.map( ( b ) => (
									<tr key={ b.id } className="sw-row" tabIndex="0" onClick={ () => ctx.openBooking( b.id ) } onKeyDown={ ( e ) => e.key === 'Enter' && ctx.openBooking( b.id ) }>
										<td>
											<strong>{ formatDate( b.date, { weekday: 'short', day: 'numeric', month: 'short' } ) }</strong>
											<span className="sw-muted sw-sub">
												{ b.type === 'rental' ? `→ ${ formatDate( b.endDate, { day: 'numeric', month: 'short' } ) }` : `${ time( b.start ) }–${ time( b.end ) }` }
											</span>
										</td>
										<td>
											<strong>{ b.customer ? b.customer.name : '—' }</strong>
											<span className="sw-muted sw-sub">{ b.customer && ( b.customer.phone || b.customer.email ) }</span>
										</td>
										<td>
											<span className="sw-dot" style={ { background: b.service.color } } /> { b.service.name }
											{ b.quantity > 1 && <span className="sw-muted"> × { b.quantity }</span> }
										</td>
										<td>{ b.staff ? <span className="sw-inline"><Avatar person={ ctx.staff.find( ( p ) => p.id === b.staff.id ) || b.staff } size={ 22 } /> { b.staff.name }</span> : <span className="sw-muted">—</span> }</td>
										<td className="sw-num">
											{ money( b.price, b.currency ) }
											{ b.price > 0 && (
												<span className="sw-sub">
													<PayBadge b={ b } />
												</span>
											) }
										</td>
										<td>
											<StatusBadge status={ b.status } />
										</td>
									</tr>
								) ) }
							</tbody>
						</table>
					) : (
						<div className="sw-empty">
							<p>{ q.search || q.status || q.service || q.staff ? __( 'No bookings match these filters.', 'slotdesk' ) : __( 'No bookings yet.', 'slotdesk' ) }</p>
						</div>
					) }
				</div>
			) }
			{ data && data.pages > 1 && (
				<div className="sw-pager">
					<Button variant="secondary" disabled={ q.page <= 1 } onClick={ () => setQuery( { ...query, page: q.page - 1 } ) }>
						← { __( 'Previous', 'slotdesk' ) }
					</Button>
					<span className="sw-muted">{ sprintf( __( 'Page %1$d of %2$d · %3$s', 'slotdesk' ), q.page, data.pages, sprintf( _n( '%d booking', '%d bookings', data.total, 'slotdesk' ), data.total ) ) }</span>
					<Button variant="secondary" disabled={ q.page >= data.pages } onClick={ () => setQuery( { ...query, page: q.page + 1 } ) }>
						{ __( 'Next', 'slotdesk' ) } →
					</Button>
				</div>
			) }
		</div>
	);
}
