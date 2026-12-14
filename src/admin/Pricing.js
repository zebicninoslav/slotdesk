/**
 * Pricing: coupons and price rules, plus the pricing tab of a service.
 */
import { useState } from '@wordpress/element';
import { __, sprintf, _n } from '@wordpress/i18n';
import { useResource } from '../shared/hooks';
import { post, put, del, errorMessage } from '../shared/api';
import { money, formatDate } from '../shared/format';
import { Button, Field, Spinner, ErrorBox, Dialog } from '../shared/ui';
import { PageHead, Toggle, NumberInput, WEEKDAYS } from './common';

// ---------------------------------------------------------------------------
// Service pricing tab: extras, deposit, how it is paid
// ---------------------------------------------------------------------------

export function ServicePricing( { s, set, payment } ) {
	const extras = s.extras || [];
	const setExtras = ( list ) => set( { extras: list } );
	const update = ( i, patch ) => setExtras( extras.map( ( e, j ) => ( j === i ? { ...e, ...patch } : e ) ) );
	const units = [
		[ 'booking', __( 'once per booking', 'slotdesk' ) ],
		[ 'person', s.type === 'rental' ? __( 'per unit', 'slotdesk' ) : __( 'per person', 'slotdesk' ) ],
		...( s.type === 'rental' ? [ [ 'night', s.rental && s.rental.unit === 'day' ? __( 'per day', 'slotdesk' ) : __( 'per night', 'slotdesk' ) ] ] : [] ),
	];
	const dep = s.deposit || { type: '', value: 0 };
	return (
		<div className="sw-stack">
			<section className="sw-card sw-form-card">
				<h3 className="sw-card__title">{ __( 'Extras', 'slotdesk' ) }</h3>
				<p className="sw-muted">{ __( 'Optional add-ons customers can pick when booking, like a hair wash, breakfast or gear.', 'slotdesk' ) }</p>
				{ extras.map( ( e, i ) => (
					<div key={ e.id || i } className="sw-extra-row">
						<Field label={ __( 'Name', 'slotdesk' ) }>{ ( id ) => <input id={ id } className="sw-input" value={ e.name } onChange={ ( ev ) => update( i, { name: ev.target.value } ) } /> }</Field>
						<Field label={ __( 'Price', 'slotdesk' ) }>{ ( id ) => <NumberInput id={ id } value={ e.price } min={ 0 } step={ 0.01 } onChange={ ( v ) => update( i, { price: v } ) } /> }</Field>
						<Field label={ __( 'Charged', 'slotdesk' ) }>
							{ ( id ) => (
								<select id={ id } className="sw-input" value={ e.unit } onChange={ ( ev ) => update( i, { unit: ev.target.value } ) }>
									{ units.map( ( [ k, l ] ) => (
										<option key={ k } value={ k }>
											{ l }
										</option>
									) ) }
								</select>
							) }
						</Field>
						<Field label={ __( 'Max', 'slotdesk' ) }>{ ( id ) => <NumberInput id={ id } value={ e.max } min={ 1 } max={ 99 } onChange={ ( v ) => update( i, { max: v } ) } /> }</Field>
						<Field label={ __( 'Short description', 'slotdesk' ) }>{ ( id ) => <input id={ id } className="sw-input" value={ e.description || '' } onChange={ ( ev ) => update( i, { description: ev.target.value } ) } /> }</Field>
						<button type="button" className="sw-icon-button sw-icon-button--quiet sw-extra-row__remove" aria-label={ __( 'Remove extra', 'slotdesk' ) } onClick={ () => setExtras( extras.filter( ( x, j ) => j !== i ) ) }>
							×
						</button>
					</div>
				) ) }
				<div>
					<Button variant="secondary" onClick={ () => setExtras( [ ...extras, { id: '', name: '', price: 0, unit: 'booking', max: 1, description: '' } ] ) }>
						+ { __( 'Add extra', 'slotdesk' ) }
					</Button>
				</div>
			</section>
			<section className="sw-card sw-form-card">
				<h3 className="sw-card__title">{ __( 'Payment', 'slotdesk' ) }</h3>
				<div className="sw-form-grid">
					<Field label={ __( 'Customers pay', 'slotdesk' ) }>
						{ ( id ) => (
							<select id={ id } className="sw-input" value={ s.payment || '' } onChange={ ( e ) => set( { payment: e.target.value } ) }>
								<option value="">{ payment === 'woocommerce' ? __( 'Default (online)', 'slotdesk' ) : __( 'Default (on the spot)', 'slotdesk' ) }</option>
								<option value="online">{ __( 'Online when booking', 'slotdesk' ) }</option>
								<option value="none">{ __( 'On the spot', 'slotdesk' ) }</option>
							</select>
						) }
					</Field>
					<Field label={ __( 'Deposit', 'slotdesk' ) }>
						{ ( id ) => (
							<select id={ id } className="sw-input" value={ dep.type } onChange={ ( e ) => set( { deposit: { ...dep, type: e.target.value } } ) }>
								<option value="">{ __( 'As in settings', 'slotdesk' ) }</option>
								<option value="none">{ __( 'No deposit: pay in full', 'slotdesk' ) }</option>
								<option value="percent">{ __( 'Percentage of the total', 'slotdesk' ) }</option>
								<option value="fixed">{ __( 'Fixed amount', 'slotdesk' ) }</option>
							</select>
						) }
					</Field>
					{ ( dep.type === 'percent' || dep.type === 'fixed' ) && (
						<Field label={ dep.type === 'percent' ? __( 'Deposit %', 'slotdesk' ) : __( 'Deposit amount', 'slotdesk' ) }>
							{ ( id ) => <NumberInput id={ id } value={ dep.value } min={ 0 } max={ dep.type === 'percent' ? 100 : undefined } step={ dep.type === 'percent' ? 1 : 0.01 } suffix={ dep.type === 'percent' ? '%' : '' } onChange={ ( v ) => set( { deposit: { ...dep, value: v } } ) } /> }
						</Field>
					) }
				</div>
				<p className="sw-muted">{ __( 'With a deposit, customers pay that part online and the rest on the day. You record the rest in the booking.', 'slotdesk' ) }</p>
			</section>
		</div>
	);
}

