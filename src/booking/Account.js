/**
 * "My bookings": the customer's upcoming and past bookings and waiting
 * lists, opened with the link from an email or a WordPress login.
 */
import { useEffect, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { get, post, errorMessage } from '../shared/api';
import { money, time, longDate, formatDate, nightsLabel } from '../shared/format';
import { Button, Field, Spinner, ErrorBox } from '../shared/ui';

const STORE = 'slotdesk_account';

const readStored = () => {
	try {
		return JSON.parse( window.localStorage.getItem( STORE ) || 'null' );
	} catch ( e ) {
		return null;
	}
};
const store = ( v ) => {
	try {
		if ( v ) {
			window.localStorage.setItem( STORE, JSON.stringify( v ) );
		} else {
			window.localStorage.removeItem( STORE );
		}
	} catch ( e ) {}
};

/** The link's credentials, kept so the page works on the next visit. */
function credentials() {
	const p = new URLSearchParams( window.location.search );
	if ( p.get( 'customer' ) && p.get( 'key' ) ) {
		const c = { customer: p.get( 'customer' ), key: p.get( 'key' ) };
		store( c );
		// Keep the key out of the address bar (and out of screenshots and shared links).
		p.delete( 'customer' );
		p.delete( 'key' );
		const rest = p.toString();
		window.history.replaceState( null, '', window.location.pathname + ( rest ? '?' + rest : '' ) + window.location.hash );
		return c;
	}
	return readStored() || {};
}

export default function Account() {
	const [ creds, setCreds ] = useState( credentials );
	const [ data, setData ] = useState( null );
	const [ error, setError ] = useState( '' );
	const [ signedOut, setSignedOut ] = useState( false );

	const load = () => {
		setError( '' );
		get( '/account', creds )
			.then( setData )
			.catch( ( e ) => {
				if ( e && e.data && e.data.status === 401 ) {
					store( null );
					setSignedOut( true );
					if ( creds.customer ) {
						setError( errorMessage( e ) );
					}
				} else {
					setError( errorMessage( e ) );
				}
			} );
	};
	useEffect( load, [ creds ] );

	if ( signedOut ) {
		return <SignIn expired={ error } />;
	}
	if ( error ) {
		return <ErrorBox message={ error } onRetry={ load } />;
	}
	if ( ! data ) {
		return <Spinner />;
	}
	return (
		<div className="sw-account">
			<div className="sw-account__head">
				<div>
					<h2 className="sw-panel__title">{ __( 'My bookings', 'slotdesk' ) }</h2>
					<p className="sw-muted">
						{ data.customer.name }
						{ data.customer.email && ` · ${ data.customer.email }` }
					</p>
				</div>
				<div className="sw-account__actions">
					<a className="sw-button sw-button--primary" href={ data.bookUrl }>
						{ __( 'Book again', 'slotdesk' ) }
					</a>
					{ creds.customer && (
						<button
							type="button"
							className="sw-link"
							onClick={ () => {
								store( null );
								setCreds( {} );
								setSignedOut( true );
							} }
						>
							{ __( 'Sign out', 'slotdesk' ) }
						</button>
					) }
				</div>
			</div>

			<h3 className="sw-account__title">{ __( 'Coming up', 'slotdesk' ) }</h3>
			{ data.upcoming.length ? (
				<div className="sw-account__list">
					{ data.upcoming.map( ( b ) => (
						<BookingCard key={ b.id } b={ b } />
					) ) }
				</div>
			) : (
				<p className="sw-account__empty">{ __( 'Nothing booked right now.', 'slotdesk' ) }</p>
			) }

			{ data.waitlist.length > 0 && (
				<>
					<h3 className="sw-account__title">{ __( 'Waiting lists', 'slotdesk' ) }</h3>
					<div className="sw-account__list">
						{ data.waitlist.map( ( w ) => (
							<WaitCard key={ w.id } w={ w } onLeft={ load } />
						) ) }
					</div>
				</>
			) }

			{ data.past.length > 0 && (
				<details className="sw-account__past">
					<summary>{ sprintf( __( 'Past and cancelled (%d)', 'slotdesk' ), data.past.length ) }</summary>
					<div className="sw-account__list">
						{ data.past.map( ( b ) => (
							<BookingCard key={ b.id } b={ b } past />
						) ) }
					</div>
				</details>
			) }
		</div>
	);
}

const LABEL = {
	approved: () => __( 'Confirmed', 'slotdesk' ),
	pending: () => __( 'Waiting for confirmation', 'slotdesk' ),
	cancelled: () => __( 'Cancelled', 'slotdesk' ),
	rejected: () => __( 'Not accepted', 'slotdesk' ),
	no_show: () => __( 'Missed', 'slotdesk' ),
};

function BookingCard( { b, past } ) {
	const when =
		b.type === 'rental'
			? `${ formatDate( b.date, { day: 'numeric', month: 'short' } ) } – ${ formatDate( b.endDate, { day: 'numeric', month: 'short', year: 'numeric' } ) } · ${ nightsLabel( b.nights, b.start === '00:00' ? 'day' : 'night' ) }`
			: `${ longDate( b.date ) }, ${ time( b.start ) }`;
	const awaiting = b.status === 'pending' && b.payment.method === 'woocommerce' && b.payment.status === 'unpaid';
	return (
		<a className={ `sw-bcard ${ past ? 'is-past' : '' }` } href={ b.url } style={ { '--sw-svc': b.service.color } }>
			<span className="sw-bcard__date" aria-hidden="true">
				<strong>{ Number( b.date.slice( 8 ) ) }</strong>
				<span>{ formatDate( b.date, { month: 'short' } ) }</span>
			</span>
			<span className="sw-bcard__body">
				<strong>{ b.service.name }</strong>
				<span>
					{ when }
					{ b.staff && ` · ${ b.staff.name }` }
				</span>
				<span className="sw-bcard__meta">
					<span className={ `sw-state sw-state--${ awaiting ? 'unpaid' : b.status }` }>{ awaiting ? __( 'Waiting for payment', 'slotdesk' ) : LABEL[ b.status ] ? LABEL[ b.status ]() : b.status }</span>
					<code>{ b.ref }</code>
					{ ! past && b.due > 0 && b.paid > 0 && <span>{ sprintf( __( '%s to pay on the day', 'slotdesk' ), money( b.due, b.currency ) ) }</span> }
				</span>
			</span>
			<span className="sw-bcard__go">{ ! past && ( b.canCancel || b.canReschedule ) ? __( 'Change', 'slotdesk' ) : __( 'View', 'slotdesk' ) } →</span>
		</a>
	);
}

function WaitCard( { w, onLeft } ) {
	const [ busy, setBusy ] = useState( false );
	return (
		<div className="sw-bcard sw-bcard--wait" style={ { '--sw-svc': w.service.color } }>
			<span className="sw-bcard__date" aria-hidden="true">
				<strong>{ Number( w.date.slice( 8 ) ) }</strong>
				<span>{ formatDate( w.date, { month: 'short' } ) }</span>
			</span>
			<span className="sw-bcard__body">
				<strong>{ w.service.name }</strong>
				<span>{ w.when }</span>
				<span className="sw-bcard__meta">
					<span className={ `sw-state sw-state--${ w.status === 'notified' ? 'approved' : 'pending' }` }>{ w.status === 'notified' ? __( 'A place opened up', 'slotdesk' ) : __( 'On the waiting list', 'slotdesk' ) }</span>
				</span>
			</span>
			<span className="sw-bcard__actions">
				{ w.status === 'notified' && (
					<a className="sw-button sw-button--primary sw-button--small" href={ w.bookUrl }>
						{ __( 'Book now', 'slotdesk' ) }
					</a>
				) }
				<Button
					variant="secondary"
					className="sw-button--small"
					busy={ busy }
					onClick={ () => {
						setBusy( true );
						post( '/waitlist/leave', { id: w.id, key: w.key } )
							.then( onLeft )
							.finally( () => setBusy( false ) );
					} }
				>
					{ __( 'Leave the list', 'slotdesk' ) }
				</Button>
			</span>
		</div>
	);
}

function SignIn( { expired } ) {
	const [ email, setEmail ] = useState( '' );
	const [ busy, setBusy ] = useState( false );
	const [ sent, setSent ] = useState( false );
	const [ error, setError ] = useState( '' );
	if ( sent ) {
		return (
			<div className="sw-signin sw-signin--sent" role="status">
				<div className="sw-result__icon" aria-hidden="true">
					✉
				</div>
				<h2 className="sw-result__title">{ __( 'Check your inbox', 'slotdesk' ) }</h2>
				<p className="sw-result__text">{ sprintf( __( 'If %s has bookings with us, a link to them is on its way. It can take a minute.', 'slotdesk' ), email ) }</p>
				<button type="button" className="sw-link-button" onClick={ () => setSent( false ) }>
					{ __( 'Use another email', 'slotdesk' ) }
				</button>
			</div>
		);
	}
	return (
		<form
			className="sw-signin"
			onSubmit={ ( e ) => {
				e.preventDefault();
				setBusy( true );
				setError( '' );
				post( '/account/link', { email } )
					.then( () => setSent( true ) )
					.catch( ( x ) => setError( errorMessage( x ) ) )
					.finally( () => setBusy( false ) );
			} }
		>
			<h2 className="sw-panel__title">{ __( 'My bookings', 'slotdesk' ) }</h2>
			<p className="sw-muted">{ expired || __( 'Enter the email you booked with and we will send you a link to see, change or cancel your bookings. No password needed.', 'slotdesk' ) }</p>
			<Field label={ __( 'Email', 'slotdesk' ) }>{ ( id ) => <input id={ id } className="sw-input" type="email" required autoComplete="email" value={ email } onChange={ ( e ) => setEmail( e.target.value ) } /> }</Field>
			{ error && <ErrorBox message={ error } /> }
			<Button type="submit" busy={ busy }>
				{ __( 'Email me a link', 'slotdesk' ) }
			</Button>
		</form>
	);
}
