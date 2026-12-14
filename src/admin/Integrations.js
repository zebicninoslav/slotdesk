/**
 * Settings → Integrations: Google Calendar (with the owner's own Google
 * Cloud OAuth client), calendar feeds, webhooks and CSV export.
 */
import { useEffect, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { useResource } from '../shared/hooks';
import { get, post, put, del, errorMessage } from '../shared/api';
import { Button, Field, Spinner, ErrorBox } from '../shared/ui';
import { Toggle } from './common';
import { formatDate } from '../shared/format';

const when = ( dt ) => ( dt ? `${ formatDate( dt.slice( 0, 10 ), { day: 'numeric', month: 'short' } ) } ${ dt.slice( 11, 16 ) }` : '' );

function copy( text, ctx ) {
	const done = () => ctx.toast( __( 'Copied.', 'slotdesk' ) );
	if ( navigator.clipboard && window.isSecureContext ) {
		navigator.clipboard.writeText( text ).then( done, () => ctx.toast( __( 'Select the text and copy it.', 'slotdesk' ), true ) );
		return;
	}
	const t = document.createElement( 'textarea' );
	t.value = text;
	document.body.appendChild( t );
	t.select();
	try {
		document.execCommand( 'copy' );
		done();
	} catch ( e ) {}
	t.remove();
}

function CopyField( { value, label, ctx } ) {
	return (
		<div className="sw-copy">
			<input className="sw-input sw-copy__input" readOnly value={ value } aria-label={ label } onFocus={ ( e ) => e.target.select() } />
			<Button variant="secondary" onClick={ () => copy( value, ctx ) }>
				{ __( 'Copy', 'slotdesk' ) }
			</Button>
		</div>
	);
}

export default function Integrations( { ctx } ) {
	const { data, error, reload, setData } = useResource( '/admin/integrations' );

	// Back from Google's consent page: #/settings/integrations?google=…
	useEffect( () => {
		const q = new URLSearchParams( window.location.hash.split( '?' )[ 1 ] || '' );
		const g = q.get( 'google' );
		if ( g ) {
			ctx.toast( g === 'connected' ? __( 'Google Calendar connected.', 'slotdesk' ) : sprintf( __( 'Google said: %s', 'slotdesk' ), g ), g !== 'connected' );
			window.history.replaceState( null, '', window.location.href.replace( /\?google=[^#]*$/, '' ) );
		}
	}, [] );

	if ( error ) {
		return <ErrorBox message={ error } onRetry={ reload } />;
	}
	if ( ! data ) {
		return <Spinner />;
	}
	const patch = ( p ) => setData( { ...data, ...p } );
	return (
		<div className="sw-stack">
			<Google ctx={ ctx } g={ data.google } onChange={ ( google ) => patch( { google } ) } />
			<Feeds ctx={ ctx } feeds={ data.feeds } onChange={ ( feeds ) => patch( { feeds } ) } />
			<Webhooks ctx={ ctx } data={ data } onChange={ () => reload( true ) } />
			<Export ctx={ ctx } />
		</div>
	);
}

// ---------------------------------------------------------------------
// Google Calendar
// ---------------------------------------------------------------------

function Google( { ctx, g, onChange } ) {
	const [ client, setClient ] = useState( { clientId: g.clientId, clientSecret: '' } );
	const [ busy, setBusy ] = useState( '' );
	const [ showSetup, setShowSetup ] = useState( ! g.configured );
	const run = ( what, p, msg ) => {
		setBusy( what );
		return p
			.then( ( r ) => {
				if ( msg ) {
					ctx.toast( typeof msg === 'function' ? msg( r ) : msg );
				}
				return r;
			} )
			.catch( ( e ) => {
				ctx.toast( errorMessage( e ), true );
				return null;
			} )
			.finally( () => setBusy( '' ) );
	};
	return (
		<section className="sw-card sw-form-card">
			<div className="sw-int__head">
				<span className="sw-int__logo sw-int__logo--google" aria-hidden="true">
					31
				</span>
				<div>
					<h3 className="sw-card__title">{ __( 'Google Calendar', 'slotdesk' ) }</h3>
					<p className="sw-muted">{ __( 'Bookings appear in each person’s Google Calendar, and their busy times there can no longer be booked online.', 'slotdesk' ) }</p>
				</div>
			</div>

			{ g.configured && ! showSetup ? (
				<p className="sw-int__ok">
					{ __( 'Your Google Cloud app is set up.', 'slotdesk' ) }{ ' ' }
					<button type="button" className="sw-link" onClick={ () => setShowSetup( true ) }>
						{ __( 'Change', 'slotdesk' ) }
					</button>
				</p>
			) : (
				<div className="sw-int__setup">
					<p>
						<strong>{ __( 'One-time setup in your own Google account (about 5 minutes).', 'slotdesk' ) }</strong>{ ' ' }
						{ __( 'Slotdesk talks to Google with your app, so your data stays between your site and Google.', 'slotdesk' ) }
					</p>
					<ol className="sw-steps">
						<li>
							<a href="https://console.cloud.google.com/projectcreate" target="_blank" rel="noreferrer">
								{ __( 'Create a project in Google Cloud', 'slotdesk' ) } ↗
							</a>{ ' ' }
							{ __( '(any name, e.g. "Bookings").', 'slotdesk' ) }
						</li>
						<li>
							<a href="https://console.cloud.google.com/apis/library/calendar-json.googleapis.com" target="_blank" rel="noreferrer">
								{ __( 'Enable the Google Calendar API', 'slotdesk' ) } ↗
							</a>
						</li>
						<li>
							<a href="https://console.cloud.google.com/auth/overview" target="_blank" rel="noreferrer">
								{ __( 'Set up the consent screen', 'slotdesk' ) } ↗
							</a>{ ' ' }
							{ __( '– choose "External", fill in the app name and your email, and add the Google accounts you will connect as test users (or publish the app).', 'slotdesk' ) }
						</li>
						<li>
							<a href="https://console.cloud.google.com/auth/clients" target="_blank" rel="noreferrer">
								{ __( 'Create an OAuth client', 'slotdesk' ) } ↗
							</a>{ ' ' }
							{ __( '– type "Web application". Under "Authorised redirect URIs" add this address:', 'slotdesk' ) }
							<CopyField value={ g.redirectUri } label={ __( 'Redirect URI', 'slotdesk' ) } ctx={ ctx } />
						</li>
						<li>{ __( 'Copy the Client ID and Client Secret Google shows you into the fields below.', 'slotdesk' ) }</li>
					</ol>
					<form
						className="sw-form-grid"
						onSubmit={ ( e ) => {
							e.preventDefault();
							run( 'client', put( '/admin/google', client ), __( 'Saved. Now connect the calendars below.', 'slotdesk' ) ).then( ( r ) => {
								if ( ! r ) {
									return;
								}
								onChange( r );
								setClient( { clientId: r.clientId, clientSecret: '' } );
								if ( r.configured ) {
									setShowSetup( false );
								}
							} );
						} }
					>
						<Field label={ __( 'Client ID', 'slotdesk' ) }>
							{ ( id ) => <input id={ id } className="sw-input" placeholder="1234…apps.googleusercontent.com" value={ client.clientId } onChange={ ( e ) => setClient( { ...client, clientId: e.target.value.trim() } ) } /> }
						</Field>
						<Field label={ __( 'Client Secret', 'slotdesk' ) } hint={ g.hasSecret ? __( 'Saved. Leave empty to keep it.', 'slotdesk' ) : '' }>
							{ ( id ) => <input id={ id } className="sw-input" type="password" autoComplete="off" placeholder={ g.hasSecret ? '••••••••' : 'GOCSPX-…' } value={ client.clientSecret } onChange={ ( e ) => setClient( { ...client, clientSecret: e.target.value.trim() } ) } /> }
						</Field>
						<div className="sw-grid-full">
							<Button type="submit" busy={ busy === 'client' }>
								{ __( 'Save', 'slotdesk' ) }
							</Button>
						</div>
					</form>
				</div>
			) }

			<div className="sw-int__cals">
				{ g.calendars.map( ( c ) => (
					<CalendarRow key={ c.key } c={ c } g={ g } ctx={ ctx } run={ run } busy={ busy } onChange={ onChange } />
				) ) }
			</div>
			{ g.calendars.some( ( c ) => c.connected ) && (
				<div>
					<Button variant="secondary" busy={ busy === 'sync' } onClick={ () => run( 'sync', post( '/admin/google/sync' ), ( r ) => sprintf( __( 'Synced. %d bookings sent to Google.', 'slotdesk' ), r.pushed ) ).then( ( r ) => r && onChange( r.google ) ) }>
						{ __( 'Sync now', 'slotdesk' ) }
					</Button>
					<span className="sw-muted sw-small"> { __( 'Busy times are read again every 5 minutes.', 'slotdesk' ) }</span>
				</div>
			) }
		</section>
	);
}

function CalendarRow( { c, g, ctx, run, busy, onChange } ) {
	const [ cals, setCals ] = useState( null );
	useEffect( () => {
		if ( c.connected && ! c.error ) {
			get( `/admin/google/${ c.key.replace( ':', '-' ) }/calendars` )
				.then( setCals )
				.catch( () => setCals( [] ) );
		}
	}, [ c.connected, c.email ] );
	const staff = c.key !== 'business';
	return (
		<div className={ `sw-int__cal ${ c.connected ? 'is-on' : '' }` }>
			<div className="sw-grow">
				<strong>{ c.label }</strong>
				{ c.connected ? (
					<span className="sw-muted sw-sub">
						{ c.email }
						{ c.syncedAt && ' · ' + sprintf( __( 'busy times read %s', 'slotdesk' ), when( c.syncedAt ) ) }
					</span>
				) : (
					c.hint && <span className="sw-muted sw-sub">{ c.hint }</span>
				) }
				{ c.error && <span className="sw-danger-text sw-sub">{ c.error }</span> }
			</div>
			{ c.connected && (
				<div className="sw-int__cal-opts">
					<select
						className="sw-input sw-input--auto"
						aria-label={ sprintf( __( 'Calendar for %s', 'slotdesk' ), c.label ) }
						value={ c.calendar }
						disabled={ ! cals }
						onChange={ ( e ) => {
							const pick = cals.find( ( x ) => ( x.primary ? 'primary' : x.id ) === e.target.value );
							run( 'cal' + c.key, put( `/admin/google/${ c.key.replace( ':', '-' ) }`, { calendar: e.target.value, calendarName: pick.name } ), __( 'Calendar changed. Upcoming bookings were moved to it.', 'slotdesk' ) ).then( ( r ) => r && onChange( r ) );
						} }
					>
						{ ( cals || [ { id: c.calendar, name: c.calendarName || c.calendar } ] ).map( ( x ) => (
							<option key={ x.id } value={ x.primary ? 'primary' : x.id }>
								{ x.name }
								{ x.primary ? ' (' + __( 'main', 'slotdesk' ) + ')' : '' }
							</option>
						) ) }
					</select>
					{ staff && <Toggle checked={ c.blockBusy } onChange={ ( v ) => run( 'busy' + c.key, put( `/admin/google/${ c.key.replace( ':', '-' ) }`, { blockBusy: v } ) ).then( ( r ) => r && onChange( r ) ) } label={ __( 'Busy times block booking', 'slotdesk' ) } /> }
				</div>
			) }
			<div className="sw-int__cal-act">
				{ c.connected ? (
					<>
						{ c.error && (
							<a className="sw-button sw-button--primary sw-button--small" href={ c.connectUrl }>
								{ __( 'Connect again', 'slotdesk' ) }
							</a>
						) }
						<Button variant="secondary" className="sw-button--small" busy={ busy === 'off' + c.key } onClick={ () => run( 'off' + c.key, del( `/admin/google/${ c.key.replace( ':', '-' ) }` ), __( 'Disconnected.', 'slotdesk' ) ).then( ( r ) => r && onChange( r ) ) }>
							{ __( 'Disconnect', 'slotdesk' ) }
						</Button>
					</>
				) : g.configured ? (
					<a className="sw-button sw-button--secondary sw-button--small" href={ c.connectUrl }>
						{ __( 'Connect', 'slotdesk' ) }
					</a>
				) : (
					<span className="sw-muted sw-small">{ __( 'Finish the setup first', 'slotdesk' ) }</span>
				) }
			</div>
		</div>
	);
}

// ---------------------------------------------------------------------
// Calendar feeds
// ---------------------------------------------------------------------

function Feeds( { ctx, feeds, onChange } ) {
	const [ busy, setBusy ] = useState( '' );
	return (
		<section className="sw-card sw-form-card">
			<div className="sw-int__head">
				<span className="sw-int__logo" aria-hidden="true">
					📅
				</span>
				<div>
					<h3 className="sw-card__title">{ __( 'Calendar links (iCal)', 'slotdesk' ) }</h3>
					<p className="sw-muted">{ __( 'Subscribe in Apple Calendar, Outlook or Google Calendar ("From URL") to see bookings there. Read-only and updated every few hours by those apps. Keep the links private: anyone with one sees the bookings.', 'slotdesk' ) }</p>
				</div>
			</div>
			<div className="sw-int__feeds">
				{ feeds.map( ( f ) => (
					<div key={ f.scope } className="sw-int__feed">
						<span className="sw-int__feed-label">{ f.label }</span>
						<CopyField value={ f.url } label={ sprintf( __( 'Calendar link for %s', 'slotdesk' ), f.label ) } ctx={ ctx } />
						<Button
							variant="secondary"
							busy={ busy === f.scope }
							title={ __( 'The old link stops working', 'slotdesk' ) }
							onClick={ () => {
								setBusy( f.scope );
								post( '/admin/feeds/reset', { scope: f.scope } )
									.then( ( r ) => {
										onChange( r );
										ctx.toast( __( 'New link made. The old one no longer works.', 'slotdesk' ) );
									} )
									.catch( ( e ) => ctx.toast( errorMessage( e ), true ) )
									.finally( () => setBusy( '' ) );
							} }
						>
							{ __( 'New link', 'slotdesk' ) }
						</Button>
					</div>
				) ) }
			</div>
		</section>
	);
}

// ---------------------------------------------------------------------
// Webhooks
// ---------------------------------------------------------------------

function Webhooks( { ctx, data, onChange } ) {
	const [ list, setList ] = useState( data.webhooks );
	const [ busy, setBusy ] = useState( '' );
	const saved = JSON.stringify( data.webhooks );
	useEffect( () => setList( data.webhooks ), [ saved ] );
	const events = Object.entries( data.events );
	const set = ( i, p ) => setList( list.map( ( h, j ) => ( j === i ? { ...h, ...p } : h ) ) );
	const dirty = JSON.stringify( list ) !== JSON.stringify( data.webhooks );
	return (
		<section className="sw-card sw-form-card">
			<div className="sw-int__head">
				<span className="sw-int__logo" aria-hidden="true">
					⚡
				</span>
				<div>
					<h3 className="sw-card__title">{ __( 'Webhooks', 'slotdesk' ) }</h3>
					<p className="sw-muted">{ __( 'Send bookings to Zapier, Make, n8n or your own system: add to a spreadsheet or CRM, post to Slack, send an SMS… Each event is posted as JSON, signed with the webhook’s secret, and retried three times if it fails.', 'slotdesk' ) }</p>
				</div>
			</div>
			{ list.map( ( h, i ) => (
				<div key={ h.id || 'new' + i } className="sw-hook">
					<div className="sw-hook__top">
						<input className="sw-input sw-grow" type="url" placeholder="https://hooks.zapier.com/…" aria-label={ __( 'Webhook address', 'slotdesk' ) } value={ h.url } onChange={ ( e ) => set( i, { url: e.target.value } ) } />
						<Toggle checked={ h.active } onChange={ ( v ) => set( i, { active: v } ) } label={ __( 'On', 'slotdesk' ) } />
						<button type="button" className="sw-link sw-danger-text" onClick={ () => setList( list.filter( ( x, j ) => j !== i ) ) }>
							{ __( 'Remove', 'slotdesk' ) }
						</button>
					</div>
					<div className="sw-hook__events">
						{ events.map( ( [ k, l ] ) => (
							<label key={ k } className="sw-check">
								<input type="checkbox" checked={ h.events.includes( k ) } onChange={ ( e ) => set( i, { events: e.target.checked ? [ ...h.events, k ] : h.events.filter( ( x ) => x !== k ) } ) } /> { l }
							</label>
						) ) }
					</div>
					{ h.id && (
						<div className="sw-hook__meta">
							<span className="sw-muted sw-small">
								{ __( 'Signing secret', 'slotdesk' ) }: <code>{ h.secret }</code>
							</span>
							{ h.lastAt && <span className={ `sw-mail-status sw-mail-status--${ h.lastStatus === 'ok' ? 'sent' : 'failed' }` }>{ h.lastStatus === 'ok' ? sprintf( __( 'Delivered %s', 'slotdesk' ), when( h.lastAt ) ) : sprintf( __( 'Failed %1$s: %2$s', 'slotdesk' ), when( h.lastAt ), h.lastStatus ) }</span> }
							<Button
								variant="secondary"
								className="sw-button--small"
								busy={ busy === h.id }
								disabled={ dirty }
								title={ dirty ? __( 'Save first', 'slotdesk' ) : '' }
								onClick={ () => {
									setBusy( h.id );
									post( `/admin/webhooks/${ h.id }/test` )
										.then( ( r ) => {
											ctx.toast( r.ok ? sprintf( __( 'Test delivered (HTTP %d).', 'slotdesk' ), r.status ) : sprintf( __( 'Test failed: %s', 'slotdesk' ), r.error ), ! r.ok );
											onChange();
										} )
										.catch( ( e ) => ctx.toast( errorMessage( e ), true ) )
										.finally( () => setBusy( '' ) );
								} }
							>
								{ __( 'Send a test', 'slotdesk' ) }
							</Button>
						</div>
					) }
				</div>
			) ) }
			<div className="sw-mail__actions">
				<Button variant="secondary" onClick={ () => setList( [ ...list, { url: '', events: [ 'booking.created' ], active: true } ] ) }>
					+ { __( 'Add webhook', 'slotdesk' ) }
				</Button>
				{ dirty && (
					<Button
						busy={ busy === 'save' }
						onClick={ () => {
							setBusy( 'save' );
							put( '/admin/webhooks', { webhooks: list } )
								.then( ( r ) => {
									setList( r );
									ctx.toast( __( 'Webhooks saved.', 'slotdesk' ) );
									onChange();
								} )
								.catch( ( e ) => ctx.toast( errorMessage( e ), true ) )
								.finally( () => setBusy( '' ) );
						} }
					>
						{ __( 'Save webhooks', 'slotdesk' ) }
					</Button>
				) }
			</div>
			{ data.log.length > 0 && (
				<details className="sw-history">
					<summary>{ __( 'Recent deliveries', 'slotdesk' ) }</summary>
					<ul>
						{ data.log.map( ( l, i ) => (
							<li key={ i }>
								<span className="sw-history__when">{ when( l.at ) }</span>
								<span className="sw-grow">
									<code>{ l.event }</code>
									{ l.attempt > 1 && <span className="sw-muted"> · { sprintf( __( 'try %d', 'slotdesk' ), l.attempt ) }</span> }
									<span className="sw-muted sw-sub">{ ( data.webhooks.find( ( h ) => h.id === l.id ) || {} ).url }</span>
								</span>
								<span className={ `sw-mail-status sw-mail-status--${ l.ok ? 'sent' : 'failed' }` }>{ l.ok ? l.status : l.error || __( 'Failed', 'slotdesk' ) }</span>
							</li>
						) ) }
					</ul>
				</details>
			) }
		</section>
	);
}

// ---------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------

function download( r ) {
	const blob = new Blob( [ r.csv ], { type: 'text/csv;charset=utf-8' } );
	const a = document.createElement( 'a' );
	a.href = URL.createObjectURL( blob );
	a.download = r.filename;
	document.body.appendChild( a );
	a.click();
	setTimeout( () => {
		URL.revokeObjectURL( a.href );
		a.remove();
	}, 1000 );
}

function Export( { ctx } ) {
	const today = ctx.today || new Date().toISOString().slice( 0, 10 );
	const [ q, setQ ] = useState( { from: today.slice( 0, 8 ) + '01', to: '', status: 'all' } );
	const [ busy, setBusy ] = useState( '' );
	const go = ( what, params ) => {
		setBusy( what );
		get( `/admin/export/${ what }`, params )
			.then( download )
			.catch( ( e ) => ctx.toast( errorMessage( e ), true ) )
			.finally( () => setBusy( '' ) );
	};
	return (
		<section className="sw-card sw-form-card">
			<div className="sw-int__head">
				<span className="sw-int__logo" aria-hidden="true">
					⬇
				</span>
				<div>
					<h3 className="sw-card__title">{ __( 'Export to CSV', 'slotdesk' ) }</h3>
					<p className="sw-muted">{ __( 'Opens in Excel, Numbers or Google Sheets, with your booking form questions as columns.', 'slotdesk' ) }</p>
				</div>
			</div>
			<div className="sw-form-grid">
				<Field label={ __( 'From', 'slotdesk' ) }>{ ( id ) => <input id={ id } className="sw-input" type="date" value={ q.from } onChange={ ( e ) => setQ( { ...q, from: e.target.value } ) } /> }</Field>
				<Field label={ __( 'To', 'slotdesk' ) } hint={ __( 'Empty = a year ahead', 'slotdesk' ) }>
					{ ( id ) => <input id={ id } className="sw-input" type="date" value={ q.to } onChange={ ( e ) => setQ( { ...q, to: e.target.value } ) } /> }
				</Field>
				<Field label={ __( 'Status', 'slotdesk' ) }>
					{ ( id ) => (
						<select id={ id } className="sw-input" value={ q.status } onChange={ ( e ) => setQ( { ...q, status: e.target.value } ) }>
							<option value="all">{ __( 'All', 'slotdesk' ) }</option>
							<option value="active">{ __( 'Confirmed and to approve', 'slotdesk' ) }</option>
							<option value="approved">{ __( 'Confirmed', 'slotdesk' ) }</option>
							<option value="cancelled">{ __( 'Cancelled', 'slotdesk' ) }</option>
							<option value="no_show">{ __( 'No-show', 'slotdesk' ) }</option>
						</select>
					) }
				</Field>
			</div>
			<div className="sw-mail__actions">
				<Button busy={ busy === 'bookings' } onClick={ () => go( 'bookings', q ) }>
					{ __( 'Download bookings', 'slotdesk' ) }
				</Button>
				<Button variant="secondary" busy={ busy === 'customers' } onClick={ () => go( 'customers', {} ) }>
					{ __( 'Download customers', 'slotdesk' ) }
				</Button>
			</div>
		</section>
	);
}