// ---------------------------------------------------------------------------
// Pricing section
// ---------------------------------------------------------------------------

export default function Pricing( { tab, ctx } ) {
	const t = tab === 'coupons' ? 'coupons' : 'rules';
	return (
		<div className="sw-stack">
			<PageHead title={ __( 'Pricing', 'slotdesk' ) } subtitle={ __( 'Seasonal and weekend prices, group and long-stay discounts, and discount codes.', 'slotdesk' ) } />
			<div className="sw-tabs" role="tablist">
				<a role="tab" aria-selected={ t === 'rules' } href="#/pricing/rules">
					{ __( 'Price rules', 'slotdesk' ) }
				</a>
				<a role="tab" aria-selected={ t === 'coupons' } href="#/pricing/coupons">
					{ __( 'Discount codes', 'slotdesk' ) }
				</a>
			</div>
			{ t === 'rules' ? <Rules ctx={ ctx } /> : <Coupons ctx={ ctx } /> }
		</div>
	);
}

const servicesLabel = ( ids, ctx ) => ( ids.length ? ids.map( ( id ) => ( ctx.services.find( ( s ) => s.id === id ) || {} ).name ).filter( Boolean ).join( ', ' ) : __( 'All services', 'slotdesk' ) );

function ServicePick( { value, onChange, ctx } ) {
	return (
		<fieldset className="sw-fieldset">
			<legend>{ __( 'Services', 'slotdesk' ) }</legend>
			<div className="sw-chips-pick">
				<label className="sw-check">
					<input type="checkbox" checked={ ! value.length } onChange={ () => onChange( [] ) } /> { __( 'All services', 'slotdesk' ) }
				</label>
				{ ctx.services.map( ( s ) => (
					<label key={ s.id } className="sw-check">
						<input type="checkbox" checked={ value.includes( s.id ) } onChange={ ( e ) => onChange( e.target.checked ? [ ...value, s.id ] : value.filter( ( x ) => x !== s.id ) ) } /> { s.name }
					</label>
				) ) }
			</div>
		</fieldset>
	);
}

