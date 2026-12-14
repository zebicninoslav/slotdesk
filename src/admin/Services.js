import { useEffect, useState } from '@wordpress/element';
import { __, sprintf, _n } from '@wordpress/i18n';
import { useResource, go } from '../shared/hooks';
import { get, post, put, del, errorMessage } from '../shared/api';
import { money, duration, priceLabel, time, formatDate, addDays } from '../shared/format';
import { Button, Field, Spinner, ErrorBox, Dialog } from '../shared/ui';
import { PageHead, TypeBadge, Toggle, NumberInput, ImagePicker, Avatar, TYPES, WEEKDAYS } from './common';
import { TimeOff } from './Hours';
import { ServicePricing } from './Pricing';

// ---------------------------------------------------------------------------
// List
// ---------------------------------------------------------------------------

export function ServiceList( { ctx } ) {
	const { data, error, reload } = useResource( '/admin/services' );
	const [ choosing, setChoosing ] = useState( false );
	if ( error ) {
		return <ErrorBox message={ error } onRetry={ () => reload() } />;
	}
	if ( ! data ) {
		return <Spinner />;
	}
	const groups = [ { id: 0, name: __( 'No category', 'slotdesk' ) }, ...data.categories ];
	return (
		<div className="sw-stack">
			<PageHead title={ __( 'Services', 'slotdesk' ) } subtitle={ __( 'What customers can book: appointments, events and rentals.', 'slotdesk' ) }>
				<Button onClick={ () => setChoosing( true ) }>+ { __( 'Add service', 'slotdesk' ) }</Button>
			</PageHead>
			{ ! data.services.length && (
				<div className="sw-empty sw-card">
					<p>{ __( 'No services yet. Add your first one and it appears on the booking page right away.', 'slotdesk' ) }</p>
					<Button onClick={ () => setChoosing( true ) }>{ __( 'Add service', 'slotdesk' ) }</Button>
				</div>
			) }
			{ groups.map( ( g ) => {
				const list = data.services.filter( ( s ) => s.categoryId === g.id );
				if ( ! list.length ) {
					return null;
				}
				return (
					<section key={ g.id } className="sw-stack sw-stack--tight">
						{ data.categories.length > 0 && <h3 className="sw-group-title">{ g.name }</h3> }
						<div className="sw-svc-grid">
							{ list.map( ( s ) => (
								<a key={ s.id } className={ `sw-svc-card ${ s.status === 'hidden' ? 'is-hidden' : '' }` } href={ '#/services/' + s.id } style={ { '--sw-c': s.color } }>
									<span className="sw-svc-card__top">
										<TypeBadge type={ s.type } />
										{ s.status === 'hidden' && <span className="sw-badge">{ __( 'Hidden', 'slotdesk' ) }</span> }
									</span>
									<strong className="sw-svc-card__name">{ s.name }</strong>
									<span className="sw-muted">
										{ s.type === 'rental'
											? sprintf( _n( '%d unit', '%d units', s.capacity, 'slotdesk' ), s.capacity )
											: duration( s.duration ) + ( s.capacity > 1 ? ' · ' + sprintf( __( '%d seats', 'slotdesk' ), s.capacity ) : '' ) }
										{ ' · ' }
										{ s.price > 0 ? priceLabel( s ) : __( 'Free', 'slotdesk' ) }
									</span>
									{ s.type === 'appointment' && (
										<span className="sw-avatars">
											{ s.staff.length ? s.staff.map( ( id ) => <Avatar key={ id } person={ data.staff.find( ( p ) => p.id === id ) } size={ 24 } /> ) : <span className="sw-muted">{ __( 'No staff: uses business hours', 'slotdesk' ) }</span> }
										</span>
									) }
								</a>
							) ) }
						</div>
					</section>
				);
			} ) }
			{ choosing && (
				<Dialog title={ __( 'What kind of service?', 'slotdesk' ) } onClose={ () => setChoosing( false ) }>
					<div className="sw-type-pick">
						{ Object.keys( TYPES ).map( ( t ) => (
							<button key={ t } type="button" className="sw-type-option" onClick={ () => go( 'services/new/' + t ) }>
								<TypeBadge type={ t } />
								<span>{ TYPES[ t ].hint() }</span>
							</button>
						) ) }
					</div>
				</Dialog>
			) }
		</div>
	);
}

