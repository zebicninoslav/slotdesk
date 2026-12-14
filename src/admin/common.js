/**
 * Bits shared by the admin screens.
 */
import { useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { initials } from '../shared/format';

export const STATUS = {
	pending: () => __( 'Pending', 'slotdesk' ),
	approved: () => __( 'Approved', 'slotdesk' ),
	cancelled: () => __( 'Cancelled', 'slotdesk' ),
	rejected: () => __( 'Rejected', 'slotdesk' ),
	no_show: () => __( 'No-show', 'slotdesk' ),
};

export const TYPES = {
	appointment: { label: () => __( 'Appointment', 'slotdesk' ), hint: () => __( 'A time with a staff member: haircut, consultation, massage, lesson.', 'slotdesk' ) },
	event: { label: () => __( 'Event', 'slotdesk' ), hint: () => __( 'Set dates with a number of seats: class, tour, workshop.', 'slotdesk' ) },
	rental: { label: () => __( 'Rental', 'slotdesk' ), hint: () => __( 'Whole nights or days of something you have a few of: room, boat, bike.', 'slotdesk' ) },
};

export function StatusBadge( { status } ) {
	return <span className={ `sw-badge sw-badge--${ status }` }>{ STATUS[ status ] ? STATUS[ status ]() : status }</span>;
}

export function TypeBadge( { type } ) {
	return <span className={ `sw-type sw-type--${ type }` }>{ TYPES[ type ].label() }</span>;
}

export function Avatar( { person, size = 32 } ) {
	if ( ! person ) {
		return null;
	}
	return person.image ? (
		<img className="sw-avatar" src={ person.image } alt="" width={ size } height={ size } style={ { width: size, height: size } } />
	) : (
		<span className="sw-avatar" style={ { background: person.color, width: size, height: size, fontSize: size * 0.38 } } aria-hidden="true">
			{ initials( person.name ) }
		</span>
	);
}

export function PageHead( { title, subtitle, children } ) {
	return (
		<div className="sw-page-head">
			<div>
				<h2 className="sw-page-title">{ title }</h2>
				{ subtitle && <p className="sw-page-subtitle">{ subtitle }</p> }
			</div>
			{ children && <div className="sw-page-actions">{ children }</div> }
		</div>
	);
}

export function Toggle( { checked, onChange, label, hint } ) {
	return (
		<label className="sw-toggle">
			<input type="checkbox" checked={ !! checked } onChange={ ( e ) => onChange( e.target.checked ) } />
			<span className="sw-toggle__track" aria-hidden="true" />
			<span className="sw-toggle__text">
				<span>{ label }</span>
				{ hint && <small>{ hint }</small> }
			</span>
		</label>
	);
}

/** Number input that keeps the typed text until blur. */
export function NumberInput( { value, onChange, min, max, step = 1, suffix, id } ) {
	return (
		<span className="sw-number">
			<input
				id={ id }
				className="sw-input"
				type="number"
				min={ min }
				max={ max }
				step={ step }
				value={ value === undefined || value === null ? '' : value }
				onChange={ ( e ) => onChange( e.target.value === '' ? '' : Number( e.target.value ) ) }
			/>
			{ suffix && <span className="sw-number__suffix">{ suffix }</span> }
		</span>
	);
}

/** Picks an image from the media library (when WordPress media is loaded). */
export function ImagePicker( { imageId, image, onChange } ) {
	const [ preview, setPreview ] = useState( image );
	const media = window.wp && window.wp.media;
	const open = () => {
		const frame = media( { title: __( 'Choose an image', 'slotdesk' ), library: { type: 'image' }, multiple: false } );
		frame.on( 'select', () => {
			const a = frame.state().get( 'selection' ).first().toJSON();
			setPreview( ( a.sizes && a.sizes.medium ? a.sizes.medium.url : a.url ) || '' );
			onChange( a.id );
		} );
		frame.open();
	};
	return (
		<div className="sw-image-picker">
			{ preview && imageId ? <img src={ preview } alt="" /> : <span className="sw-image-picker__empty">{ __( 'No image', 'slotdesk' ) }</span> }
			<div className="sw-image-picker__actions">
				{ media && (
					<button type="button" className="sw-button sw-button--secondary sw-button--small" onClick={ open }>
						{ imageId ? __( 'Change', 'slotdesk' ) : __( 'Choose image', 'slotdesk' ) }
					</button>
				) }
				{ !! imageId && (
					<button type="button" className="sw-link" onClick={ () => onChange( 0 ) }>
						{ __( 'Remove', 'slotdesk' ) }
					</button>
				) }
			</div>
		</div>
	);
}

export const WEEKDAYS = () => [
	[ 1, __( 'Monday', 'slotdesk' ) ],
	[ 2, __( 'Tuesday', 'slotdesk' ) ],
	[ 3, __( 'Wednesday', 'slotdesk' ) ],
	[ 4, __( 'Thursday', 'slotdesk' ) ],
	[ 5, __( 'Friday', 'slotdesk' ) ],
	[ 6, __( 'Saturday', 'slotdesk' ) ],
	[ 7, __( 'Sunday', 'slotdesk' ) ],
];