// ---- Rules ------------------------------------------------------------

const ruleEffect = ( r ) =>
	r.adjust === 'set'
		? sprintf( __( 'Price %s', 'slotdesk' ), money( r.amount ) )
		: r.adjust === 'fixed'
		? ( r.amount >= 0 ? '+' : '−' ) + money( Math.abs( r.amount ) )
		: ( r.amount >= 0 ? '+' : '−' ) + Math.abs( r.amount ) + '%';

function ruleWhen( r ) {
	const parts = [];
	if ( r.from || r.to ) {
		parts.push( `${ r.from ? formatDate( r.from, { day: 'numeric', month: 'short' } ) : '…' } – ${ r.to ? formatDate( r.to, { day: 'numeric', month: 'short', year: 'numeric' } ) : '…' }` );
	}
	if ( r.weekdays.length ) {
		parts.push( WEEKDAYS().filter( ( [ d ] ) => r.weekdays.includes( d ) ).map( ( [ , l ] ) => l.slice( 0, 3 ) ).join( ', ' ) );
	}
	if ( r.minQty ) {
		parts.push( sprintf( __( '%d+ guests', 'slotdesk' ), r.minQty ) );
	}
	if ( r.minNights ) {
		parts.push( sprintf( __( '%d+ nights', 'slotdesk' ), r.minNights ) );
	}
	return parts.length ? parts.join( ' · ' ) : __( 'Always', 'slotdesk' );
}

const PRESETS = () => [
	{ label: __( 'Weekend price', 'slotdesk' ), rule: { name: __( 'Weekend price', 'slotdesk' ), weekdays: [ 6, 7 ], adjust: 'percent', amount: 20 } },
	{ label: __( 'High season', 'slotdesk' ), rule: { name: __( 'High season', 'slotdesk' ), from: '', to: '', adjust: 'percent', amount: 25 } },
	{ label: __( 'Group discount', 'slotdesk' ), rule: { name: __( 'Group discount', 'slotdesk' ), minQty: 4, adjust: 'percent', amount: -10 } },
	{ label: __( 'Long stay discount', 'slotdesk' ), rule: { name: __( 'Long stay discount', 'slotdesk' ), minNights: 7, adjust: 'percent', amount: -15 } },
];