// ---------------------------------------------------------------------------
// Editor
// ---------------------------------------------------------------------------

const DEFAULTS = {
	appointment: { duration: 60, bufferBefore: 0, bufferAfter: 0, step: 0, capacity: 1, maxPerBooking: 1, minNotice: 2, maxAdvance: 90, priceUnit: 'booking' },
	event: { duration: 120, capacity: 10, maxPerBooking: 4, minNotice: 12, maxAdvance: 180, priceUnit: 'person' },
	rental: { capacity: 1, maxPerBooking: 1, minNotice: 0, maxAdvance: 365, priceUnit: 'night', rental: { unit: 'night', minNights: 1, maxNights: 14, checkIn: '14:00', checkOut: '10:00', checkInDays: [ 1, 2, 3, 4, 5, 6, 7 ] } },
};

export function ServiceEditor( { id, type, ctx } ) {
	const isNew = id === 'new';
	const [ s, setS ] = useState( null );
	const [ meta, setMeta ] = useState( null );
	const [ tab, setTab ] = useState( 'general' );
	const [ busy, setBusy ] = useState( false );
	const [ error, setError ] = useState( '' );
	const [ confirmDelete, setConfirmDelete ] = useState( false );

	useEffect( () => {
		get( '/admin/services' )
			.then( ( d ) => {
				setMeta( d );
				if ( isNew ) {
					setS( { type, name: '', description: '', categoryId: 0, locationId: 0, color: '#4f46e5', imageId: 0, image: '', price: 0, approval: '', status: 'active', staff: d.staff.map( ( p ) => p.id ), extras: [], deposit: { type: '', value: 0 }, payment: '', ...DEFAULTS[ type ] } );
				} else {
					const found = d.services.find( ( x ) => x.id === Number( id ) );
					found ? setS( found ) : setError( __( 'Service not found.', 'slotdesk' ) );
				}
			} )
			.catch( ( e ) => setError( errorMessage( e ) ) );
	}, [ id ] );

	if ( error && ! s ) {
		return <ErrorBox message={ error } />;
	}
	if ( ! s || ! meta ) {
		return <Spinner />;
	}
	const set = ( patch ) => setS( { ...s, ...patch } );
	const setR = ( patch ) => setS( { ...s, rental: { ...s.rental, ...patch } } );
	const save = () => {
		if ( ! s.name.trim() ) {
			setError( __( 'Please enter a name.', 'slotdesk' ) );
			return;
		}
		setBusy( true );
		setError( '' );
		( isNew ? post( '/admin/services', s ) : put( '/admin/services/' + s.id, s ) )
			.then( ( saved ) => {
				ctx.toast( __( 'Service saved.', 'slotdesk' ) );
				ctx.reloadMeta();
				if ( isNew ) {
					go( 'services/' + saved.id );
				} else {
					setS( saved );
				}
			} )
			.catch( ( err ) => setError( errorMessage( err ) ) )
			.finally( () => setBusy( false ) );
	};
	const remove = () =>
		del( '/admin/services/' + s.id )
			.then( ( r ) => {
				ctx.toast( r.deleted ? __( 'Service deleted.', 'slotdesk' ) : __( 'This service has bookings, so it was hidden instead of deleted.', 'slotdesk' ) );
				ctx.reloadMeta();
				go( 'services' );
			} )
			.catch( ( err ) => ctx.toast( errorMessage( err ), true ) );

	const tabs = [
		[ 'general', __( 'Details', 'slotdesk' ) ],
		[ 'booking', s.type === 'rental' ? __( 'Stay rules', 'slotdesk' ) : __( 'Scheduling', 'slotdesk' ) ],
		[ 'pricing', __( 'Extras & payment', 'slotdesk' ) ],
		...( s.type === 'appointment' ? [ [ 'staff', __( 'Staff', 'slotdesk' ) ] ] : [] ),
		...( s.type === 'event' && ! isNew ? [ [ 'sessions', __( 'Dates', 'slotdesk' ) ] ] : [] ),
		...( ! isNew ? [ [ 'closed', __( 'Closed days', 'slotdesk' ) ] ] : [] ),
	];
	const units = s.type === 'appointment' ? [ [ 'booking', __( 'per booking', 'slotdesk' ) ], [ 'person', __( 'per person', 'slotdesk' ) ] ] : s.type === 'event' ? [ [ 'person', __( 'per person', 'slotdesk' ) ], [ 'booking', __( 'per booking', 'slotdesk' ) ] ] : [ [ 'night', s.rental.unit === 'day' ? __( 'per day', 'slotdesk' ) : __( 'per night', 'slotdesk' ) ], [ 'stay', __( 'per stay', 'slotdesk' ) ] ];

	return (
		<div className="sw-stack">
			<a className="sw-back-link" href="#/services">
				← { __( 'Services', 'slotdesk' ) }
			</a>
			<PageHead title={ isNew ? sprintf( __( 'New %s', 'slotdesk' ), TYPES[ s.type ].label().toLowerCase() ) : s.name || __( 'Service', 'slotdesk' ) }>
				{ ! isNew && (
					<Button variant="danger" onClick={ () => setConfirmDelete( true ) }>
						{ __( 'Delete', 'slotdesk' ) }
					</Button>
				) }
				<Button onClick={ save } busy={ busy }>
					{ isNew ? __( 'Create service', 'slotdesk' ) : __( 'Save changes', 'slotdesk' ) }
				</Button>
			</PageHead>
			<div className="sw-tabs" role="tablist">
				{ tabs.map( ( [ k, l ] ) => (
					<button key={ k } type="button" role="tab" aria-selected={ tab === k } onClick={ () => setTab( k ) }>
						{ l }
					</button>
				) ) }
			</div>
			{ error && <ErrorBox message={ error } /> }

			{ tab === 'general' && (
				<div className="sw-card sw-form-card">
					<div className="sw-form-grid">
						<Field label={ __( 'Name', 'slotdesk' ) }>{ ( fid ) => <input id={ fid } className="sw-input" required value={ s.name } onChange={ ( e ) => set( { name: e.target.value } ) } /> }</Field>
						<Field label={ __( 'Type', 'slotdesk' ) }>{ () => <span className="sw-static"><TypeBadge type={ s.type } /></span> }</Field>
					</div>
					<Field label={ __( 'Description', 'slotdesk' ) } hint={ __( 'Shown on the service card.', 'slotdesk' ) }>
						{ ( fid ) => <textarea id={ fid } className="sw-input" rows="3" value={ s.description } onChange={ ( e ) => set( { description: e.target.value } ) } /> }
					</Field>
					<div className="sw-form-grid">
						<Field label={ __( 'Price', 'slotdesk' ) }>
							{ ( fid ) => (
								<span className="sw-price-input">
									<NumberInput id={ fid } value={ s.price } min={ 0 } step={ 0.01 } onChange={ ( v ) => set( { price: v } ) } />
									<select className="sw-input" aria-label={ __( 'Price unit', 'slotdesk' ) } value={ s.priceUnit } onChange={ ( e ) => set( { priceUnit: e.target.value } ) }>
										{ units.map( ( [ k, l ] ) => (
											<option key={ k } value={ k }>
												{ l }
											</option>
										) ) }
									</select>
								</span>
							) }
						</Field>
						<Field label={ __( 'Colour', 'slotdesk' ) }>{ ( fid ) => <input id={ fid } className="sw-input sw-input--color" type="color" value={ s.color } onChange={ ( e ) => set( { color: e.target.value } ) } /> }</Field>
						<Field label={ __( 'Category', 'slotdesk' ) }>
							{ ( fid ) => (
								<select id={ fid } className="sw-input" value={ s.categoryId } onChange={ ( e ) => set( { categoryId: Number( e.target.value ) } ) }>
									<option value={ 0 }>{ __( 'None', 'slotdesk' ) }</option>
									{ meta.categories.map( ( c ) => (
										<option key={ c.id } value={ c.id }>
											{ c.name }
										</option>
									) ) }
								</select>
							) }
						</Field>
						<Field label={ __( 'Location', 'slotdesk' ) }>
							{ ( fid ) => (
								<select id={ fid } className="sw-input" value={ s.locationId } onChange={ ( e ) => set( { locationId: Number( e.target.value ) } ) }>
									<option value={ 0 }>{ __( 'None', 'slotdesk' ) }</option>
									{ meta.locations.map( ( c ) => (
										<option key={ c.id } value={ c.id }>
											{ c.name }
										</option>
									) ) }
								</select>
							) }
						</Field>
					</div>
					<Field label={ __( 'Image', 'slotdesk' ) }>{ () => <ImagePicker imageId={ s.imageId } image={ s.image } onChange={ ( v ) => set( { imageId: v } ) } /> }</Field>
					<Toggle checked={ s.status === 'active' } onChange={ ( on ) => set( { status: on ? 'active' : 'hidden' } ) } label={ __( 'Bookable online', 'slotdesk' ) } hint={ __( 'Hidden services can still be booked by staff.', 'slotdesk' ) } />
				</div>
			) }

			{ tab === 'booking' && (
				<div className="sw-card sw-form-card">
					{ s.type !== 'rental' && (
						<div className="sw-form-grid">
							<Field label={ s.type === 'event' ? __( 'Default length', 'slotdesk' ) : __( 'Duration', 'slotdesk' ) }>
								{ ( fid ) => <NumberInput id={ fid } value={ s.duration } min={ 5 } step={ 5 } suffix={ __( 'min', 'slotdesk' ) } onChange={ ( v ) => set( { duration: v } ) } /> }
							</Field>
							<Field label={ s.type === 'event' ? __( 'Seats per date', 'slotdesk' ) : __( 'Guests per time slot', 'slotdesk' ) } hint={ s.type === 'appointment' ? __( 'More than 1 makes it a group class.', 'slotdesk' ) : '' }>
								{ ( fid ) => <NumberInput id={ fid } value={ s.capacity } min={ 1 } onChange={ ( v ) => set( { capacity: v, maxPerBooking: Math.min( s.maxPerBooking, v || 1 ) } ) } /> }
							</Field>
							{ s.capacity > 1 && (
								<Field label={ __( 'Max per booking', 'slotdesk' ) }>{ ( fid ) => <NumberInput id={ fid } value={ s.maxPerBooking } min={ 1 } max={ s.capacity } onChange={ ( v ) => set( { maxPerBooking: v } ) } /> }</Field>
							) }
						</div>
					) }
					{ s.type === 'appointment' && (
						<div className="sw-form-grid">
							<Field label={ __( 'Time before', 'slotdesk' ) } hint={ __( 'Preparation, blocked before each booking.', 'slotdesk' ) }>
								{ ( fid ) => <NumberInput id={ fid } value={ s.bufferBefore } min={ 0 } step={ 5 } suffix={ __( 'min', 'slotdesk' ) } onChange={ ( v ) => set( { bufferBefore: v } ) } /> }
							</Field>
							<Field label={ __( 'Time after', 'slotdesk' ) } hint={ __( 'Clean-up, blocked after each booking.', 'slotdesk' ) }>
								{ ( fid ) => <NumberInput id={ fid } value={ s.bufferAfter } min={ 0 } step={ 5 } suffix={ __( 'min', 'slotdesk' ) } onChange={ ( v ) => set( { bufferAfter: v } ) } /> }
							</Field>
							<Field label={ __( 'Start times every', 'slotdesk' ) }>
								{ ( fid ) => (
									<select id={ fid } className="sw-input" value={ s.step } onChange={ ( e ) => set( { step: Number( e.target.value ) } ) }>
										<option value={ 0 }>{ __( 'Default (settings)', 'slotdesk' ) }</option>
										{ [ 5, 10, 15, 20, 30, 45, 60, 90, 120 ].map( ( m ) => (
											<option key={ m } value={ m }>
												{ duration( m ) }
											</option>
										) ) }
									</select>
								) }
							</Field>
						</div>
					) }
					{ s.type === 'rental' && (
						<>
							<div className="sw-form-grid">
								<Field label={ __( 'How many do you have?', 'slotdesk' ) } hint={ __( 'Identical units, e.g. 3 kayaks.', 'slotdesk' ) }>
									{ ( fid ) => <NumberInput id={ fid } value={ s.capacity } min={ 1 } onChange={ ( v ) => set( { capacity: v } ) } /> }
								</Field>
								<Field label={ __( 'Rented by', 'slotdesk' ) }>
									{ ( fid ) => (
										<select id={ fid } className="sw-input" value={ s.rental.unit } onChange={ ( e ) => setR( { unit: e.target.value } ) }>
											<option value="night">{ __( 'Night (check-in and check-out)', 'slotdesk' ) }</option>
											<option value="day">{ __( 'Day (whole days)', 'slotdesk' ) }</option>
										</select>
									) }
								</Field>
								<Field label={ s.rental.unit === 'day' ? __( 'Minimum days', 'slotdesk' ) : __( 'Minimum nights', 'slotdesk' ) }>{ ( fid ) => <NumberInput id={ fid } value={ s.rental.minNights } min={ 1 } onChange={ ( v ) => setR( { minNights: v } ) } /> }</Field>
								<Field label={ s.rental.unit === 'day' ? __( 'Maximum days', 'slotdesk' ) : __( 'Maximum nights', 'slotdesk' ) }>{ ( fid ) => <NumberInput id={ fid } value={ s.rental.maxNights } min={ 1 } onChange={ ( v ) => setR( { maxNights: v } ) } /> }</Field>
								{ s.rental.unit === 'night' && (
									<>
										<Field label={ __( 'Check-in from', 'slotdesk' ) }>{ ( fid ) => <input id={ fid } className="sw-input" type="time" value={ s.rental.checkIn } onChange={ ( e ) => setR( { checkIn: e.target.value } ) } /> }</Field>
										<Field label={ __( 'Check-out until', 'slotdesk' ) }>{ ( fid ) => <input id={ fid } className="sw-input" type="time" value={ s.rental.checkOut } onChange={ ( e ) => setR( { checkOut: e.target.value } ) } /> }</Field>
									</>
								) }
							</div>
							<fieldset className="sw-fieldset">
								<legend>{ s.rental.unit === 'day' ? __( 'Pick-up possible on', 'slotdesk' ) : __( 'Arrival possible on', 'slotdesk' ) }</legend>
								<div className="sw-days">
									{ WEEKDAYS().map( ( [ d, l ] ) => (
										<label key={ d } className="sw-check">
											<input type="checkbox" checked={ s.rental.checkInDays.includes( d ) } onChange={ ( e ) => setR( { checkInDays: e.target.checked ? [ ...s.rental.checkInDays, d ].sort() : s.rental.checkInDays.filter( ( x ) => x !== d ) } ) } /> { l }
										</label>
									) ) }
								</div>
							</fieldset>
						</>
					) }
					<div className="sw-form-grid">
						<Field label={ __( 'Book at least', 'slotdesk' ) } hint={ __( 'Hours before the start.', 'slotdesk' ) }>
							{ ( fid ) => <NumberInput id={ fid } value={ s.minNotice } min={ 0 } suffix={ __( 'hours ahead', 'slotdesk' ) } onChange={ ( v ) => set( { minNotice: v } ) } /> }
						</Field>
						<Field label={ __( 'Book at most', 'slotdesk' ) }>{ ( fid ) => <NumberInput id={ fid } value={ s.maxAdvance } min={ 1 } suffix={ __( 'days ahead', 'slotdesk' ) } onChange={ ( v ) => set( { maxAdvance: v } ) } /> }</Field>
						<Field label={ __( 'New bookings', 'slotdesk' ) }>
							{ ( fid ) => (
								<select id={ fid } className="sw-input" value={ s.approval } onChange={ ( e ) => set( { approval: e.target.value } ) }>
									<option value="">{ __( 'As in settings', 'slotdesk' ) }</option>
									<option value="auto">{ __( 'Confirm automatically', 'slotdesk' ) }</option>
									<option value="manual">{ __( 'I approve each one', 'slotdesk' ) }</option>
								</select>
							) }
						</Field>
					</div>
				</div>
			) }

			{ tab === 'staff' && (
				<div className="sw-card sw-form-card">
					<p className="sw-muted">{ __( 'Who can do this service. With nobody selected, the service runs on business hours, one booking at a time.', 'slotdesk' ) }</p>
					{ ! meta.staff.length && (
						<p>
							<a href="#/staff/new">{ __( 'Add your first staff member', 'slotdesk' ) } →</a>
						</p>
					) }
					<div className="sw-pick-list">
						{ meta.staff.map( ( p ) => (
							<label key={ p.id } className="sw-pick">
								<input type="checkbox" checked={ s.staff.includes( p.id ) } onChange={ ( e ) => set( { staff: e.target.checked ? [ ...s.staff, p.id ] : s.staff.filter( ( x ) => x !== p.id ) } ) } />
								<Avatar person={ p } size={ 30 } />
								<span>
									<strong>{ p.name }</strong>
									{ p.status !== 'active' && <span className="sw-muted"> · { __( 'inactive', 'slotdesk' ) }</span> }
								</span>
							</label>
						) ) }
					</div>
				</div>
			) }

			{ tab === 'pricing' && <ServicePricing s={ s } set={ set } payment={ ctx.config.payment } /> }

			{ tab === 'sessions' && <Sessions svc={ s } staff={ meta.staff } locations={ meta.locations } ctx={ ctx } /> }

			{ tab === 'closed' && <ServiceClosures svc={ s } ctx={ ctx } /> }

			{ confirmDelete && (
				<Dialog
					title={ __( 'Delete this service?', 'slotdesk' ) }
					onClose={ () => setConfirmDelete( false ) }
					footer={
						<>
							<Button variant="secondary" onClick={ () => setConfirmDelete( false ) }>
								{ __( 'Keep it', 'slotdesk' ) }
							</Button>
							<Button variant="danger" onClick={ remove }>
								{ __( 'Delete', 'slotdesk' ) }
							</Button>
						</>
					}
				>
					<p>{ __( 'If it has bookings it is hidden instead, so your history stays complete.', 'slotdesk' ) }</p>
				</Dialog>
			) }
		</div>
	);
}