function Rules( { ctx } ) {
	const { data, error, reload } = useResource( '/admin/price-rules' );
	const [ editing, setEditing ] = useState( null );
	if ( error ) {
		return <ErrorBox message={ error } onRetry={ () => reload() } />;
	}
	if ( ! data ) {
		return <Spinner />;
	}
	const blank = { name: '', services: [], from: '', to: '', weekdays: [], minQty: 0, minNights: 0, adjust: 'percent', amount: 10, active: true, position: data.length };
	return (
		<div className="sw-stack">
			<div className="sw-card sw-form-card">
				<p className="sw-muted">{ __( 'Rules change the price of a service on certain dates or for bigger bookings. Rentals are priced night by night, so a stay over a weekend gets the weekend price only for those nights. Rules apply top to bottom.', 'slotdesk' ) }</p>
				<div className="sw-presets">
					{ PRESETS().map( ( p ) => (
						<Button key={ p.label } variant="secondary" className="sw-button--small" onClick={ () => setEditing( { ...blank, ...p.rule } ) }>
							+ { p.label }
						</Button>
					) ) }
					<Button className="sw-button--small" onClick={ () => setEditing( blank ) }>
						+ { __( 'Custom rule', 'slotdesk' ) }
					</Button>
				</div>
			</div>
			<div className="sw-card sw-card--table">
				{ data.length ? (
					<table className="sw-table">
						<thead>
							<tr>
								<th>{ __( 'Rule', 'slotdesk' ) }</th>
								<th>{ __( 'When', 'slotdesk' ) }</th>
								<th>{ __( 'Change', 'slotdesk' ) }</th>
								<th>{ __( 'Services', 'slotdesk' ) }</th>
								<th />
							</tr>
						</thead>
						<tbody>
							{ data.map( ( r ) => (
								<tr key={ r.id } className={ `sw-row ${ r.active ? '' : 'is-muted' }` } tabIndex="0" onClick={ () => setEditing( r ) } onKeyDown={ ( e ) => e.key === 'Enter' && setEditing( r ) }>
									<td>
										<strong>{ r.name }</strong>
									</td>
									<td>{ ruleWhen( r ) }</td>
									<td>
										<span className={ `sw-delta ${ r.adjust !== 'set' && r.amount < 0 ? 'is-down' : '' }` }>{ ruleEffect( r ) }</span>
									</td>
									<td className="sw-muted">{ servicesLabel( r.services, ctx ) }</td>
									<td className="sw-num">{ ! r.active && <span className="sw-badge">{ __( 'Off', 'slotdesk' ) }</span> }</td>
								</tr>
							) ) }
						</tbody>
					</table>
				) : (
					<p className="sw-empty">{ __( 'No price rules. Every booking uses the price set on the service.', 'slotdesk' ) }</p>
				) }
			</div>
			{ editing && (
				<RuleDialog
					rule={ editing }
					ctx={ ctx }
					onClose={ () => setEditing( null ) }
					onSaved={ () => {
						setEditing( null );
						reload( true );
					} }
				/>
			) }
		</div>
	);
}

function RuleDialog( { rule, ctx, onClose, onSaved } ) {
	const [ r, setR ] = useState( rule );
	const [ busy, setBusy ] = useState( false );
	const [ error, setError ] = useState( '' );
	const set = ( patch ) => setR( { ...r, ...patch } );
	const save = () => {
		setBusy( true );
		setError( '' );
		( r.id ? put( '/admin/price-rules/' + r.id, r ) : post( '/admin/price-rules', r ) )
			.then( () => {
				ctx.toast( __( 'Rule saved.', 'slotdesk' ) );
				onSaved();
			} )
			.catch( ( e ) => setError( errorMessage( e ) ) )
			.finally( () => setBusy( false ) );
	};
	const remove = () =>
		del( '/admin/price-rules/' + r.id )
			.then( () => {
				ctx.toast( __( 'Rule deleted.', 'slotdesk' ) );
				onSaved();
			} )
			.catch( ( e ) => setError( errorMessage( e ) ) );
	return (
		<Dialog
			title={ r.id ? __( 'Edit price rule', 'slotdesk' ) : __( 'New price rule', 'slotdesk' ) }
			onClose={ onClose }
			drawer
			footer={
				<>
					{ r.id && (
						<Button variant="danger" onClick={ remove }>
							{ __( 'Delete', 'slotdesk' ) }
						</Button>
					) }
					<span className="sw-grow" />
					<Button variant="secondary" onClick={ onClose }>
						{ __( 'Cancel', 'slotdesk' ) }
					</Button>
					<Button busy={ busy } onClick={ save }>
						{ __( 'Save rule', 'slotdesk' ) }
					</Button>
				</>
			}
		>
			<Field label={ __( 'Name customers see', 'slotdesk' ) } hint={ __( 'Shown as a line in the price, e.g. "Weekend price".', 'slotdesk' ) }>
				{ ( id ) => <input id={ id } className="sw-input" value={ r.name } onChange={ ( e ) => set( { name: e.target.value } ) } /> }
			</Field>
			<div className="sw-form-grid">
				<Field label={ __( 'Change the price', 'slotdesk' ) }>
					{ ( id ) => (
						<select id={ id } className="sw-input" value={ r.adjust } onChange={ ( e ) => set( { adjust: e.target.value } ) }>
							<option value="percent">{ __( 'By a percentage', 'slotdesk' ) }</option>
							<option value="fixed">{ __( 'By an amount', 'slotdesk' ) }</option>
							<option value="set">{ __( 'To a set price', 'slotdesk' ) }</option>
						</select>
					) }
				</Field>
				<Field label={ r.adjust === 'set' ? __( 'New price', 'slotdesk' ) : __( 'Change', 'slotdesk' ) } hint={ r.adjust === 'set' ? '' : __( 'Negative for a discount, e.g. -10.', 'slotdesk' ) }>
					{ ( id ) => <NumberInput id={ id } value={ r.amount } step={ r.adjust === 'percent' ? 1 : 0.01 } suffix={ r.adjust === 'percent' ? '%' : '' } onChange={ ( v ) => set( { amount: v } ) } /> }
				</Field>
			</div>
			<div className="sw-form-grid">
				<Field label={ __( 'From date', 'slotdesk' ) }>{ ( id ) => <input id={ id } className="sw-input" type="date" value={ r.from || '' } onChange={ ( e ) => set( { from: e.target.value } ) } /> }</Field>
				<Field label={ __( 'To date', 'slotdesk' ) }>{ ( id ) => <input id={ id } className="sw-input" type="date" min={ r.from || undefined } value={ r.to || '' } onChange={ ( e ) => set( { to: e.target.value } ) } /> }</Field>
			</div>
			<fieldset className="sw-fieldset">
				<legend>{ __( 'Only on these days (none = every day)', 'slotdesk' ) }</legend>
				<div className="sw-days">
					{ WEEKDAYS().map( ( [ d, l ] ) => (
						<label key={ d } className="sw-check">
							<input type="checkbox" checked={ r.weekdays.includes( d ) } onChange={ ( e ) => set( { weekdays: e.target.checked ? [ ...r.weekdays, d ] : r.weekdays.filter( ( x ) => x !== d ) } ) } /> { l.slice( 0, 3 ) }
						</label>
					) ) }
				</div>
			</fieldset>
			<div className="sw-form-grid">
				<Field label={ __( 'From how many guests', 'slotdesk' ) } hint={ __( '0 = any number.', 'slotdesk' ) }>{ ( id ) => <NumberInput id={ id } value={ r.minQty } min={ 0 } onChange={ ( v ) => set( { minQty: v } ) } /> }</Field>
				<Field label={ __( 'From how many nights', 'slotdesk' ) } hint={ __( 'Rentals only. 0 = any stay.', 'slotdesk' ) }>{ ( id ) => <NumberInput id={ id } value={ r.minNights } min={ 0 } onChange={ ( v ) => set( { minNights: v } ) } /> }</Field>
			</div>
			<ServicePick value={ r.services } onChange={ ( v ) => set( { services: v } ) } ctx={ ctx } />
			<Toggle checked={ r.active } onChange={ ( v ) => set( { active: v } ) } label={ __( 'Rule is on', 'slotdesk' ) } />
			{ error && <ErrorBox message={ error } /> }
		</Dialog>
	);
}

// ---- Coupons ------------------------------------------------------------