function ServiceClosures( { svc, ctx } ) {
	const { data, reload } = useResource( '/admin/time-off', { serviceId: svc.id } );
	return (
		<div className="sw-card sw-form-card">
			<p className="sw-muted">{ __( 'Days this service can not be booked (maintenance, private event). Business holidays are set in Settings.', 'slotdesk' ) }</p>
			{ data ? <TimeOff list={ data } owner={ { serviceId: svc.id } } onChange={ () => reload( true ) } toast={ ctx.toast } today={ ctx.today } labels={ { empty: __( 'Open on all days.', 'slotdesk' ), add: __( 'Close these days', 'slotdesk' ), placeholder: __( 'Maintenance…', 'slotdesk' ) } } /> : <Spinner /> }
		</div>
	);
}

function Sessions( { svc, staff, locations, ctx } ) {
	const { data, error, reload } = useResource( '/admin/services/' + svc.id + '/sessions' );
	const [ form, setForm ] = useState( { date: ctx.today, until: addDays( ctx.today, 56 ), repeat: false, weekdays: [ 6 ], times: [ '10:00' ], duration: svc.duration, capacity: svc.capacity, staffId: 0, locationId: 0, note: '' } );
	const [ busy, setBusy ] = useState( false );
	const add = ( e ) => {
		e.preventDefault();
		setBusy( true );
		post( '/admin/services/' + svc.id + '/sessions', { ...form, until: form.repeat ? form.until : form.date } )
			.then( ( r ) => {
				ctx.toast( sprintf( _n( '%d date added.', '%d dates added.', r.created, 'slotdesk' ), r.created ) );
				reload( true );
			} )
			.catch( ( err ) => ctx.toast( errorMessage( err ), true ) )
			.finally( () => setBusy( false ) );
	};
	const update = ( s, patch ) =>
		put( '/admin/sessions/' + s.id, patch )
			.then( () => reload( true ) )
			.catch( ( err ) => ctx.toast( errorMessage( err ), true ) );
	const remove = ( s ) =>
		del( '/admin/sessions/' + s.id )
			.then( () => reload( true ) )
			.catch( ( err ) => ctx.toast( errorMessage( err ), true ) );

	return (
		<div className="sw-stack">
			<form className="sw-card sw-form-card" onSubmit={ add }>
				<h3 className="sw-card__title">{ __( 'Add dates', 'slotdesk' ) }</h3>
				<div className="sw-form-grid">
					<Field label={ form.repeat ? __( 'From', 'slotdesk' ) : __( 'Date', 'slotdesk' ) }>{ ( fid ) => <input id={ fid } className="sw-input" type="date" required value={ form.date } onChange={ ( e ) => setForm( { ...form, date: e.target.value } ) } /> }</Field>
					{ form.repeat && <Field label={ __( 'Until', 'slotdesk' ) }>{ ( fid ) => <input id={ fid } className="sw-input" type="date" required min={ form.date } value={ form.until } onChange={ ( e ) => setForm( { ...form, until: e.target.value } ) } /> }</Field> }
					<Field label={ __( 'Start times', 'slotdesk' ) } hint={ __( 'Separate with commas, e.g. 09:00, 15:00', 'slotdesk' ) }>
						{ ( fid ) => <input id={ fid } className="sw-input" value={ form.times.join( ', ' ) } onChange={ ( e ) => setForm( { ...form, times: e.target.value.split( ',' ).map( ( x ) => x.trim() ) } ) } /> }
					</Field>
					<Field label={ __( 'Length', 'slotdesk' ) }>{ ( fid ) => <NumberInput id={ fid } value={ form.duration } min={ 5 } step={ 5 } suffix={ __( 'min', 'slotdesk' ) } onChange={ ( v ) => setForm( { ...form, duration: v } ) } /> }</Field>
					<Field label={ __( 'Seats', 'slotdesk' ) }>{ ( fid ) => <NumberInput id={ fid } value={ form.capacity } min={ 1 } onChange={ ( v ) => setForm( { ...form, capacity: v } ) } /> }</Field>
					<Field label={ __( 'Led by', 'slotdesk' ) }>
						{ ( fid ) => (
							<select id={ fid } className="sw-input" value={ form.staffId } onChange={ ( e ) => setForm( { ...form, staffId: Number( e.target.value ) } ) }>
								<option value={ 0 }>{ __( 'Nobody in particular', 'slotdesk' ) }</option>
								{ staff.map( ( p ) => (
									<option key={ p.id } value={ p.id }>
										{ p.name }
									</option>
								) ) }
							</select>
						) }
					</Field>
				</div>
				<label className="sw-check">
					<input type="checkbox" checked={ form.repeat } onChange={ ( e ) => setForm( { ...form, repeat: e.target.checked } ) } /> { __( 'Repeat every week', 'slotdesk' ) }
				</label>
				{ form.repeat && (
					<div className="sw-days">
						{ WEEKDAYS().map( ( [ d, l ] ) => (
							<label key={ d } className="sw-check">
								<input type="checkbox" checked={ form.weekdays.includes( d ) } onChange={ ( e ) => setForm( { ...form, weekdays: e.target.checked ? [ ...form.weekdays, d ] : form.weekdays.filter( ( x ) => x !== d ) } ) } /> { l }
							</label>
						) ) }
					</div>
				) }
				<div>
					<Button type="submit" variant="secondary" busy={ busy }>
						{ __( 'Add dates', 'slotdesk' ) }
					</Button>
				</div>
			</form>
			<div className="sw-card sw-card--table">
				{ error && <ErrorBox message={ error } /> }
				{ ! data && ! error && <Spinner /> }
				{ data && ! data.length && <p className="sw-empty">{ __( 'No dates yet. Customers can book this event once you add some.', 'slotdesk' ) }</p> }
				{ data && data.length > 0 && (
					<table className="sw-table">
						<thead>
							<tr>
								<th>{ __( 'Date', 'slotdesk' ) }</th>
								<th>{ __( 'Time', 'slotdesk' ) }</th>
								<th>{ __( 'Booked', 'slotdesk' ) }</th>
								<th>{ __( 'Led by', 'slotdesk' ) }</th>
								<th />
							</tr>
						</thead>
						<tbody>
							{ data.map( ( x ) => (
								<tr key={ x.id } className={ x.status !== 'active' ? 'is-muted' : '' }>
									<td>{ formatDate( x.date ) }</td>
									<td>
										{ time( x.start ) }–{ time( x.end ) }
									</td>
									<td>
										<span className="sw-meter">
											<span style={ { width: `${ Math.min( 100, ( x.booked / x.capacity ) * 100 ) }%` } } />
										</span>{ ' ' }
										{ x.booked }/{ x.capacity }
									</td>
									<td>{ ( staff.find( ( p ) => p.id === x.staffId ) || {} ).name || '—' }</td>
									<td className="sw-row-actions">
										{ x.status === 'active' ? (
											<button type="button" className="sw-link" onClick={ () => update( x, { status: 'cancelled' } ) }>
												{ __( 'Cancel date', 'slotdesk' ) }
											</button>
										) : (
											<button type="button" className="sw-link" onClick={ () => update( x, { status: 'active' } ) }>
												{ __( 'Reopen', 'slotdesk' ) }
											</button>
										) }
										{ ! x.booked && (
											<button type="button" className="sw-link sw-link--danger" onClick={ () => remove( x ) }>
												{ __( 'Delete', 'slotdesk' ) }
											</button>
										) }
									</td>
								</tr>
							) ) }
						</tbody>
					</table>
				) }
			</div>
		</div>
	);
}