function Coupons( { ctx } ) {
	const { data, error, reload } = useResource( '/admin/coupons' );
	const [ editing, setEditing ] = useState( null );
	if ( error ) {
		return <ErrorBox message={ error } onRetry={ () => reload() } />;
	}
	if ( ! data ) {
		return <Spinner />;
	}
	const today = ctx.today;
	const state = ( c ) => {
		if ( ! c.active ) {
			return [ 'off', __( 'Off', 'slotdesk' ) ];
		}
		if ( c.to && c.to < today ) {
			return [ 'off', __( 'Expired', 'slotdesk' ) ];
		}
		if ( c.maxUses && c.used >= c.maxUses ) {
			return [ 'off', __( 'Used up', 'slotdesk' ) ];
		}
		if ( c.from && c.from > today ) {
			return [ 'pending', __( 'Starts later', 'slotdesk' ) ];
		}
		return [ 'approved', __( 'Active', 'slotdesk' ) ];
	};
	return (
		<div className="sw-stack">
			<div>
				<Button onClick={ () => setEditing( { code: '', kind: 'percent', amount: 10, from: '', to: '', maxUses: 0, minTotal: 0, services: [], active: true, note: '' } ) }>
					+ { __( 'New code', 'slotdesk' ) }
				</Button>
			</div>
			<div className="sw-card sw-card--table">
				{ data.length ? (
					<table className="sw-table">
						<thead>
							<tr>
								<th>{ __( 'Code', 'slotdesk' ) }</th>
								<th>{ __( 'Discount', 'slotdesk' ) }</th>
								<th>{ __( 'Valid', 'slotdesk' ) }</th>
								<th className="sw-num">{ __( 'Used', 'slotdesk' ) }</th>
								<th>{ __( 'Status', 'slotdesk' ) }</th>
							</tr>
						</thead>
						<tbody>
							{ data.map( ( c ) => {
								const [ k, l ] = state( c );
								return (
									<tr key={ c.id } className="sw-row" tabIndex="0" onClick={ () => setEditing( c ) } onKeyDown={ ( e ) => e.key === 'Enter' && setEditing( c ) }>
										<td>
											<code className="sw-code">{ c.code }</code>
											{ c.note && <span className="sw-muted sw-sub">{ c.note }</span> }
										</td>
										<td>
											{ c.kind === 'percent' ? `${ c.amount }%` : money( c.amount ) }
											<span className="sw-muted sw-sub">{ servicesLabel( c.services, ctx ) }</span>
										</td>
										<td>{ c.from || c.to ? `${ c.from ? formatDate( c.from, { day: 'numeric', month: 'short' } ) : '…' } – ${ c.to ? formatDate( c.to ) : '…' }` : __( 'No end date', 'slotdesk' ) }</td>
										<td className="sw-num">
											{ c.used }
											{ c.maxUses ? ` / ${ c.maxUses }` : '' }
										</td>
										<td>
											<span className={ `sw-badge sw-badge--${ k }` }>{ l }</span>
										</td>
									</tr>
								);
							} ) }
						</tbody>
					</table>
				) : (
					<p className="sw-empty">{ __( 'No discount codes yet.', 'slotdesk' ) }</p>
				) }
			</div>
			{ editing && (
				<CouponDialog
					coupon={ editing }
					ctx={ ctx }
					onClose={ () => setEditing( null ) }
					onSaved={ () => {
						setEditing( null );
						reload( true );
					} }
				/>
			) }
		</div>
	);
}

function CouponDialog( { coupon, ctx, onClose, onSaved } ) {
	const [ c, setC ] = useState( coupon );
	const [ busy, setBusy ] = useState( false );
	const [ error, setError ] = useState( '' );
	const set = ( patch ) => setC( { ...c, ...patch } );
	const save = () => {
		setBusy( true );
		setError( '' );
		( c.id ? put( '/admin/coupons/' + c.id, c ) : post( '/admin/coupons', c ) )
			.then( () => {
				ctx.toast( __( 'Code saved.', 'slotdesk' ) );
				onSaved();
			} )
			.catch( ( e ) => setError( errorMessage( e ) ) )
			.finally( () => setBusy( false ) );
	};
	const remove = () =>
		del( '/admin/coupons/' + c.id )
			.then( ( r ) => {
				ctx.toast( r.deleted ? __( 'Code deleted.', 'slotdesk' ) : __( 'This code was used, so it was switched off instead.', 'slotdesk' ) );
				onSaved();
			} )
			.catch( ( e ) => setError( errorMessage( e ) ) );
	const random = () => set( { code: Math.random().toString( 36 ).slice( 2, 8 ).toUpperCase() } );
	return (
		<Dialog
			title={ c.id ? __( 'Edit discount code', 'slotdesk' ) : __( 'New discount code', 'slotdesk' ) }
			onClose={ onClose }
			drawer
			footer={
				<>
					{ c.id && (
						<Button variant="danger" onClick={ remove }>
							{ __( 'Delete', 'slotdesk' ) }
						</Button>
					) }
					<span className="sw-grow" />
					<Button variant="secondary" onClick={ onClose }>
						{ __( 'Cancel', 'slotdesk' ) }
					</Button>
					<Button busy={ busy } onClick={ save }>
						{ __( 'Save code', 'slotdesk' ) }
					</Button>
				</>
			}
		>
			<Field label={ __( 'Code', 'slotdesk' ) }>
				{ ( id ) => (
					<span className="sw-price-input">
						<input id={ id } className="sw-input sw-input--code" value={ c.code } onChange={ ( e ) => set( { code: e.target.value.toUpperCase() } ) } placeholder="SPRING10" />
						<Button variant="secondary" onClick={ random }>
							{ __( 'Generate', 'slotdesk' ) }
						</Button>
					</span>
				) }
			</Field>
			<div className="sw-form-grid">
				<Field label={ __( 'Discount', 'slotdesk' ) }>
					{ ( id ) => (
						<select id={ id } className="sw-input" value={ c.kind } onChange={ ( e ) => set( { kind: e.target.value } ) }>
							<option value="percent">{ __( 'Percentage', 'slotdesk' ) }</option>
							<option value="fixed">{ __( 'Fixed amount', 'slotdesk' ) }</option>
						</select>
					) }
				</Field>
				<Field label={ c.kind === 'percent' ? __( 'Percent off', 'slotdesk' ) : __( 'Amount off', 'slotdesk' ) }>
					{ ( id ) => <NumberInput id={ id } value={ c.amount } min={ 0 } max={ c.kind === 'percent' ? 100 : undefined } step={ c.kind === 'percent' ? 1 : 0.01 } suffix={ c.kind === 'percent' ? '%' : '' } onChange={ ( v ) => set( { amount: v } ) } /> }
				</Field>
				<Field label={ __( 'Valid from', 'slotdesk' ) }>{ ( id ) => <input id={ id } className="sw-input" type="date" value={ c.from || '' } onChange={ ( e ) => set( { from: e.target.value } ) } /> }</Field>
				<Field label={ __( 'Valid until', 'slotdesk' ) }>{ ( id ) => <input id={ id } className="sw-input" type="date" value={ c.to || '' } onChange={ ( e ) => set( { to: e.target.value } ) } /> }</Field>
				<Field label={ __( 'How many times', 'slotdesk' ) } hint={ __( '0 = unlimited.', 'slotdesk' ) }>{ ( id ) => <NumberInput id={ id } value={ c.maxUses } min={ 0 } onChange={ ( v ) => set( { maxUses: v } ) } /> }</Field>
				<Field label={ __( 'Minimum booking', 'slotdesk' ) }>{ ( id ) => <NumberInput id={ id } value={ c.minTotal } min={ 0 } step={ 0.01 } onChange={ ( v ) => set( { minTotal: v } ) } /> }</Field>
			</div>
			<ServicePick value={ c.services } onChange={ ( v ) => set( { services: v } ) } ctx={ ctx } />
			<Field label={ __( 'Note for yourself', 'slotdesk' ) }>{ ( id ) => <input id={ id } className="sw-input" value={ c.note } onChange={ ( e ) => set( { note: e.target.value } ) } placeholder={ __( 'Instagram campaign…', 'slotdesk' ) } /> }</Field>
			<Toggle checked={ c.active } onChange={ ( v ) => set( { active: v } ) } label={ __( 'Code works', 'slotdesk' ) } />
			{ c.id > 0 && <p className="sw-muted">{ sprintf( _n( 'Used %d time.', 'Used %d times.', c.used, 'slotdesk' ), c.used ) }</p> }
			{ error && <ErrorBox message={ error } /> }
		</Dialog>
	);
}
