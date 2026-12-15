/**
 * Vybog Slider â€” visual builder (RevSlider-style UI + video layer support).
 * Vanilla JS + jQuery (already loaded by WP) for AJAX + WP media modal.
 */
( function ( $ ) {
	'use strict';

	var ANIM_OPTIONS = [
		[ 'none',               'None' ],
		[ 'fade',               'Fade' ],
		[ 'fade-out-delayed',   'Fade Out After Delay (Subtext Overlay)' ],
		[ 'grayscale-to-color', 'Grayscale to Color Reveal' ],
		[ 'slide-left',         'Slide from Left' ],
		[ 'slide-right',        'Slide from Right' ],
		[ 'slide-up',           'Slide from Bottom' ],
		[ 'slide-down',         'Slide from Top' ],
		[ 'zoom',               'Zoom' ],
	];

	var EASING_OPTIONS = [
		[ 'ease-out',    'Ease Out' ],
		[ 'ease',        'Ease' ],
		[ 'ease-in-out', 'Ease In Out' ],
		[ 'linear',      'Linear' ],
		[ 'back',        'Back (overshoot)' ],
	];

	var TRANSITION_OPTIONS = [
		[ 'fade',            'Fade / Crossfade' ],
		[ 'emerge-color',    'Grayscale to Color Reveal (Cinematic)' ],
		[ 'slide',           'Slide Horizontal' ],
		[ 'slide-vertical',  'Slide Vertical' ],
		[ 'zoom',            'Zoom In (Scale Up)' ],
		[ 'zoom-out',        'Zoom Out (Scale Down)' ],
		[ 'flip-horizontal', '3D Flip Horizontal' ],
		[ 'flip-vertical',   '3D Flip Vertical' ],
		[ 'cube',            '3D Cube Effect' ],
		[ 'rotate',          'Rotate & Scale' ],
		[ 'skew',            'Skew & Slide' ],
		[ 'parallax',        'Parallax Depth Slide' ],
		[ 'none',            'None (Instant Cut)' ],
	];

	var TRANSITION_EASING_OPTIONS = [
		[ 'ease',        'Smooth (Ease)' ],
		[ 'ease-in-out', 'Ease In Out' ],
		[ 'ease-out',    'Snappy (Ease Out)' ],
		[ 'ease-in',     'Ease In' ],
		[ 'spring',      'Fluid Spring' ],
		[ 'back',        'Bounce / Overshoot' ],
		[ 'linear',      'Linear' ],
	];

	/* ------------------------------------------------------------------ */
	/*  Helpers                                                             */
	/* ------------------------------------------------------------------ */

	function uid( prefix ) {
		return prefix + '-' + Math.random().toString( 36 ).slice( 2, 9 );
	}

	function parseColor( val ) {
		val = ( val || '' ).trim();
		var hex = '#000000';
		var alpha = 100;
		
		if ( val.indexOf( '#' ) === 0 ) {
			if ( val.length === 4 ) {
				hex = '#' + val[1] + val[1] + val[2] + val[2] + val[3] + val[3];
			} else if ( val.length === 5 ) {
				hex = '#' + val[1] + val[1] + val[2] + val[2] + val[3] + val[3];
				alpha = Math.round( ( parseInt( val[4] + val[4], 16 ) / 255 ) * 100 );
			} else if ( val.length === 7 ) {
				hex = val;
			} else if ( val.length === 9 ) {
				hex = val.slice( 0, 7 );
				alpha = Math.round( ( parseInt( val.slice( 7, 9 ), 16 ) / 255 ) * 100 );
			}
		} else if ( val.indexOf( 'rgb' ) === 0 ) {
			var matches = val.match( /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([0-9.]+)\s*)?\)/i );
			if ( matches ) {
				var r = parseInt( matches[1], 10 );
				var g = parseInt( matches[2], 10 );
				var b = parseInt( matches[3], 10 );
				var a = matches[4] !== undefined ? parseFloat( matches[4] ) : 1.0;
				
				var toHex = function( c ) {
					var h = c.toString( 16 );
					return h.length === 1 ? '0' + h : h;
				};
				hex = '#' + toHex( r ) + toHex( g ) + toHex( b );
				alpha = Math.round( a * 100 );
			}
		}
		return { hex: hex, alpha: alpha };
	}

	function hsb2rgb( h, s, v ) {
		h = h % 360;
		s = s / 100;
		v = v / 100;
		var c = v * s;
		var x = c * ( 1 - Math.abs( ( h / 60 ) % 2 - 1 ) );
		var m = v - c;
		var r = 0, g = 0, b = 0;
		if ( h >= 0 && h < 60 ) {
			r = c; g = x; b = 0;
		} else if ( h >= 60 && h < 120 ) {
			r = x; g = c; b = 0;
		} else if ( h >= 120 && h < 180 ) {
			r = 0; g = c; b = x;
		} else if ( h >= 180 && h < 240 ) {
			r = 0; g = x; b = c;
		} else if ( h >= 240 && h < 300 ) {
			r = x; g = 0; b = c;
		} else if ( h >= 300 && h < 360 ) {
			r = c; g = 0; b = x;
		}
		return {
			r: Math.round( ( r + m ) * 255 ),
			g: Math.round( ( g + m ) * 255 ),
			b: Math.round( ( b + m ) * 255 )
		};
	}

	function rgb2hsb( r, g, b ) {
		r /= 255;
		g /= 255;
		b /= 255;
		var max = Math.max( r, g, b );
		var min = Math.min( r, g, b );
		var h, s, v = max;
		var d = max - min;
		s = max === 0 ? 0 : d / max;
		if ( max === min ) {
			h = 0;
		} else {
			switch ( max ) {
				case r: h = ( g - b ) / d + ( g < b ? 6 : 0 ); break;
				case g: h = ( b - r ) / d + 2; break;
				case b: h = ( r - g ) / d + 4; break;
			}
			h /= 6;
		}
		return {
			h: Math.round( h * 360 ),
			s: Math.round( s * 100 ),
			v: Math.round( v * 100 )
		};
	}

	function setupDrag( element, onDrag ) {
		var startDrag = function ( e ) {
			e.preventDefault();
			var rect = element.getBoundingClientRect();
			var update = function ( evt ) {
				var clientX = evt.touches ? evt.touches[0].clientX : evt.clientX;
				var clientY = evt.touches ? evt.touches[0].clientY : evt.clientY;
				var x = clientX - rect.left;
				var y = clientY - rect.top;
				onDrag( x, y, rect.width, rect.height );
			};
			update( e );
			
			var onMove = function ( evt ) {
				update( evt );
			};
			var onEnd = function () {
				window.removeEventListener( 'mousemove', onMove );
				window.removeEventListener( 'mouseup', onEnd );
				window.removeEventListener( 'touchmove', onMove );
				window.removeEventListener( 'touchend', onEnd );
			};
			window.addEventListener( 'mousemove', onMove );
			window.addEventListener( 'mouseup', onEnd );
			window.addEventListener( 'touchmove', onMove, { passive: false } );
			window.addEventListener( 'touchend', onEnd );
		};
		element.addEventListener( 'mousedown', startDrag );
		element.addEventListener( 'touchstart', startDrag, { passive: false } );
	}

	function el( tag, attrs, children ) {
		var node = document.createElement( tag );
		attrs = attrs || {};
		Object.keys( attrs ).forEach( function ( key ) {
			if ( key === 'class' ) {
				node.className = attrs[ key ];
			} else if ( key === 'disabled' ) {
				if ( attrs[ key ] ) {
					node.disabled = true;
					node.setAttribute( 'disabled', 'disabled' );
				} else {
					node.disabled = false;
					node.removeAttribute( 'disabled' );
				}
			} else if ( key === 'html' ) {
				node.innerHTML = attrs[ key ];
			} else if ( key === 'value' && ( tag === 'input' || tag === 'textarea' || tag === 'select' ) ) {
				node.value = attrs[ key ];
				node.setAttribute( key, attrs[ key ] );
			} else if ( key.indexOf( 'on' ) === 0 && typeof attrs[ key ] === 'function' ) {
				node.addEventListener( key.slice( 2 ), attrs[ key ] );
			} else {
				node.setAttribute( key, attrs[ key ] );
			}
		} );
		( children || [] ).forEach( function ( child ) {
			if ( typeof child === 'string' ) {
				node.appendChild( document.createTextNode( child ) );
			} else if ( child ) {
				node.appendChild( child );
			}
		} );
		return node;
	}

	function svgIcon( path ) {
		var svg = document.createElementNS( 'http://www.w3.org/2000/svg', 'svg' );
		svg.setAttribute( 'viewBox', '0 0 20 20' );
		svg.setAttribute( 'fill', 'currentColor' );
		svg.style.width  = '13px';
		svg.style.height = '13px';
		svg.innerHTML = path;
		return svg;
	}

	/* ------------------------------------------------------------------ */
	/*  Undo/Redo stack                                                     */
	/* ------------------------------------------------------------------ */

	var History = {
		stack: [],
		pointer: -1,
		MAX: 20,

		push: function ( config ) {
			// Drop any redo states
			this.stack = this.stack.slice( 0, this.pointer + 1 );
			this.stack.push( JSON.stringify( config ) );
			if ( this.stack.length > this.MAX ) {
				this.stack.shift();
			}
			this.pointer = this.stack.length - 1;
			this.updateButtons();
		},

		undo: function () {
			if ( this.pointer <= 0 ) return null;
			this.pointer--;
			this.updateButtons();
			return JSON.parse( this.stack[ this.pointer ] );
		},

		redo: function () {
			if ( this.pointer >= this.stack.length - 1 ) return null;
			this.pointer++;
			this.updateButtons();
			return JSON.parse( this.stack[ this.pointer ] );
		},

		canUndo: function () { return this.pointer > 0; },
		canRedo: function () { return this.pointer < this.stack.length - 1; },

		updateButtons: function () {
			var undoBtn = document.getElementById( 'vybog-undo-btn' );
			var redoBtn = document.getElementById( 'vybog-redo-btn' );
			if ( undoBtn ) undoBtn.disabled = ! this.canUndo();
			if ( redoBtn ) redoBtn.disabled = ! this.canRedo();
		},
	};

	/* ------------------------------------------------------------------ */
	/*  App state                                                           */
	/* ------------------------------------------------------------------ */

	var App = {
		sliderId:          0,
		config:            null,
		meta:              null,   // { title, slug, shortcode }
		currentSlideIndex: 0,
		selection:         null,   // { type: 'layer', id } | { type: 'slide' } | null
		dirty:             false,
		activeTab:         'title',
		activeDevice:      'desktop',
		animTabSubMode:    'slide',

		init: function () {
			var builderEl = document.getElementById( 'vybog-builder' );
			if ( ! builderEl ) return;

			this.sliderId = parseInt( builderEl.getAttribute( 'data-slider-id' ), 10 );

			var initialJson = document.getElementById( 'vybog-initial-config' ).textContent;
			this.config     = JSON.parse( initialJson );
			this.ensureResponsiveSettings();

			var metaEl = document.getElementById( 'vybog-slider-meta' );
			this.meta  = metaEl ? JSON.parse( metaEl.textContent ) : {};

			if ( ! this.config.slides.length ) {
				this.config.slides.push( this.newSlide() );
			}

			History.push( this.config );

			this.bindGlobalActions();
			this.bindTabActions();
			this.buildTimelineRuler();
			this.renderAll();
			this.loadConfigFonts();
			this.updateDeviceMenu();
			this.selectSlideSettings();
			this.applyCustomCssPreview( ( this.config.settings && this.config.settings.customCss ) || '' );

			window.addEventListener( 'beforeunload', function ( e ) {
				if ( App.dirty ) {
					e.preventDefault();
					e.returnValue = '';
				}
			} );
		},

		/* ---------------------------------------------------------------- */
		/*  Data factories                                                   */
		/* ---------------------------------------------------------------- */

		newSlide: function () {
			return {
				id:         uid( 'slide' ),
				background: {
					type:          'color',
					image:         '',
					color:         '#222222',
					fit:           'cover',
					videoSrc:      '',
					videoAutoplay: true,
					videoLoop:     true,
					videoMuted:    true,
					url:           '',
					urlMediaType:  'image',
					overlayColor:    '#000000',
					overlayOpacity:  0,
					overlayEnabled:  false,
					overlayGradient: 'none',
					overlayColor2:   'transparent',
				},
				transition: 'fade',
				transitionDuration: 600,
				transitionEasing: 'ease',
				duration:   5000,
				layers:     [],
			};
		},

		defaultShapeProps: function () {
			return {
				shapeType:         'rectangle',
				fillType:          'solid',
				bgColor:           'rgba(255, 255, 255, 0.2)',
				gradientStart:     '#2563eb',
				gradientEnd:       '#7c3aed',
				gradientDirection: '135deg',
				shapeImage:        '',
				shapeImageFit:     'cover',
				borderStyle:       'none',
				borderWidth:       0,
				borderColor:       '#ffffff',
				cornerTL:          '0px',
				cornerTR:          '0px',
				cornerBR:          '0px',
				cornerBL:          '0px',
				boxShadow:         '',
				opacity:           100,
				backdropBlur:      0,
				blendMode:         'normal',
				rotate:            0,
				skewX:             0,
				skewY:             0,
				overflow:          'hidden',
				hoverEnabled:      false,
				hoverBgColor:      '#3b82f6',
				hoverBorderColor:  '#ffffff',
				hoverScale:        1.0,
				hoverOpacity:      100,
				hoverDuration:     300
			};
		},

		defaultCounterProps: function () {
			return {
				startValue:    0,
				endValue:      1000,
				duration:      2000,
				decimals:      0,
				separator:     ',',
				easing:        'easeOut',
				prefix:        '',
				suffix:        '+',
				title:         'Projects Completed',
				titlePosition: 'bottom',
				titleSize:     16,
				titleColor:    '#cbd5e1',
				gap:           6
			};
		},

		newLayer: function ( type ) {
			var base = {
				id:      uid( 'layer' ),
				type:    type,
				content: ( type === 'text' || type === 'richtext' ) ? 'New text layer' :
				         type === 'button' ? 'Click Me' : '',
				href:    '',
				src:     '',
				style:   {
					x:        50,
					y:        50,
					fontSize: type === 'button' ? 18 : ( type === 'counter' ? 48 : 32 ),
					lineHeight: 1.2,
					color:    '#ffffff',
					bgColor:  type === 'button' ? '#2563eb' : '',
					weight:   type === 'counter' ? '700' : '600',
					fontFamily: '',
				},
				anim: { in: 'fade', out: 'fade', delay: 0, duration: 600, easing: 'ease-out' },
				advanced: {
					marginTop: '', marginRight: '', marginBottom: '', marginLeft: '',
					paddingTop: '', paddingRight: '', paddingBottom: '', paddingLeft: '',
					width: '', alignSelf: '', order: '',
					size: '', position: '', zIndex: '',
					cssId: '', cssClasses: ''
				},
				responsive: {},
			};

			if ( type === 'container' ) {
				base.containerProps = {
					flexDirection:  'column',
					justifyContent: 'flex-start',
					alignItems:     'stretch',
					gap:            15,
					padding:        '20px',
					bgColor:        'rgba(0, 0, 0, 0.4)',
					borderWidth:    '1px',
					borderStyle:    'solid',
					borderColor:    'rgba(255, 255, 255, 0.15)',
					borderRadius:   '8px',
					boxShadow:      '0 10px 30px rgba(0,0,0,0.3)',
				};
				base.style.width  = 400;
				base.style.height = 0; // 0 = auto fit content height
				base.modules = []; // Empty by default
			}

			if ( type === 'text' || type === 'richtext' ) {
				base.textTag        = 'p';
				base.textLink       = '';
				base.textLinkTarget = '_self';
			}

			if ( type === 'video' ) {
				base.videoSrc  = '';
				base.videoType = 'url';
				base.poster    = '';
				base.autoplay  = true;
				base.loop      = false;
				base.muted     = true;
				base.style.fontSize = 14;
			}

			if ( type === 'shape' ) {
				base.shapeProps   = this.defaultShapeProps();
				base.style.width  = 300;
				base.style.height = 200;
				base.style.bgColor = 'rgba(255, 255, 255, 0.2)';
			}

			if ( type === 'counter' ) {
				base.counterProps = this.defaultCounterProps();
				base.style.textAlign = 'center';
			}

			return base;
		},

		normalizeContent: function ( content ) {
			if ( ! content || typeof content !== 'string' ) return content;

			// 1. Decode unicode escapes without backslash (e.g. u2019, u201c, u201d, u2014)
			content = content.replace( /\\?u2019/g, '\u2019' )
			                 .replace( /\\?u2018/g, '\u2018' )
			                 .replace( /\\?u201c/g, '\u201c' )
			                 .replace( /\\?u201d/g, '\u201d' )
			                 .replace( /\\?u2014/g, ' \u2014 ' )
			                 .replace( /\\?u2013/g, ' \u2013 ' )
			                 .replace( /\\?u00a0/g, ' ' )
			                 .replace( /\\?u0026/g, '&' );

			// 2. Remove accidental unslashed 'n' artifacts between tags (e.g. </h1>nnn<div>)
			content = content.replace( />\s*n+\s*</gi, '><' );
			content = content.replace( /(<\/[a-z0-9]+>)\s*n+/gi, '$1' );
			content = content.replace( /n+\s*(<[a-z0-9]+>)/gi, '$1' );

			// 3. Fix unslashed newlines between sentences: '.nnOur name' -> '.</p><p>Our name'
			content = content.replace( /\.\s*n+\s*([A-Z])/g, '.</p><p>$1' );

			// 4. Fix unslashed inline breaks: ',nfamilies' -> ',<br> families'
			content = content.replace( /,\s*n([a-z])/gi, ',<br> $1' );

			// 5. Wrap orphan bold block after div only when not inside an anchor/paragraph
			if ( content.indexOf( '<a ' ) === -1 && content.indexOf( '<a>' ) === -1 ) {
				content = content.replace( /(<\/div>)\s*(<strong|<b)/gi, '$1<p>$2' );
			}
			content = content.replace( /<p>\s*<\/p>/gi, '' );

			// 6. Ensure closing tags
			var trimmed = content.trim();
			if ( content.indexOf( '<p>' ) !== -1 && ! /<\/[a-z0-9]+>$/i.test( trimmed ) ) {
				content += '</p>';
			}

			return content;
		},

		formatTextContent: function ( content ) {
			if ( content === undefined || content === null || content === '' ) return 'New text layer';
			var str = String( content );
			// Normalize <br>\n or <br/>\n to <br>
			str = str.replace( /<br\s*\/?>\s*\r?\n/gi, '<br>' );
			// Convert remaining newlines to <br>
			str = str.replace( /\r\n|\r|\n/g, '<br>' );
			return str;
		},

		normalizeLayerResponsive: function ( layer ) {
			if ( ! layer ) return;
			if ( ! layer.responsive || Array.isArray( layer.responsive ) || typeof layer.responsive !== 'object' ) {
				var legacy = {};
				if ( Array.isArray( layer.responsive ) ) {
					[ 'notebook', 'tablet', 'mobile' ].forEach( function ( dev ) {
						if ( layer.responsive[ dev ] && typeof layer.responsive[ dev ] === 'object' ) {
							legacy[ dev ] = layer.responsive[ dev ];
						}
					} );
				}
				layer.responsive = legacy;
			}
			var self = this;
			[ 'notebook', 'tablet', 'mobile' ].forEach( function ( dev ) {
				if ( layer.responsive && layer.responsive[ dev ] && typeof layer.responsive[ dev ] === 'object' ) {
					if ( self.config && self.config.settings && self.config.settings.responsive && self.config.settings.responsive[ dev ] ) {
						self.config.settings.responsive[ dev ].enabled = true;
					}
				}
			} );
			if ( layer.type === 'container' && layer.modules && Array.isArray( layer.modules ) ) {
				layer.modules.forEach( function ( mod ) {
					self.normalizeLayerResponsive( mod );
				} );
			}
		},

		ensureResponsiveSettings: function () {
			var self = this;
			var defaults = {
				notebook: { enabled: true, width: 1024, height: 512 },
				tablet:   { enabled: true, width: 768, height: 480 },
				mobile:   { enabled: true, width: 320, height: 560 }
			};
			this.config.settings = this.config.settings || {};
			this.config.settings.responsive = this.config.settings.responsive || {};
			Object.keys( defaults ).forEach( function ( device ) {
				self.config.settings.responsive[ device ] = Object.assign( {}, defaults[ device ], self.config.settings.responsive[ device ] || {} );
			} );

			// Deep normalize all layers and modules across all slides
			if ( this.config.slides && Array.isArray( this.config.slides ) ) {
				this.config.slides.forEach( function ( slide ) {
					if ( slide && slide.layers && Array.isArray( slide.layers ) ) {
						slide.layers.forEach( function ( layer ) {
							self.normalizeLayerResponsive( layer );
						} );
					}
				} );
			}
		},

		getCanvasSettings: function () {
			var base = this.activeDevice === 'desktop' ? this.config.settings : ( ( this.config.settings && this.config.settings.responsive && this.config.settings.responsive[ this.activeDevice ] ) || this.config.settings );
			var deviceFallbacks = {
				desktop:  { width: 1200, height: 600 },
				notebook: { width: 1024, height: 512 },
				tablet:   { width: 768,  height: 480 },
				mobile:   { width: 320,  height: 560 }
			};
			var fb = deviceFallbacks[ this.activeDevice ] || deviceFallbacks.desktop;
			var parseNumeric = function ( v, fallback ) {
				if ( v === undefined || v === null || v === '' || v === 'auto' ) return fallback;
				if ( typeof v === 'number' ) return v;
				var n = parseFloat( v );
				return ( ! isNaN( n ) && n > 0 ) ? n : fallback;
			};
			return {
				width: parseNumeric( base ? base.width : null, fb.width ),
				height: parseNumeric( base ? base.height : null, fb.height ),
				rawWidth: base ? base.width : fb.width,
				rawHeight: base ? base.height : fb.height
			};
		},

		getLayerStyle: function ( layer ) {
			if ( ! layer ) return {};
			this.normalizeLayerResponsive( layer );
			var baseStyle = layer.style || {};
			if ( this.activeDevice === 'desktop' ) return baseStyle;

			var override = ( layer.responsive && typeof layer.responsive === 'object' ) ? layer.responsive[ this.activeDevice ] : null;
			var merged = Object.assign( {}, baseStyle, override || {} );

			// Auto-adapt when no device-specific override is set
			var canvasSettings = this.getCanvasSettings();
			var maxAllowed = Math.round( canvasSettings.width * 0.92 );

			if ( ! override || override.width === undefined ) {
				if ( typeof merged.width === 'number' && merged.width > maxAllowed ) {
					merged.width = maxAllowed;
				}
			}

			if ( ! override || override.fontSize === undefined ) {
				if ( this.activeDevice === 'mobile' && merged.fontSize && merged.fontSize > 16 ) {
					merged.fontSize = Math.max( 14, Math.round( merged.fontSize * 0.65 ) );
				} else if ( this.activeDevice === 'tablet' && merged.fontSize && merged.fontSize > 18 ) {
					merged.fontSize = Math.max( 15, Math.round( merged.fontSize * 0.85 ) );
				}
			}

			return merged;
		},

		getEditableLayerStyle: function ( layer ) {
			if ( ! layer ) return {};
			this.normalizeLayerResponsive( layer );
			if ( this.activeDevice === 'desktop' ) return layer.style;
			if ( ! layer.responsive[ this.activeDevice ] ) {
				layer.responsive[ this.activeDevice ] = Object.assign( {}, layer.style, { hidden: false } );
			} else {
				layer.responsive[ this.activeDevice ] = Object.assign( {}, layer.style, { hidden: false }, layer.responsive[ this.activeDevice ] );
			}
			if ( this.config.settings && this.config.settings.responsive && this.config.settings.responsive[ this.activeDevice ] ) {
				this.config.settings.responsive[ this.activeDevice ].enabled = true;
			}
			return layer.responsive[ this.activeDevice ];
		},

		currentSlide: function () {
			return this.config.slides[ this.currentSlideIndex ];
		},

		markDirty: function () {
			this.dirty = true;
			var status = document.getElementById( 'vybog-save-status' );
			if ( status ) {
				status.textContent = 'Unsaved changes';
				status.className   = 'vybog-save-status is-dirty';
			}
		},

		snapshot: function () {
			History.push( this.config );
		},

		/* ---------------------------------------------------------------- */
		/*  Rendering                                                        */
		/* ---------------------------------------------------------------- */

		renderAll: function () {
			this.renderFilmstrip();
			this.renderTopbarSlides();
			this.renderCanvas();
			this.renderPanel();
		},

		duplicateSlideAtIndex: function ( index ) {
			var source = this.config.slides[ index ];
			if ( ! source ) return;
			var cloned = JSON.parse( JSON.stringify( source ) );
			cloned.id = uid( 'slide' );
			if ( cloned.layers && cloned.layers.length ) {
				cloned.layers.forEach( function ( layer ) {
					layer.id = uid( 'layer' );
				} );
			}
			this.config.slides.splice( index + 1, 0, cloned );
			this.currentSlideIndex = index + 1;
			this.markDirty();
			this.snapshot();
			this.selectSlideSettings();
			this.renderAll();
		},

		deleteSlideAtIndex: function ( index ) {
			if ( this.config.slides.length <= 1 ) {
				window.alert( 'A slider needs at least one slide.' );
				return;
			}
			if ( ! window.confirm( 'Delete this slide?' ) ) return;
			this.config.slides.splice( index, 1 );
			this.currentSlideIndex = Math.min( this.currentSlideIndex, this.config.slides.length - 1 );
			if ( this.currentSlideIndex < 0 ) this.currentSlideIndex = 0;
			this.markDirty();
			this.snapshot();
			this.selectSlideSettings();
			this.renderAll();
		},

		moveSlide: function ( fromIndex, toIndex ) {
			var slides = this.config.slides;
			if ( ! slides || fromIndex < 0 || fromIndex >= slides.length || toIndex < 0 || toIndex >= slides.length || fromIndex === toIndex ) {
				return;
			}
			var activeSlide = slides[ this.currentSlideIndex ];
			var moved = slides.splice( fromIndex, 1 )[ 0 ];
			slides.splice( toIndex, 0, moved );
			var newActiveIdx = slides.indexOf( activeSlide );
			this.currentSlideIndex = newActiveIdx >= 0 ? newActiveIdx : 0;
			this.markDirty();
			this.snapshot();
			this.renderAll();
		},

		_dragSlideIndex: null,

		renderTopbarSlides: function () {
			var list = document.getElementById( 'vybog-slides-dropdown-list' );
			if ( ! list ) return;
			list.innerHTML = '';

			var self = this;
			var totalSlides = this.config.slides.length;
			this.config.slides.forEach( function ( slide, index ) {
				var isActive = ( index === self.currentSlideIndex );
				var isHiddenSlide = !! slide.hidden;
				var slideTitle = slide.title || 'New Slide';
				var label = '#' + ( index + 1 ) + ' ' + slideTitle;

				var item = el( 'div', {
					class: 'vybog-slide-drop-item' + ( isActive ? ' is-active' : '' ) + ( isHiddenSlide ? ' is-hidden-slide' : '' ),
					draggable: totalSlides > 1 ? 'true' : 'false',
					onclick: function ( e ) {
						if ( e.target.closest( '.vybog-slide-drop-act' ) ) return;
						self.currentSlideIndex = index;
						self.selectSlideSettings();
						self.renderAll();
						var menu = document.getElementById( 'vybog-slides-menu' );
						if ( menu ) menu.classList.remove( 'is-open' );
					}
				} );

				if ( totalSlides > 1 ) {
					item.addEventListener( 'dragstart', function ( e ) {
						if ( e.target && e.target.closest && e.target.closest( '.vybog-slide-drop-act' ) ) {
							e.preventDefault();
							return;
						}
						self._dragSlideIndex = index;
						item.classList.add( 'is-dragging' );
						if ( e.dataTransfer ) {
							e.dataTransfer.effectAllowed = 'move';
							e.dataTransfer.setData( 'text/plain', String( index ) );
						}
					} );
					item.addEventListener( 'dragover', function ( e ) {
						if ( self._dragSlideIndex === null || self._dragSlideIndex === index ) return;
						e.preventDefault();
						if ( e.dataTransfer ) e.dataTransfer.dropEffect = 'move';
						item.classList.add( 'is-drag-over' );
					} );
					item.addEventListener( 'dragleave', function () {
						item.classList.remove( 'is-drag-over' );
					} );
					item.addEventListener( 'drop', function ( e ) {
						e.preventDefault();
						e.stopPropagation();
						item.classList.remove( 'is-drag-over' );
						var fromIndex = self._dragSlideIndex;
						self._dragSlideIndex = null;
						if ( fromIndex !== null && fromIndex !== index ) {
							self.moveSlide( fromIndex, index );
						}
					} );
					item.addEventListener( 'dragend', function () {
						self._dragSlideIndex = null;
						list.querySelectorAll( '.vybog-slide-drop-item' ).forEach( function ( row ) {
							row.classList.remove( 'is-dragging', 'is-drag-over' );
						} );
					} );
				}

				var left = el( 'div', { class: 'vybog-slide-drop-left' }, [
					el( 'span', { class: 'vybog-slide-drop-icon', title: totalSlides > 1 ? 'Drag to reorder' : '' }, [
						svgIcon( '<circle cx="7" cy="4.5" r="1.3"/><circle cx="13" cy="4.5" r="1.3"/><circle cx="7" cy="10" r="1.3"/><circle cx="13" cy="10" r="1.3"/><circle cx="7" cy="15.5" r="1.3"/><circle cx="13" cy="15.5" r="1.3"/>' )
					] ),
					el( 'span', { class: 'vybog-slide-drop-title', title: label }, [ label ] ),
					isHiddenSlide ? el( 'span', { class: 'vybog-slide-drop-hidden-tag' }, [ 'Hidden' ] ) : null
				] );

				var actions = el( 'div', { class: 'vybog-slide-drop-actions' } );

				// Hide / Show Slide button (Slider Revolution style)
				var hideSlideBtn = el( 'button', {
					type: 'button',
					class: 'vybog-slide-drop-act vybog-slide-drop-hide' + ( isHiddenSlide ? ' is-hidden' : '' ),
					title: isHiddenSlide ? 'Show Slide (Include on Frontend)' : 'Hide Slide (Exclude from Frontend)',
					onclick: function ( e ) {
						e.stopPropagation();
						slide.hidden = ! slide.hidden;
						self.markDirty();
						self.snapshot();
						self.renderAll();
					}
				}, [
					isHiddenSlide
						? svgIcon( '<path fill-rule="evenodd" d="M3.28 2.22a.75.75 0 00-1.06 1.06l14.5 14.5a.75.75 0 101.06-1.06l-1.745-1.745a10.029 10.029 0 003.3-4.38 1.651 1.651 0 000-1.185A10.004 10.004 0 009.999 3a9.956 9.956 0 00-4.744 1.194L3.28 2.22zM7.752 6.69l1.092 1.092a2.5 2.5 0 013.374 3.373l1.091 1.092a4 4 0 00-5.557-5.557z"/><path d="M10.748 13.93l2.523 2.523a9.987 9.987 0 01-3.27.547c-4.258 0-7.894-2.66-9.337-6.41a1.651 1.651 0 010-1.186A10.007 10.007 0 012.839 6.02L6.07 9.252a4 4 0 004.678 4.678z"/>' )
						: svgIcon( '<path d="M10 12.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z"/><path fill-rule="evenodd" d="M.664 10.59a1.651 1.651 0 010-1.186A10.004 10.004 0 0110 3c4.257 0 7.893 2.66 9.336 6.41.147.381.146.804 0 1.186A10.004 10.004 0 0110 17c-4.257 0-7.893-2.66-9.336-6.41zM14 10a4 4 0 11-8 0 4 4 0 018 0z"/>' )
				] );

				// Move Up button (swap with previous slide)
				var upBtn = el( 'button', {
					type: 'button',
					class: 'vybog-slide-drop-act vybog-slide-drop-move-up',
					title: index === 0 ? 'Already first slide' : 'Move Up (swap with #' + index + ')',
					disabled: index === 0,
					onclick: function ( e ) {
						e.stopPropagation();
						self.moveSlide( index, index - 1 );
					}
				}, [
					svgIcon( '<path fill-rule="evenodd" d="M10 17a.75.75 0 01-.75-.75V5.612L6.29 8.77a.75.75 0 01-1.08-1.04l4.25-4.5a.75.75 0 011.08 0l4.25 4.5a.75.75 0 01-1.08 1.04l-2.96-3.158V16.25A.75.75 0 0110 17z"/>' )
				] );

				// Move Down button (swap with next slide)
				var downBtn = el( 'button', {
					type: 'button',
					class: 'vybog-slide-drop-act vybog-slide-drop-move-down',
					title: index === totalSlides - 1 ? 'Already last slide' : 'Move Down (swap with #' + ( index + 2 ) + ')',
					disabled: index === totalSlides - 1,
					onclick: function ( e ) {
						e.stopPropagation();
						self.moveSlide( index, index + 1 );
					}
				}, [
					svgIcon( '<path fill-rule="evenodd" d="M10 3a.75.75 0 01.75.75v10.638l2.96-3.158a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 111.08-1.04l2.96 3.158V3.75A.75.75 0 0110 3z"/>' )
				] );

				// Duplicate button
				var dupBtn = el( 'button', {
					type: 'button',
					class: 'vybog-slide-drop-act vybog-slide-drop-duplicate',
					title: 'Duplicate Slide',
					onclick: function ( e ) {
						e.stopPropagation();
						self.duplicateSlideAtIndex( index );
					}
				}, [
					svgIcon( '<path d="M7 9a2 2 0 012-2h6a2 2 0 012 2v6a2 2 0 01-2 2H9a2 2 0 01-2-2V9z"/><path d="M5 3a2 2 0 00-2 2v6a2 2 0 002 2V5h8a2 2 0 00-2-2H5z"/>' )
				] );

				// Delete button
				var delBtn = el( 'button', {
					type: 'button',
					class: 'vybog-slide-drop-act vybog-slide-drop-delete',
					title: 'Delete Slide',
					onclick: function ( e ) {
						e.stopPropagation();
						self.deleteSlideAtIndex( index );
					}
				}, [
					svgIcon( '<path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z"/>' )
				] );

				actions.appendChild( hideSlideBtn );
				actions.appendChild( upBtn );
				actions.appendChild( downBtn );
				actions.appendChild( dupBtn );
				actions.appendChild( delBtn );

				item.appendChild( left );
				item.appendChild( actions );
				list.appendChild( item );
			} );
		},

		/* ── Horizontal filmstrip ────────────────────────────────────── */
		renderFilmstrip: function () {
			var list = document.getElementById( 'vybog-slide-strip-list' );
			if ( ! list ) return;
			list.innerHTML = '';

			var totalSlides = this.config.slides.length;
			this.config.slides.forEach( function ( slide, index ) {
				var durVal = slide.duration ? parseInt( slide.duration, 10 ) : ( App.config.settings.autoplayDelay || 5000 );
				var dur = ( durVal / 1000 ).toFixed( 1 ) + 's';

				var bg = slide.background;
				var thumbStyle = bg.type === 'color'
					? 'background-color:' + bg.color
					: bg.type === 'image' && bg.image
						? 'background-color:#1a1e23;background-image:url(' + bg.image + ');background-size:cover'
						: bg.type === 'url' && bg.url && bg.urlMediaType !== 'video'
							? 'background-color:#1a1e23;background-image:url(' + bg.url + ');background-size:cover'
							: 'background-color:#0a0c10';

				var extraBadge = ( bg.type === 'video' || ( bg.type === 'url' && bg.urlMediaType === 'video' ) )
					? el( 'span', { class: 'vybog-slide-thumb__badge' }, [ '▶ VID' ] )
					: null;
				var hiddenBadge = slide.hidden
					? el( 'span', { class: 'vybog-slide-thumb__hidden-badge' }, [ 'HIDDEN' ] )
					: null;

				var thumb = el( 'div', {
					class: 'vybog-slide-thumb' + ( index === App.currentSlideIndex ? ' is-active' : '' ) + ( slide.hidden ? ' is-hidden-slide' : '' ),
					style: thumbStyle,
					draggable: totalSlides > 1 ? 'true' : 'false',
					title: totalSlides > 1 ? 'Click to select, drag to reorder' : '',
					onclick: function () {
						App.currentSlideIndex = index;
						App.selectSlideSettings();
						App.renderAll();
					},
				}, [
					el( 'span', { class: 'vybog-slide-thumb__num' }, [ String( index + 1 ) ] ),
					hiddenBadge,
					el( 'span', {
						class: 'vybog-slide-thumb__dur',
						title: 'Display duration: ' + dur + ' (Click to edit)',
						onclick: function ( e ) {
							e.stopPropagation();
							App.currentSlideIndex = index;
							App.selectSlideSettings();
							App.renderAll();
							setTimeout( function () {
								var inp = document.getElementById( 'vybog-slide-duration-input' );
								if ( inp ) {
									inp.focus();
									inp.select();
								}
							}, 50 );
						}
					}, [ dur ] ),
					extraBadge,
				] );

				if ( totalSlides > 1 ) {
					thumb.addEventListener( 'dragstart', function ( e ) {
						App._dragSlideIndex = index;
						thumb.classList.add( 'is-dragging' );
						if ( e.dataTransfer ) {
							e.dataTransfer.effectAllowed = 'move';
							e.dataTransfer.setData( 'text/plain', String( index ) );
						}
					} );
					thumb.addEventListener( 'dragover', function ( e ) {
						if ( App._dragSlideIndex === null || App._dragSlideIndex === index ) return;
						e.preventDefault();
						if ( e.dataTransfer ) e.dataTransfer.dropEffect = 'move';
						thumb.classList.add( 'is-drag-over' );
					} );
					thumb.addEventListener( 'dragleave', function () {
						thumb.classList.remove( 'is-drag-over' );
					} );
					thumb.addEventListener( 'drop', function ( e ) {
						e.preventDefault();
						thumb.classList.remove( 'is-drag-over' );
						var fromIndex = App._dragSlideIndex;
						App._dragSlideIndex = null;
						if ( fromIndex !== null && fromIndex !== index ) {
							App.moveSlide( fromIndex, index );
						}
					} );
					thumb.addEventListener( 'dragend', function () {
						App._dragSlideIndex = null;
						list.querySelectorAll( '.vybog-slide-thumb' ).forEach( function ( t ) {
							t.classList.remove( 'is-dragging', 'is-drag-over' );
						} );
					} );
				}

				list.appendChild( thumb );
			} );
		},

		/* â”€â”€ Canvas â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
		renderCanvas: function () {
			var canvas = document.getElementById( 'vybog-canvas' );
			if ( ! canvas ) return;
			canvas.innerHTML = '';

			var wrap = document.getElementById( 'vybog-canvas-wrap' );
			if ( wrap ) {
				wrap.classList.remove( 'vybog-device--desktop', 'vybog-device--notebook', 'vybog-device--tablet', 'vybog-device--mobile' );
				wrap.classList.add( 'vybog-device--' + this.activeDevice );
			}
			canvas.classList.remove( 'vybog-device--desktop', 'vybog-device--notebook', 'vybog-device--tablet', 'vybog-device--mobile' );
			canvas.classList.add( 'vybog-device--' + this.activeDevice );

			var slide = this.currentSlide();
			if ( ! slide ) return;

			// Size canvas to slider dimensions (CSS will scale it to fit)
			var s = this.getCanvasSettings();
			canvas.style.width     = s.width  + 'px';
			canvas.style.height    = s.height + 'px';

			// Scale to fit the canvas-wrap
			this.scaleCanvas();

			// Background â€” reset first
			var bg = slide.background;
			canvas.style.backgroundColor    = '#222';
			canvas.style.backgroundImage    = 'none';
			canvas.style.backgroundSize     = '';
			canvas.style.backgroundPosition = '';

			var stageBg = document.getElementById( 'vybog-canvas-stage-bg' );
			if ( stageBg ) {
				stageBg.innerHTML = '';
				stageBg.style.backgroundColor    = '#222';
				stageBg.style.backgroundImage    = 'none';
				stageBg.style.backgroundSize     = '';
				stageBg.style.backgroundPosition = '';
			}

			if ( bg.type === 'color' ) {
				canvas.style.backgroundColor = bg.color || '#222';
				if ( stageBg ) stageBg.style.backgroundColor = bg.color || '#222';

			} else if ( bg.type === 'image' ) {
				canvas.style.backgroundColor = '#0a0c10';
				if ( stageBg ) stageBg.style.backgroundColor = '#0a0c10';
				if ( bg.image ) {
					canvas.style.backgroundImage    = 'url(' + bg.image + ')';
					canvas.style.backgroundSize     = bg.fit || 'cover';
					canvas.style.backgroundPosition = 'center';
					if ( stageBg ) {
						stageBg.style.backgroundImage    = 'url(' + bg.image + ')';
						stageBg.style.backgroundSize     = bg.fit || 'cover';
						stageBg.style.backgroundPosition = 'center';
					}
				}

			} else if ( bg.type === 'video' ) {
				canvas.style.backgroundColor = '#000';
				if ( stageBg ) stageBg.style.backgroundColor = '#000';
				if ( bg.videoSrc ) {
					var bgVid = el( 'video', {
						src:         bg.videoSrc,
						style:       'position:absolute;inset:0;width:100%;height:100%;object-fit:' + ( bg.fit || 'cover' ) + ';z-index:0;pointer-events:none;',
						muted:       '',
						autoplay:    '',
						loop:        '',
						playsinline: '',
					} );
					canvas.appendChild( bgVid );
				}

			} else if ( bg.type === 'url' && bg.url ) {
				canvas.style.backgroundColor = '#000';
				if ( stageBg ) stageBg.style.backgroundColor = '#000';
				if ( ( bg.urlMediaType || 'image' ) === 'video' ) {
					var bgVidUrl = el( 'video', {
						src:         bg.url,
						style:       'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0;pointer-events:none;',
						muted:       '',
						autoplay:    '',
						loop:        '',
						playsinline: '',
					} );
					canvas.appendChild( bgVidUrl );
				} else {
					canvas.style.backgroundImage    = 'url(' + bg.url + ')';
					canvas.style.backgroundSize     = bg.fit || 'cover';
					canvas.style.backgroundPosition = 'center';
					if ( stageBg ) {
						stageBg.style.backgroundImage    = 'url(' + bg.url + ')';
						stageBg.style.backgroundSize     = bg.fit || 'cover';
						stageBg.style.backgroundPosition = 'center';
					}
				}
			}

			canvas.addEventListener( 'click', function ( e ) {
				if ( e.target === canvas ) {
					App.selectSlideSettings();
					App.renderPanel();
				}
			} );

			// Background Overlay
			if ( bg.type !== 'color' && bg.overlayEnabled && bg.overlayOpacity && bg.overlayOpacity > 0 && bg.overlayColor ) {
				var overlayColor1 = bg.overlayColor || '#000000';
				var overlayColor2 = bg.overlayColor2 || 'transparent';
				var overlayGrad   = bg.overlayGradient || 'none';
				var overlayBgCss  = overlayColor1;
				if ( overlayGrad === 'left-to-right' || overlayGrad === 'to right' ) {
					overlayBgCss = 'linear-gradient(to right, ' + overlayColor1 + ', ' + overlayColor2 + ')';
				} else if ( overlayGrad === 'right-to-left' || overlayGrad === 'to left' ) {
					overlayBgCss = 'linear-gradient(to left, ' + overlayColor1 + ', ' + overlayColor2 + ')';
				} else if ( overlayGrad === 'top-to-bottom' || overlayGrad === 'to bottom' ) {
					overlayBgCss = 'linear-gradient(to bottom, ' + overlayColor1 + ', ' + overlayColor2 + ')';
				} else if ( overlayGrad === 'bottom-to-top' || overlayGrad === 'to top' ) {
					overlayBgCss = 'linear-gradient(to top, ' + overlayColor1 + ', ' + overlayColor2 + ')';
				}

				var overlayNode = el( 'div', {
					class: 'vybog-slide-canvas-overlay',
					style: 'position:absolute;inset:0;background:' + overlayBgCss + ';opacity:' + ( bg.overlayOpacity / 100 ) + ';z-index:1;pointer-events:none;'
				} );
				canvas.appendChild( overlayNode );

				var stageBg = document.getElementById( 'vybog-canvas-stage-bg' );
				if ( stageBg ) {
					var stageOverlayNode = el( 'div', {
						class: 'vybog-slide-canvas-overlay',
						style: 'position:absolute;inset:0;background:' + overlayBgCss + ';opacity:' + ( bg.overlayOpacity / 100 ) + ';z-index:1;pointer-events:none;'
					} );
					stageBg.appendChild( stageOverlayNode );
				}
			}

			slide.layers.forEach( function ( layer ) {
				canvas.appendChild( App.renderLayerNode( layer ) );
			} );
		},

		scaleCanvas: function () {
			var wrap   = document.getElementById( 'vybog-canvas-wrap' );
			var canvas = document.getElementById( 'vybog-canvas' );
			var stage  = document.getElementById( 'vybog-canvas-stage' );
			if ( ! wrap || ! canvas ) return;

			var wrapW = wrap.clientWidth  - 48;
			var wrapH = wrap.clientHeight - 48;
			var s     = this.getCanvasSettings();
			var scaleX = wrapW / s.width;
			var scaleY = wrapH / s.height;
			var scale  = Math.min( scaleX, scaleY, 1 );

			canvas.style.transform       = 'scale(' + scale + ')';
			canvas.style.transformOrigin = 'center center';

			if ( stage ) {
				stage.style.height = Math.round( s.height * scale ) + 'px';
				stage.style.width  = '100%';
			}
		},

		applyButtonStylesToElement: function ( element, style, isHover ) {
			style = style || {};
			var bgType = style.bgType || ( style.gradientEnable ? 'gradient' : 'solid' );
			var normalBg = ( bgType === 'gradient' && style.gradientStart && style.gradientEnd )
				? 'linear-gradient(' + ( style.gradientDirection || 'to right' ) + ', ' + style.gradientStart + ', ' + style.gradientEnd + ')'
				: ( style.bgColor || '#2563eb' );

			var hoverBgType = style.hoverBgType || ( style.hoverGradientEnable ? 'gradient' : ( style.hoverBgColor ? 'solid' : 'none' ) );
			var hoverBg = ( hoverBgType === 'gradient' && style.hoverGradientStart && style.hoverGradientEnd )
				? 'linear-gradient(' + ( style.hoverGradientDirection || 'to right' ) + ', ' + style.hoverGradientStart + ', ' + style.hoverGradientEnd + ')'
				: ( style.hoverBgColor || normalBg );

			var textColor = style.color || '#ffffff';
			var hoverColor = style.hoverColor || textColor;

			var bStyle = style.borderStyle || 'none';
			var bWidth = ( style.borderWidth !== undefined && style.borderWidth !== '' && style.borderWidth !== null ) ? parseInt( style.borderWidth, 10 ) : ( bStyle !== 'none' ? 1 : 0 );
			var bColor = style.borderColor || 'transparent';
			var hoverBColor = style.hoverBorderColor || bColor;

			var bRadius = ( style.borderRadius !== undefined && style.borderRadius !== '' && style.borderRadius !== null )
				? ( isNaN( Number( style.borderRadius ) ) ? style.borderRadius : style.borderRadius + 'px' )
				: '4px';

			element.style.setProperty( '--vybog-btn-bg', normalBg );
			element.style.setProperty( '--vybog-btn-color', textColor );
			element.style.setProperty( '--vybog-btn-hover-bg', hoverBg );
			element.style.setProperty( '--vybog-btn-hover-color', hoverColor );
			element.style.setProperty( '--vybog-btn-border-color', bColor );
			element.style.setProperty( '--vybog-btn-hover-border', hoverBColor );

			element.style.background = isHover ? hoverBg : normalBg;
			element.style.setProperty( 'color', isHover ? hoverColor : textColor, 'important' );
			if ( bStyle !== 'none' && bWidth > 0 ) {
				element.style.border = bWidth + 'px ' + bStyle + ' ' + ( isHover ? hoverBColor : bColor );
			} else {
				element.style.border = 'none';
			}
			element.style.borderRadius = bRadius;
			if ( style.fontFamily ) {
				element.style.fontFamily = style.fontFamily;
			}
		},

		formatCounterNumber: function ( value, cp ) {
			var decimals = Math.min( 4, Math.max( 0, parseInt( cp.decimals, 10 ) || 0 ) );
			var sep      = cp.separator !== undefined ? cp.separator : ',';
			var num      = Number( value );
			if ( ! isFinite( num ) ) num = 0;
			var fixed    = Math.abs( num ).toFixed( decimals );
			var parts    = fixed.split( '.' );
			if ( sep ) {
				parts[0] = parts[0].replace( /\B(?=(\d{3})+(?!\d))/g, sep );
			}
			var sign = num < 0 ? '-' : '';
			return ( cp.prefix || '' ) + sign + parts.join( '.' ) + ( cp.suffix || '' );
		},

		animateCounterEl: function ( numEl, cp ) {
			if ( ! numEl ) return;
			if ( numEl._vybogCounterRaf ) {
				cancelAnimationFrame( numEl._vybogCounterRaf );
			}
			var startVal = parseFloat( cp.startValue );
			var endVal   = parseFloat( cp.endValue );
			if ( ! isFinite( startVal ) ) startVal = 0;
			if ( ! isFinite( endVal ) ) endVal = 0;
			var duration = Math.max( 100, parseInt( cp.duration, 10 ) || 2000 );
			var easing   = cp.easing || 'easeOut';
			var startTs  = null;
			var self     = this;

			function ease( t ) {
				if ( easing === 'linear' ) return t;
				if ( easing === 'easeInOut' ) return t < 0.5 ? 2 * t * t : 1 - Math.pow( -2 * t + 2, 2 ) / 2;
				return 1 - Math.pow( 1 - t, 3 );
			}

			function step( ts ) {
				if ( ! startTs ) startTs = ts;
				var progress = Math.min( 1, ( ts - startTs ) / duration );
				var current  = startVal + ( endVal - startVal ) * ease( progress );
				numEl.textContent = self.formatCounterNumber( current, cp );
				if ( progress < 1 ) {
					numEl._vybogCounterRaf = requestAnimationFrame( step );
				} else {
					numEl.textContent = self.formatCounterNumber( endVal, cp );
					numEl._vybogCounterRaf = null;
				}
			}

			numEl.textContent = this.formatCounterNumber( startVal, cp );
			numEl._vybogCounterRaf = requestAnimationFrame( step );
		},

		renderCounterPreview: function ( item, isSubModule ) {
			var cp        = item.counterProps = item.counterProps || this.defaultCounterProps();
			var style     = isSubModule ? ( item.style || {} ) : ( this.getLayerStyle( item ) || item.style || {} );
			var fs        = ( style.fontSize !== undefined && style.fontSize !== '' ) ? style.fontSize : ( isSubModule ? 36 : 48 );
			var color     = style.color || '#ffffff';
			var weight    = style.weight || '700';
			var lh        = style.lineHeight || 1.1;
			var textAlign = style.textAlign || 'center';
			var alignFlex = textAlign === 'left' ? 'flex-start' : ( textAlign === 'right' ? 'flex-end' : 'center' );
			var gap       = ( cp.gap !== undefined && cp.gap !== '' ) ? parseInt( cp.gap, 10 ) : 6;

			var wrapStyle = 'display:flex;flex-direction:column;align-items:' + alignFlex + ';text-align:' + textAlign + ';gap:' + gap + 'px;pointer-events:none;';
			if ( style.fontFamily ) {
				wrapStyle += 'font-family:' + style.fontFamily + ';';
				this.loadGoogleFont( style.fontFamily );
			}

			var numCss = 'font-size:' + fs + 'px;font-weight:' + weight + ';line-height:' + lh + ';color:' + color + ';';
			if ( style.letterSpacing ) {
				numCss += 'letter-spacing:' + ( isNaN( Number( style.letterSpacing ) ) ? style.letterSpacing : style.letterSpacing + 'px' ) + ';';
			}

			var numEl = el( 'span', { class: 'vybog-counter-number', style: numCss }, [
				this.formatCounterNumber( cp.endValue !== undefined ? cp.endValue : 1000, cp )
			] );
			numEl.style.setProperty( 'font-size', fs + 'px', 'important' );
			numEl.style.setProperty( 'color', color, 'important' );

			var children = [];
			var titleEl  = null;
			if ( cp.title ) {
				var tColor = cp.titleColor || '#cbd5e1';
				var tSize  = parseInt( cp.titleSize, 10 ) || 16;
				titleEl = el( 'span', {
					class: 'vybog-counter-title',
					style: 'font-size:' + tSize + 'px;color:' + tColor + ';font-weight:500;'
				}, [ cp.title ] );
			}

			if ( titleEl && cp.titlePosition === 'top' ) {
				children.push( titleEl );
			}
			children.push( numEl );
			if ( titleEl && cp.titlePosition !== 'top' ) {
				children.push( titleEl );
			}

			return el( 'div', { class: 'vybog-counter-el', style: wrapStyle }, children );
		},

		renderShapePreview: function ( item, isSubModule ) {
			var sp        = item.shapeProps = item.shapeProps || this.defaultShapeProps();
			var shapeType = sp.shapeType || 'rectangle';
			var fillType  = sp.fillType || 'solid';
			var bgColor   = sp.bgColor || 'rgba(255, 255, 255, 0.2)';
			var gStart    = sp.gradientStart || '#2563eb';
			var gEnd      = sp.gradientEnd || '#7c3aed';
			var gDir      = sp.gradientDirection || '135deg';
			var bStyle    = sp.borderStyle || 'none';
			var bWidth    = parseInt( sp.borderWidth, 10 ) || 0;
			var bColor    = sp.borderColor || '#ffffff';
			var ctl       = sp.cornerTL || '0px';
			var ctr       = sp.cornerTR || '0px';
			var cbr       = sp.cornerBR || '0px';
			var cbl       = sp.cornerBL || '0px';
			var radius    = ( shapeType === 'circle' )
				? '50%'
				: ( ( shapeType === 'rounded' && ctl === '0px' && ctr === '0px' && cbr === '0px' && cbl === '0px' ) ? '9999px' : ( ctl + ' ' + ctr + ' ' + cbr + ' ' + cbl ) );
			var opacity   = ( sp.opacity !== undefined ? Math.min( 100, Math.max( 0, parseInt( sp.opacity, 10 ) ) ) : 100 ) / 100;
			var blur      = parseInt( sp.backdropBlur, 10 ) || 0;
			var blend     = sp.blendMode || 'normal';
			var rotate    = parseFloat( sp.rotate ) || 0;
			var skewX     = parseFloat( sp.skewX ) || 0;
			var skewY     = parseFloat( sp.skewY ) || 0;
			var shadow    = sp.boxShadow || '';

			var transforms = [];
			if ( rotate ) transforms.push( 'rotate(' + rotate + 'deg)' );
			if ( skewX )  transforms.push( 'skewX(' + skewX + 'deg)' );
			if ( skewY )  transforms.push( 'skewY(' + skewY + 'deg)' );
			var baseTransform = transforms.length ? transforms.join( ' ' ) : 'none';

			var polyMap = {
				triangle:      '50,2 98,98 2,98',
				diamond:       '50,2 98,50 50,98 2,50',
				pentagon:      '50,2 97,36 79,95 21,95 3,36',
				hexagon:       '50,2 93,26 93,74 50,98 7,74 7,26',
				star:          '50,2 63,36 98,38 71,61 80,96 50,76 20,96 29,61 2,38 37,36',
				'arrow-right': '2,28 60,28 60,8 98,50 60,92 60,72 2,72',
				parallelogram: '18,2 98,2 82,98 2,98'
			};

			var wrapEl = document.createElement( 'div' );
			wrapEl.className = 'vybog-shape-el vybog-shape-el--' + shapeType;
			var baseCss = 'display:block;width:100%;height:100%;box-sizing:border-box;pointer-events:' + ( sp.hoverEnabled ? 'auto' : 'none' ) + ';opacity:' + opacity + ';transform:' + baseTransform + ';transition:all ' + ( sp.hoverDuration || 300 ) + 'ms ease;';
			if ( blend !== 'normal' ) baseCss += 'mix-blend-mode:' + blend + ';';
			if ( isSubModule ) {
				var smW = ( item.style && item.style.width ) ? item.style.width : '100%';
				var smH = ( item.style && item.style.height ) ? item.style.height : '80px';
				baseCss += 'width:' + ( isNaN( Number( smW ) ) ? smW : smW + 'px' ) + ';height:' + ( isNaN( Number( smH ) ) ? smH : smH + 'px' ) + ';';
			}

			var normalBg = 'transparent';
			if ( fillType === 'gradient' ) normalBg = 'linear-gradient(' + gDir + ',' + gStart + ',' + gEnd + ')';
			else if ( fillType === 'radial' ) normalBg = 'radial-gradient(circle,' + gStart + ',' + gEnd + ')';
			else if ( fillType === 'solid' ) normalBg = bgColor;

			if ( polyMap[ shapeType ] ) {
				var gid = 'vybog_sg_' + ( item.id || Math.random().toString( 36 ).slice( 2, 7 ) );
				var svgNS = 'http://www.w3.org/2000/svg';
				var svg = document.createElementNS( svgNS, 'svg' );
				svg.setAttribute( 'viewBox', '0 0 100 100' );
				svg.setAttribute( 'preserveAspectRatio', 'none' );
				svg.style.cssText = 'width:100%;height:100%;display:block;overflow:visible;';
				var fillVal = fillType === 'none' ? 'none' : bgColor;
				if ( fillType === 'gradient' || fillType === 'radial' ) {
					var defs = document.createElementNS( svgNS, 'defs' );
					var gradEl = document.createElementNS( svgNS, fillType === 'radial' ? 'radialGradient' : 'linearGradient' );
					gradEl.setAttribute( 'id', gid );
					if ( fillType === 'gradient' ) {
						gradEl.setAttribute( 'x1', '0%' ); gradEl.setAttribute( 'y1', '0%' );
						gradEl.setAttribute( 'x2', '100%' ); gradEl.setAttribute( 'y2', '100%' );
					}
					var st1 = document.createElementNS( svgNS, 'stop' ); st1.setAttribute( 'offset', '0%' ); st1.setAttribute( 'stop-color', gStart );
					var st2 = document.createElementNS( svgNS, 'stop' ); st2.setAttribute( 'offset', '100%' ); st2.setAttribute( 'stop-color', gEnd );
					gradEl.appendChild( st1 ); gradEl.appendChild( st2 );
					defs.appendChild( gradEl ); svg.appendChild( defs );
					fillVal = 'url(#' + gid + ')';
				}
				var poly = document.createElementNS( svgNS, 'polygon' );
				poly.setAttribute( 'points', polyMap[ shapeType ] );
				poly.setAttribute( 'fill', fillVal );
				poly.setAttribute( 'stroke', ( bStyle !== 'none' && bWidth > 0 ) ? bColor : 'none' );
				poly.setAttribute( 'stroke-width', ( bStyle !== 'none' && bWidth > 0 ) ? String( bWidth ) : '0' );
				poly.setAttribute( 'vector-effect', 'non-scaling-stroke' );
				svg.appendChild( poly );
				if ( shadow ) baseCss += 'filter:drop-shadow(0 6px 18px rgba(0,0,0,0.35));';
				wrapEl.style.cssText = baseCss;
				wrapEl.appendChild( svg );

				if ( sp.hoverEnabled ) {
					wrapEl.addEventListener( 'mouseenter', function () {
						if ( sp.hoverBgColor ) poly.setAttribute( 'fill', sp.hoverBgColor );
						if ( sp.hoverBorderColor && bStyle !== 'none' && bWidth > 0 ) poly.setAttribute( 'stroke', sp.hoverBorderColor );
						wrapEl.style.opacity = String( ( sp.hoverOpacity !== undefined ? parseInt( sp.hoverOpacity, 10 ) : 100 ) / 100 );
						wrapEl.style.transform = ( baseTransform === 'none' ? '' : baseTransform + ' ' ) + 'scale(' + ( sp.hoverScale || 1 ) + ')';
					} );
					wrapEl.addEventListener( 'mouseleave', function () {
						poly.setAttribute( 'fill', fillVal );
						poly.setAttribute( 'stroke', ( bStyle !== 'none' && bWidth > 0 ) ? bColor : 'none' );
						wrapEl.style.opacity = String( opacity );
						wrapEl.style.transform = baseTransform;
					} );
				}
			} else {
				baseCss += 'background:' + normalBg + ';';
				if ( sp.shapeImage ) {
					baseCss += 'background-image:url(' + sp.shapeImage + ');background-size:' + ( sp.shapeImageFit || 'cover' ) + ';background-position:center;';
				}
				baseCss += 'border-radius:' + radius + ';';
				if ( bStyle !== 'none' && bWidth > 0 ) {
					baseCss += 'border:' + bWidth + 'px ' + bStyle + ' ' + bColor + ';';
				} else {
					baseCss += 'border:none;';
				}
				if ( shadow ) baseCss += 'box-shadow:' + shadow + ';';
				if ( blur > 0 ) baseCss += 'backdrop-filter:blur(' + blur + 'px);-webkit-backdrop-filter:blur(' + blur + 'px);';
				baseCss += 'overflow:' + ( sp.overflow || 'hidden' ) + ';';
				wrapEl.style.cssText = baseCss;

				if ( sp.hoverEnabled ) {
					wrapEl.addEventListener( 'mouseenter', function () {
						if ( sp.hoverBgColor ) wrapEl.style.background = sp.hoverBgColor;
						if ( sp.hoverBorderColor && bStyle !== 'none' && bWidth > 0 ) wrapEl.style.borderColor = sp.hoverBorderColor;
						wrapEl.style.opacity = String( ( sp.hoverOpacity !== undefined ? parseInt( sp.hoverOpacity, 10 ) : 100 ) / 100 );
						wrapEl.style.transform = ( baseTransform === 'none' ? '' : baseTransform + ' ' ) + 'scale(' + ( sp.hoverScale || 1 ) + ')';
					} );
					wrapEl.addEventListener( 'mouseleave', function () {
						wrapEl.style.background = normalBg;
						if ( bStyle !== 'none' && bWidth > 0 ) wrapEl.style.borderColor = bColor;
						wrapEl.style.opacity = String( opacity );
						wrapEl.style.transform = baseTransform;
					} );
				}
			}

			return wrapEl;
		},

		renderLayerNode: function ( layer ) {
			var style = this.getLayerStyle( layer );
			var content;
			var hasCustomWidth  = style.width !== undefined && style.width !== null && style.width !== '' && style.width !== 0 && style.width !== '0';
			var hasCustomHeight = ( typeof style.height === 'number' && style.height > 0 ) || ( typeof style.height === 'string' && style.height !== '' && style.height !== '0' && style.height !== 'auto' );
			var isResized       = hasCustomWidth || hasCustomHeight;
			var mediaStyle = ( hasCustomWidth && hasCustomHeight )
				? 'width:100%;height:100%;object-fit:cover;display:block;pointer-events:none;'
				: ( hasCustomWidth ? 'width:100%;height:auto;display:block;pointer-events:none;' : 'max-width:100%;display:block;pointer-events:none;' );

			if ( layer.type === 'container' ) {
				var cp = layer.containerProps || {};
				var padStyle = '';
				if ( ( cp.paddingTop !== undefined && cp.paddingTop !== '' ) ||
				     ( cp.paddingRight !== undefined && cp.paddingRight !== '' ) ||
				     ( cp.paddingBottom !== undefined && cp.paddingBottom !== '' ) ||
				     ( cp.paddingLeft !== undefined && cp.paddingLeft !== '' ) ) {
					var pt = cp.paddingTop !== undefined && cp.paddingTop !== '' ? ( isNaN( Number( cp.paddingTop ) ) ? cp.paddingTop : cp.paddingTop + 'px' ) : '0px';
					var pr = cp.paddingRight !== undefined && cp.paddingRight !== '' ? ( isNaN( Number( cp.paddingRight ) ) ? cp.paddingRight : cp.paddingRight + 'px' ) : '0px';
					var pb = cp.paddingBottom !== undefined && cp.paddingBottom !== '' ? ( isNaN( Number( cp.paddingBottom ) ) ? cp.paddingBottom : cp.paddingBottom + 'px' ) : '0px';
					var pl = cp.paddingLeft !== undefined && cp.paddingLeft !== '' ? ( isNaN( Number( cp.paddingLeft ) ) ? cp.paddingLeft : cp.paddingLeft + 'px' ) : '0px';
					padStyle = 'padding:' + pt + ' ' + pr + ' ' + pb + ' ' + pl + ';';
				} else {
					padStyle = 'padding:' + ( cp.padding || '20px' ) + ';';
				}

				var box = el( 'div', {
					class: 'vybog-canvas-container-box',
					style: 'display:flex;' +
					       'flex-direction:' + ( cp.flexDirection || 'row' ) + ';' +
					       'justify-content:' + ( cp.justifyContent || 'flex-start' ) + ';' +
					       'align-items:' + ( cp.alignItems || 'center' ) + ';' +
					       'gap:' + ( cp.gap !== undefined ? cp.gap : 15 ) + 'px;' +
					       padStyle +
					       'background-color:' + ( cp.bgColor || 'rgba(0,0,0,0.4)' ) + ';' +
					       'border:' + ( cp.borderWidth || '1px' ) + ' ' + ( cp.borderStyle || 'solid' ) + ' ' + ( cp.borderColor || 'rgba(255,255,255,0.15)' ) + ';' +
					       'border-radius:' + ( cp.borderRadius || '8px' ) + ';' +
					       'box-shadow:' + ( ( cp.boxShadow && cp.boxShadow !== 'none' ) ? cp.boxShadow : 'none' ) + ';' +
					       'box-sizing:border-box;width:100%;height:100%;pointer-events:auto;'
				} );

				if ( ( layer.modules || [] ).length === 0 ) {
					var emptyPh = el( 'div', {
						class: 'vybog-empty-container-ph',
						style: 'width:100%;padding:24px 16px;text-align:center;border:2px dashed rgba(255,255,255,0.25);border-radius:6px;color:#94a3b8;font-size:12px;box-sizing:border-box;'
					}, [
						el( 'div', { style: 'font-weight:600;margin-bottom:4px;color:#cbd5e1;font-size:13px;' }, [ '📦 Empty Container' ] ),
						el( 'div', {}, [ 'Click "+ Add Layer" in panel to insert layers' ] )
					] );
					box.appendChild( emptyPh );
				} else {
					( layer.modules || [] ).forEach( function ( mod, mIdx ) {
						box.appendChild( App.renderSubModuleNode( layer, mod, mIdx ) );
					} );
				}

				content = box;

			} else if ( layer.type === 'image' ) {
				content = layer.src
					? el( 'img', { src: layer.src, style: mediaStyle } )
					: el( 'div', { class: 'vybog-layer-placeholder' }, [ 'ðŸ“· Click to choose image' ] );

			} else if ( layer.type === 'video' ) {
				if ( layer.videoSrc ) {
					var video = el( 'video', {
						src:       layer.videoSrc,
						style:     mediaStyle,
						muted:     '',
						playsinline: '',
					} );
					if ( layer.poster ) video.setAttribute( 'poster', layer.poster );
					content = video;
				} else {
					content = el( 'div', { class: 'vybog-video-layer-preview' }, [
						svgIcon( '<path d="M2 6a2 2 0 012-2h6a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V6zm12.553 1.106A1 1 0 0014 8v4a1 1 0 00.553.894l2 1A1 1 0 0018 13V7a1 1 0 00-1.447-.894l-2 1z"/>' ),
						document.createTextNode( 'Video Layer' ),
					] );
				}

			} else if ( layer.type === 'shape' ) {
				content = App.renderShapePreview( layer, false );

			} else if ( layer.type === 'counter' ) {
				content = App.renderCounterPreview( layer, false );

			} else if ( layer.type === 'button' ) {
				var lBtnPadTop = ( layer.advanced && layer.advanced.paddingTop ) ? layer.advanced.paddingTop : '10px';
				var lBtnPadRight = ( layer.advanced && layer.advanced.paddingRight ) ? layer.advanced.paddingRight : '24px';
				var lBtnPadBottom = ( layer.advanced && layer.advanced.paddingBottom ) ? layer.advanced.paddingBottom : '10px';
				var lBtnPadLeft = ( layer.advanced && layer.advanced.paddingLeft ) ? layer.advanced.paddingLeft : '24px';
				content = el( 'span', {
					class: 'vybog-layer-btn-preview',
					style: 'display:inline-block;box-sizing:border-box;font-weight:' + ( style.weight || '600' ) + ';font-size:' + ( style.fontSize || 18 ) + 'px;padding:' + lBtnPadTop + ' ' + lBtnPadRight + ' ' + lBtnPadBottom + ' ' + lBtnPadLeft + ';',
				}, [ layer.content || 'Button' ] );
				content.style.setProperty( 'font-size', ( style.fontSize || 18 ) + 'px', 'important' );
				App.applyButtonStylesToElement( content, style, false );
				content.addEventListener( 'mouseenter', function () {
					App.applyButtonStylesToElement( content, style, true );
				} );
				content.addEventListener( 'mouseleave', function () {
					App.applyButtonStylesToElement( content, style, false );
				} );

			} else {
				// Resolve display tag for canvas preview
				var previewTag = layer.type === 'richtext' ? 'div' : ( layer.textTag || 'p' );
				var inlineTagMap = { strong: true, b: true };
				var isInlineTag  = !! inlineTagMap[ previewTag ];
				var previewStyle = 'font-size:' + style.fontSize + 'px;line-height:' + ( style.lineHeight || 1.2 ) + ';font-weight:' + ( style.weight || '400' ) + ';margin:0;padding:0;max-width:100%;word-break:break-word;';
				if ( style.textAlign )      previewStyle += 'text-align:' + style.textAlign + ';';
				if ( style.fontStyle )      previewStyle += 'font-style:' + style.fontStyle + ';';
				if ( style.textDecoration ) previewStyle += 'text-decoration:' + style.textDecoration + ';';
				if ( style.textTransform )  previewStyle += 'text-transform:' + style.textTransform + ';';
				if ( style.letterSpacing )  previewStyle += 'letter-spacing:' + ( isNaN( Number( style.letterSpacing ) ) ? style.letterSpacing : style.letterSpacing + 'px' ) + ';';
				if ( ( layer.type === 'text' || layer.type === 'richtext' ) && style.fontFamily ) {
					previewStyle += 'font-family:' + style.fontFamily + ';';
					App.loadGoogleFont( style.fontFamily );
				}
				var inner    = document.createElement( isInlineTag ? 'span' : 'div' );
				inner.style.cssText = previewStyle;
				inner.style.setProperty( 'font-size', style.fontSize + 'px', 'important' );
				inner.style.setProperty( 'color', style.color || '#ffffff', 'important' );
				if ( layer.type === 'richtext' ) {
					var rawContent = App.normalizeContent( layer.content || 'Text editor layer' );
					layer.content  = rawContent;
					inner.innerHTML = rawContent;
					// Preserve text formatting, headings, and inline styles from the editor.
					// Only assign default color/size to unstyled paragraphs or divs.
					inner.querySelectorAll( 'p,div' ).forEach( function ( node ) {
						if ( ! node.style.fontSize && ! node.querySelector( 'h1,h2,h3,h4,h5,h6' ) ) {
							node.style.setProperty( 'font-size', ( style.fontSize || 32 ) + 'px' );
						}
						if ( ! node.style.color && style.color ) {
							node.style.setProperty( 'color', style.color );
						}
					} );
				} else {
					var textContent = layer.content !== undefined && layer.content !== null && layer.content !== '' ? layer.content : 'New text layer';
					inner.innerHTML = App.formatTextContent( textContent );
				}
				// Wrap in <a> preview if link set
				if ( layer.textLink ) {
					var aEl = document.createElement( 'a' );
					aEl.href   = layer.textLink;
					aEl.target = layer.textLinkTarget || '_self';
					aEl.style.cssText = 'color:inherit;text-decoration:underline;';
					aEl.appendChild( inner );
					content = aEl;
				} else {
					content = inner;
				}
			}

			var isSelected = App.selection && App.selection.type === 'layer' && App.selection.id === layer.id;
			var nodeStyles = 'left:' + style.x + '%;top:' + style.y + '%;box-sizing:border-box;' + ( style.hidden ? 'display:none;' : '' );
			if ( style.bgColor && layer.type !== 'container' && layer.type !== 'button' && layer.type !== 'shape' ) {
				nodeStyles += 'background-color:' + style.bgColor + ';';
			}

			// Width & Max-width support (px, %, auto)
			var cWidth = ( layer.type === 'container' && layer.containerProps && layer.containerProps.width ) ? layer.containerProps.width : style.width;
			if ( cWidth !== undefined && cWidth !== null && cWidth !== '' && cWidth !== 0 && cWidth !== '0' ) {
				nodeStyles += 'width:' + ( isNaN( Number( cWidth ) ) ? cWidth : cWidth + 'px' ) + ';';
			}
			var cMaxW = ( layer.type === 'container' && layer.containerProps && layer.containerProps.maxWidth ) ? layer.containerProps.maxWidth : style.maxWidth;
			if ( cMaxW && cMaxW !== 'none' ) {
				nodeStyles += 'max-width:' + ( isNaN( Number( cMaxW ) ) ? cMaxW : cMaxW + 'px' ) + ';';
			} else {
				nodeStyles += 'max-width:' + ( layer.type === 'shape' ? '100%' : ( App.activeDevice === 'mobile' ? '92%' : '95%' ) ) + ';';
			}
			if ( hasCustomHeight ) {
				nodeStyles += 'height:' + ( isNaN( Number( style.height ) ) ? style.height : style.height + 'px' ) + ';';
			}
			if ( isResized || layer.type === 'richtext' || layer.type === 'text' || App.activeDevice === 'mobile' ) {
				nodeStyles += 'white-space:normal;word-break:break-word;';
			}

			// Container margins (Top, Right, Bottom, Left with px, %, auto)
			if ( layer.type === 'container' && layer.containerProps ) {
				var cpM = layer.containerProps;
				if ( cpM.marginTop )    nodeStyles += 'margin-top:' + ( isNaN( Number( cpM.marginTop ) ) ? cpM.marginTop : cpM.marginTop + 'px' ) + ';';
				if ( cpM.marginRight )  nodeStyles += 'margin-right:' + ( isNaN( Number( cpM.marginRight ) ) ? cpM.marginRight : cpM.marginRight + 'px' ) + ';';
				if ( cpM.marginBottom ) nodeStyles += 'margin-bottom:' + ( isNaN( Number( cpM.marginBottom ) ) ? cpM.marginBottom : cpM.marginBottom + 'px' ) + ';';
				if ( cpM.marginLeft )   nodeStyles += 'margin-left:' + ( isNaN( Number( cpM.marginLeft ) ) ? cpM.marginLeft : cpM.marginLeft + 'px' ) + ';';
			}

			if ( layer.advanced ) {
				var adv = layer.advanced;
				if ( adv.marginTop )    nodeStyles += 'margin-top:' + adv.marginTop + ';';
				if ( adv.marginRight )  nodeStyles += 'margin-right:' + adv.marginRight + ';';
				if ( adv.marginBottom ) nodeStyles += 'margin-bottom:' + adv.marginBottom + ';';
				if ( adv.marginLeft )   nodeStyles += 'margin-left:' + adv.marginLeft + ';';
				if ( layer.type !== 'button' ) {
					if ( adv.paddingTop )    nodeStyles += 'padding-top:' + adv.paddingTop + ';';
					if ( adv.paddingRight )  nodeStyles += 'padding-right:' + adv.paddingRight + ';';
					if ( adv.paddingBottom ) nodeStyles += 'padding-bottom:' + adv.paddingBottom + ';';
					if ( adv.paddingLeft )   nodeStyles += 'padding-left:' + adv.paddingLeft + ';';
				}
				if ( adv.zIndex !== '' && adv.zIndex !== undefined ) nodeStyles += 'z-index:' + adv.zIndex + ';';
				if ( adv.position )     nodeStyles += 'position:' + adv.position + ';';
				if ( adv.opacity )      nodeStyles += 'opacity:' + adv.opacity + ';';
				if ( adv.borderWidth && adv.borderStyle && adv.borderStyle !== 'none' ) {
					nodeStyles += 'border:' + adv.borderWidth + ' ' + adv.borderStyle + ' ' + ( adv.borderColor || '#ffffff' ) + ';';
				}
				if ( adv.borderRadius ) nodeStyles += 'border-radius:' + adv.borderRadius + ';';
				if ( adv.boxShadow )    nodeStyles += 'box-shadow:' + adv.boxShadow + ';';
				if ( adv.customCss )    nodeStyles += adv.customCss + ';';
			}

			var extraClasses = ( layer.advanced && layer.advanced.cssClasses ) ? ' ' + layer.advanced.cssClasses.trim() : '';
			var typeClass    = ' vybog-canvas-layer--' + layer.type;
			var resizedClass = isResized ? ' is-resized' : '';
			var nodeAttrs = {
				class:         'vybog-canvas-layer' + typeClass + ( isSelected ? ' is-selected' : '' ) + resizedClass + extraClasses,
				style:         nodeStyles,
				'data-layer-id': layer.id,
			};
			if ( layer.advanced && layer.advanced.cssId ) {
				nodeAttrs.id = layer.advanced.cssId.trim();
			}

			var node = el( 'div', nodeAttrs, [ content ] );

			if ( isSelected ) {
				var resizeHandle = el( 'div', {
					class: 'vybog-layer-resize-handle',
					style: 'position:absolute;bottom:-4px;right:-4px;width:10px;height:10px;background:#2563eb;border:1px solid #ffffff;border-radius:2px;cursor:se-resize;z-index:10;'
				} );
				
				resizeHandle.addEventListener( 'mousedown', function ( e ) {
					e.stopPropagation();
					e.preventDefault();
					App.startResize( e, node, layer );
				} );
				
				node.appendChild( resizeHandle );
			}

			node.addEventListener( 'mousedown', function ( e ) {
				e.stopPropagation();
				if ( e.target.classList.contains( 'vybog-layer-resize-handle' ) ) return;
				App.selectLayer( layer.id );
				App.startDrag( e, node, layer );
			} );
			node.addEventListener( 'click', function ( e ) { e.stopPropagation(); } );

			return node;
		},

		renderSubModuleNode: function ( layer, mod, mIdx ) {
			var isSubSelected = App.selection &&
				App.selection.type === 'layer' &&
				App.selection.id === layer.id &&
				App.selection.subModuleIndex === mIdx;

			var modStyle = this.getLayerStyle( mod ) || mod.style || {};

			var flex  = modStyle.flex ? modStyle.flex : ( ( mod.style && mod.style.flex ) || '0 0 auto' );
			var rawW  = ( modStyle.width !== undefined && modStyle.width !== '' ) ? modStyle.width : ( ( mod.style && mod.style.width ) ? mod.style.width : '' );
			var w     = ( rawW && rawW !== 0 && rawW !== '0' ) ? ( isNaN( Number( rawW ) ) ? 'width:' + rawW + ';' : 'width:' + rawW + 'px;' ) : '';
			var color = modStyle.color ? modStyle.color : ( ( mod.style && mod.style.color ) || '#ffffff' );
			var bgColor = modStyle.bgColor || ( mod.style && mod.style.bgColor ) || '';
			var wrapStyle = 'flex:' + flex + ';' + w + 'position:relative;box-sizing:border-box;cursor:pointer;' + ( modStyle.hidden ? 'display:none;' : '' );

			if ( bgColor && mod.type !== 'button' ) {
				wrapStyle += 'background-color:' + bgColor + ';';
			}

			if ( mod.advanced ) {
				var mAdv = mod.advanced;
				if ( mAdv.marginTop )    wrapStyle += 'margin-top:' + mAdv.marginTop + ';';
				if ( mAdv.marginRight )  wrapStyle += 'margin-right:' + mAdv.marginRight + ';';
				if ( mAdv.marginBottom ) wrapStyle += 'margin-bottom:' + mAdv.marginBottom + ';';
				if ( mAdv.marginLeft )   wrapStyle += 'margin-left:' + mAdv.marginLeft + ';';
				if ( mod.type !== 'button' ) {
					if ( mAdv.paddingTop )    wrapStyle += 'padding-top:' + mAdv.paddingTop + ';';
					if ( mAdv.paddingRight )  wrapStyle += 'padding-right:' + mAdv.paddingRight + ';';
					if ( mAdv.paddingBottom ) wrapStyle += 'padding-bottom:' + mAdv.paddingBottom + ';';
					if ( mAdv.paddingLeft )   wrapStyle += 'padding-left:' + mAdv.paddingLeft + ';';
				}
			}

			if ( isSubSelected ) {
				wrapStyle += 'outline:2px dashed #3b82f6;outline-offset:2px;border-radius:4px;';
			}

			var inner;
			if ( mod.type === 'image' ) {
				inner = mod.src
					? el( 'img', { src: mod.src, style: 'max-width:100%;display:block;pointer-events:none;' } )
					: el( 'div', { class: 'vybog-layer-placeholder' }, [ 'Image Module' ] );

			} else if ( mod.type === 'video' ) {
				inner = el( 'div', { class: 'vybog-video-layer-preview' }, [
					svgIcon( '<path d="M2 6a2 2 0 012-2h6a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V6zm12.553 1.106A1 1 0 0014 8v4a1 1 0 00.553.894l2 1A1 1 0 0018 13V7a1 1 0 00-1.447-.894l-2 1z"/>' ),
					document.createTextNode( 'Video Module' )
				] );

			} else if ( mod.type === 'shape' ) {
				inner = App.renderShapePreview( mod, true );

			} else if ( mod.type === 'counter' ) {
				inner = App.renderCounterPreview( mod, true );

			} else if ( mod.type === 'button' ) {
				var btnFs = ( modStyle.fontSize !== undefined && modStyle.fontSize !== null && modStyle.fontSize !== '' )
					? modStyle.fontSize
					: ( ( mod.style && mod.style.fontSize !== undefined ) ? mod.style.fontSize : 16 );
				var btnStyleObj = Object.assign( {}, mod.style || {}, modStyle );
				if ( ! btnStyleObj.fontSize ) btnStyleObj.fontSize = btnFs;
				if ( ! btnStyleObj.color ) btnStyleObj.color = color;
				var btnPadTop = ( mod.advanced && mod.advanced.paddingTop ) ? mod.advanced.paddingTop : '8px';
				var btnPadRight = ( mod.advanced && mod.advanced.paddingRight ) ? mod.advanced.paddingRight : '18px';
				var btnPadBottom = ( mod.advanced && mod.advanced.paddingBottom ) ? mod.advanced.paddingBottom : '8px';
				var btnPadLeft = ( mod.advanced && mod.advanced.paddingLeft ) ? mod.advanced.paddingLeft : '18px';
				var btn = el( 'span', {
					class: 'vybog-layer-btn-preview',
					style: 'display:inline-block;box-sizing:border-box;padding:' + btnPadTop + ' ' + btnPadRight + ' ' + btnPadBottom + ' ' + btnPadLeft + ';',
				}, [ mod.content || 'Button' ] );
				btn.style.setProperty( 'font-size', btnFs + 'px', 'important' );
				App.applyButtonStylesToElement( btn, btnStyleObj, false );
				btn.addEventListener( 'mouseenter', function () {
					App.applyButtonStylesToElement( btn, btnStyleObj, true );
				} );
				btn.addEventListener( 'mouseleave', function () {
					App.applyButtonStylesToElement( btn, btnStyleObj, false );
				} );
				inner = btn;

			} else {
				var txtFs = ( modStyle.fontSize !== undefined && modStyle.fontSize !== null && modStyle.fontSize !== '' )
					? modStyle.fontSize
					: ( ( mod.style && mod.style.fontSize !== undefined ) ? mod.style.fontSize : 18 );
				var txtLh = modStyle.lineHeight || ( mod.style && mod.style.lineHeight ) || 1.2;
				var txtWeight = modStyle.weight || ( mod.style && mod.style.weight ) || '400';
				var txtStyle = 'font-size:' + txtFs + 'px;line-height:' + txtLh + ';font-weight:' + txtWeight + ';margin:0;padding:0;word-break:break-word;pointer-events:none;';
				var tAlign = modStyle.textAlign || ( mod.style && mod.style.textAlign );
				if ( tAlign ) txtStyle += 'text-align:' + tAlign + ';';
				var tFontStyle = modStyle.fontStyle || ( mod.style && mod.style.fontStyle );
				if ( tFontStyle ) txtStyle += 'font-style:' + tFontStyle + ';';
				var tTextDecor = modStyle.textDecoration || ( mod.style && mod.style.textDecoration );
				if ( tTextDecor ) txtStyle += 'text-decoration:' + tTextDecor + ';';
				var tTransform = modStyle.textTransform || ( mod.style && mod.style.textTransform );
				if ( tTransform ) txtStyle += 'text-transform:' + tTransform + ';';
				var tLetterSp = modStyle.letterSpacing || ( mod.style && mod.style.letterSpacing );
				if ( tLetterSp ) txtStyle += 'letter-spacing:' + ( isNaN( Number( tLetterSp ) ) ? tLetterSp : tLetterSp + 'px' ) + ';';

				if ( ( mod.type === 'text' || mod.type === 'richtext' ) && ( modStyle.fontFamily || ( mod.style && mod.style.fontFamily ) ) ) {
					var ff = modStyle.fontFamily || mod.style.fontFamily;
					txtStyle += 'font-family:' + ff + ';';
					App.loadGoogleFont( ff );
				}
				var previewTag = mod.type === 'richtext' ? 'div' : ( mod.textTag || 'p' );
				var txtNode = document.createElement( previewTag );
				txtNode.style.cssText = txtStyle;
				txtNode.style.setProperty( 'font-size', txtFs + 'px', 'important' );
				txtNode.style.setProperty( 'color', color, 'important' );
				if ( mod.type === 'richtext' ) {
					txtNode.innerHTML = App.normalizeContent( mod.content || 'Text Module' );
					txtNode.querySelectorAll( 'p,div' ).forEach( function ( node ) {
						if ( ! node.style.fontSize && ! node.querySelector( 'h1,h2,h3,h4,h5,h6' ) ) {
							node.style.setProperty( 'font-size', txtFs + 'px' );
						}
						if ( ! node.style.color && color ) {
							node.style.setProperty( 'color', color );
						}
					} );
				} else {
					txtNode.innerHTML = App.formatTextContent( App.normalizeContent( mod.content || 'Text Module' ) );
					txtNode.querySelectorAll( 'h1,h2,h3,h4,h5,h6,p,div,blockquote,pre,a,span,strong,b' ).forEach( function ( node ) {
						node.style.setProperty( 'font-size', txtFs + 'px', 'important' );
					} );
				}
				inner = txtNode;
			}

			var smExtraClasses = ( mod.advanced && mod.advanced.cssClasses ) ? ' ' + mod.advanced.cssClasses.trim() : '';
			var subEl = el( 'div', {
				class: 'vybog-submodule-node' + ( isSubSelected ? ' is-sub-selected' : '' ) + smExtraClasses,
				style: wrapStyle,
			}, [ inner ] );

			subEl.addEventListener( 'click', function ( e ) {
				e.stopPropagation();
				App.selection = { type: 'layer', id: layer.id, subModuleIndex: mIdx };
				App.activeTab = 'content';
				App.updateCanvasSelection( layer.id );
				App.renderCanvas();
				App.renderPanel();
			} );

			return subEl;
		},

		startDrag: function ( startEvent, node, layer ) {
			var canvas     = document.getElementById( 'vybog-canvas' );
			var canvasRect = canvas.getBoundingClientRect();

			var s      = this.getCanvasSettings();
			var style  = this.getEditableLayerStyle( layer );
			// Visual scale: how many screen px = 1 canvas px
			var scaleX = canvasRect.width  / s.width;
			var scaleY = canvasRect.height / s.height;

			var initialStyleX = ( typeof style.x === 'number' ) ? style.x : ( parseFloat( style.x ) || 50 );
			var initialStyleY = ( typeof style.y === 'number' ) ? style.y : ( parseFloat( style.y ) || 50 );
			var startClientX = startEvent.clientX;
			var startClientY = startEvent.clientY;
			var pendingDX    = 0;
			var pendingDY    = 0;
			var moved        = false;
			var rafId        = null;

			document.body.classList.add( 'vybog-dragging-layer' );
			// Promote to GPU compositor layer â€” transform changes won't trigger layout
			node.style.willChange = 'transform';

			function onMove( e ) {
				moved     = true;
				// Raw screen-space delta from drag start
				pendingDX = e.clientX - startClientX;
				pendingDY = e.clientY - startClientY;

				if ( ! rafId ) {
					rafId = requestAnimationFrame( function () {
						// Crucial: preserve translate(-50%, -50%) to prevent sudden jump/jerk!
						node.style.transform = 'translate(-50%, -50%) translate(' +
							( pendingDX / scaleX ) + 'px,' +
							( pendingDY / scaleY ) + 'px)';
						rafId = null;
					} );
				}
			}

			function onUp() {
				if ( rafId ) { cancelAnimationFrame( rafId ); rafId = null; }
				document.removeEventListener( 'mousemove', onMove );
				document.removeEventListener( 'mouseup',   onUp   );
				document.body.classList.remove( 'vybog-dragging-layer' );
				node.style.willChange = '';

				if ( moved ) {
					// Convert screen delta â†’ canvas-space px â†’ percentage of canvas dimensions
					var dxPct = ( pendingDX / scaleX / s.width  ) * 100;
					var dyPct = ( pendingDY / scaleY / s.height ) * 100;

					style.x = Math.round( Math.max( 0, Math.min( 100, initialStyleX + dxPct ) ) * 10 ) / 10;
					style.y = Math.round( Math.max( 0, Math.min( 100, initialStyleY + dyPct ) ) * 10 ) / 10;

					// Commit final position as left/top; clear inline transform so CSS translate(-50%, -50%) applies cleanly
					node.style.left      = style.x + '%';
					node.style.top       = style.y + '%';
					node.style.transform = '';

					App.markDirty();
					App.snapshot();

					// Sync panel inputs without wiping out TinyMCE / panel DOM
					var xIn = document.getElementById( 'vybog-input-pos-x' );
					if ( xIn ) xIn.value = style.x;
					var yIn = document.getElementById( 'vybog-input-pos-y' );
					if ( yIn ) yIn.value = style.y;
					var curDevKey = App.activeDevice || 'desktop';
					var mxIn = document.getElementById( 'vybog-multi-x-' + curDevKey );
					if ( mxIn ) mxIn.value = style.x;
					var myIn = document.getElementById( 'vybog-multi-y-' + curDevKey );
					if ( myIn ) myIn.value = style.y;
				} else {
					// No movement â€” ensure clean transform
					node.style.transform = '';
				}
			}

			document.addEventListener( 'mousemove', onMove );
			document.addEventListener( 'mouseup',   onUp   );
		},

		startResize: function ( startEvent, node, layer ) {
			var canvas     = document.getElementById( 'vybog-canvas' );
			var canvasRect = canvas.getBoundingClientRect();
			var nodeRect   = node.getBoundingClientRect();

			document.body.classList.add( 'vybog-dragging-layer' );

			var s      = this.getCanvasSettings();
			var style  = this.getEditableLayerStyle( layer );
			var scaleX = canvasRect.width  / s.width;
			var scaleY = canvasRect.height / s.height;

			// Measure initial size in canvas-space px (undo the CSS scale)
			var initialWidth    = ( typeof style.width === 'number' && style.width > 0 ) ? style.width : ( nodeRect.width  / scaleX );
			var initialHeight   = ( typeof style.height === 'number' && style.height > 0 ) ? style.height : ( nodeRect.height / scaleY );
			var initialFontSize = style.fontSize || 32;
			var initialStyleX   = ( typeof style.x === 'number' ) ? style.x : ( parseFloat( style.x ) || 50 );
			var initialStyleY   = ( typeof style.y === 'number' ) ? style.y : ( parseFloat( style.y ) || 50 );

			var startX    = startEvent.clientX;
			var startY    = startEvent.clientY;
			var moved     = false;
			var rafId     = null;
			var pendingDX = 0, pendingDY = 0;

			// Cache text element reference once â€” querySelector is expensive in a hot loop
			var textEl = ( layer.type === 'text' || layer.type === 'button' )
				? ( node.querySelector( 'span' ) || node.querySelector( 'div' ) )
				: ( layer.type === 'counter' ? node.querySelector( '.vybog-counter-number' ) : null );

			node.style.willChange = 'width,height,font-size,left,top';

			function onMove( e ) {
				moved     = true;
				// Store screen-space delta â€” no DOM writes here
				pendingDX = e.clientX - startX;
				pendingDY = e.clientY - startY;

				if ( ! rafId ) {
					rafId = requestAnimationFrame( function () {
						// Convert screen delta to canvas-space delta
						var cdx = pendingDX / scaleX;
						var cdy = pendingDY / scaleY;

						if ( layer.type === 'text' || layer.type === 'button' || layer.type === 'counter' ) {
							var newSize = Math.max( 8, Math.min( 200, initialFontSize + Math.round( cdx * 0.2 ) ) );
							style.fontSize = newSize;
							if ( textEl ) { textEl.style.setProperty( 'font-size', newSize + 'px', 'important' ); }
						} else {
							var newW = Math.round( Math.max( 20, initialWidth  + cdx ) );
							var newH = Math.round( Math.max( 20, initialHeight + cdy ) );
							style.width  = newW;
							style.height = newH;
							node.style.width   = newW + 'px';
							node.style.height  = newH + 'px';
							node.classList.add( 'is-resized' );

							// Anchor top-left corner so element expands down-right naturally
							var deltaW = newW - initialWidth;
							var deltaH = newH - initialHeight;
							var newX   = initialStyleX + ( ( deltaW / 2 ) / s.width ) * 100;
							var newY   = initialStyleY + ( ( deltaH / 2 ) / s.height ) * 100;
							style.x = Math.round( Math.max( 0, Math.min( 100, newX ) ) * 10 ) / 10;
							style.y = Math.round( Math.max( 0, Math.min( 100, newY ) ) * 10 ) / 10;
							node.style.left = style.x + '%';
							node.style.top  = style.y + '%';
						}
						rafId = null;
					} );
				}
			}

			function onUp() {
				if ( rafId ) { cancelAnimationFrame( rafId ); rafId = null; }
				document.removeEventListener( 'mousemove', onMove );
				document.removeEventListener( 'mouseup',   onUp   );
				document.body.classList.remove( 'vybog-dragging-layer' );
				node.style.willChange = '';

				if ( moved ) {
					App.markDirty();
					App.snapshot();

					// Sync panel inputs without wiping out TinyMCE / panel DOM
					var wIn = document.getElementById( 'vybog-input-width' );
					if ( wIn ) wIn.value = style.width || '';
					var hIn = document.getElementById( 'vybog-input-height' );
					if ( hIn ) hIn.value = style.height || '';
					var xIn = document.getElementById( 'vybog-input-pos-x' );
					if ( xIn ) xIn.value = style.x;
					var yIn = document.getElementById( 'vybog-input-pos-y' );
					if ( yIn ) yIn.value = style.y;
					var syncMultiW = document.getElementById( 'vybog-multi-w-' + App.activeDevice );
					if ( syncMultiW ) syncMultiW.value = style.width || '';
					var syncMultiH = document.getElementById( 'vybog-multi-h-' + App.activeDevice );
					if ( syncMultiH ) syncMultiH.value = style.height || '';
					var syncFs = document.getElementById( 'vybog-input-font-size' );
					if ( syncFs && style.fontSize ) syncFs.value = style.fontSize;
					var syncMultiFs = document.getElementById( 'vybog-multi-fs-' + App.activeDevice );
					if ( syncMultiFs && style.fontSize ) syncMultiFs.value = style.fontSize;
				}
			}

			document.addEventListener( 'mousemove', onMove );
			document.addEventListener( 'mouseup',   onUp   );
		},

		updateCanvasSelection: function ( selectedLayerId ) {
			var canvas = document.getElementById( 'vybog-canvas' );
			if ( ! canvas ) return;

			// Clear selection & resize handles from all layers
			var allLayers = canvas.querySelectorAll( '.vybog-canvas-layer' );
			allLayers.forEach( function ( el ) {
				el.classList.remove( 'is-selected' );
				var handle = el.querySelector( '.vybog-layer-resize-handle' );
				if ( handle ) handle.remove();
			} );

			if ( ! selectedLayerId ) return;

			var target = canvas.querySelector( '[data-layer-id="' + selectedLayerId + '"]' );
			if ( ! target ) return;

			target.classList.add( 'is-selected' );

			if ( ! target.querySelector( '.vybog-layer-resize-handle' ) ) {
				var slide = App.currentSlide();
				var layer = slide ? slide.layers.find( function ( l ) { return l.id === selectedLayerId; } ) : null;
				if ( layer ) {
					var resizeHandle = el( 'div', {
						class: 'vybog-layer-resize-handle',
						style: 'position:absolute;bottom:-4px;right:-4px;width:10px;height:10px;background:#2563eb;border:1px solid #ffffff;border-radius:2px;cursor:se-resize;z-index:10;'
					} );
					resizeHandle.addEventListener( 'mousedown', function ( e ) {
						e.stopPropagation();
						e.preventDefault();
						App.startResize( e, target, layer );
					} );
					target.appendChild( resizeHandle );
				}
			}
		},

		selectLayer: function ( id ) {
			var alreadySelected = this.selection &&
				this.selection.type === 'layer' &&
				this.selection.id   === id;

			this.selection = { type: 'layer', id: id };
			if ( this.activeTab !== 'content' && this.activeTab !== 'anim' && this.activeTab !== 'advanced' ) {
				this.activeTab = 'content';
			}
			if ( this.activeTab === 'anim' ) {
				this.animTabSubMode = 'layer';
			}

			// Update selection visuals on canvas in-place (keeps canvas DOM intact)
			this.updateCanvasSelection( id );

			if ( alreadySelected ) {
				this.setActiveTab( this.activeTab );
			} else {
				this.renderPanel();
				this.setActiveTab( this.activeTab );
			}
		},

		selectSlideSettings: function () {
			this.selection = { type: 'slide' };
			this.updateCanvasSelection( null );
			this.animTabSubMode = 'slide';
			this.setActiveTab( 'slide' );
		},

		/* ---------------------------------------------------------------- */
		/*  Right Panel                                                      */
		/* ---------------------------------------------------------------- */

		renderPanel: function () {
			var body = document.getElementById( 'vybog-panel-body' );
			if ( ! body ) return;

			// Clean up any active WP TinyMCE instances before clearing
			if ( window.wp && window.wp.editor ) {
				body.querySelectorAll( 'textarea.vybog-richtext-wp-textarea' ).forEach( function ( ta ) {
					try { wp.editor.remove( ta.id ); } catch ( e ) {}
				} );
			}

			body.innerHTML = '';

			switch ( this.activeTab ) {
				case 'title':
					body.appendChild( this.buildTitleTab() );
					break;
				case 'content':
					if ( this.selection && this.selection.type === 'layer' ) {
						var layer = this.findLayer( this.selection.id );
						if ( layer ) {
							body.appendChild( this.buildLayerInspector( layer ) );
						} else {
							body.appendChild( this.emptyNotice( 'Select a layer on the canvas.' ) );
						}
					} else {
						body.appendChild( this.emptyNotice( 'Select a layer to edit its properties.' ) );
					}
					break;
				case 'slide':
					body.appendChild( this.buildSlideInspector() );
					break;
				case 'anim':
					var hasLayer = ( this.selection && this.selection.type === 'layer' );
					if ( ! this.animTabSubMode ) {
						this.animTabSubMode = hasLayer ? 'layer' : 'slide';
					}

					var subTabs = el( 'div', { class: 'vybog-sub-tabs' }, [
						el( 'button', {
							type: 'button',
							class: 'vybog-sub-tab' + ( this.animTabSubMode === 'slide' ? ' is-active' : '' ),
							onclick: function () {
								App.animTabSubMode = 'slide';
								var lbl = document.getElementById( 'vybog-panel-tab-label' );
								if ( lbl ) lbl.textContent = 'SLIDE TRANSFORM ANIMATIONS';
								App.renderPanel();
							}
						}, [ svgIcon( '<rect x="2" y="4" width="16" height="12" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 7l5 3-5 3V7z" fill="currentColor"/>' ), document.createTextNode( ' Slide Transition' ) ] ),
						el( 'button', {
							type: 'button',
							class: 'vybog-sub-tab' + ( this.animTabSubMode === 'layer' ? ' is-active' : '' ),
							onclick: function () {
								App.animTabSubMode = 'layer';
								var lbl = document.getElementById( 'vybog-panel-tab-label' );
								if ( lbl ) lbl.textContent = 'LAYER ANIMATIONS';
								App.renderPanel();
							}
						}, [ svgIcon( '<path d="M10 2a8 8 0 100 16A8 8 0 0010 2zM6 10l3-4v3h4l-3 4v-3H6z" fill="currentColor"/>' ), document.createTextNode( ' Layer Animations' ) ] )
					] );
					body.appendChild( subTabs );

					if ( this.animTabSubMode === 'slide' ) {
						var curSlide = this.currentSlide();
						if ( curSlide ) {
							body.appendChild( this.buildSlideAnimInspector( curSlide ) );
						} else {
							body.appendChild( this.emptyNotice( 'No active slide.' ) );
						}
					} else {
						if ( hasLayer ) {
							var layer2 = this.findLayer( this.selection.id );
							if ( layer2 ) {
								body.appendChild( this.buildAnimInspector( layer2 ) );
							} else {
								body.appendChild( this.emptyLayerAnimNotice() );
							}
						} else {
							body.appendChild( this.emptyLayerAnimNotice() );
						}
					}
					break;
				case 'advanced':
					if ( this.selection && this.selection.type === 'layer' ) {
						var layer3 = this.findLayer( this.selection.id );
						if ( layer3 ) {
							body.appendChild( this.buildAdvancedInspector( layer3 ) );
						} else {
							body.appendChild( this.emptyNotice( 'Select a layer to edit advanced properties.' ) );
						}
					} else {
						body.appendChild( this.emptyNotice( 'Select a layer to edit advanced properties.' ) );
					}
					break;
				default:
					body.appendChild( this.buildTitleTab() );
			}
		},

		emptyNotice: function ( text ) {
			return el( 'p', { class: 'vybog-inspector__empty' }, [ text ] );
		},

		/* â”€â”€ Title tab (Module Naming) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
		buildTitleTab: function () {
			var wrap   = el( 'div', {} );
			var meta   = this.meta || {};
			var s      = this.config.settings;

			// Module Naming card
			var card = el( 'div', { class: 'vybog-module-naming' } );
			card.appendChild( el( 'div', { class: 'vybog-module-naming__header' }, [ 'Module Naming' ] ) );

			// Title row
			var titleRow = el( 'div', { class: 'vybog-naming-row' } );
			titleRow.appendChild( el( 'span', { class: 'vybog-naming-label' }, [ 'Title' ] ) );
			titleRow.appendChild( el( 'span', { class: 'vybog-naming-value' }, [ meta.title || '\u2014' ] ) );
			card.appendChild( titleRow );

			// Alias row
			var aliasRow = el( 'div', { class: 'vybog-naming-row' } );
			aliasRow.appendChild( el( 'span', { class: 'vybog-naming-label' }, [ 'Alias' ] ) );
			aliasRow.appendChild( el( 'span', { class: 'vybog-naming-value' }, [ meta.slug || '\u2014' ] ) );
			card.appendChild( aliasRow );

			// Shortcode row
			var scRow = el( 'div', { class: 'vybog-shortcode-row' } );
			scRow.appendChild( el( 'div', { class: 'vybog-shortcode-label' }, [ 'Shortcode' ] ) );
			var scBox   = el( 'div', { class: 'vybog-shortcode-box' } );
			var scCode  = el( 'div', { class: 'vybog-shortcode-code' }, [ meta.shortcode || '' ] );
			var copyBtn = el( 'button', { class: 'vybog-copy-btn', type: 'button' }, [
				svgIcon( '<path d="M8 3a1 1 0 011-1h6a1 1 0 011 1v10a1 1 0 01-1 1h-1v1a1 1 0 01-1 1H4a1 1 0 01-1-1V6a1 1 0 011-1h1V4a1 1 0 011-1zm0 3H5v8h8v-1H8V6zm2-2v8h6V4h-6z"/>' ),
				document.createTextNode( 'Copy Shortcode' ),
			] );
			copyBtn.addEventListener( 'click', function () {
				if ( navigator.clipboard ) {
					navigator.clipboard.writeText( meta.shortcode || '' ).then( function () {
						copyBtn.lastChild.textContent = ' Copied!';
						setTimeout( function () { copyBtn.lastChild.textContent = ' Copy Shortcode'; }, 2000 );
					} );
				} else {
					var tmp = document.createElement( 'textarea' );
					tmp.value = meta.shortcode || '';
					document.body.appendChild( tmp );
					tmp.select();
					document.execCommand( 'copy' );
					document.body.removeChild( tmp );
					copyBtn.lastChild.textContent = ' Copied!';
					setTimeout( function () { copyBtn.lastChild.textContent = ' Copy Shortcode'; }, 2000 );
				}
			} );
			scBox.appendChild( scCode );
			scBox.appendChild( copyBtn );
			scRow.appendChild( scBox );
			card.appendChild( scRow );

			// Hint
			card.appendChild( el( 'div', { class: 'vybog-naming-hint' }, [
				'Place the shortcode on the page or post where you want to show this module.',
			] ) );

			wrap.appendChild( card );

			// Layout & Sizing section (Slider Revolution style)
			wrap.appendChild( this.buildLayoutSection() );

			// Slider Visibility / Hide Options (Slider Revolution style)
			wrap.appendChild( el( 'h4', {}, [ 'Visibility (Hide Slider)' ] ) );
			var visCard = el( 'div', { style: 'padding:10px;background:#14181d;border:1px solid #2a313c;border-radius:6px;margin-bottom:12px;' } );
			[
				[ 'hideOnDesktop',  'Hide on Desktop (> 1024px)' ],
				[ 'hideOnNotebook', 'Hide on Notebook (778 - 1024px)' ],
				[ 'hideOnTablet',   'Hide on Tablet (480 - 777px)' ],
				[ 'hideOnMobile',   'Hide on Mobile (< 480px)' ],
			].forEach( function ( pair ) {
				var chk = el( 'input', { type: 'checkbox' } );
				chk.checked = !! s[ pair[ 0 ] ];
				chk.addEventListener( 'change', function ( e ) {
					s[ pair[ 0 ] ] = e.target.checked;
					App.markDirty();
				} );
				visCard.appendChild( el( 'label', { class: 'vybog-checkbox-field' }, [ chk, ' ' + pair[ 1 ] ] ) );
			} );

			var hideUnderInput = this.textInput( s.hideUnderWidth || 0, function ( v ) {
				var num = parseInt( v, 10 );
				s.hideUnderWidth = ( ! isNaN( num ) && num > 0 ) ? num : 0;
				App.markDirty();
			}, 'number' );
			hideUnderInput.placeholder = '0 (Never hide)';
			visCard.appendChild( this.field( 'Hide Slider Under Width (px, 0 = Off)', hideUnderInput ) );
			visCard.appendChild( el( 'div', { style: 'font-size:10px;color:#94a3b8;line-height:1.4;' }, [
				'Hides the entire slider module on the selected devices or when the browser width is at or below the threshold.'
			] ) );
			wrap.appendChild( visCard );

			// Navigation & Playback info
			wrap.appendChild( el( 'h4', {}, [ 'Navigation & Playback' ] ) );
			[
				[ 'autoplay',  'Autoplay' ],
				[ 'loop',      'Loop' ],
				[ 'arrows',    'Show arrows' ],
				[ 'bullets',   'Show bullets' ],
				[ 'swipe',     'Enable swipe (touch)' ],
			].forEach( function ( pair ) {
				var checkbox = el( 'input', { type: 'checkbox' } );
				checkbox.checked = !! s[ pair[ 0 ] ];
				checkbox.addEventListener( 'change', function ( e ) {
					s[ pair[ 0 ] ] = e.target.checked;
					App.markDirty();
				} );
				wrap.appendChild( el( 'label', { class: 'vybog-checkbox-field' }, [ checkbox, ' ' + pair[ 1 ] ] ) );
			} );

			var delayInput = this.textInput( s.autoplayDelay, function ( v ) {
				s.autoplayDelay = parseInt( v, 10 ) || 5000;
				App.markDirty();
			}, 'number' );

			var applyAllBtn = el( 'button', {
				type: 'button',
				class: 'vybog-btn-small',
				style: 'margin-top:6px;width:100%;cursor:pointer;background:#2563eb;color:#fff;border:none;padding:6px 10px;border-radius:4px;font-weight:600;',
				onclick: function () {
					var val = parseInt( s.autoplayDelay, 10 ) || 5000;
					App.config.slides.forEach( function ( sl ) {
						sl.duration = val;
					} );
					App.markDirty();
					App.renderFilmstrip();
					var status = document.getElementById( 'vybog-save-status' );
					if ( status ) {
						status.textContent = 'Set all slides to ' + ( val / 1000 ).toFixed( 1 ) + 's!';
						status.className = 'vybog-save-status is-dirty';
					}
				}
			}, [ 'Apply this timing to all slides' ] );

			wrap.appendChild( el( 'div', { class: 'vybog-field' }, [
				el( 'label', { class: 'vybog-field__label' }, [ 'Autoplay Delay (ms)' ] ),
				delayInput,
				applyAllBtn,
				el( 'div', { style: 'font-size:11px;color:#9ca3af;margin-top:5px;line-height:1.4;' }, [
					'Sets the default autoplay delay between slides. Click "Apply this timing to all slides" to set all slides at once, or click any slide thumbnail in the filmstrip below to configure its individual duration.'
				] )
			] ) );

			// Custom CSS card (slider-wide)
			var cssCard = el( 'div', { class: 'vybog-module-naming', style: 'margin-top:16px;' } );
			cssCard.appendChild( el( 'div', { class: 'vybog-module-naming__header' }, [ 'Custom CSS' ] ) );

			var cssTextarea = el( 'textarea', {
				class: 'vybog-adv-custom-css',
				rows: '6',
				placeholder: '/* Add custom CSS rules for this slider */\n.vybog-slider h2 {\n    letter-spacing: 1px;\n}',
				oninput: function ( e ) {
					s.customCss = e.target.value;
					App.markDirty();
					App.applyCustomCssPreview( s.customCss );
				}
			} );
			cssTextarea.value = s.customCss || '';
			cssCard.appendChild( el( 'div', { style: 'padding:10px;' }, [
				cssTextarea,
				el( 'div', { style: 'font-size:11px;color:#9ca3af;margin-top:6px;line-height:1.4;' }, [
					'Custom CSS rules are applied to this entire slider on both the builder canvas and public site.'
				] )
			] ) );
			wrap.appendChild( cssCard );

			return wrap;
		},

		updateCanvasSizeReadout: function () {
			var s = this.getCanvasSettings();
			var wEl = document.getElementById( 'vybog-canvas-w' );
			var hEl = document.getElementById( 'vybog-canvas-h' );
			if ( wEl ) wEl.textContent = s.width;
			if ( hEl ) hEl.textContent = s.height;
		},

		setActiveDevice: function ( device ) {
			if ( device !== 'desktop' ) {
				this.config.settings.responsive[ device ].enabled = true;
			}
			this.activeDevice = device;
			this.updateDeviceMenu();
			this.updateCanvasSizeReadout();
			this.renderCanvas();
			this.renderPanel();
			if ( device !== 'desktop' ) this.markDirty();
		},

		updateDeviceMenu: function () {
			var label = document.getElementById( 'vybog-active-device-label' );
			if ( label ) label.textContent = this.activeDevice.charAt( 0 ).toUpperCase() + this.activeDevice.slice( 1 );
			document.querySelectorAll( '.vybog-device-option' ).forEach( function ( option ) {
				var device = option.getAttribute( 'data-device' );
				option.classList.toggle( 'is-active', device === App.activeDevice );
				option.classList.toggle( 'is-enabled', device === 'desktop' || !! App.config.settings.responsive[ device ].enabled );
			} );
		},

		buildLayoutSection: function () {
			var self = this;
			var s    = this.config.settings;
			s.layoutType = s.layoutType || 'slider';
			s.sizing     = s.sizing || ( s.fullwidth ? 'fullwidth' : 'auto' );

			var wrap = el( 'div', { class: 'vybog-layout-section' } );

			// Section title with RevSlider styling
			var header = el( 'div', { class: 'vybog-layout-section__header' } );
			header.appendChild( svgIcon( '<rect x="3" y="3" width="14" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3 9h14M9 9v8" stroke="currentColor" stroke-width="1.8"/>' ) );
			header.appendChild( el( 'span', {}, [ 'Layout' ] ) );
			wrap.appendChild( header );

			// 1. Type row (Slider, Scene, Carousel)
			var typeCard = el( 'div', { class: 'vybog-layout-group' } );
			typeCard.appendChild( el( 'div', { class: 'vybog-layout-group__label' }, [ 'Type' ] ) );
			var typeList = el( 'div', { class: 'vybog-radio-row' } );
			[
				[ 'slider',   'Slider' ],
				[ 'scene',    'Scene' ],
				[ 'carousel', 'Carousel' ]
			].forEach( function ( item ) {
				var rLabel = el( 'label', { class: 'vybog-radio-label' + ( s.layoutType === item[ 0 ] ? ' is-selected' : '' ) } );
				var radio  = el( 'input', { type: 'radio', name: 'vybog-module-type', value: item[ 0 ] } );
				radio.checked = ( s.layoutType === item[ 0 ] );
				radio.addEventListener( 'change', function () {
					s.layoutType = item[ 0 ];
					self.markDirty();
					self.renderPanel();
				} );
				rLabel.appendChild( radio );
				rLabel.appendChild( el( 'span', { class: 'vybog-radio-custom' } ) );
				rLabel.appendChild( el( 'span', { class: 'vybog-radio-text' }, [ item[ 1 ] ] ) );
				typeList.appendChild( rLabel );
			} );
			typeCard.appendChild( typeList );
			wrap.appendChild( typeCard );

			// 2. Sizing row (Auto, Full-Width, Full-Screen) - Highlighted card matching RevSlider
			var sizingCard = el( 'div', { class: 'vybog-layout-group vybog-sizing-group' } );
			var sizingHeader = el( 'div', { class: 'vybog-layout-group__label vybog-sizing-header' } );
			sizingHeader.appendChild( el( 'span', {}, [ 'Sizing' ] ) );
			sizingHeader.appendChild( el( 'span', { class: 'vybog-sizing-badge' }, [ s.sizing.toUpperCase() ] ) );
			sizingCard.appendChild( sizingHeader );

			var sizingList = el( 'div', { class: 'vybog-radio-row vybog-radio-row--sizing' } );
			[
				[ 'auto',       'Auto',        'Stretches 100% full width horizontally while capping vertical height to prevent bottom gaps when zooming out' ],
				[ 'fullwidth',  'Full-Width',  'Stretches edge-to-edge horizontally and scales height based on aspect ratio' ],
				[ 'fullscreen', 'Full-Screen', 'Fills 100% of the screen width and height (100vw × 100vh)' ]
			].forEach( function ( item ) {
				var isSel  = ( s.sizing === item[ 0 ] );
				var sLabel = el( 'label', {
					class: 'vybog-radio-label vybog-sizing-option' + ( isSel ? ' is-selected' : '' ),
					title: item[ 2 ]
				} );
				var radio  = el( 'input', { type: 'radio', name: 'vybog-module-sizing', value: item[ 0 ] } );
				radio.checked = isSel;
				radio.addEventListener( 'change', function () {
					s.sizing    = item[ 0 ];
					s.fullwidth = ( item[ 0 ] !== 'auto' );
					self.markDirty();
					self.renderCanvas();
					self.renderPanel();
				} );
				sLabel.appendChild( radio );
				sLabel.appendChild( el( 'span', { class: 'vybog-radio-custom' } ) );
				var textWrap = el( 'span', { class: 'vybog-sizing-text-wrap' } );
				textWrap.appendChild( el( 'span', { class: 'vybog-radio-text' }, [ item[ 1 ] ] ) );
				textWrap.appendChild( el( 'small', { class: 'vybog-sizing-desc' }, [ item[ 2 ] ] ) );
				sLabel.appendChild( textWrap );
				sizingList.appendChild( sLabel );
			} );
			sizingCard.appendChild( sizingList );
			wrap.appendChild( sizingCard );

			// 3. Layer Area Size (Desktop, Notebook, Tablet, Mobile)
			wrap.appendChild( this.buildLayerAreaSizeSection() );

			return wrap;
		},

		buildLayerAreaSizeSection: function () {
			var self = this;
			var s    = this.config.settings;
			var resp = s.responsive || {};

			var card = el( 'div', { class: 'vybog-layer-area-card' } );
			var header = el( 'div', { class: 'vybog-layout-group__label' } );
			header.appendChild( el( 'span', {}, [ 'Layer Area Size' ] ) );
			card.appendChild( header );

			var devices = [
				{
					key: 'desktop',
					label: 'Desktop',
					breakpoint: 'Browser Width > 1024',
					icon: '<rect x="2" y="3" width="16" height="11" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M6 17h8M10 14v3" stroke="currentColor" stroke-width="1.8"/>',
					width: s.width,
					height: s.height,
					enabled: true,
					isLocked: true
				},
				{
					key: 'notebook',
					label: 'Notebook',
					breakpoint: 'Browser Width 1024 - 778',
					icon: '<rect x="3" y="4" width="14" height="10" rx="1" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M1 16h18" stroke="currentColor" stroke-width="1.8"/>',
					width: resp.notebook ? resp.notebook.width : 1024,
					height: resp.notebook ? resp.notebook.height : 512,
					enabled: !! ( resp.notebook && resp.notebook.enabled )
				},
				{
					key: 'tablet',
					label: 'Tablet',
					breakpoint: 'Browser Width 777 - 480',
					icon: '<rect x="4" y="2" width="12" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="10" cy="15" r="0.8" fill="currentColor"/>',
					width: resp.tablet ? resp.tablet.width : 768,
					height: resp.tablet ? resp.tablet.height : 480,
					enabled: !! ( resp.tablet && resp.tablet.enabled )
				},
				{
					key: 'mobile',
					label: 'Mobile',
					breakpoint: 'Browser Width < 480',
					icon: '<rect x="5" y="2" width="10" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="10" cy="15" r="0.8" fill="currentColor"/>',
					width: resp.mobile ? resp.mobile.width : 320,
					height: resp.mobile ? resp.mobile.height : 560,
					enabled: !! ( resp.mobile && resp.mobile.enabled )
				}
			];

			var table = el( 'div', { class: 'vybog-layer-area-table' } );

			devices.forEach( function ( dev ) {
				var row = el( 'div', { class: 'vybog-device-row' + ( dev.enabled ? ' is-enabled' : ' is-disabled' ) } );

				// Icon & Device info
				var devInfo = el( 'div', { class: 'vybog-device-row__info' } );
				devInfo.appendChild( svgIcon( dev.icon ) );
				var metaWrap = el( 'div', { class: 'vybog-device-row__meta' } );
				metaWrap.appendChild( el( 'div', { class: 'vybog-device-row__name' }, [ dev.label ] ) );
				metaWrap.appendChild( el( 'div', { class: 'vybog-device-row__bp' }, [ dev.breakpoint ] ) );
				devInfo.appendChild( metaWrap );
				row.appendChild( devInfo );

				// W & H inputs
				var dimWrap = el( 'div', { class: 'vybog-device-row__dims' } );

				// Width
				var wBox = el( 'div', { class: 'vybog-dim-input' } );
				wBox.appendChild( el( 'span', { class: 'vybog-dim-prefix' }, [ 'W' ] ) );
				var wInput = el( 'input', {
					type: 'text',
					class: 'vybog-input vybog-input--mini',
					value: dev.width,
					placeholder: '1200 or 100%',
					disabled: ! dev.enabled
				} );
				wInput.addEventListener( 'input', function ( e ) {
					var raw = e.target.value.trim();
					var val = ( ! isNaN( Number( raw ) ) && raw !== '' ) ? parseInt( raw, 10 ) : ( raw || 1200 );
					if ( dev.key === 'desktop' ) {
						s.width = val;
					} else {
						s.responsive[ dev.key ].width = val;
					}
					self.markDirty();
					if ( self.activeDevice === dev.key ) {
						self.updateCanvasSizeReadout();
						self.renderCanvas();
					}
				} );
				wBox.appendChild( wInput );
				dimWrap.appendChild( wBox );

				// Height
				var hBox = el( 'div', { class: 'vybog-dim-input' } );
				hBox.appendChild( el( 'span', { class: 'vybog-dim-prefix' }, [ 'H' ] ) );
				var hInput = el( 'input', {
					type: 'text',
					class: 'vybog-input vybog-input--mini',
					value: dev.height,
					placeholder: '600 or auto',
					disabled: ! dev.enabled
				} );
				hInput.addEventListener( 'input', function ( e ) {
					var raw = e.target.value.trim();
					var val = ( ! isNaN( Number( raw ) ) && raw !== '' ) ? parseInt( raw, 10 ) : ( raw || 600 );
					if ( dev.key === 'desktop' ) {
						s.height = val;
					} else {
						s.responsive[ dev.key ].height = val;
					}
					self.markDirty();
					if ( self.activeDevice === dev.key ) {
						self.updateCanvasSizeReadout();
						self.renderCanvas();
					}
				} );
				hBox.appendChild( hInput );
				dimWrap.appendChild( hBox );

				row.appendChild( dimWrap );

				// Toggle ON / OFF switch
				var toggleWrap = el( 'div', { class: 'vybog-device-row__toggle' } );
				if ( dev.isLocked ) {
					var lockedBadge = el( 'span', { class: 'vybog-toggle-badge vybog-toggle-badge--on', title: 'Always active base layout' }, [ 'ON' ] );
					toggleWrap.appendChild( lockedBadge );
				} else {
					var switchLabel = el( 'label', { class: 'vybog-switch' } );
					var switchInput = el( 'input', { type: 'checkbox' } );
					switchInput.checked = dev.enabled;
					switchInput.addEventListener( 'change', function ( e ) {
						s.responsive[ dev.key ].enabled = e.target.checked;
						self.markDirty();
						self.updateDeviceMenu();
						self.renderPanel();
					} );
					var switchSlider = el( 'span', { class: 'vybog-switch__slider' } );
					switchLabel.appendChild( switchInput );
					switchLabel.appendChild( switchSlider );
					toggleWrap.appendChild( switchLabel );
				}
				row.appendChild( toggleWrap );

				table.appendChild( row );
			} );

			card.appendChild( table );
			return card;
		},

		buildResponsiveSettings: function () {
			return this.buildLayerAreaSizeSection();
		},

		/* â”€â”€ Slide inspector (slide tab) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
		buildSlideInspector: function () {
			var slide = this.currentSlide();
			var bg    = slide.background;
			var wrap  = el( 'div', { class: 'vybog-inspector-panel' } );

			wrap.appendChild( el( 'h3', {}, [ 'Slide Settings' ] ) );

			// ── Slide Title & Hide Slide Toggle (Slider Revolution style) ─────
			var visCard = el( 'div', { style: 'margin:8px 0 12px;padding:10px 12px;background:#14181d;border:1px solid #2a313c;border-radius:6px;' } );
			visCard.appendChild( this.field( 'Slide Label', this.textInput( slide.title || '', function ( v ) {
				slide.title = v;
				App.markDirty();
				App.renderTopbarSlides();
			}, 'text' ) ) );
			var slideHideChk = el( 'input', { type: 'checkbox' } );
			slideHideChk.checked = !! slide.hidden;
			slideHideChk.addEventListener( 'change', function ( e ) {
				slide.hidden = e.target.checked;
				App.markDirty();
				App.snapshot();
				App.renderAll();
			} );
			visCard.appendChild( el( 'label', { class: 'vybog-checkbox-field', style: 'margin-bottom:0;' }, [
				slideHideChk,
				' Hide Slide (Exclude from Frontend)'
			] ) );
			wrap.appendChild( visCard );

			// ── Slider Dimensions (Width & Height) ─────────────────────
			var curDev = App.activeDevice || 'desktop';
			var isDesktop = ( curDev === 'desktop' );
			var devLabel = isDesktop ? 'Desktop' : ( curDev.charAt(0).toUpperCase() + curDev.slice(1) );
			var devSettings = isDesktop ? App.config.settings : ( ( App.config.settings.responsive && App.config.settings.responsive[ curDev ] ) || App.config.settings );

			var dimCard = el( 'div', { style: 'margin:8px 0 16px;padding:12px;background:#14181d;border:1px solid #2a313c;border-radius:6px;' } );
			dimCard.appendChild( el( 'h4', { style: 'margin:0 0 8px;font-size:13px;font-weight:600;color:#e2e8f0;' }, [ 'Slider Dimensions - ' + devLabel + ' (px, %, or auto)' ] ) );

			var dimRow = el( 'div', { style: 'display:grid;grid-template-columns:minmax(0, 1fr) minmax(0, 1fr);gap:8px;' } );

			var wWrap = el( 'div', { style: 'min-width:0;' } );
			wWrap.appendChild( el( 'label', { style: 'display:block;font-size:11px;color:#94a3b8;margin-bottom:4px;' }, [ 'Width (' + devLabel + ')' ] ) );
			var sWidthInput = el( 'input', {
				type: 'text',
				class: 'vybog-input',
				style: 'width:100%;min-width:0;box-sizing:border-box;',
				placeholder: '100%, 1200px, or auto',
				value: devSettings.width !== undefined ? devSettings.width : ( isDesktop ? 1200 : ( curDev === 'mobile' ? 320 : 768 ) )
			} );
			sWidthInput.addEventListener( 'input', function ( e ) {
				var v = e.target.value.trim();
				var parsed = ( ! isNaN( Number( v ) ) && v !== '' ) ? parseInt( v, 10 ) : ( v || ( isDesktop ? 1200 : 320 ) );
				devSettings.width = parsed;
				if ( isDesktop ) App.config.settings.width = parsed;
				App.markDirty();
				App.updateCanvasSizeReadout();
				App.renderCanvas();
			} );
			wWrap.appendChild( sWidthInput );

			var wPills = el( 'div', { style: 'display:flex;gap:4px;margin-top:4px;flex-wrap:wrap;' } );
			( isDesktop ? [ '100%', '1200px', '800px', 'auto' ] : [ '100%', 'auto', ( curDev === 'mobile' ? '320px' : '768px' ) ] ).forEach( function ( val ) {
				var pBtn = el( 'button', {
					type: 'button',
					class: 'vybog-btn-small',
					style: 'padding:1px 6px;font-size:10px;cursor:pointer;',
					onclick: function () {
						sWidthInput.value = val;
						devSettings.width = val;
						if ( isDesktop ) App.config.settings.width = val;
						App.markDirty();
						App.updateCanvasSizeReadout();
						App.renderCanvas();
					}
				}, [ val ] );
				wPills.appendChild( pBtn );
			} );
			wWrap.appendChild( wPills );
			dimRow.appendChild( wWrap );

			var hWrap = el( 'div', { style: 'min-width:0;' } );
			hWrap.appendChild( el( 'label', { style: 'display:block;font-size:11px;color:#94a3b8;margin-bottom:4px;' }, [ 'Height (' + devLabel + ')' ] ) );
			var sHeightInput = el( 'input', {
				type: 'text',
				class: 'vybog-input',
				style: 'width:100%;min-width:0;box-sizing:border-box;',
				placeholder: 'auto or 600px',
				value: devSettings.height !== undefined ? devSettings.height : ( isDesktop ? 600 : ( curDev === 'mobile' ? 560 : 480 ) )
			} );
			sHeightInput.addEventListener( 'input', function ( e ) {
				var v = e.target.value.trim();
				var parsed = ( ! isNaN( Number( v ) ) && v !== '' ) ? parseInt( v, 10 ) : ( v || ( isDesktop ? 600 : 560 ) );
				devSettings.height = parsed;
				if ( isDesktop ) App.config.settings.height = parsed;
				App.markDirty();
				App.updateCanvasSizeReadout();
				App.renderCanvas();
			} );
			hWrap.appendChild( sHeightInput );

			var hPills = el( 'div', { style: 'display:flex;gap:4px;margin-top:4px;flex-wrap:wrap;' } );
			( isDesktop ? [ '600px', '500px', 'auto', '100vh' ] : [ 'auto', ( curDev === 'mobile' ? '560px' : '480px' ) ] ).forEach( function ( val ) {
				var pBtn = el( 'button', {
					type: 'button',
					class: 'vybog-btn-small',
					style: 'padding:1px 6px;font-size:10px;cursor:pointer;',
					onclick: function () {
						sHeightInput.value = val;
						devSettings.height = val;
						if ( isDesktop ) App.config.settings.height = val;
						App.markDirty();
						App.updateCanvasSizeReadout();
						App.renderCanvas();
					}
				}, [ val ] );
				hPills.appendChild( pBtn );
			} );
			hWrap.appendChild( hPills );
			dimRow.appendChild( hWrap );

			dimCard.appendChild( dimRow );
			dimCard.appendChild( el( 'div', { style: 'font-size:11px;color:#94a3b8;margin-top:8px;' }, [
				'💡 Giving "auto" automatically adapts slide dimensions to the viewer\'s screen size proportionally across mobile, tablet, and desktop.'
			] ) );
			wrap.appendChild( dimCard );

			// ── Slide Timing & Display Duration ─────────────────────────
			wrap.appendChild( el( 'h4', {}, [ 'Slide Display Timing' ] ) );

			var curDur = slide.duration ? parseInt( slide.duration, 10 ) : ( App.config.settings.autoplayDelay || 5000 );
			var durInput = el( 'input', {
				id: 'vybog-slide-duration-input',
				type: 'number',
				class: 'vybog-input',
				min: '500',
				step: '500',
				value: curDur,
			} );
			var durNote = el( 'div', { class: 'vybog-field-helper', style: 'margin-top:4px;font-size:11px;color:#9ca3af;' }, [
				'Current display time: ' + ( curDur / 1000 ).toFixed( 1 ) + 's'
			] );

			durInput.addEventListener( 'input', function ( e ) {
				var val = parseInt( e.target.value, 10 ) || 5000;
				slide.duration = val;
				durNote.textContent = 'Current display time: ' + ( val / 1000 ).toFixed( 1 ) + 's';
				App.markDirty();
				App.renderFilmstrip();
			} );

			// Quick preset buttons: 1s, 2s, 3s, 5s, 7s, 10s
			var presetsRow = el( 'div', { style: 'display:flex;gap:4px;margin-top:6px;flex-wrap:wrap;' } );
			[ [ 1000, '1s' ], [ 2000, '2s' ], [ 3000, '3s' ], [ 5000, '5s' ], [ 7000, '7s' ], [ 10000, '10s' ] ].forEach( function ( pair ) {
				var isCurrent = curDur === pair[ 0 ];
				var btn = el( 'button', {
					type: 'button',
					class: 'vybog-btn-small' + ( isCurrent ? ' is-active' : '' ),
					style: 'padding:2px 8px;font-size:11px;cursor:pointer;' + ( isCurrent ? 'background:#2563eb;color:#fff;border-color:#2563eb;' : '' ),
					onclick: function () {
						slide.duration = pair[ 0 ];
						durInput.value = pair[ 0 ];
						durNote.textContent = 'Current display time: ' + ( pair[ 0 ] / 1000 ).toFixed( 1 ) + 's';
						App.markDirty();
						App.renderFilmstrip();
						App.renderPanel();
					}
				}, [ pair[ 1 ] ] );
				presetsRow.appendChild( btn );
			} );

			wrap.appendChild( el( 'div', { class: 'vybog-field' }, [
				el( 'label', { class: 'vybog-field__label' }, [ 'Duration on Screen (ms)' ] ),
				durInput,
				presetsRow,
				durNote
			] ) );

			var transSection = el( 'div', { class: 'vybog-field' } );
			transSection.appendChild( el( 'label', { class: 'vybog-field__label' }, [ 'Slide Transition' ] ) );
			transSection.appendChild( this.selectInput( TRANSITION_OPTIONS, slide.transition || 'fade', function ( v ) {
				slide.transition = v;
				App.markDirty();
				App.previewCanvasTransition( v, slide.transitionDuration || 600, slide.transitionEasing || 'ease' );
			} ) );

			var transQuickRow = el( 'div', { style: 'margin-top:6px;display:flex;gap:6px;flex-wrap:wrap;' } );
			var previewTransBtn = el( 'button', {
				type: 'button',
				class: 'vybog-btn-small',
				style: 'cursor:pointer;display:inline-flex;align-items:center;gap:4px;padding:3px 8px;font-size:11px;background:#2563eb;color:#ffffff;border:none;border-radius:4px;',
				onclick: function () {
					App.previewCanvasTransition( slide.transition || 'fade', slide.transitionDuration || 600, slide.transitionEasing || 'ease' );
				}
			}, [ 'Preview' ] );

			var openAnimBtn = el( 'button', {
				type: 'button',
				class: 'vybog-btn-small',
				style: 'cursor:pointer;display:inline-flex;align-items:center;gap:4px;padding:3px 8px;font-size:11px;background:#1e293b;color:#60a5fa;border:1px solid #334155;border-radius:4px;',
				onclick: function () {
					App.animTabSubMode = 'slide';
					App.setActiveTab( 'anim' );
				}
			}, [ 'Configure In ANIM Tab ->' ] );

			transQuickRow.appendChild( previewTransBtn );
			transQuickRow.appendChild( openAnimBtn );
			transSection.appendChild( transQuickRow );
			wrap.appendChild( transSection );

			wrap.appendChild( el( 'h4', {}, [ 'Background & Media' ] ) );

			// â”€â”€ Background Type selector â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
			wrap.appendChild( this.field( 'Background Type', this.selectInput(
				[
					[ 'color', 'Solid Color' ],
					[ 'image', 'Image' ],
					[ 'video', 'Video (Upload)' ],
					[ 'url',   'URL (Image or Video)' ],
				],
				bg.type,
				function ( v ) {
					slide.background.type = v;
					App.markDirty();
					App.renderCanvas();
					App.renderFilmstrip();
					App.renderPanel();
				}
			) ) );

			// â”€â”€ Solid Color â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
			if ( bg.type === 'color' ) {
				wrap.appendChild( this.field( 'Background Color', this.textInput( bg.color, function ( v ) {
					slide.background.color = v;
					App.markDirty();
					App.renderCanvas();
					App.renderFilmstrip();
				}, 'color', 'Background Color' ) ) );

			// â”€â”€ Image â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
			} else if ( bg.type === 'image' ) {
				var imgRow   = el( 'div', { class: 'vybog-image-picker' } );
				var imgPrev  = bg.image
					? el( 'img', { src: bg.image, class: 'vybog-image-picker__preview' } )
					: el( 'div', { class: 'vybog-image-picker__empty' }, [ 'ðŸ“· No image selected' ] );
				var imgBtn = el( 'button', { class: 'vybog-btn-small', type: 'button' }, [
					svgIcon( '<path fill-rule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z"/>' ),
					document.createTextNode( ' Choose Image' ),
				] );
				imgBtn.addEventListener( 'click', function () {
					App.openMediaPicker( function ( url ) {
						slide.background.image = url;
						App.markDirty();
						App.renderCanvas();
						App.renderFilmstrip();
						App.renderPanel();
					} );
				} );
				imgRow.appendChild( imgPrev );
				imgRow.appendChild( imgBtn );
				wrap.appendChild( this.field( 'Background Image', imgRow ) );
				wrap.appendChild( this.field( 'Fit', this.selectInput(
					[ [ 'cover', 'Cover' ], [ 'contain', 'Contain' ] ],
					bg.fit, function ( v ) { slide.background.fit = v; App.markDirty(); App.renderCanvas(); }
				) ) );

			// â”€â”€ Video Upload â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
			} else if ( bg.type === 'video' ) {
				var vidRow  = el( 'div', { class: 'vybog-image-picker' } );
				var vidPrev = bg.videoSrc
					? el( 'div', { class: 'vybog-video-src-badge' }, [
						svgIcon( '<path d="M2 6a2 2 0 012-2h6a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V6zm12.553 1.106A1 1 0 0014 8v4a1 1 0 00.553.894l2 1A1 1 0 0018 13V7a1 1 0 00-1.447-.894l-2 1z"/>' ),
						document.createTextNode( ' Video selected' ),
					] )
					: el( 'div', { class: 'vybog-image-picker__empty' }, [ 'ðŸŽ¬ No video selected' ] );
				var vidBtn = el( 'button', { class: 'vybog-btn-small', type: 'button' }, [
					svgIcon( '<path d="M2 6a2 2 0 012-2h6a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V6zm12.553 1.106A1 1 0 0014 8v4a1 1 0 00.553.894l2 1A1 1 0 0018 13V7a1 1 0 00-1.447-.894l-2 1z"/>' ),
					document.createTextNode( ' Upload / Choose Video' ),
				] );
				vidBtn.addEventListener( 'click', function () {
					App.openMediaPicker( function ( url ) {
						slide.background.videoSrc = url;
						App.markDirty();
						App.renderCanvas();
						App.renderPanel();
					}, 'video' );
				} );
				vidRow.appendChild( vidPrev );
				vidRow.appendChild( vidBtn );
				wrap.appendChild( this.field( 'Background Video', vidRow ) );

				wrap.appendChild( this.field( 'Fit', this.selectInput(
					[ [ 'cover', 'Cover' ], [ 'contain', 'Contain' ] ],
					bg.fit, function ( v ) { slide.background.fit = v; App.markDirty(); App.renderCanvas(); }
				) ) );

				wrap.appendChild( el( 'h4', {}, [ 'Video Playback' ] ) );

				var vaChk = el( 'input', { type: 'checkbox' } );
				vaChk.checked = ( bg.videoAutoplay !== false );
				vaChk.addEventListener( 'change', function ( e ) { slide.background.videoAutoplay = e.target.checked; App.markDirty(); } );
				wrap.appendChild( el( 'label', { class: 'vybog-checkbox-field' }, [ vaChk, ' Autoplay' ] ) );

				var vlChk = el( 'input', { type: 'checkbox' } );
				vlChk.checked = ( bg.videoLoop !== false );
				vlChk.addEventListener( 'change', function ( e ) { slide.background.videoLoop = e.target.checked; App.markDirty(); } );
				wrap.appendChild( el( 'label', { class: 'vybog-checkbox-field' }, [ vlChk, ' Loop' ] ) );

				var vmChk = el( 'input', { type: 'checkbox' } );
				vmChk.checked = ( bg.videoMuted !== false );
				vmChk.addEventListener( 'change', function ( e ) { slide.background.videoMuted = e.target.checked; App.markDirty(); } );
				wrap.appendChild( el( 'label', { class: 'vybog-checkbox-field' }, [ vmChk, ' Muted' ] ) );

			// â”€â”€ URL â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
			} else if ( bg.type === 'url' ) {
				wrap.appendChild( this.field( 'Media URL', this.textInput( bg.url || '', function ( v ) {
					slide.background.url = v;
					App.markDirty();
					App.renderCanvas();
					App.renderFilmstrip();
				}, 'url' ) ) );

				wrap.appendChild( this.field( 'Media Type', this.selectInput(
					[ [ 'image', 'Image URL' ], [ 'video', 'Video URL' ] ],
					bg.urlMediaType || 'image',
					function ( v ) {
						slide.background.urlMediaType = v;
						App.markDirty();
						App.renderCanvas();
						App.renderPanel();
					}
				) ) );

				if ( ( bg.urlMediaType || 'image' ) === 'image' ) {
					wrap.appendChild( this.field( 'Fit', this.selectInput(
						[ [ 'cover', 'Cover' ], [ 'contain', 'Contain' ] ],
						bg.fit, function ( v ) { slide.background.fit = v; App.markDirty(); App.renderCanvas(); }
					) ) );
				} else {
					wrap.appendChild( el( 'h4', {}, [ 'Video Playback' ] ) );

					var uaChk = el( 'input', { type: 'checkbox' } );
					uaChk.checked = ( bg.videoAutoplay !== false );
					uaChk.addEventListener( 'change', function ( e ) { slide.background.videoAutoplay = e.target.checked; App.markDirty(); } );
					wrap.appendChild( el( 'label', { class: 'vybog-checkbox-field' }, [ uaChk, ' Autoplay' ] ) );

					var ulChk = el( 'input', { type: 'checkbox' } );
					ulChk.checked = ( bg.videoLoop !== false );
					ulChk.addEventListener( 'change', function ( e ) { slide.background.videoLoop = e.target.checked; App.markDirty(); } );
					wrap.appendChild( el( 'label', { class: 'vybog-checkbox-field' }, [ ulChk, ' Loop' ] ) );

					var umChk = el( 'input', { type: 'checkbox' } );
					umChk.checked = ( bg.videoMuted !== false );
					umChk.addEventListener( 'change', function ( e ) { slide.background.videoMuted = e.target.checked; App.markDirty(); } );
					wrap.appendChild( el( 'label', { class: 'vybog-checkbox-field' }, [ umChk, ' Muted' ] ) );
				}
			}

			// ── Background Zoom / Ken Burns Animation ──────────────────────
			if ( bg.type === 'image' || ( bg.type === 'url' && ( bg.urlMediaType || 'image' ) === 'image' ) ) {
				wrap.appendChild( el( 'h4', { style: 'margin-top:16px;' }, [ '🔍 Background Zoom Animation (Ken Burns)' ] ) );

				var kbChk = el( 'input', { type: 'checkbox' } );
				kbChk.checked = ! ! bg.kenBurns;

				var kbControls = el( 'div', {
					style: 'display: ' + ( bg.kenBurns ? 'block' : 'none' ) + ';margin-top:8px;padding:10px;background:#14181d;border:1px solid #2a313c;border-radius:6px;'
				} );

				kbControls.appendChild( this.field( 'Zoom Style', this.selectInput( [
					[ 'zoom-in',      'Zoom In (Smooth 100% → 115%)' ],
					[ 'zoom-out',     'Zoom Out (115% → 100%)' ],
					[ 'pan-zoom-in',  'Pan + Zoom In (FireBird Style)' ],
					[ 'pan-zoom-out', 'Pan + Zoom Out' ]
				], bg.kenBurnsType || 'zoom-in', function ( v ) {
					slide.background.kenBurnsType = v;
					App.markDirty();
				} ) ) );

				var kbDurVal = bg.kenBurnsDuration || 10000;
				kbControls.appendChild( this.field( 'Duration (ms)', this.textInput( kbDurVal, function ( v ) {
					var parsed = parseInt( v, 10 );
					slide.background.kenBurnsDuration = isNaN( parsed ) ? 10000 : Math.min( 60000, Math.max( 1000, parsed ) );
					App.markDirty();
				}, 'number' ) ) );

				var scaleRow = el( 'div', { style: 'display:grid;grid-template-columns:minmax(0, 1fr) minmax(0, 1fr);gap:6px;margin-bottom:6px;' } );
				var startPct = Math.round( ( bg.kenBurnsStartScale !== undefined ? parseFloat( bg.kenBurnsStartScale ) : 1.0 ) * 100 );
				var endPct   = Math.round( ( bg.kenBurnsEndScale !== undefined ? parseFloat( bg.kenBurnsEndScale ) : 1.15 ) * 100 );

				var startScaleIn = this.textInput( startPct, function ( v ) {
					var p = parseFloat( v );
					slide.background.kenBurnsStartScale = isNaN( p ) ? 1.0 : Math.min( 2.0, Math.max( 1.0, p / 100 ) );
					App.markDirty();
				}, 'number' );
				var endScaleIn = this.textInput( endPct, function ( v ) {
					var p = parseFloat( v );
					slide.background.kenBurnsEndScale = isNaN( p ) ? 1.15 : Math.min( 2.5, Math.max( 1.0, p / 100 ) );
					App.markDirty();
				}, 'number' );
				scaleRow.appendChild( this.field( 'Start Scale (%)', startScaleIn ) );
				scaleRow.appendChild( this.field( 'End Scale (%)', endScaleIn ) );
				kbControls.appendChild( scaleRow );

				kbControls.appendChild( this.field( 'Focal Point', this.selectInput( [
					[ 'center center', 'Center' ],
					[ 'center top',    'Top Center' ],
					[ 'center bottom', 'Bottom Center' ],
					[ 'left center',   'Left Center' ],
					[ 'right center',  'Right Center' ],
					[ 'left top',      'Top Left' ],
					[ 'right bottom',  'Bottom Right' ]
				], bg.kenBurnsOrigin || 'center center', function ( v ) {
					slide.background.kenBurnsOrigin = v;
					App.markDirty();
				} ) ) );

				var kbLoopChk = el( 'input', { type: 'checkbox' } );
				kbLoopChk.checked = ! ! bg.kenBurnsLoop;
				kbLoopChk.addEventListener( 'change', function ( e ) {
					slide.background.kenBurnsLoop = e.target.checked;
					App.markDirty();
				} );
				kbControls.appendChild( el( 'label', { class: 'vybog-checkbox-field', style: 'margin-bottom:8px;' }, [ kbLoopChk, ' Loop continuously (alternate)' ] ) );

				var previewKbBtn = el( 'button', {
					type: 'button',
					class: 'vybog-btn-small',
					style: 'width:100%;cursor:pointer;background:#2563eb;color:#fff;border:none;padding:6px 10px;border-radius:4px;font-size:11px;font-weight:600;',
					onclick: function () {
						App.previewKenBurns( slide );
					}
				}, [ '▶ Preview Background Zoom on Canvas' ] );
				kbControls.appendChild( previewKbBtn );

				kbChk.addEventListener( 'change', function ( e ) {
					slide.background.kenBurns = e.target.checked;
					kbControls.style.display = e.target.checked ? 'block' : 'none';
					if ( e.target.checked ) {
						if ( ! slide.background.kenBurnsType ) slide.background.kenBurnsType = 'zoom-in';
						if ( ! slide.background.kenBurnsDuration ) slide.background.kenBurnsDuration = 10000;
						if ( slide.background.kenBurnsStartScale === undefined ) slide.background.kenBurnsStartScale = 1.0;
						if ( slide.background.kenBurnsEndScale === undefined ) slide.background.kenBurnsEndScale = 1.15;
					}
					App.markDirty();
				} );

				wrap.appendChild( el( 'label', { class: 'vybog-checkbox-field' }, [ kbChk, ' Enable Background Zoom-In Animation' ] ) );
				wrap.appendChild( kbControls );
			}

			// â”€â”€ Background Overlay â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
			if ( bg.type !== 'color' ) {
				wrap.appendChild( el( 'h4', {}, [ 'Background Overlay' ] ) );

				var overlayChk = el( 'input', { type: 'checkbox' } );
				overlayChk.checked = ! ! bg.overlayEnabled;

				var overlayControls = el( 'div', {
					class: 'vybog-overlay-controls',
					style: 'display: ' + ( bg.overlayEnabled ? 'block' : 'none' ) + ';'
				} );

				// Overlay Linear Gradient direction selector
				var curGrad = bg.overlayGradient || 'none';
				var gradSelect = this.selectInput( [
					[ 'none',          'Solid Color (No Gradient)' ],
					[ 'left-to-right', 'Linear Gradient: Left to Right' ],
					[ 'right-to-left', 'Linear Gradient: Right to Left' ],
					[ 'top-to-bottom', 'Linear Gradient: Top to Bottom' ],
					[ 'bottom-to-top', 'Linear Gradient: Bottom to Top' ]
				], curGrad, function ( v ) {
					slide.background.overlayGradient = v;
					App.markDirty();
					App.renderCanvas();
					App.renderPanel();
				} );
				overlayControls.appendChild( this.field( 'Overlay Gradient', gradSelect ) );

				var initialOverlayVal = bg.overlayColor || '#000000';
				var opacityVal = ( bg.overlayOpacity !== undefined ) ? parseInt( bg.overlayOpacity, 10 ) : 100;
				if ( opacityVal < 100 ) {
					var parsed = parseColor( initialOverlayVal );
					var r = parseInt( parsed.hex.slice( 1, 3 ), 16 );
					var g = parseInt( parsed.hex.slice( 3, 5 ), 16 );
					var b = parseInt( parsed.hex.slice( 5, 7 ), 16 );
					initialOverlayVal = 'rgba(' + r + ',' + g + ',' + b + ',' + ( opacityVal / 100 ) + ')';
				}

				var color1Label = ( curGrad !== 'none' ) ? 'Gradient Start Color' : 'Overlay Color';
				overlayControls.appendChild( this.field( color1Label, this.textInput( initialOverlayVal, function ( v ) {
					var parsed = parseColor( v );
					slide.background.overlayColor = parsed.hex;
					slide.background.overlayOpacity = parsed.alpha;
					App.markDirty();
					App.renderCanvas();
					App.renderPanel();
				}, 'color', color1Label ) ) );

				if ( curGrad !== 'none' ) {
					var initialColor2 = bg.overlayColor2 || 'transparent';
					overlayControls.appendChild( this.field( 'Gradient End Color (Default: Transparent)', this.textInput( initialColor2, function ( v ) {
						slide.background.overlayColor2 = v || 'transparent';
						App.markDirty();
						App.renderCanvas();
						App.renderPanel();
					}, 'color', 'Gradient End Color' ) ) );
				}

				overlayControls.appendChild( this.field( 'Overlay Opacity (%)', this.textInput( bg.overlayOpacity || 0, function ( v ) {
					var val = parseInt( v, 10 );
					if ( isNaN( val ) ) val = 0;
					slide.background.overlayOpacity = Math.min( 100, Math.max( 0, val ) );
					App.markDirty();
					App.renderCanvas();
				}, 'number' ) ) );

				overlayChk.addEventListener( 'change', function ( e ) {
					slide.background.overlayEnabled = e.target.checked;
					overlayControls.style.display = e.target.checked ? 'block' : 'none';
					
					// Set defaults if checking for the first time
					if ( e.target.checked ) {
						if ( ! slide.background.overlayColor ) {
							slide.background.overlayColor = '#000000';
						}
						if ( ! slide.background.overlayOpacity || slide.background.overlayOpacity <= 0 ) {
							slide.background.overlayOpacity = 50;
							App.renderPanel();
						}
					}
					App.markDirty();
					App.renderCanvas();
				} );

				wrap.appendChild( el( 'label', { class: 'vybog-checkbox-field' }, [ overlayChk, ' Enable Overlay' ] ) );
				wrap.appendChild( overlayControls );
			}

			// ── Cinematic 3-Image Reveal (Slider Mode, Liaise Style) ────────
			wrap.appendChild( el( 'h4', { style: 'margin-top:16px;' }, [ '🎬 Cinematic 3-Image Reveal (Slider)' ] ) );

			var revealChk = el( 'input', { type: 'checkbox' } );
			revealChk.checked = ! ! bg.colorReveal;

			var revealControls = el( 'div', {
				class: 'vybog-color-reveal-controls',
				style: 'display: ' + ( bg.colorReveal ? 'block' : 'none' ) + ';margin-top:8px;padding:10px;background:#14181d;border:1px solid #2a313c;border-radius:6px;'
			} );

			revealControls.appendChild( el( 'p', { style: 'font-size:11px;color:#94a3b8;margin:0 0 10px;line-height:1.4;' }, [
				'Runs the black-to-B&W-to-color reveal and centered 2-logo fade-out sequence inside this slide (as a slider, not a preloader).'
			] ) );

			var durVal = bg.colorRevealDuration || 5000;
			var rDurInput = this.textInput( durVal, function ( v ) {
				slide.background.colorRevealDuration = parseInt( v, 10 ) || 5000;
				App.markDirty();
			}, 'number' );
			revealControls.appendChild( this.field( 'Bg Reveal Duration (ms)', rDurInput ) );

			var delVal = bg.colorRevealDelay !== undefined ? bg.colorRevealDelay : 2400;
			var rDelInput = this.textInput( delVal, function ( v ) {
				var parsed = parseInt( v, 10 );
				slide.background.colorRevealDelay = isNaN( parsed ) ? 2400 : Math.max( 0, parsed );
				App.markDirty();
			}, 'number' );
			revealControls.appendChild( this.field( 'Bg Reveal Delay (ms)', rDelInput ) );

			// Detect existing reveal layers on this slide so inputs stay synced
			var existingBaseLayer = ( slide.layers || [] ).find( function ( l ) {
				return l.type === 'image' && ( ( l.advanced && ( l.advanced.cssClasses || '' ).indexOf( 'vybog-reveal-logo-base' ) !== -1 ) || ( l.anim && l.anim.in !== 'fade-out-delayed' ) );
			} );
			var existingOverlayLayer = ( slide.layers || [] ).find( function ( l ) {
				return l.type === 'image' && ( ( l.advanced && ( l.advanced.cssClasses || '' ).indexOf( 'vybog-reveal-logo-overlay' ) !== -1 ) || ( l.anim && l.anim.in === 'fade-out-delayed' ) );
			} );
			var existingSkipLayer = ( slide.layers || [] ).find( function ( l ) {
				return l.type === 'button' && ( l.href === '#next-slide' || l.href === '#skip-intro' || ( l.advanced && ( l.advanced.cssClasses || '' ).indexOf( 'vybog-reveal-skip-btn' ) !== -1 ) );
			} );

			var revealImg1 = ( bg.type === 'image' && bg.image ) ? bg.image : ( ( bg.type === 'url' && ( bg.urlMediaType || 'image' ) === 'image' && bg.url ) ? bg.url : '' );
			var revealImg2 = existingBaseLayer ? ( existingBaseLayer.src || '' ) : '';
			var revealImg3 = existingOverlayLayer ? ( existingOverlayLayer.src || '' ) : '';
			var foDelayVal = ( existingOverlayLayer && existingOverlayLayer.anim && existingOverlayLayer.anim.delay !== undefined ) ? existingOverlayLayer.anim.delay : 1500;
			var foDurVal   = ( existingOverlayLayer && existingOverlayLayer.anim && existingOverlayLayer.anim.duration ) ? existingOverlayLayer.anim.duration : 1500;
			var includeSkipBtn = ! ! existingSkipLayer;

			var threeBox = el( 'div', { style: 'margin-top:10px;padding-top:10px;border-top:1px solid #262e3a;' } );
			threeBox.appendChild( el( 'div', { style: 'font-size:11px;font-weight:700;color:#cbd5e1;margin-bottom:8px;' }, [ '3-Image Slide Builder' ] ) );

			var makeImageSlot = function ( slotLabel, initialVal, onUpdate ) {
				var row = el( 'div', { style: 'margin-bottom:8px;' } );
				row.appendChild( el( 'label', { style: 'display:block;font-size:11px;color:#94a3b8;margin-bottom:3px;' }, [ slotLabel ] ) );
				var ctrl = el( 'div', { style: 'display:flex;gap:4px;align-items:center;' } );
				var urlInp = el( 'input', { type: 'url', class: 'vybog-input', value: initialVal, placeholder: 'https://...', style: 'flex:1;min-width:0;' } );
				urlInp.addEventListener( 'input', function ( e ) { onUpdate( e.target.value.trim() ); } );
				var pickBtn = el( 'button', { type: 'button', class: 'vybog-btn-small', style: 'flex-shrink:0;padding:5px 8px;cursor:pointer;' }, [ 'Choose' ] );
				pickBtn.addEventListener( 'click', function () {
					App.openMediaPicker( function ( url ) {
						urlInp.value = url;
						onUpdate( url );
					} );
				} );
				ctrl.appendChild( urlInp );
				ctrl.appendChild( pickBtn );
				row.appendChild( ctrl );
				return { row: row, input: urlInp };
			};

			var logoStyleObj = existingBaseLayer ? App.getLayerStyle( existingBaseLayer ) : {};
			var logoXVal = logoStyleObj.x !== undefined ? logoStyleObj.x : 50;
			var logoYVal = logoStyleObj.y !== undefined ? logoStyleObj.y : 55;
			var logoWVal = ( logoStyleObj.width !== undefined && logoStyleObj.width !== '' && logoStyleObj.width !== 0 ) ? logoStyleObj.width : '80%';
			var logoHVal = ( logoStyleObj.height !== undefined && logoStyleObj.height !== '' ) ? logoStyleObj.height : 0;

			var updateLogoProp = function ( prop, val ) {
				var targetDev = App.activeDevice || 'desktop';
				[ existingBaseLayer, existingOverlayLayer ].forEach( function ( lyr ) {
					if ( ! lyr ) return;
					if ( targetDev === 'desktop' ) {
						lyr.style = lyr.style || {};
						lyr.style[ prop ] = val;
					} else {
						App.normalizeLayerResponsive( lyr );
						lyr.responsive[ targetDev ] = Object.assign( {}, lyr.style || {}, { hidden: false }, lyr.responsive[ targetDev ] || {} );
						lyr.responsive[ targetDev ][ prop ] = val;
					}
				} );
				if ( existingBaseLayer || existingOverlayLayer ) {
					App.markDirty();
					App.renderCanvas();
				}
			};

			var slot1 = makeImageSlot( '1. Background Image (B&W → Color)', revealImg1, function ( v ) {
				revealImg1 = v;
				if ( v ) {
					slide.background.type = 'image';
					slide.background.image = v;
				} else {
					slide.background.image = '';
				}
				App.markDirty();
				App.renderCanvas();
				App.renderFilmstrip();
			} );
			var slot2 = makeImageSlot( '2. Base Logo Image (Persistent Center)', revealImg2, function ( v ) {
				revealImg2 = v;
				if ( existingBaseLayer ) {
					existingBaseLayer.src = v;
					App.markDirty();
					App.renderCanvas();
				}
			} );
			var slot3 = makeImageSlot( '3. Subtext Overlay Image (Fades Out)', revealImg3, function ( v ) {
				revealImg3 = v;
				if ( existingOverlayLayer ) {
					existingOverlayLayer.src = v;
					App.markDirty();
					App.renderCanvas();
				}
			} );
			threeBox.appendChild( slot1.row );
			threeBox.appendChild( slot2.row );

			// Logo Image Position (X, Y) & Dimensions (Width, Height)
			var logoPosTitle = el( 'div', { style: 'font-size:10px;font-weight:700;color:#94a3b8;text-transform:uppercase;margin:6px 0 4px;' }, [
				'Logo Image Position & Size (' + devLabel + ')'
			] );
			threeBox.appendChild( logoPosTitle );
			var logoGrid = el( 'div', { style: 'display:grid;grid-template-columns:minmax(0, 1fr) minmax(0, 1fr);gap:6px;margin-bottom:8px;' } );
			var logoXIn = this.textInput( logoXVal, function ( v ) {
				var num = parseFloat( v );
				logoXVal = isNaN( num ) ? 50 : num;
				updateLogoProp( 'x', logoXVal );
			}, 'number' );
			var logoYIn = this.textInput( logoYVal, function ( v ) {
				var num = parseFloat( v );
				logoYVal = isNaN( num ) ? 55 : num;
				updateLogoProp( 'y', logoYVal );
			}, 'number' );
			var logoWIn = this.textInput( logoWVal, function ( v ) {
				var str = String( v ).trim();
				logoWVal = ( str === '' || str === '0' ) ? 0 : ( isNaN( Number( str ) ) ? str : parseFloat( str ) );
				updateLogoProp( 'width', logoWVal );
			}, 'text' );
			logoWIn.placeholder = '80% or 400px';
			var logoHIn = this.textInput( logoHVal, function ( v ) {
				var str = String( v ).trim();
				logoHVal = ( str === '' || str === '0' || str.toLowerCase() === 'auto' ) ? 0 : ( isNaN( Number( str ) ) ? str : parseFloat( str ) );
				updateLogoProp( 'height', logoHVal );
			}, 'text' );
			logoHIn.placeholder = '0 (auto)';
			logoGrid.appendChild( this.field( 'Logo X (%)', logoXIn ) );
			logoGrid.appendChild( this.field( 'Logo Y (%)', logoYIn ) );
			logoGrid.appendChild( this.field( 'Logo Width', logoWIn ) );
			logoGrid.appendChild( this.field( 'Logo Height', logoHIn ) );
			threeBox.appendChild( logoGrid );

			threeBox.appendChild( slot3.row );

			var foRow = el( 'div', { style: 'display:grid;grid-template-columns:minmax(0, 1fr) minmax(0, 1fr);gap:6px;margin-bottom:8px;' } );
			var foDelInput = this.textInput( foDelayVal, function ( v ) {
				var p = parseInt( v, 10 );
				foDelayVal = isNaN( p ) ? 1500 : Math.max( 0, p );
				if ( existingOverlayLayer ) {
					existingOverlayLayer.anim = existingOverlayLayer.anim || {};
					existingOverlayLayer.anim.delay = foDelayVal;
					App.markDirty();
				}
			}, 'number' );
			var foDurInput = this.textInput( foDurVal, function ( v ) {
				foDurVal = parseInt( v, 10 ) || 1500;
				if ( existingOverlayLayer ) {
					existingOverlayLayer.anim = existingOverlayLayer.anim || {};
					existingOverlayLayer.anim.duration = foDurVal;
					App.markDirty();
				}
			}, 'number' );
			foRow.appendChild( this.field( 'Overlay Hold (ms)', foDelInput ) );
			foRow.appendChild( this.field( 'Overlay Fade (ms)', foDurInput ) );
			threeBox.appendChild( foRow );

			var skipChk = el( 'input', { type: 'checkbox' } );
			skipChk.checked = includeSkipBtn;
			skipChk.addEventListener( 'change', function ( e ) {
				includeSkipBtn = e.target.checked;
				slide.layers = slide.layers || [];
				if ( includeSkipBtn ) {
					var already = slide.layers.find( function ( l ) {
						return l.type === 'button' && ( l.href === '#next-slide' || l.href === '#skip-intro' || ( l.advanced && ( l.advanced.cssClasses || '' ).indexOf( 'vybog-reveal-skip-btn' ) !== -1 ) );
					} );
					if ( ! already ) {
						slide.layers.push( App.createRevealSkipButton() );
					}
				} else {
					slide.layers = slide.layers.filter( function ( l ) {
						return ! ( l.type === 'button' && ( l.href === '#next-slide' || l.href === '#skip-intro' || ( l.advanced && ( l.advanced.cssClasses || '' ).indexOf( 'vybog-reveal-skip-btn' ) !== -1 ) ) );
					} );
				}
				App.markDirty();
				App.snapshot();
				App.renderCanvas();
				App.renderFilmstrip();
			} );
			threeBox.appendChild( el( 'label', { class: 'vybog-checkbox-field', style: 'margin-bottom:8px;' }, [ skipChk, ' Include "Skip Intro" (Next Slide) button' ] ) );

			var btnStack = el( 'div', { style: 'display:flex;flex-direction:column;gap:6px;' } );

			var applyThreeBtn = el( 'button', {
				type: 'button',
				class: 'vybog-btn-small',
				style: 'width:100%;cursor:pointer;background:#16a34a;color:#fff;border:none;padding:6px 10px;border-radius:4px;font-size:11px;font-weight:600;',
				onclick: function () {
					App.applyThreeImageRevealToSlide( slide, {
						bgImage: revealImg1,
						logoBase: revealImg2,
						logoOverlay: revealImg3,
						logoX: logoXVal,
						logoY: logoYVal,
						logoWidth: logoWVal,
						logoHeight: logoHVal,
						activeDevice: App.activeDevice || 'desktop',
						revealDelay: slide.background.colorRevealDelay !== undefined ? slide.background.colorRevealDelay : 2400,
						revealDuration: slide.background.colorRevealDuration || 5000,
						fadeOutDelay: foDelayVal,
						fadeOutDuration: foDurVal,
						includeSkipBtn: includeSkipBtn
					} );
				}
			}, [ '✓ Apply 3-Image Reveal to Slide' ] );

			var previewRevealBtn = el( 'button', {
				type: 'button',
				class: 'vybog-btn-small',
				style: 'width:100%;cursor:pointer;background:#2563eb;color:#fff;border:none;padding:6px 10px;border-radius:4px;font-size:11px;font-weight:600;',
				onclick: function () {
					App.previewColorReveal(
						slide.background.colorRevealDuration || 5000,
						slide.background.colorRevealDelay !== undefined ? slide.background.colorRevealDelay : 2400
					);
				}
			}, [ '▶ Preview 3-Image Reveal on Canvas' ] );

			btnStack.appendChild( applyThreeBtn );
			btnStack.appendChild( previewRevealBtn );
			threeBox.appendChild( btnStack );
			revealControls.appendChild( threeBox );

			revealChk.addEventListener( 'change', function ( e ) {
				slide.background.colorReveal = e.target.checked;
				revealControls.style.display = e.target.checked ? 'block' : 'none';
				if ( e.target.checked ) {
					if ( ! slide.background.colorRevealDuration ) slide.background.colorRevealDuration = 5000;
					if ( slide.background.colorRevealDelay === undefined ) slide.background.colorRevealDelay = 2400;
				}
				App.markDirty();
				App.renderCanvas();
			} );

			wrap.appendChild( el( 'label', { class: 'vybog-checkbox-field', style: 'margin-top:6px;' }, [ revealChk, ' Enable Cinematic 3-Image Reveal' ] ) );
			wrap.appendChild( revealControls );

			return wrap;
		},

		/* â”€â”€ Layer content inspector (content tab) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
		buildLayerInspector: function ( layer ) {
			var wrap = el( 'div', { class: 'vybog-inspector-panel' } );
			var style = this.getEditableLayerStyle( layer );

			if ( layer.type === 'container' ) {
				if ( this.selection && this.selection.subModuleIndex !== undefined ) {
					this.buildSubModuleInspector( wrap, layer, this.selection.subModuleIndex );
				} else {
					this.buildContainerInspector( wrap, layer );
				}
				return wrap;
			}

			var typeLabel = layer.type.charAt( 0 ).toUpperCase() + layer.type.slice( 1 );
			wrap.appendChild( el( 'h3', {}, [ typeLabel + ' Layer' ] ) );

			if ( layer.type === 'image' ) {
				this.buildImagePicker( wrap, layer );

			} else if ( layer.type === 'shape' ) {
				this.buildShapeInspector( wrap, layer, false );

			} else if ( layer.type === 'counter' ) {
				this.buildCounterInspector( wrap, layer, false );

			} else if ( layer.type === 'video' ) {
				this.buildVideoInspector( wrap, layer );

			} else {
				// text / richtext / button
				if ( layer.type === 'text' ) {
					wrap.appendChild( this.field( 'Text Content', this.textContentInput( layer, function ( v ) {
						layer.content = v;
						App.markDirty();
						App.renderCanvas();
					} ) ) );
				} else if ( layer.type === 'richtext' ) {
					wrap.appendChild( this.field( 'Editor Content', this.richTextInput( layer.content, function ( v ) {
						layer.content = v;
						App.markDirty();
						App.renderCanvas();
					}, style.color ) ) );
				} else if ( layer.type === 'shape' ) {
				content = App.renderShapePreview( layer, false );

			} else if ( layer.type === 'counter' ) {
				content = App.renderCounterPreview( layer, false );

			} else if ( layer.type === 'button' ) {
					wrap.appendChild( this.field( 'Button Text', this.textInput( layer.content, function ( v ) {
						layer.content = v;
						App.markDirty();
						App.renderCanvas();
					} ) ) );
				}

				// ── Text Typography & Formatting right under Text Content ──
				if ( layer.type === 'text' || layer.type === 'richtext' ) {
					this.buildTextFormatControls( wrap, layer, false );

					wrap.appendChild( this.field( 'Font Family (Google Fonts)', this.fontFamilyInput(
						style.fontFamily || '',
						function ( v ) {
							style.fontFamily = v;
							App.loadGoogleFont( v );
							App.markDirty();
							App.renderCanvas();
						}
					) ) );

					if ( layer.type === 'text' ) {
						// HTML Tag dropdown (heading + semantic tags)
						wrap.appendChild( this.field( 'HTML Tag', this.selectInput(
							[
								[ 'div',    'Div (div)' ],
								[ 'p',      'Paragraph (p)' ],
								[ 'h1',     'Heading 1 (h1)' ],
								[ 'h2',     'Heading 2 (h2)' ],
								[ 'h3',     'Heading 3 (h3)' ],
								[ 'h4',     'Heading 4 (h4)' ],
								[ 'h5',     'Heading 5 (h5)' ],
								[ 'h6',     'Heading 6 (h6)' ],
								[ 'strong', 'Bold / Strong (strong)' ],
								[ 'b',      'Bold (b)' ],
							],
							layer.textTag || 'p',
							function ( v ) {
								layer.textTag = v;
								App.markDirty();
								App.renderCanvas();
							}
						) ) );
					}

					this.buildResponsiveFontSizeField( wrap, layer, style );

					wrap.appendChild( this.field( 'Line Height', this.textInput( style.lineHeight || 1.2, function ( v ) {
						var lineHeight = parseFloat( v );
						style.lineHeight = lineHeight > 0 ? lineHeight : 1.2;
						App.markDirty();
						App.renderCanvas();
					}, 'number' ) ) );

					wrap.appendChild( this.field( 'Font Weight', this.selectInput(
						[ [ '400', 'Regular' ], [ '600', 'Semibold' ], [ '700', 'Bold' ] ],
						style.weight,
						function ( v ) {
							style.weight = v;
							style.fontWeight = ( v === '700' ) ? 'bold' : v;
							App.markDirty();
							App.renderCanvas();
						}
					) ) );

					wrap.appendChild( this.field( 'Text Color', this.textInput( style.color, function ( v ) {
						style.color = v;
						if ( layer.type === 'richtext' ) {
							var richTextEditor = wrap.querySelector( '.vybog-richtext-editor' );
							if ( richTextEditor ) richTextEditor.style.setProperty( 'color', v || '#ffffff', 'important' );
						}
						App.markDirty();
						App.renderCanvas();
					}, 'color', 'Text Color' ) ) );

					wrap.appendChild( this.field( 'Background Color', this.textInput( style.bgColor || '', function ( v ) {
						style.bgColor = v;
						App.markDirty();
						App.renderCanvas();
					}, 'color', 'Background Color' ) ) );

					// Link URL & Target (supported for both Text and Text Editor)
					wrap.appendChild( this.field( 'Link URL', this.textInput( layer.textLink || '', function ( v ) {
						layer.textLink = v;
						App.markDirty();
						App.renderCanvas();
					}, 'url' ) ) );

					wrap.appendChild( this.field( 'Link Target', this.selectInput(
						[
							[ '_self',   'Same tab (_self)' ],
							[ '_blank',  'New tab (_blank)' ],
						],
						layer.textLinkTarget || '_self',
						function ( v ) {
							layer.textLinkTarget = v;
							App.markDirty();
						}
					) ) );
				}

				if ( layer.type === 'button' ) {
					wrap.appendChild( this.field( 'Link URL', this.textInput( layer.href || '', function ( v ) {
						layer.href = v;
						App.markDirty();
					}, 'url' ) ) );
					wrap.appendChild( this.field( 'Link Target', this.selectInput(
						[ [ '_self', 'Same tab (_self)' ], [ '_blank', 'New tab (_blank)' ] ],
						layer.linkTarget || '_self',
						function ( v ) {
							layer.linkTarget = v;
							App.markDirty();
						}
					) ) );
					this.buildButtonDesignSettings( wrap, layer, false );

					this.buildResponsiveFontSizeField( wrap, layer, style );

					wrap.appendChild( this.field( 'Line Height', this.textInput( style.lineHeight || 1.2, function ( v ) {
						var lineHeight = parseFloat( v );
						style.lineHeight = lineHeight > 0 ? lineHeight : 1.2;
						App.markDirty();
						App.renderCanvas();
					}, 'number' ) ) );

					wrap.appendChild( this.field( 'Font Weight', this.selectInput(
						[ [ '400', 'Regular' ], [ '600', 'Semibold' ], [ '700', 'Bold' ] ],
						style.weight,
						function ( v ) {
							style.weight = v;
							App.markDirty();
							App.renderCanvas();
						}
					) ) );
				}

				// Spacing (Margin & Padding)
				if ( ! layer.advanced ) {
					layer.advanced = {
						marginTop: '', marginRight: '', marginBottom: '', marginLeft: '',
						paddingTop: '', paddingRight: '', paddingBottom: '', paddingLeft: ''
					};
				}
				var lAdv = layer.advanced;
				wrap.appendChild( el( 'h4', { class: 'vybog-adv-section-title' }, [ 'Layout & Spacing' ] ) );

				wrap.appendChild( this.fourDimField( 'Margin (px or %)', {
					top: lAdv.marginTop,
					right: lAdv.marginRight,
					bottom: lAdv.marginBottom,
					left: lAdv.marginLeft
				}, function ( side, val ) {
					var key = 'margin' + side.charAt( 0 ).toUpperCase() + side.slice( 1 );
					lAdv[ key ] = val;
					App.markDirty();
					App.renderCanvas();
				} ) );

				wrap.appendChild( this.fourDimField( 'Padding (px or %)', {
					top: lAdv.paddingTop,
					right: lAdv.paddingRight,
					bottom: lAdv.paddingBottom,
					left: lAdv.paddingLeft
				}, function ( side, val ) {
					var key = 'padding' + side.charAt( 0 ).toUpperCase() + side.slice( 1 );
					lAdv[ key ] = val;
					App.markDirty();
					App.renderCanvas();
				} ) );
			}

			// Responsive Dimensions & Position (all layer types)
			this.buildResponsiveDimensionsSection( wrap, layer );

			// Group/Wrap in Container button
			var wrapBtn = el( 'button', { class: 'vybog-topbar__btn vybog-topbar__btn--primary', type: 'button', style: 'width:100%;justify-content:center;margin:12px 0;padding:8px;' }, [
				svgIcon( '<rect x="2" y="3" width="16" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="4" y="5" width="5" height="10" rx="1"/><rect x="11" y="5" width="5" height="10" rx="1"/>' ),
				document.createTextNode( ' 📦 Group / Wrap in Container' ),
			] );
			wrapBtn.addEventListener( 'click', function () {
				App.wrapLayerInContainer( layer );
			} );
			wrap.appendChild( wrapBtn );

			// Delete button
			var deleteBtn = el( 'button', { class: 'vybog-delete-layer-btn', type: 'button' }, [
				svgIcon( '<path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z"/>' ),
				document.createTextNode( ' Delete Layer' ),
			] );
			deleteBtn.addEventListener( 'click', function () {
				var slide = App.currentSlide();
				slide.layers = slide.layers.filter( function ( l ) { return l.id !== layer.id; } );
				App.selection = null;
				App.markDirty();
				App.snapshot();
				App.renderAll();
			} );
			wrap.appendChild( deleteBtn );

			return wrap;
		},

		buildResponsiveDimensionsSection: function ( wrap, layer ) {
			var self = this;
			var respSettings = ( self.config.settings && self.config.settings.responsive ) || {};
			var devices = [
				{ key: 'desktop',  label: 'Desktop',  hint: ( ( self.config.settings && self.config.settings.width ) || 1200 ) + 'px', icon: '🖥️' },
				{ key: 'notebook', label: 'Notebook', hint: ( ( respSettings.notebook && respSettings.notebook.width ) || 1024 ) + 'px', icon: '💻' },
				{ key: 'tablet',   label: 'Tablet',   hint: ( ( respSettings.tablet && respSettings.tablet.width ) || 768 ) + 'px', icon: '📱' },
				{ key: 'mobile',   label: 'Mobile',   hint: ( ( respSettings.mobile && respSettings.mobile.width ) || 320 ) + 'px', icon: '📱' }
			];

			self.normalizeLayerResponsive( layer );

			var curDev = self.activeDevice || 'desktop';
			var curStyle = self.getEditableLayerStyle( layer );

			// Section title
			wrap.appendChild( el( 'h4', {}, [ '📐 Position & Dimensions' ] ) );

			// Device Selector Pills
			var pillsWrap = el( 'div', { class: 'vybog-device-pills' } );
			devices.forEach( function ( d ) {
				var isCurrent = d.key === curDev;
				var hasOverride = d.key !== 'desktop' && !! ( layer.responsive && typeof layer.responsive === 'object' && layer.responsive[ d.key ] );
				var pill = el( 'button', {
					type: 'button',
					class: 'vybog-device-pill' + ( isCurrent ? ' is-active' : '' ) + ( hasOverride ? ' is-overridden' : '' ),
					title: d.label + ' (' + d.hint + ')'
				}, [
					el( 'span', {}, [ d.icon + ' ' + d.label ] ),
					el( 'span', { class: 'vybog-device-pill__state' } )
				] );
				pill.addEventListener( 'click', function () {
					self.setActiveDevice( d.key );
				} );
				pillsWrap.appendChild( pill );
			} );
			wrap.appendChild( pillsWrap );

			// Active device notice / override controls
			if ( curDev !== 'desktop' ) {
				var isOverridden = !! ( layer.responsive && typeof layer.responsive === 'object' && layer.responsive[ curDev ] );
				var devInfo = devices.find( function ( x ) { return x.key === curDev; } ) || { label: curDev, hint: '' };
				var noteRow = el( 'div', { style: 'display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;font-size:11px;' } );
				noteRow.appendChild( el( 'span', { style: 'color:#94a3b8;' }, [
					'Editing ' + devInfo.label + ' override (' + devInfo.hint + ')'
				] ) );

				if ( isOverridden ) {
					var resetBtn = el( 'button', {
						type: 'button',
						class: 'vybog-topbar__btn',
						style: 'padding:2px 6px;font-size:10px;color:#f87171;'
					}, [ 'Reset to Desktop' ] );
					resetBtn.addEventListener( 'click', function () {
						if ( layer.responsive && typeof layer.responsive === 'object' && ! Array.isArray( layer.responsive ) && layer.responsive[ curDev ] ) {
							delete layer.responsive[ curDev ];
							self.markDirty();
							self.renderCanvas();
							self.renderPanel();
						}
					} );
					noteRow.appendChild( resetBtn );
				}
				wrap.appendChild( noteRow );

				// Hidden checkbox
				var hideLabel = el( 'label', { class: 'vybog-checkbox-field', style: 'margin-bottom:10px;display:flex;align-items:center;gap:6px;' } );
				var hideInput = el( 'input', { type: 'checkbox' } );
				hideInput.checked = !! curStyle.hidden;
				hideInput.addEventListener( 'change', function ( e ) {
					self.normalizeLayerResponsive( layer );
					layer.responsive[ curDev ] = Object.assign( {}, layer.style, { hidden: false }, layer.responsive[ curDev ] || {}, { hidden: e.target.checked } );
					if ( self.config.settings && self.config.settings.responsive && self.config.settings.responsive[ curDev ] ) {
						self.config.settings.responsive[ curDev ].enabled = true;
					}
					self.markDirty();
					self.renderCanvas();
				} );
				hideLabel.appendChild( hideInput );
				hideLabel.appendChild( document.createTextNode( 'Hide this layer on ' + devInfo.label ) );
				wrap.appendChild( hideLabel );
			}

			// Active Dimensions Inputs
			var parseDimVal = function ( v ) {
				if ( v === undefined || v === null ) return '';
				var str = String( v ).trim();
				if ( ! str || str === '0' || str === '0px' ) return 0;
				if ( str.toLowerCase() === 'auto' ) return 'auto';
				if ( /%|vw|vh|em|rem$/i.test( str ) ) return str;
				if ( /px$/i.test( str ) ) return str;
				var num = parseFloat( str );
				return isNaN( num ) ? str : num;
			};

			var wVal = curStyle.width !== undefined ? curStyle.width : ( layer.type === 'container' ? 400 : 0 );
			var hVal = curStyle.height !== undefined ? curStyle.height : 0;

			var widthInput = self.textInput( wVal !== undefined && wVal !== null ? wVal : '', function ( v ) {
				var val = parseDimVal( v );
				if ( curDev === 'desktop' ) {
					layer.style.width = val;
				} else {
					self.normalizeLayerResponsive( layer );
					layer.responsive[ curDev ] = Object.assign( {}, layer.style, { hidden: false }, layer.responsive[ curDev ] || {}, { width: val } );
					if ( self.config.settings && self.config.settings.responsive && self.config.settings.responsive[ curDev ] ) {
						self.config.settings.responsive[ curDev ].enabled = true;
					}
				}
				self.markDirty();
				self.renderCanvas();
				var syncIn = document.getElementById( 'vybog-multi-w-' + curDev );
				if ( syncIn ) syncIn.value = ( val !== undefined && val !== null && val !== '' ) ? val : '';
			}, 'text' );
			widthInput.id = 'vybog-input-width';
			wrap.appendChild( self.field( 'Width (px, %, or auto)', widthInput ) );

			var heightInput = self.textInput( hVal !== undefined && hVal !== null ? hVal : '', function ( v ) {
				var val = parseDimVal( v );
				if ( curDev === 'desktop' ) {
					layer.style.height = val;
				} else {
					self.normalizeLayerResponsive( layer );
					layer.responsive[ curDev ] = Object.assign( {}, layer.style, { hidden: false }, layer.responsive[ curDev ] || {}, { height: val } );
					if ( self.config.settings && self.config.settings.responsive && self.config.settings.responsive[ curDev ] ) {
						self.config.settings.responsive[ curDev ].enabled = true;
					}
				}
				self.markDirty();
				self.renderCanvas();
				var syncIn = document.getElementById( 'vybog-multi-h-' + curDev );
				if ( syncIn ) syncIn.value = ( val !== undefined && val !== null && val !== '' ) ? val : '';
			}, 'text' );
			heightInput.id = 'vybog-input-height';
			wrap.appendChild( self.field( 'Height (px, %, or auto)', heightInput ) );

			// Position Inputs
			var xVal = curStyle.x !== undefined ? curStyle.x : 50;
			var yVal = curStyle.y !== undefined ? curStyle.y : 50;

			var posXInput = self.textInput( xVal, function ( v ) {
				var parsedX = parseFloat( v );
				var val = isNaN( parsedX ) ? 50 : parsedX;
				if ( curDev === 'desktop' ) {
					layer.style.x = val;
				} else {
					self.normalizeLayerResponsive( layer );
					layer.responsive[ curDev ] = Object.assign( {}, layer.style, { hidden: false }, layer.responsive[ curDev ] || {}, { x: val } );
					if ( self.config.settings && self.config.settings.responsive && self.config.settings.responsive[ curDev ] ) {
						self.config.settings.responsive[ curDev ].enabled = true;
					}
				}
				self.markDirty();
				self.renderCanvas();
				var syncX = document.getElementById( 'vybog-multi-x-' + curDev );
				if ( syncX ) syncX.value = val;
			}, 'number' );
			posXInput.id = 'vybog-input-pos-x';
			wrap.appendChild( self.field( 'X Position (%)', posXInput ) );

			var posYInput = self.textInput( yVal, function ( v ) {
				var parsedY = parseFloat( v );
				var val = isNaN( parsedY ) ? 50 : parsedY;
				if ( curDev === 'desktop' ) {
					layer.style.y = val;
				} else {
					self.normalizeLayerResponsive( layer );
					layer.responsive[ curDev ] = Object.assign( {}, layer.style, { hidden: false }, layer.responsive[ curDev ] || {}, { y: val } );
					if ( self.config.settings && self.config.settings.responsive && self.config.settings.responsive[ curDev ] ) {
						self.config.settings.responsive[ curDev ].enabled = true;
					}
				}
				self.markDirty();
				self.renderCanvas();
				var syncY = document.getElementById( 'vybog-multi-y-' + curDev );
				if ( syncY ) syncY.value = val;
			}, 'number' );
			posYInput.id = 'vybog-input-pos-y';
			wrap.appendChild( self.field( 'Y Position (%)', posYInput ) );

			// Multi-Device Position (X, Y) & Sizing Matrix
			var tableCard = el( 'div', { class: 'vybog-multi-device-table' } );
			var tableHdr = el( 'div', { class: 'vybog-multi-device-table__hdr' } );
			tableHdr.appendChild( el( 'div', { class: 'vybog-multi-device-table__title' }, [ '📐 Position & Size for All Screensizes' ] ) );
			tableCard.appendChild( tableHdr );
			var hasFont = ( layer.type === 'text' || layer.type === 'richtext' || layer.type === 'button' || layer.type === 'counter' );
			if ( hasFont ) {
				tableCard.classList.add( 'vybog-multi-device-table--with-font' );
			}
			tableCard.appendChild( el( 'div', { class: 'vybog-multi-device-table__desc' }, [
				hasFont
					? 'Adjust X%, Y%, Width, Height & Font Size per device (0 = auto fit):'
					: 'Adjust X%, Y%, Width & Height per device (0 = auto fit):'
			] ) );

			devices.forEach( function ( d ) {
				var isRowCurrent = d.key === curDev;
				var cardRow = el( 'div', { class: 'vybog-multi-device-card' + ( isRowCurrent ? ' is-active-device' : '' ) } );

				var topRow = el( 'div', { class: 'vybog-multi-device-card__top' } );
				var nameEl = el( 'div', { class: 'vybog-multi-device-row__name', title: d.label + ' (' + d.hint + ')' }, [
					document.createTextNode( d.icon + ' ' + d.label + ' (' + d.hint + ')' )
				] );

				var actionBtn;
				if ( isRowCurrent ) {
					actionBtn = el( 'span', { style: 'font-size:10px;font-weight:700;color:#22c55e;' }, [ '✓ Active' ] );
				} else {
					actionBtn = el( 'button', {
						type: 'button',
						class: 'vybog-topbar__btn vybog-multi-device-row__btn',
						title: 'Switch canvas to ' + d.label
					}, [ 'View' ] );
					actionBtn.addEventListener( 'click', function () {
						self.setActiveDevice( d.key );
					} );
				}
				topRow.appendChild( nameEl );
				topRow.appendChild( actionBtn );
				cardRow.appendChild( topRow );

				var grid = el( 'div', { class: 'vybog-multi-device-card__grid' } );

				var devX = d.key === 'desktop'
					? ( ( layer.style && layer.style.x !== undefined ) ? layer.style.x : 50 )
					: ( ( layer.responsive && typeof layer.responsive === 'object' && layer.responsive[ d.key ] && layer.responsive[ d.key ].x !== undefined )
						? layer.responsive[ d.key ].x
						: ( ( layer.style && layer.style.x !== undefined ) ? layer.style.x : 50 ) );

				var devY = d.key === 'desktop'
					? ( ( layer.style && layer.style.y !== undefined ) ? layer.style.y : 50 )
					: ( ( layer.responsive && typeof layer.responsive === 'object' && layer.responsive[ d.key ] && layer.responsive[ d.key ].y !== undefined )
						? layer.responsive[ d.key ].y
						: ( ( layer.style && layer.style.y !== undefined ) ? layer.style.y : 50 ) );

				var makeMiniBox = function ( lbl, inputEl ) {
					var box = el( 'div', { class: 'vybog-multi-mini-field' } );
					box.appendChild( el( 'label', {}, [ lbl ] ) );
					box.appendChild( inputEl );
					return box;
				};

				var xIn = el( 'input', { type: 'number', id: 'vybog-multi-x-' + d.key, placeholder: '50', step: '0.1' } );
				xIn.value = devX;
				xIn.addEventListener( 'input', function () {
					var parsed = parseFloat( xIn.value );
					var val = isNaN( parsed ) ? 50 : Math.min( 100, Math.max( 0, parsed ) );
					if ( d.key === 'desktop' ) {
						layer.style.x = val;
					} else {
						self.normalizeLayerResponsive( layer );
						layer.responsive[ d.key ] = Object.assign( {}, layer.style, { hidden: false }, layer.responsive[ d.key ] || {}, { x: val } );
						if ( self.config.settings && self.config.settings.responsive && self.config.settings.responsive[ d.key ] ) {
							self.config.settings.responsive[ d.key ].enabled = true;
						}
					}
					if ( self.activeDevice === d.key ) {
						var syncMainX = document.getElementById( 'vybog-input-pos-x' );
						if ( syncMainX ) syncMainX.value = val;
						self.renderCanvas();
					}
					self.markDirty();
				} );
				grid.appendChild( makeMiniBox( 'X (%)', xIn ) );

				var yIn = el( 'input', { type: 'number', id: 'vybog-multi-y-' + d.key, placeholder: '50', step: '0.1' } );
				yIn.value = devY;
				yIn.addEventListener( 'input', function () {
					var parsed = parseFloat( yIn.value );
					var val = isNaN( parsed ) ? 50 : Math.min( 100, Math.max( 0, parsed ) );
					if ( d.key === 'desktop' ) {
						layer.style.y = val;
					} else {
						self.normalizeLayerResponsive( layer );
						layer.responsive[ d.key ] = Object.assign( {}, layer.style, { hidden: false }, layer.responsive[ d.key ] || {}, { y: val } );
						if ( self.config.settings && self.config.settings.responsive && self.config.settings.responsive[ d.key ] ) {
							self.config.settings.responsive[ d.key ].enabled = true;
						}
					}
					if ( self.activeDevice === d.key ) {
						var syncMainY = document.getElementById( 'vybog-input-pos-y' );
						if ( syncMainY ) syncMainY.value = val;
						self.renderCanvas();
					}
					self.markDirty();
				} );
				grid.appendChild( makeMiniBox( 'Y (%)', yIn ) );

				var devW = d.key === 'desktop'
					? ( ( layer.style && layer.style.width !== undefined ) ? layer.style.width : ( layer.type === 'container' ? 400 : 0 ) )
					: ( ( layer.responsive && typeof layer.responsive === 'object' && layer.responsive[ d.key ] && layer.responsive[ d.key ].width !== undefined )
						? layer.responsive[ d.key ].width
						: ( ( layer.style && layer.style.width !== undefined ) ? layer.style.width : ( layer.type === 'container' ? 400 : 0 ) ) );

				var devH = d.key === 'desktop'
					? ( ( layer.style && layer.style.height !== undefined ) ? layer.style.height : 0 )
					: ( ( layer.responsive && typeof layer.responsive === 'object' && layer.responsive[ d.key ] && layer.responsive[ d.key ].height !== undefined )
						? layer.responsive[ d.key ].height
						: ( ( layer.style && layer.style.height !== undefined ) ? layer.style.height : 0 ) );

				var wIn = el( 'input', { type: 'text', id: 'vybog-multi-w-' + d.key, placeholder: 'Auto' } );
				wIn.value = ( devW !== undefined && devW !== null && devW !== '' ) ? devW : '';
				wIn.addEventListener( 'input', function () {
					var val = parseDimVal( wIn.value );
					if ( d.key === 'desktop' ) {
						layer.style.width = val;
					} else {
						self.normalizeLayerResponsive( layer );
						layer.responsive[ d.key ] = Object.assign( {}, layer.style, { hidden: false }, layer.responsive[ d.key ] || {}, { width: val } );
						if ( self.config.settings && self.config.settings.responsive && self.config.settings.responsive[ d.key ] ) {
							self.config.settings.responsive[ d.key ].enabled = true;
						}
					}
					if ( self.activeDevice === d.key ) {
						var syncMainW = document.getElementById( 'vybog-input-width' );
						if ( syncMainW ) syncMainW.value = ( val !== undefined && val !== null && val !== '' ) ? val : '';
						self.renderCanvas();
					}
					self.markDirty();
				} );
				grid.appendChild( makeMiniBox( 'Width', wIn ) );

				var hIn = el( 'input', { type: 'text', id: 'vybog-multi-h-' + d.key, placeholder: 'Auto' } );
				hIn.value = ( devH !== undefined && devH !== null && devH !== '' ) ? devH : '';
				hIn.addEventListener( 'input', function () {
					var val = parseDimVal( hIn.value );
					if ( d.key === 'desktop' ) {
						layer.style.height = val;
					} else {
						self.normalizeLayerResponsive( layer );
						layer.responsive[ d.key ] = Object.assign( {}, layer.style, { hidden: false }, layer.responsive[ d.key ] || {}, { height: val } );
						if ( self.config.settings && self.config.settings.responsive && self.config.settings.responsive[ d.key ] ) {
							self.config.settings.responsive[ d.key ].enabled = true;
						}
					}
					if ( self.activeDevice === d.key ) {
						var syncMainH = document.getElementById( 'vybog-input-height' );
						if ( syncMainH ) syncMainH.value = ( val !== undefined && val !== null && val !== '' ) ? val : '';
						self.renderCanvas();
					}
					self.markDirty();
				} );
				grid.appendChild( makeMiniBox( 'Height', hIn ) );

				if ( hasFont ) {
					var devFs = d.key === 'desktop'
						? ( ( layer.style && layer.style.fontSize !== undefined ) ? layer.style.fontSize : ( layer.type === 'button' ? 18 : ( layer.type === 'counter' ? 48 : 32 ) ) )
						: ( ( layer.responsive && typeof layer.responsive === 'object' && layer.responsive[ d.key ] && layer.responsive[ d.key ].fontSize !== undefined )
							? layer.responsive[ d.key ].fontSize
							: '' );

					var fsIn = el( 'input', {
						type: 'number',
						id: 'vybog-multi-fs-' + d.key,
						placeholder: String( ( layer.style && layer.style.fontSize ) || ( layer.type === 'button' ? 18 : ( layer.type === 'counter' ? 48 : 32 ) ) )
					} );
					fsIn.value = ( devFs !== undefined && devFs !== null && devFs !== '' ) ? devFs : '';
					fsIn.addEventListener( 'input', function () {
						var rawVal = fsIn.value.trim();
						var val = parseInt( rawVal, 10 );
						if ( d.key === 'desktop' ) {
							layer.style.fontSize = val > 0 ? val : 16;
						} else {
							self.normalizeLayerResponsive( layer );
							if ( rawVal !== '' && ! isNaN( val ) && val > 0 ) {
								layer.responsive[ d.key ] = Object.assign( {}, layer.style, { hidden: false }, layer.responsive[ d.key ] || {}, { fontSize: val } );
								if ( self.config.settings && self.config.settings.responsive && self.config.settings.responsive[ d.key ] ) {
									self.config.settings.responsive[ d.key ].enabled = true;
								}
							} else if ( layer.responsive[ d.key ] ) {
								delete layer.responsive[ d.key ].fontSize;
							}
						}
						if ( self.activeDevice === d.key ) {
							var syncMainFs = document.getElementById( 'vybog-input-font-size' );
							if ( syncMainFs ) syncMainFs.value = ( val > 0 ? val : ( d.key === 'desktop' ? 16 : '' ) );
							self.renderCanvas();
						}
						self.markDirty();
					} );
					grid.appendChild( makeMiniBox( 'Font Size (px)', fsIn ) );
				}

				cardRow.appendChild( grid );
				tableCard.appendChild( cardRow );
			} );

			wrap.appendChild( tableCard );
		},

		buildContainerInspector: function ( wrap, layer ) {
			var self = this;
			var cp = layer.containerProps = layer.containerProps || {};

			wrap.appendChild( el( 'h3', {}, [ '📦 Container Layer' ] ) );
			wrap.appendChild( el( 'p', { class: 'vybog-responsive-editor-note' }, [ 'Holds multiple modules in flexbox container.' ] ) );

			// Quick Remove / Unwrap Container & Inner Layers Actions
			var topContainerActs = el( 'div', { class: 'vybog-panel-action-bar' } );
			var topDelContainerBtn = el( 'button', {
				type: 'button',
				class: 'vybog-delete-layer-btn',
				style: 'margin-top:0;flex:1;justify-content:center;',
				title: 'Remove this container and all inner modules'
			}, [
				svgIcon( '<path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z"/>' ),
				document.createTextNode( ' Remove Container' )
			] );
			topDelContainerBtn.addEventListener( 'click', function () {
				var hasMods = layer.modules && layer.modules.length > 0;
				if ( hasMods && ! window.confirm( 'Remove this Container layer and all ' + layer.modules.length + ' inner module(s)?' ) ) return;
				var slide = self.currentSlide();
				slide.layers = slide.layers.filter( function ( l ) { return l.id !== layer.id; } );
				self.selection = null;
				self.markDirty();
				self.snapshot();
				self.renderAll();
			} );

			var clearInnerBtn = el( 'button', {
				type: 'button',
				class: 'vybog-btn-small vybog-btn-small--danger',
				style: 'flex:1;justify-content:center;',
				disabled: ! ( layer.modules && layer.modules.length ),
				title: 'Remove all inner modules inside this container'
			}, [ 'Clear Inner Modules' ] );
			clearInnerBtn.addEventListener( 'click', function () {
				if ( ! layer.modules || ! layer.modules.length ) return;
				if ( ! window.confirm( 'Remove all ' + layer.modules.length + ' inner module(s) from this container?' ) ) return;
				layer.modules = [];
				self.markDirty();
				self.snapshot();
				self.renderAll();
			} );

			topContainerActs.appendChild( topDelContainerBtn );
			topContainerActs.appendChild( clearInnerBtn );
			wrap.appendChild( topContainerActs );

			// Container Layout
			wrap.appendChild( el( 'h4', {}, [ 'Container Layout' ] ) );

			// Direction Quick Switcher (Column vs Row)
			var dirToggle = el( 'div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:12px;' } );

			var colBtn = el( 'button', {
				type: 'button',
				class: 'vybog-topbar__btn' + ( ( cp.flexDirection || 'column' ) === 'column' ? ' vybog-topbar__btn--primary' : '' ),
				style: 'justify-content:center;padding:8px;'
			}, [ 'Vertical (Column)' ] );
			colBtn.addEventListener( 'click', function () {
				cp.flexDirection = 'column';
				self.markDirty();
				self.renderCanvas();
				self.renderPanel();
			} );

			var rowBtn = el( 'button', {
				type: 'button',
				class: 'vybog-topbar__btn' + ( cp.flexDirection === 'row' ? ' vybog-topbar__btn--primary' : '' ),
				style: 'justify-content:center;padding:8px;'
			}, [ 'Horizontal (Row)' ] );
			rowBtn.addEventListener( 'click', function () {
				cp.flexDirection = 'row';
				self.markDirty();
				self.renderCanvas();
				self.renderPanel();
			} );

			dirToggle.appendChild( colBtn );
			dirToggle.appendChild( rowBtn );
			wrap.appendChild( dirToggle );

			wrap.appendChild( this.field( 'Direction Mode', this.selectInput(
				[
					[ 'column',         'Column (Vertical stacked)' ],
					[ 'row',            'Row (Horizontal side-by-side)' ],
					[ 'column-reverse', 'Column Reverse' ],
					[ 'row-reverse',    'Row Reverse' ]
				],
				cp.flexDirection || 'column',
				function ( v ) {
					cp.flexDirection = v;
					self.markDirty();
					self.renderCanvas();
					self.renderPanel();
				}
			) ) );

			wrap.appendChild( this.field( 'Align Items', this.selectInput(
				[
					[ 'center',     'Center' ],
					[ 'flex-start', 'Start' ],
					[ 'flex-end',   'End' ],
					[ 'stretch',    'Stretch' ]
				],
				cp.alignItems || 'center',
				function ( v ) {
					cp.alignItems = v;
					self.markDirty();
					self.renderCanvas();
				}
			) ) );

			wrap.appendChild( this.field( 'Justify Content', this.selectInput(
				[
					[ 'flex-start',    'Start' ],
					[ 'center',        'Center' ],
					[ 'flex-end',      'End' ],
					[ 'space-between', 'Space Between' ],
					[ 'space-around',  'Space Around' ],
					[ 'space-evenly',  'Space Evenly' ]
				],
				cp.justifyContent || 'flex-start',
				function ( v ) {
					cp.justifyContent = v;
					self.markDirty();
					self.renderCanvas();
				}
			) ) );

			wrap.appendChild( this.field( 'Gap Between Modules (px)', this.textInput(
				cp.gap !== undefined ? cp.gap : 15,
				function ( v ) {
					cp.gap = parseInt( v, 10 ) || 0;
					self.markDirty();
					self.renderCanvas();
				},
				'number'
			) ) );

			// Container Dimensions (Width & Max-Width in px and %)
			wrap.appendChild( el( 'h4', {}, [ 'Container Dimensions' ] ) );

			var widthWrap = el( 'div', { class: 'vybog-field' } );
			widthWrap.appendChild( el( 'span', {}, [ 'Width (e.g. 600px, 100%, 80%, auto)' ] ) );
			var widthInput = this.textInput( cp.width || '', function ( v ) {
				cp.width = v.trim();
				self.markDirty();
				self.renderCanvas();
			} );
			widthWrap.appendChild( widthInput );
			var widthPills = el( 'div', { style: 'display:flex;gap:4px;margin-top:4px;' } );
			[ 'auto', '100%', '80%', '600px', '400px' ].forEach( function ( wVal ) {
				var pBtn = el( 'button', { type: 'button', class: 'vybog-topbar__btn', style: 'padding:2px 6px;font-size:10px;' }, [ wVal ] );
				pBtn.addEventListener( 'click', function () {
					cp.width = wVal;
					widthInput.value = wVal;
					self.markDirty();
					self.renderCanvas();
				} );
				widthPills.appendChild( pBtn );
			} );
			widthWrap.appendChild( widthPills );
			wrap.appendChild( widthWrap );

			var maxWidthWrap = el( 'div', { class: 'vybog-field' } );
			maxWidthWrap.appendChild( el( 'span', {}, [ 'Max Width (e.g. 1200px, 100%, none)' ] ) );
			var maxWidthInput = this.textInput( cp.maxWidth || '', function ( v ) {
				cp.maxWidth = v.trim();
				self.markDirty();
				self.renderCanvas();
			} );
			maxWidthWrap.appendChild( maxWidthInput );
			var maxWidthPills = el( 'div', { style: 'display:flex;gap:4px;margin-top:4px;' } );
			[ 'none', '1200px', '1000px', '800px', '100%' ].forEach( function ( mwVal ) {
				var pBtn = el( 'button', { type: 'button', class: 'vybog-topbar__btn', style: 'padding:2px 6px;font-size:10px;' }, [ mwVal ] );
				pBtn.addEventListener( 'click', function () {
					cp.maxWidth = mwVal;
					maxWidthInput.value = mwVal;
					self.markDirty();
					self.renderCanvas();
				} );
				maxWidthPills.appendChild( pBtn );
			} );
			maxWidthWrap.appendChild( maxWidthPills );
			wrap.appendChild( maxWidthWrap );

			// Container Spacing (Margin & Padding separately for Top, Right, Bottom, Left)
			wrap.appendChild( el( 'h4', {}, [ 'Container Spacing (Margin & Padding)' ] ) );

			var marginField = this.fourDimField( 'Container Margin (px, %, auto)', {
				top: cp.marginTop,
				right: cp.marginRight,
				bottom: cp.marginBottom,
				left: cp.marginLeft
			}, function ( side, val ) {
				var key = 'margin' + side.charAt( 0 ).toUpperCase() + side.slice( 1 );
				cp[ key ] = val;
				self.markDirty();
				self.renderCanvas();
			} );
			wrap.appendChild( marginField );

			// Quick preset for margin: Center Container (0 auto)
			var centerBtnRow = el( 'div', { style: 'display:flex;gap:6px;margin:-4px 0 10px 0;' } );
			var centerBtn = el( 'button', { type: 'button', class: 'vybog-topbar__btn', style: 'padding:3px 8px;font-size:11px;' }, [ '⬌ Center Container (0 auto)' ] );
			centerBtn.addEventListener( 'click', function () {
				cp.marginTop = '0px';
				cp.marginRight = 'auto';
				cp.marginBottom = '0px';
				cp.marginLeft = 'auto';
				self.markDirty();
				self.renderCanvas();
				self.renderPanel();
			} );
			var resetMarginBtn = el( 'button', { type: 'button', class: 'vybog-topbar__btn', style: 'padding:3px 8px;font-size:11px;' }, [ 'Reset Margin' ] );
			resetMarginBtn.addEventListener( 'click', function () {
				delete cp.marginTop;
				delete cp.marginRight;
				delete cp.marginBottom;
				delete cp.marginLeft;
				self.markDirty();
				self.renderCanvas();
				self.renderPanel();
			} );
			centerBtnRow.appendChild( centerBtn );
			centerBtnRow.appendChild( resetMarginBtn );
			wrap.appendChild( centerBtnRow );

			// 4-way padding
			var paddingField = this.fourDimField( 'Container Padding (px or %)', {
				top: cp.paddingTop !== undefined ? cp.paddingTop : ( cp.padding || '20px' ),
				right: cp.paddingRight !== undefined ? cp.paddingRight : ( cp.padding || '20px' ),
				bottom: cp.paddingBottom !== undefined ? cp.paddingBottom : ( cp.padding || '20px' ),
				left: cp.paddingLeft !== undefined ? cp.paddingLeft : ( cp.padding || '20px' )
			}, function ( side, val ) {
				var key = 'padding' + side.charAt( 0 ).toUpperCase() + side.slice( 1 );
				cp[ key ] = val;
				cp.padding = val;
				self.markDirty();
				self.renderCanvas();
			} );
			wrap.appendChild( paddingField );

			// Container Style
			wrap.appendChild( el( 'h4', {}, [ 'Container Style' ] ) );

			wrap.appendChild( this.field( 'Background Color', this.textInput(
				cp.bgColor || 'rgba(0, 0, 0, 0.4)',
				function ( v ) {
					cp.bgColor = v;
					self.markDirty();
					self.renderCanvas();
				},
				'color'
			) ) );

			wrap.appendChild( this.field( 'Border Width', this.textInput(
				cp.borderWidth || '1px',
				function ( v ) {
					cp.borderWidth = v;
					self.markDirty();
					self.renderCanvas();
				}
			) ) );

			wrap.appendChild( this.field( 'Border Style', this.selectInput(
				[ [ 'none', 'None' ], [ 'solid', 'Solid' ], [ 'dashed', 'Dashed' ], [ 'dotted', 'Dotted' ], [ 'double', 'Double' ] ],
				cp.borderStyle || 'solid',
				function ( v ) {
					cp.borderStyle = v;
					self.markDirty();
					self.renderCanvas();
				}
			) ) );

			wrap.appendChild( this.field( 'Border Color', this.textInput(
				cp.borderColor || 'rgba(255, 255, 255, 0.15)',
				function ( v ) {
					cp.borderColor = v;
					self.markDirty();
					self.renderCanvas();
				},
				'color'
			) ) );

			wrap.appendChild( this.field( 'Border Radius', this.textInput(
				cp.borderRadius || '8px',
				function ( v ) {
					cp.borderRadius = v;
					self.markDirty();
					self.renderCanvas();
				}
			) ) );

			// Container Box Shadow
			var shadowVal = cp.boxShadow || '';
			var hasShadow = shadowVal && shadowVal !== 'none' && shadowVal.trim() !== '';

			wrap.appendChild( el( 'h4', {}, [ 'Container Box Shadow' ] ) );

			var shadowToggleRow = el( 'div', { style: 'display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;' } );
			var shadowCheckLabel = el( 'label', { class: 'vybog-checkbox-field', style: 'display:flex;align-items:center;gap:6px;' } );
			var shadowCheckbox = el( 'input', { type: 'checkbox' } );
			shadowCheckbox.checked = hasShadow;
			shadowCheckLabel.appendChild( shadowCheckbox );
			shadowCheckLabel.appendChild( document.createTextNode( 'Enable Box Shadow' ) );
			shadowToggleRow.appendChild( shadowCheckLabel );

			var removeShadowBtn = el( 'button', {
				type: 'button',
				class: 'vybog-shadow-preset-btn vybog-shadow-preset-btn--remove',
				title: 'Remove shadow from container'
			}, [ '🚫 Remove Shadow' ] );
			shadowToggleRow.appendChild( removeShadowBtn );
			wrap.appendChild( shadowToggleRow );

			var shadowInputWrap = el( 'div', { id: 'vybog-shadow-input-wrap', style: hasShadow ? '' : 'display:none;' } );

			var shadowInput = self.textInput( hasShadow ? cp.boxShadow : '0 10px 30px rgba(0,0,0,0.3)', function ( v ) {
				cp.boxShadow = v.trim() || 'none';
				self.markDirty();
				self.renderCanvas();
			} );
			shadowInputWrap.appendChild( self.field( 'Shadow CSS (e.g. 0 10px 30px rgba(0,0,0,0.3))', shadowInput ) );

			// Quick presets
			var presetsWrap = el( 'div', { class: 'vybog-shadow-presets' } );
			var presets = [
				{ label: 'Subtle', val: '0 4px 12px rgba(0,0,0,0.15)' },
				{ label: 'Medium', val: '0 10px 30px rgba(0,0,0,0.3)' },
				{ label: 'Strong', val: '0 20px 50px rgba(0,0,0,0.5)' },
				{ label: 'None (Remove)', val: 'none' }
			];
			presets.forEach( function ( p ) {
				var pBtn = el( 'button', {
					type: 'button',
					class: 'vybog-shadow-preset-btn' + ( p.val === 'none' ? ' vybog-shadow-preset-btn--remove' : '' )
				}, [ p.label ] );
				pBtn.addEventListener( 'click', function () {
					if ( p.val === 'none' ) {
						cp.boxShadow = 'none';
						shadowCheckbox.checked = false;
						shadowInputWrap.style.display = 'none';
					} else {
						cp.boxShadow = p.val;
						shadowCheckbox.checked = true;
						shadowInputWrap.style.display = '';
						shadowInput.value = p.val;
					}
					self.markDirty();
					self.renderCanvas();
				} );
				presetsWrap.appendChild( pBtn );
			} );
			shadowInputWrap.appendChild( presetsWrap );
			wrap.appendChild( shadowInputWrap );

			shadowCheckbox.addEventListener( 'change', function ( e ) {
				if ( e.target.checked ) {
					cp.boxShadow = shadowInput.value || '0 10px 30px rgba(0,0,0,0.3)';
					shadowInputWrap.style.display = '';
				} else {
					cp.boxShadow = 'none';
					shadowInputWrap.style.display = 'none';
				}
				self.markDirty();
				self.renderCanvas();
			} );

			removeShadowBtn.addEventListener( 'click', function () {
				cp.boxShadow = 'none';
				shadowCheckbox.checked = false;
				shadowInputWrap.style.display = 'none';
				self.markDirty();
				self.renderCanvas();
			} );

			// Position & Dimensions (Responsive)
			this.buildResponsiveDimensionsSection( wrap, layer );

			// Modules list section
			var modCard = el( 'div', { class: 'vybog-modules-card', style: 'margin-top:16px;padding:12px;background:#14181d;border:1px solid #2a313c;border-radius:6px;' } );
			var modHdr = el( 'div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;' } );
			modHdr.appendChild( el( 'h4', { style: 'margin:0;' }, [ 'Container Modules (' + ( layer.modules ? layer.modules.length : 0 ) + ')' ] ) );

			var addBtn = el( 'button', { type: 'button', class: 'vybog-topbar__btn vybog-topbar__btn--primary', style: 'padding:4px 8px;font-size:11px;' }, [ '+ Add Module' ] );
			addBtn.addEventListener( 'click', function () {
				self.showAddModuleMenu( addBtn, layer );
			} );
			modHdr.appendChild( addBtn );
			modCard.appendChild( modHdr );

			var modList = el( 'div', { class: 'vybog-modules-list', style: 'display:flex;flex-direction:column;gap:6px;' } );
			( layer.modules || [] ).forEach( function ( mod, idx ) {
				var modTitle = mod.type === 'text' || mod.type === 'richtext' ? ( mod.content ? mod.content.replace(/<[^>]+>/g, '').slice(0, 20) : 'Text' ) :
				               mod.type === 'button' ? ( mod.content || 'Button' ) :
				               mod.type === 'counter' ? ( mod.counterProps ? ( ( mod.counterProps.prefix || '' ) + mod.counterProps.endValue + ( mod.counterProps.suffix || '' ) ) : 'Counter' ) :
				               mod.type === 'image' ? 'Image' :
				               mod.type === 'video' ? 'Video' : ( mod.type === 'shape' ? 'Shape' : 'Module' );

				var item = el( 'div', { style: 'display:flex;align-items:center;justify-content:space-between;background:#1e242b;padding:6px 10px;border-radius:4px;border:1px solid #303844;' } );
				var label = el( 'div', { style: 'font-size:12px;font-weight:600;color:#e2e8f0;' }, [
					el( 'span', { style: 'font-size:10px;padding:2px 4px;background:#2563eb;color:#fff;border-radius:3px;margin-right:6px;' }, [ mod.type.toUpperCase() ] ),
					document.createTextNode( modTitle )
				] );

				var acts = el( 'div', { style: 'display:flex;gap:4px;' } );

				var edit = el( 'button', { type: 'button', class: 'vybog-topbar__icon-btn', title: 'Edit Module', style: 'width:24px;height:24px;' }, [ '✏️' ] );
				edit.addEventListener( 'click', function () {
					self.selection = { type: 'layer', id: layer.id, subModuleIndex: idx };
					self.renderPanel();
					self.renderCanvas();
				} );

				var up = el( 'button', { type: 'button', class: 'vybog-topbar__icon-btn', title: 'Move Up', disabled: idx === 0, style: 'width:24px;height:24px;' + ( idx === 0 ? 'opacity:0.35;cursor:not-allowed;' : 'cursor:pointer;' ) }, [ '▲' ] );
				up.addEventListener( 'click', function ( e ) {
					e.preventDefault();
					e.stopPropagation();
					if ( idx <= 0 ) return;
					var tmp = layer.modules[ idx ];
					layer.modules[ idx ] = layer.modules[ idx - 1 ];
					layer.modules[ idx - 1 ] = tmp;
					if ( self.selection && self.selection.type === 'layer' && self.selection.id === layer.id && self.selection.subModuleIndex === idx ) {
						self.selection.subModuleIndex = idx - 1;
					} else if ( self.selection && self.selection.type === 'layer' && self.selection.id === layer.id && self.selection.subModuleIndex === idx - 1 ) {
						self.selection.subModuleIndex = idx;
					}
					self.markDirty();
					self.snapshot();
					self.renderAll();
				} );

				var down = el( 'button', { type: 'button', class: 'vybog-topbar__icon-btn', title: 'Move Down', disabled: idx === layer.modules.length - 1, style: 'width:24px;height:24px;' + ( idx === layer.modules.length - 1 ? 'opacity:0.35;cursor:not-allowed;' : 'cursor:pointer;' ) }, [ '▼' ] );
				down.addEventListener( 'click', function ( e ) {
					e.preventDefault();
					e.stopPropagation();
					if ( idx >= layer.modules.length - 1 ) return;
					var tmp = layer.modules[ idx ];
					layer.modules[ idx ] = layer.modules[ idx + 1 ];
					layer.modules[ idx + 1 ] = tmp;
					if ( self.selection && self.selection.type === 'layer' && self.selection.id === layer.id && self.selection.subModuleIndex === idx ) {
						self.selection.subModuleIndex = idx + 1;
					} else if ( self.selection && self.selection.type === 'layer' && self.selection.id === layer.id && self.selection.subModuleIndex === idx + 1 ) {
						self.selection.subModuleIndex = idx;
					}
					self.markDirty();
					self.snapshot();
					self.renderAll();
				} );

				var dup = el( 'button', { type: 'button', class: 'vybog-topbar__icon-btn', title: 'Duplicate Module', style: 'width:24px;height:24px;' }, [ '📋' ] );
				dup.addEventListener( 'click', function ( e ) {
					e.preventDefault();
					e.stopPropagation();
					var copy = JSON.parse( JSON.stringify( mod ) );
					copy.id = uid( 'mod' );
					layer.modules.splice( idx + 1, 0, copy );
					self.markDirty();
					self.snapshot();
					self.renderAll();
				} );

				var del = el( 'button', { type: 'button', class: 'vybog-topbar__icon-btn', title: 'Delete Module', style: 'width:24px;height:24px;color:#f87171!important;' }, [ '🗑️' ] );
				del.addEventListener( 'click', function ( e ) {
					e.preventDefault();
					e.stopPropagation();
					layer.modules.splice( idx, 1 );
					self.markDirty();
					self.snapshot();
					self.renderAll();
				} );

				acts.appendChild( edit );
				acts.appendChild( up );
				acts.appendChild( down );
				acts.appendChild( dup );
				acts.appendChild( del );

				item.appendChild( label );
				item.appendChild( acts );
				modList.appendChild( item );
			} );

			modCard.appendChild( modList );
			wrap.appendChild( modCard );

			// Delete / Unwrap Container actions
			var bottomActs = el( 'div', { class: 'vybog-panel-action-bar', style: 'margin-top:16px;' } );

			if ( layer.modules && layer.modules.length > 0 ) {
				var unwrapBtn = el( 'button', {
					type: 'button',
					class: 'vybog-btn-small',
					style: 'flex:1;justify-content:center;',
					title: 'Remove container wrapper and move inner modules out as normal slide layers'
				}, [ 'Unwrap Container' ] );
				unwrapBtn.addEventListener( 'click', function () {
					var slide = self.currentSlide();
					var idx = slide.layers.findIndex( function ( l ) { return l.id === layer.id; } );
					if ( idx === -1 ) return;
					var baseX = ( layer.style && layer.style.x !== undefined ) ? layer.style.x : 50;
					var baseY = ( layer.style && layer.style.y !== undefined ) ? layer.style.y : 50;
					var extracted = ( layer.modules || [] ).map( function ( mod, mIdx ) {
						return Object.assign( {}, mod, {
							id: uid( 'layer' ),
							style: Object.assign( {
								x: baseX,
								y: Math.min( 92, baseY + mIdx * 8 ),
								fontSize: ( mod.style && mod.style.fontSize ) || 24,
								lineHeight: ( mod.style && mod.style.lineHeight ) || 1.2,
								color: ( mod.style && mod.style.color ) || '#ffffff',
								weight: ( mod.style && mod.style.weight ) || '600',
								width: ( mod.style && mod.style.width ) || 0,
								height: 0
							}, mod.style || {}, {
								x: baseX,
								y: Math.min( 92, baseY + mIdx * 8 )
							} ),
							anim: mod.anim || layer.anim || { in: 'fade', out: 'fade', delay: 0, duration: 600, easing: 'ease-out' },
							advanced: mod.advanced || {},
							responsive: ( mod.responsive && typeof mod.responsive === 'object' && ! Array.isArray( mod.responsive ) ) ? mod.responsive : {}
						} );
					} );
					slide.layers.splice.apply( slide.layers, [ idx, 1 ].concat( extracted ) );
					self.selection = extracted.length ? { type: 'layer', id: extracted[ 0 ].id } : null;
					self.markDirty();
					self.snapshot();
					self.renderAll();
				} );
				bottomActs.appendChild( unwrapBtn );
			}

			var deleteBtn = el( 'button', { class: 'vybog-delete-layer-btn', type: 'button', style: 'margin-top:0;flex:1;justify-content:center;' }, [
				svgIcon( '<path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z"/>' ),
				document.createTextNode( ' Delete Container' ),
			] );
			deleteBtn.addEventListener( 'click', function () {
				var hasMods = layer.modules && layer.modules.length > 0;
				if ( hasMods && ! window.confirm( 'Remove this Container layer and all ' + layer.modules.length + ' inner module(s)?' ) ) return;
				var slide = self.currentSlide();
				slide.layers = slide.layers.filter( function ( l ) { return l.id !== layer.id; } );
				self.selection = null;
				self.markDirty();
				self.snapshot();
				self.renderAll();
			} );
			bottomActs.appendChild( deleteBtn );
			wrap.appendChild( bottomActs );
		},

		buildSubModuleInspector: function ( wrap, layer, modIndex ) {
			var self = this;
			var mod = layer.modules[ modIndex ];
			if ( ! mod ) {
				delete self.selection.subModuleIndex;
				self.renderPanel();
				return;
			}

			var navRow = el( 'div', { style: 'display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px;' } );
			var backBtn = el( 'button', { type: 'button', class: 'vybog-topbar__btn' }, [ '← Back to Container' ] );
			backBtn.addEventListener( 'click', function () {
				delete self.selection.subModuleIndex;
				self.renderPanel();
				self.renderCanvas();
			} );
			navRow.appendChild( backBtn );

			var orderBtns = el( 'div', { style: 'display:flex;gap:4px;' } );
			var upBtn = el( 'button', {
				type: 'button',
				class: 'vybog-topbar__btn',
				disabled: modIndex === 0,
				title: 'Move this module up'
			}, [ '▲ Move Up' ] );
			upBtn.addEventListener( 'click', function () {
				if ( modIndex > 0 ) {
					var tmp = layer.modules[ modIndex ];
					layer.modules[ modIndex ] = layer.modules[ modIndex - 1 ];
					layer.modules[ modIndex - 1 ] = tmp;
					self.selection.subModuleIndex = modIndex - 1;
					self.markDirty();
					self.snapshot();
					self.renderAll();
				}
			} );

			var downBtn = el( 'button', {
				type: 'button',
				class: 'vybog-topbar__btn',
				disabled: modIndex === layer.modules.length - 1,
				title: 'Move this module down'
			}, [ '▼ Move Down' ] );
			downBtn.addEventListener( 'click', function () {
				if ( modIndex < layer.modules.length - 1 ) {
					var tmp = layer.modules[ modIndex ];
					layer.modules[ modIndex ] = layer.modules[ modIndex + 1 ];
					layer.modules[ modIndex + 1 ] = tmp;
					self.selection.subModuleIndex = modIndex + 1;
					self.markDirty();
					self.snapshot();
					self.renderAll();
				}
			} );
			orderBtns.appendChild( upBtn );
			orderBtns.appendChild( downBtn );
			navRow.appendChild( orderBtns );
			wrap.appendChild( navRow );

			// Quick Delete Inner Module & Delete Container actions
			var smTopActions = el( 'div', { class: 'vybog-panel-action-bar' } );
			var removeModTopBtn = el( 'button', {
				type: 'button',
				class: 'vybog-delete-layer-btn',
				style: 'margin-top:0;flex:1;justify-content:center;',
				title: 'Remove this inner module from the container'
			}, [
				svgIcon( '<path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z"/>' ),
				document.createTextNode( ' Remove Module' )
			] );
			removeModTopBtn.addEventListener( 'click', function () {
				layer.modules.splice( modIndex, 1 );
				delete self.selection.subModuleIndex;
				self.markDirty();
				self.snapshot();
				self.renderAll();
			} );

			var removeContainerTopBtn = el( 'button', {
				type: 'button',
				class: 'vybog-btn-small vybog-btn-small--danger',
				style: 'flex:1;justify-content:center;',
				title: 'Remove the parent container and all its inner modules'
			}, [ 'Remove Container' ] );
			removeContainerTopBtn.addEventListener( 'click', function () {
				if ( ! window.confirm( 'Remove this entire Container and all inner modules?' ) ) return;
				var slide = self.currentSlide();
				slide.layers = slide.layers.filter( function ( l ) { return l.id !== layer.id; } );
				self.selection = null;
				self.markDirty();
				self.snapshot();
				self.renderAll();
			} );

			smTopActions.appendChild( removeModTopBtn );
			smTopActions.appendChild( removeContainerTopBtn );
			wrap.appendChild( smTopActions );

			wrap.appendChild( el( 'h3', {}, [ 'Module: ' + mod.type.toUpperCase() ] ) );

			if ( mod.type === 'image' ) {
				wrap.appendChild( this.field( 'Image Source URL', this.textInput( mod.src || '', function ( v ) {
					mod.src = v;
					self.markDirty();
					self.renderCanvas();
				}, 'url' ) ) );

				var chooseBtn = el( 'button', { type: 'button', class: 'vybog-topbar__btn vybog-topbar__btn--primary', style: 'margin-top:6px;' }, [ 'Choose Image' ] );
				chooseBtn.addEventListener( 'click', function () {
					self.openMediaPicker( function ( url ) {
						mod.src = url;
						self.markDirty();
						self.renderAll();
					} );
				} );
				wrap.appendChild( chooseBtn );

			} else if ( mod.type === 'shape' ) {
				this.buildShapeInspector( wrap, mod, true );

			} else if ( mod.type === 'counter' ) {
				this.buildCounterInspector( wrap, mod, true );

			} else if ( mod.type === 'video' ) {
				wrap.appendChild( this.field( 'Video URL', this.textInput( mod.videoSrc || '', function ( v ) {
					mod.videoSrc = v;
					self.markDirty();
					self.renderCanvas();
				}, 'url' ) ) );

			} else {
				// text, richtext, button
				if ( mod.type === 'text' ) {
					wrap.appendChild( this.field( 'Text Content', this.textContentInput( mod, function ( v ) {
						mod.content = v;
						self.markDirty();
						self.renderCanvas();
					} ) ) );
				} else if ( mod.type === 'richtext' ) {
					wrap.appendChild( this.field( 'Editor Content', this.richTextInput( mod.content || '', function ( v ) {
						mod.content = v;
						self.markDirty();
						self.renderCanvas();
					}, ( mod.style && mod.style.color ) || '#ffffff' ) ) );
				} else if ( mod.type === 'shape' ) {
				inner = App.renderShapePreview( mod, true );

			} else if ( mod.type === 'counter' ) {
				inner = App.renderCounterPreview( mod, true );

			} else if ( mod.type === 'button' ) {
					wrap.appendChild( this.field( 'Button Text', this.textInput( mod.content || '', function ( v ) {
						mod.content = v;
						self.markDirty();
						self.renderCanvas();
					} ) ) );
				}

				if ( mod.type === 'text' || mod.type === 'richtext' ) {
					this.buildTextFormatControls( wrap, mod, true );

					wrap.appendChild( this.field( 'Font Family (Google Fonts)', this.fontFamilyInput(
						( mod.style && mod.style.fontFamily ) || '',
						function ( v ) {
							mod.style = mod.style || {};
							mod.style.fontFamily = v;
							self.loadGoogleFont( v );
							self.markDirty();
							self.renderCanvas();
						}
					) ) );

					if ( mod.type === 'text' ) {
						wrap.appendChild( this.field( 'HTML Tag', this.selectInput(
							[ [ 'div', 'Div (div)' ], [ 'p', 'Paragraph (p)' ], [ 'h1', 'H1' ], [ 'h2', 'H2' ], [ 'h3', 'H3' ], [ 'h4', 'H4' ], [ 'h5', 'H5' ], [ 'h6', 'H6' ] ],
							mod.textTag || 'p',
							function ( v ) {
								mod.textTag = v;
								self.markDirty();
								self.renderCanvas();
							}
						) ) );
					}

					mod.style = mod.style || {};
					this.buildResponsiveFontSizeField( wrap, mod, mod.style );

					wrap.appendChild( this.field( 'Line Height', this.textInput( ( mod.style && mod.style.lineHeight ) || 1.2, function ( v ) {
						mod.style = mod.style || {};
						mod.style.lineHeight = parseFloat( v ) || 1.2;
						self.markDirty();
						self.renderCanvas();
					}, 'number' ) ) );

					wrap.appendChild( this.field( 'Font Weight', this.selectInput(
						[ [ '400', 'Regular' ], [ '600', 'Semibold' ], [ '700', 'Bold' ] ],
						( mod.style && mod.style.weight ) || '400',
						function ( v ) {
							mod.style = mod.style || {};
							mod.style.weight = v;
							mod.style.fontWeight = ( v === '700' ) ? 'bold' : v;
							self.markDirty();
							self.renderCanvas();
						}
					) ) );

					wrap.appendChild( this.field( 'Text Color', this.textInput( ( mod.style && mod.style.color ) || '#ffffff', function ( v ) {
						mod.style = mod.style || {};
						mod.style.color = v;
						self.markDirty();
						self.renderCanvas();
					}, 'color', 'Text Color' ) ) );

					wrap.appendChild( this.field( 'Background Color', this.textInput( ( mod.style && mod.style.bgColor ) || '', function ( v ) {
						mod.style = mod.style || {};
						mod.style.bgColor = v;
						self.markDirty();
						self.renderCanvas();
					}, 'color', 'Background Color' ) ) );

					wrap.appendChild( this.field( 'Link URL', this.textInput( mod.textLink || '', function ( v ) {
						mod.textLink = v;
						self.markDirty();
						self.renderCanvas();
					}, 'url' ) ) );

					wrap.appendChild( this.field( 'Link Target', this.selectInput(
						[ [ '_self', 'Same tab (_self)' ], [ '_blank', 'New tab (_blank)' ] ],
						mod.textLinkTarget || '_self',
						function ( v ) {
							mod.textLinkTarget = v;
							self.markDirty();
						}
					) ) );
				}

				if ( mod.type === 'button' ) {
					wrap.appendChild( this.field( 'Button Link URL', this.textInput( mod.href || '', function ( v ) {
						mod.href = v;
						self.markDirty();
					}, 'url' ) ) );
					wrap.appendChild( this.field( 'Link Target', this.selectInput(
						[ [ '_self', 'Same tab (_self)' ], [ '_blank', 'New tab (_blank)' ] ],
						mod.linkTarget || '_self',
						function ( v ) {
							mod.linkTarget = v;
							self.markDirty();
						}
					) ) );
					this.buildButtonDesignSettings( wrap, mod, true );

					mod.style = mod.style || {};
					this.buildResponsiveFontSizeField( wrap, mod, mod.style );

					wrap.appendChild( this.field( 'Line Height', this.textInput( ( mod.style && mod.style.lineHeight ) || 1.2, function ( v ) {
						mod.style = mod.style || {};
						mod.style.lineHeight = parseFloat( v ) || 1.2;
						self.markDirty();
						self.renderCanvas();
					}, 'number' ) ) );

					wrap.appendChild( this.field( 'Font Weight', this.selectInput(
						[ [ '400', 'Regular' ], [ '600', 'Semibold' ], [ '700', 'Bold' ] ],
						( mod.style && mod.style.weight ) || '400',
						function ( v ) {
							mod.style = mod.style || {};
							mod.style.weight = v;
							self.markDirty();
							self.renderCanvas();
						}
					) ) );
				}
			}

			// Submodule Width (e.g. 100%, 300px, auto)
			wrap.appendChild( this.field( 'Module Width (e.g. 100%, 300px, auto)', this.textInput( ( mod.style && mod.style.width ) || '', function ( v ) {
				mod.style = mod.style || {};
				mod.style.width = v.trim();
				self.markDirty();
				self.renderCanvas();
			} ) ) );

			// Spacing (Margin & Padding)
			if ( ! mod.advanced ) {
				mod.advanced = {
					marginTop: '', marginRight: '', marginBottom: '', marginLeft: '',
					paddingTop: '', paddingRight: '', paddingBottom: '', paddingLeft: ''
				};
			}
			var smAdv = mod.advanced;
			wrap.appendChild( el( 'h4', { class: 'vybog-adv-section-title' }, [ 'Layout & Spacing' ] ) );

			wrap.appendChild( this.fourDimField( 'Margin (px or %)', {
				top: smAdv.marginTop,
				right: smAdv.marginRight,
				bottom: smAdv.marginBottom,
				left: smAdv.marginLeft
			}, function ( side, val ) {
				var key = 'margin' + side.charAt( 0 ).toUpperCase() + side.slice( 1 );
				smAdv[ key ] = val;
				self.markDirty();
				self.renderCanvas();
			} ) );

			wrap.appendChild( this.fourDimField( 'Padding (px or %)', {
				top: smAdv.paddingTop,
				right: smAdv.paddingRight,
				bottom: smAdv.paddingBottom,
				left: smAdv.paddingLeft
			}, function ( side, val ) {
				var key = 'padding' + side.charAt( 0 ).toUpperCase() + side.slice( 1 );
				smAdv[ key ] = val;
				self.markDirty();
				self.renderCanvas();
			} ) );

			// Flex / Sizing inside Container
			wrap.appendChild( el( 'h4', {}, [ 'Container Sizing & Flex' ] ) );
			wrap.appendChild( this.field( 'Flex Sizing', this.selectInput(
				[
					[ '0 0 auto', 'Fit Content (Auto)' ],
					[ '1',        'Expand / Fill Space (Flex 1)' ],
					[ '1 1 50%',  '50% Width (Half Row)' ],
					[ '1 1 100%', '100% Width (Full Row)' ]
				],
				( mod.style && mod.style.flex ) || '0 0 auto',
				function ( v ) {
					mod.style = mod.style || {};
					mod.style.flex = v;
					self.markDirty();
					self.renderCanvas();
				}
			) ) );

			wrap.appendChild( this.field( 'Fixed Width (px, 0 for auto)', this.textInput( ( mod.style && mod.style.width ) || 0, function ( v ) {
				mod.style = mod.style || {};
				mod.style.width = parseInt( v, 10 ) || 0;
				self.markDirty();
				self.renderCanvas();
			}, 'number' ) ) );

			// Responsive Sizing & Multi-Device Matrix for Sub-Module
			this.buildSubModuleResponsiveSection( wrap, mod );

			// Bottom Remove Inner Module & Remove Container actions
			var smBottomActions = el( 'div', { class: 'vybog-panel-action-bar', style: 'margin-top:16px;' } );
			var removeModBtn = el( 'button', {
				type: 'button',
				class: 'vybog-delete-layer-btn',
				style: 'margin-top:0;flex:1;justify-content:center;'
			}, [
				svgIcon( '<path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z"/>' ),
				document.createTextNode( ' Remove Module' )
			] );
			removeModBtn.addEventListener( 'click', function () {
				layer.modules.splice( modIndex, 1 );
				delete self.selection.subModuleIndex;
				self.markDirty();
				self.snapshot();
				self.renderAll();
			} );

			var removeContBtn = el( 'button', {
				type: 'button',
				class: 'vybog-btn-small vybog-btn-small--danger',
				style: 'flex:1;justify-content:center;'
			}, [ 'Delete Container Layer' ] );
			removeContBtn.addEventListener( 'click', function () {
				if ( ! window.confirm( 'Remove this entire Container and all inner modules?' ) ) return;
				var slide = self.currentSlide();
				slide.layers = slide.layers.filter( function ( l ) { return l.id !== layer.id; } );
				self.selection = null;
				self.markDirty();
				self.snapshot();
				self.renderAll();
			} );

			smBottomActions.appendChild( removeModBtn );
			smBottomActions.appendChild( removeContBtn );
			wrap.appendChild( smBottomActions );
		},

		buildSubModuleResponsiveSection: function ( wrap, mod ) {
			var self = this;
			var respSettings = ( self.config.settings && self.config.settings.responsive ) || {};
			var devices = [
				{ key: 'desktop',  label: 'Desktop',  hint: ( ( self.config.settings && self.config.settings.width ) || 1200 ) + 'px', icon: '🖥️' },
				{ key: 'notebook', label: 'Notebook', hint: ( ( respSettings.notebook && respSettings.notebook.width ) || 1024 ) + 'px', icon: '💻' },
				{ key: 'tablet',   label: 'Tablet',   hint: ( ( respSettings.tablet && respSettings.tablet.width ) || 768 ) + 'px', icon: '📱' },
				{ key: 'mobile',   label: 'Mobile',   hint: ( ( respSettings.mobile && respSettings.mobile.width ) || 320 ) + 'px', icon: '📱' }
			];

			self.normalizeLayerResponsive( mod );
			var curDev = self.activeDevice || 'desktop';
			var hasFont = ( mod.type === 'text' || mod.type === 'richtext' || mod.type === 'button' || mod.type === 'counter' );

			// Section title
			wrap.appendChild( el( 'h4', {}, [ '📐 Responsive Sizing (All Screens)' ] ) );

			// Active device notice / override controls
			if ( curDev !== 'desktop' ) {
				var isOverridden = !! ( mod.responsive && typeof mod.responsive === 'object' && mod.responsive[ curDev ] );
				var devInfo = devices.find( function ( x ) { return x.key === curDev; } ) || { label: curDev, hint: '' };
				var noteRow = el( 'div', { style: 'display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;font-size:11px;' } );
				noteRow.appendChild( el( 'span', { style: 'color:#94a3b8;' }, [
					'Editing ' + devInfo.label + ' override (' + devInfo.hint + ')'
				] ) );

				if ( isOverridden ) {
					var resetBtn = el( 'button', {
						type: 'button',
						class: 'vybog-topbar__btn',
						style: 'padding:2px 6px;font-size:10px;color:#f87171;'
					}, [ 'Reset to Desktop' ] );
					resetBtn.addEventListener( 'click', function () {
						if ( mod.responsive && typeof mod.responsive === 'object' && mod.responsive[ curDev ] ) {
							delete mod.responsive[ curDev ];
							self.markDirty();
							self.renderCanvas();
							self.renderPanel();
						}
					} );
					noteRow.appendChild( resetBtn );
				}
				wrap.appendChild( noteRow );

				// Hidden checkbox
				var hideLabel = el( 'label', { class: 'vybog-checkbox-field', style: 'margin-bottom:10px;display:flex;align-items:center;gap:6px;' } );
				var hideInput = el( 'input', { type: 'checkbox' } );
				hideInput.checked = !! ( mod.responsive && mod.responsive[ curDev ] && mod.responsive[ curDev ].hidden );
				hideInput.addEventListener( 'change', function ( e ) {
					self.normalizeLayerResponsive( mod );
					mod.responsive[ curDev ] = Object.assign( {}, mod.style, { hidden: false }, mod.responsive[ curDev ] || {}, { hidden: e.target.checked } );
					if ( self.config.settings && self.config.settings.responsive && self.config.settings.responsive[ curDev ] ) {
						self.config.settings.responsive[ curDev ].enabled = true;
					}
					self.markDirty();
					self.renderCanvas();
				} );
				hideLabel.appendChild( hideInput );
				hideLabel.appendChild( document.createTextNode( 'Hide this module on ' + devInfo.label ) );
				wrap.appendChild( hideLabel );
			}

			// Multi-Device Sizing Cards (no horizontal scrollbar overflow)
			var tableCard = el( 'div', { class: 'vybog-multi-device-table' } );
			var tableHdr = el( 'div', { class: 'vybog-multi-device-table__hdr' } );
			tableHdr.appendChild( el( 'div', { class: 'vybog-multi-device-table__title' }, [ '📐 Size for All Screensizes' ] ) );
			tableCard.appendChild( tableHdr );
			if ( hasFont ) {
				tableCard.classList.add( 'vybog-multi-device-table--with-font' );
			}
			tableCard.appendChild( el( 'div', { class: 'vybog-multi-device-table__desc' }, [
				hasFont
					? 'Set font size & width for every device (0 width = fit content):'
					: 'Set width for every device (0 width = fit content):'
			] ) );

			devices.forEach( function ( d ) {
				var isRowCurrent = d.key === curDev;
				var cardRow = el( 'div', { class: 'vybog-multi-device-card' + ( isRowCurrent ? ' is-active-device' : '' ) } );

				var topRow = el( 'div', { class: 'vybog-multi-device-card__top' } );
				var nameEl = el( 'div', { class: 'vybog-multi-device-row__name', title: d.label + ' (' + d.hint + ')' }, [
					document.createTextNode( d.icon + ' ' + d.label + ' (' + d.hint + ')' )
				] );

				var actionBtn;
				if ( isRowCurrent ) {
					actionBtn = el( 'span', { style: 'font-size:10px;font-weight:700;color:#22c55e;' }, [ '✓ Active' ] );
				} else {
					actionBtn = el( 'button', {
						type: 'button',
						class: 'vybog-topbar__btn vybog-multi-device-row__btn',
						title: 'Switch canvas to ' + d.label
					}, [ 'View' ] );
					actionBtn.addEventListener( 'click', function () {
						self.setActiveDevice( d.key );
					} );
				}
				topRow.appendChild( nameEl );
				topRow.appendChild( actionBtn );
				cardRow.appendChild( topRow );

				var grid = el( 'div', { class: 'vybog-multi-device-card__grid' } );
				var makeMiniBox = function ( lbl, inputEl ) {
					var box = el( 'div', { class: 'vybog-multi-mini-field' } );
					box.appendChild( el( 'label', {}, [ lbl ] ) );
					box.appendChild( inputEl );
					return box;
				};

				if ( hasFont ) {
					var devFs = d.key === 'desktop'
						? ( ( mod.style && mod.style.fontSize !== undefined ) ? mod.style.fontSize : ( mod.type === 'button' ? 16 : ( mod.type === 'counter' ? 36 : 18 ) ) )
						: ( ( mod.responsive && typeof mod.responsive === 'object' && mod.responsive[ d.key ] && mod.responsive[ d.key ].fontSize !== undefined )
							? mod.responsive[ d.key ].fontSize
							: '' );

					var fsIn = el( 'input', {
						type: 'number',
						id: 'vybog-submod-fs-' + d.key,
						placeholder: String( ( mod.style && mod.style.fontSize ) || ( mod.type === 'button' ? 16 : ( mod.type === 'counter' ? 36 : 18 ) ) )
					} );
					fsIn.value = ( devFs !== undefined && devFs !== null && devFs !== '' ) ? devFs : '';

					fsIn.addEventListener( 'input', function () {
						var rawVal = fsIn.value.trim();
						var val = parseInt( rawVal, 10 );
						if ( d.key === 'desktop' ) {
							mod.style.fontSize = val > 0 ? val : 16;
						} else {
							self.normalizeLayerResponsive( mod );
							if ( rawVal !== '' && ! isNaN( val ) && val > 0 ) {
								mod.responsive[ d.key ] = Object.assign( {}, mod.style, { hidden: false }, mod.responsive[ d.key ] || {}, { fontSize: val } );
								if ( self.config.settings && self.config.settings.responsive && self.config.settings.responsive[ d.key ] ) {
									self.config.settings.responsive[ d.key ].enabled = true;
								}
							} else if ( mod.responsive[ d.key ] ) {
								delete mod.responsive[ d.key ].fontSize;
							}
						}
						if ( self.activeDevice === d.key ) {
							var syncMainFs = document.getElementById( 'vybog-input-font-size' );
							if ( syncMainFs ) syncMainFs.value = ( val > 0 ? val : ( d.key === 'desktop' ? 16 : '' ) );
							self.renderCanvas();
						}
						self.markDirty();
					} );
					grid.appendChild( makeMiniBox( 'Font (px)', fsIn ) );
				}

				var devW = d.key === 'desktop'
					? ( ( mod.style && mod.style.width !== undefined ) ? mod.style.width : 0 )
					: ( ( mod.responsive && typeof mod.responsive === 'object' && mod.responsive[ d.key ] && mod.responsive[ d.key ].width !== undefined )
						? mod.responsive[ d.key ].width
						: ( ( mod.style && mod.style.width !== undefined ) ? mod.style.width : 0 ) );

				var wIn = el( 'input', {
					type: 'text',
					id: 'vybog-submod-w-' + d.key,
					placeholder: 'Auto'
				} );
				wIn.value = ( devW !== undefined && devW !== null && devW !== '' ) ? devW : '';

				wIn.addEventListener( 'input', function () {
					var raw = wIn.value.trim();
					var val = ( raw === '' || raw.toLowerCase() === 'auto' ) ? 'auto' : ( /%|vw|vh|em|rem|px$/i.test( raw ) ? raw : ( isNaN( Number( raw ) ) ? raw : ( parseInt( raw, 10 ) || 0 ) ) );
					if ( d.key === 'desktop' ) {
						mod.style.width = val;
					} else {
						self.normalizeLayerResponsive( mod );
						mod.responsive[ d.key ] = Object.assign( {}, mod.style, { hidden: false }, mod.responsive[ d.key ] || {}, { width: val } );
						if ( self.config.settings && self.config.settings.responsive && self.config.settings.responsive[ d.key ] ) {
							self.config.settings.responsive[ d.key ].enabled = true;
						}
					}
					self.markDirty();
					if ( self.activeDevice === d.key ) {
						self.renderCanvas();
					}
				} );
				grid.appendChild( makeMiniBox( 'Width', wIn ) );

				cardRow.appendChild( grid );
				tableCard.appendChild( cardRow );
			} );

			wrap.appendChild( tableCard );
		},

		showAddModuleMenu: function ( btn, layer ) {
			var self = this;
			var types = [
				[ 'text',     'Text Module' ],
				[ 'richtext', 'Text Editor Module' ],
				[ 'button',   'Button Module' ],
				[ 'shape',    'Shape Module' ],
				[ 'counter',  'Counter Module' ],
				[ 'image',    'Image Module' ],
				[ 'video',    'Video Module' ]
			];

			var menu = el( 'div', { style: 'position:fixed;background:#1e242b;border:1px solid #38414d;border-radius:6px;box-shadow:0 8px 24px rgba(0,0,0,0.6);z-index:9999;padding:4px;display:flex;flex-direction:column;gap:2px;' } );
			types.forEach( function ( pair ) {
				var itemBtn = el( 'button', { type: 'button', style: 'padding:6px 12px;background:transparent;border:0;color:#e0e8f4;font-size:12px;text-align:left;cursor:pointer;border-radius:3px;' }, [ pair[1] ] );
				itemBtn.addEventListener( 'mouseover', function () { itemBtn.style.background = '#27313e'; } );
				itemBtn.addEventListener( 'mouseout', function () { itemBtn.style.background = 'transparent'; } );
				itemBtn.addEventListener( 'click', function ( e ) {
					e.stopPropagation();
					menu.remove();
					var newMod = {
						id: uid( 'mod' ),
						type: pair[0],
						content: pair[0] === 'button' ? 'Click Me' : ( pair[0] === 'image' || pair[0] === 'video' || pair[0] === 'shape' ? '' : 'New Module' ),
						href: pair[0] === 'shape' ? '' : '#',
						src: '',
						videoSrc: '',
						style: {
							fontSize: pair[0] === 'button' ? 16 : ( pair[0] === 'counter' ? 36 : 18 ),
							lineHeight: 1.2,
							color: '#ffffff',
							bgColor: pair[0] === 'button' ? '#2563eb' : ( pair[0] === 'shape' ? 'rgba(255,255,255,0.2)' : '' ),
							weight: pair[0] === 'counter' ? '700' : '600',
							flex: '0 0 auto',
							width: pair[0] === 'shape' ? '100%' : 0,
							height: pair[0] === 'shape' ? '80px' : 0,
							fontFamily: ''
						}
					};
					if ( pair[0] === 'shape' ) {
						newMod.shapeProps = self.defaultShapeProps();
					}
					if ( pair[0] === 'counter' ) {
						newMod.counterProps = self.defaultCounterProps();
						newMod.style.textAlign = 'center';
					}
					layer.modules = layer.modules || [];
					layer.modules.push( newMod );
					self.selection = { type: 'layer', id: layer.id, subModuleIndex: layer.modules.length - 1 };
					self.markDirty();
					self.snapshot();
					self.renderAll();
				} );
				menu.appendChild( itemBtn );
			} );

			document.body.appendChild( menu );
			var rect = btn.getBoundingClientRect();
			menu.style.top = ( rect.bottom + 4 ) + 'px';
			menu.style.left = Math.min( window.innerWidth - 160, rect.left ) + 'px';

			var closeHandler = function ( e ) {
				if ( ! menu.contains( e.target ) && e.target !== btn ) {
					menu.remove();
					window.removeEventListener( 'click', closeHandler );
				}
			};
			setTimeout( function () { window.addEventListener( 'click', closeHandler ); }, 50 );
		},

		wrapLayerInContainer: function ( layer ) {
			var slide = this.currentSlide();
			if ( ! slide ) return;

			var index = slide.layers.findIndex( function ( l ) { return l.id === layer.id; } );
			if ( index === -1 ) return;

			var mod1 = {
				id: uid( 'mod' ),
				type: layer.type,
				content: layer.content || '',
				href: layer.href || '',
				src: layer.src || '',
				videoSrc: layer.videoSrc || '',
				textTag: layer.textTag || 'p',
				textLink: layer.textLink || '',
				style: {
					fontSize: ( layer.style && layer.style.fontSize ) || 18,
					lineHeight: ( layer.style && layer.style.lineHeight ) || 1.2,
					color: ( layer.style && layer.style.color ) || '#ffffff',
					bgColor: ( layer.style && layer.style.bgColor ) || '',
					weight: ( layer.style && layer.style.weight ) || '600',
					flex: '0 0 auto',
					fontFamily: ( layer.style && layer.style.fontFamily ) || ''
				}
			};

			var containerLayer = {
				id: layer.id,
				type: 'container',
				containerProps: {
					flexDirection: 'column',
					justifyContent: 'flex-start',
					alignItems: 'stretch',
					gap: 15,
					padding: '20px',
					bgColor: 'rgba(0, 0, 0, 0.4)',
					borderWidth: '1px',
					borderStyle: 'solid',
					borderColor: 'rgba(255, 255, 255, 0.15)',
					borderRadius: '8px',
					boxShadow: '0 10px 30px rgba(0,0,0,0.3)'
				},
				style: {
					x: layer.style ? layer.style.x : 50,
					y: layer.style ? layer.style.y : 50,
					width: layer.style && layer.style.width ? layer.style.width : 400,
					height: 0,
					color: '#ffffff',
					fontSize: 16,
					weight: '400',
					lineHeight: 1.2
				},
				anim: layer.anim || { in: 'fade', out: 'fade', delay: 0, duration: 600, easing: 'ease-out' },
				advanced: layer.advanced || {},
				responsive: ( layer.responsive && typeof layer.responsive === 'object' && ! Array.isArray( layer.responsive ) ) ? layer.responsive : {},
				modules: [ mod1 ]
			};

			slide.layers[ index ] = containerLayer;
			this.markDirty();
			this.snapshot();
			this.selection = { type: 'layer', id: containerLayer.id };
			this.renderAll();
		},

		buildImagePicker: function ( wrap, layer ) {
			var imgRow   = el( 'div', { class: 'vybog-image-picker' } );
			var preview  = layer.src
				? el( 'img', { src: layer.src, class: 'vybog-image-picker__preview' } )
				: el( 'div', { class: 'vybog-image-picker__empty' }, [ 'No image selected' ] );
			var chooseBtn = el( 'button', { class: 'vybog-btn-small', type: 'button' }, [
				svgIcon( '<path fill-rule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z"/>' ),
				document.createTextNode( ' Choose Image' ),
			] );
			chooseBtn.addEventListener( 'click', function () {
				App.openMediaPicker( function ( url ) {
					layer.src = url;
					App.markDirty();
					App.renderCanvas();
					App.renderPanel();
				} );
			} );
			imgRow.appendChild( preview );
			imgRow.appendChild( chooseBtn );
			wrap.appendChild( App.field( 'Image', imgRow ) );
		},

		buildVideoInspector: function ( wrap, layer ) {
			// Source type toggle
			wrap.appendChild( this.field( 'Source Type', this.selectInput(
				[ [ 'url', 'Direct URL / Embed URL' ], [ 'media', 'WordPress Media Library' ] ],
				layer.videoType || 'url',
				function ( v ) {
					layer.videoType = v;
					App.markDirty();
					App.renderPanel();
				}
			) ) );

			if ( layer.videoType === 'media' ) {
				// Media library picker
				var vidRow    = el( 'div', { class: 'vybog-image-picker' } );
				var vidPreview = layer.videoSrc
					? el( 'div', { style: 'font-size:10px;color:#60a5fa;word-break:break-all;padding:4px;' }, [ layer.videoSrc ] )
					: el( 'div', { class: 'vybog-image-picker__empty' }, [ 'No video selected' ] );
				var vidPickBtn = el( 'button', { class: 'vybog-btn-small', type: 'button' }, [
					svgIcon( '<path d="M2 6a2 2 0 012-2h6a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V6zm12.553 1.106A1 1 0 0014 8v4a1 1 0 00.553.894l2 1A1 1 0 0018 13V7a1 1 0 00-1.447-.894l-2 1z"/>' ),
					document.createTextNode( ' Choose Video' ),
				] );
				vidPickBtn.addEventListener( 'click', function () {
					App.openMediaPicker( function ( url ) {
						layer.videoSrc = url;
						App.markDirty();
						App.renderCanvas();
						App.renderPanel();
					}, 'video' );
				} );
				vidRow.appendChild( vidPreview );
				vidRow.appendChild( vidPickBtn );
				wrap.appendChild( this.field( 'Video File', vidRow ) );
			} else {
				// Direct URL
				wrap.appendChild( this.field( 'Video URL', this.textInput( layer.videoSrc, function ( v ) {
					layer.videoSrc = v;
					App.markDirty();
					App.renderCanvas();
				}, 'url' ) ) );
			}

			// Poster image
			var posterRow    = el( 'div', { class: 'vybog-image-picker' } );
			var posterPreview = layer.poster
				? el( 'img', { src: layer.poster, class: 'vybog-image-picker__preview' } )
				: el( 'div', { class: 'vybog-image-picker__empty' }, [ 'No poster image' ] );
			var posterBtn = el( 'button', { class: 'vybog-btn-small', type: 'button' }, [
				svgIcon( '<path fill-rule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z"/>' ),
				document.createTextNode( ' Choose Poster' ),
			] );
			posterBtn.addEventListener( 'click', function () {
				App.openMediaPicker( function ( url ) {
					layer.poster = url;
					App.markDirty();
					App.renderCanvas();
					App.renderPanel();
				} );
			} );
			posterRow.appendChild( posterPreview );
			posterRow.appendChild( posterBtn );
			wrap.appendChild( this.field( 'Poster Image', posterRow ) );

			// Playback options
			wrap.appendChild( el( 'h4', {}, [ 'Playback' ] ) );

			var autoplayChk = el( 'input', { type: 'checkbox' } );
			autoplayChk.checked = !! layer.autoplay;
			autoplayChk.addEventListener( 'change', function ( e ) {
				layer.autoplay = e.target.checked;
				App.markDirty();
			} );
			wrap.appendChild( el( 'label', { class: 'vybog-checkbox-field' }, [ autoplayChk, ' Autoplay' ] ) );

			var loopChk = el( 'input', { type: 'checkbox' } );
			loopChk.checked = !! layer.loop;
			loopChk.addEventListener( 'change', function ( e ) {
				layer.loop = e.target.checked;
				App.markDirty();
			} );
			wrap.appendChild( el( 'label', { class: 'vybog-checkbox-field' }, [ loopChk, ' Loop' ] ) );

			var mutedChk = el( 'input', { type: 'checkbox' } );
			mutedChk.checked = !! layer.muted;
			mutedChk.addEventListener( 'change', function ( e ) {
				layer.muted = e.target.checked;
				App.markDirty();
			} );
			wrap.appendChild( el( 'label', { class: 'vybog-checkbox-field' }, [ mutedChk, ' Muted' ] ) );
		},

		/* â”€â”€ Slide Animation inspector (anim tab) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
		buildSlideAnimInspector: function ( slide ) {
			var wrap = el( 'div', { class: 'vybog-inspector-panel vybog-slide-anim-inspector' } );
			var self = this;
			var slideNum = ( this.currentSlideIndex + 1 );
			var totalSlides = ( this.config.slides ? this.config.slides.length : 1 );

			// Header badge
			var headWrap = el( 'div', { class: 'vybog-anim-header-row' } );
			headWrap.appendChild( el( 'h3', { style: 'margin:0;' }, [ 'Slide Transform Animation' ] ) );
			headWrap.appendChild( el( 'span', { class: 'vybog-badge-slide' }, [ 'Slide ' + slideNum + ' of ' + totalSlides ] ) );
			wrap.appendChild( headWrap );

			wrap.appendChild( el( 'p', { class: 'vybog-field__hint', style: 'margin-top:4px;margin-bottom:14px;color:#8090a8;font-size:11px;' }, [
				'Select the transition and 3D transform effect when transitioning to this slide.'
			] ) );

			// Slide Transition Effect
			var currentTrans = slide.transition || 'fade';
			var transSelect = this.selectInput( TRANSITION_OPTIONS, currentTrans, function ( v ) {
				slide.transition = v;
				self.markDirty();
				self.renderPanel();
				self.previewCanvasTransition( v, slide.transitionDuration || 600, slide.transitionEasing || 'ease' );
			} );
			wrap.appendChild( this.field( 'Transform Effect', transSelect ) );

			// Visual effect pills / quick tags
			var pillRow = el( 'div', { class: 'vybog-trans-pill-row' } );
			[
				[ 'fade', 'Fade' ],
				[ 'slide', 'Slide H' ],
				[ 'slide-vertical', 'Slide V' ],
				[ 'zoom', 'Zoom In' ],
				[ 'zoom-out', 'Zoom Out' ],
				[ 'flip-horizontal', '3D Flip H' ],
				[ 'flip-vertical', '3D Flip V' ],
				[ 'cube', '3D Cube' ],
				[ 'rotate', 'Rotate' ],
				[ 'skew', 'Skew' ],
				[ 'parallax', 'Parallax' ],
				[ 'none', 'Cut' ]
			].forEach( function ( item ) {
				var isSel = currentTrans === item[ 0 ];
				var pill = el( 'button', {
					type: 'button',
					class: 'vybog-trans-pill' + ( isSel ? ' is-active' : '' ),
					onclick: function () {
						slide.transition = item[ 0 ];
						transSelect.value = item[ 0 ];
						self.markDirty();
						self.renderPanel();
						self.previewCanvasTransition( item[ 0 ], slide.transitionDuration || 600, slide.transitionEasing || 'ease' );
					}
				}, [ item[ 1 ] ] );
				pillRow.appendChild( pill );
			} );
			wrap.appendChild( pillRow );

			// Duration / Speed (ms)
			var curTransDur = slide.transitionDuration || 600;
			var durInput = el( 'input', {
				type:  'range',
				min:   '200',
				max:   '2500',
				step:  '50',
				value: String( curTransDur ),
				class: 'vybog-field__range',
				style: 'width:100%;accent-color:#2563eb;cursor:pointer;'
			} );
			var numDurInput = el( 'input', {
				type:  'number',
				min:   '200',
				max:   '3000',
				step:  '50',
				value: String( curTransDur ),
				class: 'vybog-field__input',
				style: 'width:75px;text-align:right;'
			} );
			var durValLabel = el( 'span', { style: 'font-size:12px;color:#94a3b8;min-width:38px;' }, [ ( curTransDur / 1000 ).toFixed( 2 ) + 's' ] );

			durInput.addEventListener( 'input', function ( e ) {
				var val = parseInt( e.target.value, 10 ) || 600;
				slide.transitionDuration = val;
				numDurInput.value = val;
				durValLabel.textContent = ( val / 1000 ).toFixed( 2 ) + 's';
				self.markDirty();
			} );
			numDurInput.addEventListener( 'change', function ( e ) {
				var val = Math.max( 200, Math.min( 3000, parseInt( e.target.value, 10 ) || 600 ) );
				slide.transitionDuration = val;
				durInput.value = val;
				durValLabel.textContent = ( val / 1000 ).toFixed( 2 ) + 's';
				self.markDirty();
			} );

			var durRow = el( 'div', { style: 'display:flex;align-items:center;gap:10px;' }, [
				durInput,
				numDurInput,
				durValLabel
			] );

			// Presets for speed: 300ms (Fast), 600ms (Normal), 1000ms (Smooth), 1500ms (Cinematic)
			var speedPresetsRow = el( 'div', { style: 'display:flex;gap:5px;margin-top:6px;flex-wrap:wrap;' } );
			[ [ 300, '300ms Fast' ], [ 600, '600ms Normal' ], [ 1000, '1s Smooth' ], [ 1500, '1.5s Cinematic' ] ].forEach( function ( pair ) {
				var isP = ( slide.transitionDuration || 600 ) === pair[ 0 ];
				var btn = el( 'button', {
					type: 'button',
					class: 'vybog-btn-small' + ( isP ? ' is-active' : '' ),
					style: 'padding:2px 8px;font-size:11px;cursor:pointer;' + ( isP ? 'background:#2563eb;color:#fff;border-color:#2563eb;' : '' ),
					onclick: function () {
						slide.transitionDuration = pair[ 0 ];
						durInput.value = pair[ 0 ];
						numDurInput.value = pair[ 0 ];
						durValLabel.textContent = ( pair[ 0 ] / 1000 ).toFixed( 2 ) + 's';
						self.markDirty();
						self.renderPanel();
					}
				}, [ pair[ 1 ] ] );
				speedPresetsRow.appendChild( btn );
			} );

			wrap.appendChild( el( 'div', { class: 'vybog-field' }, [
				el( 'label', { class: 'vybog-field__label' }, [ 'Transition Duration / Speed' ] ),
				durRow,
				speedPresetsRow
			] ) );

			// Transition Easing
			var curEasing = slide.transitionEasing || 'ease';
			wrap.appendChild( this.field( 'Transition Easing', this.selectInput( TRANSITION_EASING_OPTIONS, curEasing, function ( v ) {
				slide.transitionEasing = v;
				self.markDirty();
			} ) ) );

			// Action buttons row: "â–¶ Preview Slide Transition" & "Apply to All Slides"
			var actionsWrap = el( 'div', { class: 'vybog-slide-anim-actions' } );

			var previewBtn = el( 'button', {
				type: 'button',
				class: 'vybog-btn-primary',
				style: 'display:flex;align-items:center;justify-content:center;gap:6px;padding:8px 14px;background:#2563eb;color:#fff;border:none;border-radius:4px;cursor:pointer;font-weight:600;font-size:12px;',
				onclick: function () {
					self.previewCanvasTransition( slide.transition || 'fade', slide.transitionDuration || 600, slide.transitionEasing || 'ease' );
				}
			}, [
				svgIcon( '<path d="M4 4l12 6-12 6V4z"/>' ),
				document.createTextNode( 'Preview Slide Transition' )
			] );

			var applyAllBtn = el( 'button', {
				type: 'button',
				class: 'vybog-btn-secondary',
				style: 'display:flex;align-items:center;justify-content:center;gap:6px;padding:6px 12px;background:#1e242b;color:#e2e8f0;border:1px solid #334155;border-radius:4px;cursor:pointer;font-size:11px;',
				onclick: function () {
					if ( ! self.config.slides || self.config.slides.length <= 1 ) {
						var st = document.getElementById( 'vybog-save-status' );
						if ( st ) {
							st.textContent = 'Transition saved';
							st.className = 'vybog-save-status is-dirty';
						}
						return;
					}
					self.config.slides.forEach( function ( s ) {
						s.transition = slide.transition || 'fade';
						s.transitionDuration = slide.transitionDuration || 600;
						s.transitionEasing = slide.transitionEasing || 'ease';
					} );
					self.markDirty();
					var stEl = document.getElementById( 'vybog-save-status' );
					if ( stEl ) {
						stEl.textContent = 'Applied to all ' + self.config.slides.length + ' slides!';
						stEl.className = 'vybog-save-status is-dirty';
					}
				}
			}, [
				svgIcon( '<path d="M7 3a1 1 0 000 2h6a1 1 0 100-2H7zM4 7a1 1 0 011-1h10a1 1 0 110 2H5a1 1 0 01-1-1zM2 11a2 2 0 012-2h12a2 2 0 012 2v4a2 2 0 01-2 2H4a2 2 0 01-2-2v-4z"/>' ),
				document.createTextNode( 'Apply Transition to All Slides' )
			] );

			actionsWrap.appendChild( previewBtn );
			actionsWrap.appendChild( applyAllBtn );
			wrap.appendChild( actionsWrap );

			return wrap;
		},

		emptyLayerAnimNotice: function () {
			var wrap = el( 'div', { class: 'vybog-empty-layers-notice' } );
			wrap.appendChild( el( 'p', { class: 'vybog-inspector__empty', style: 'margin-bottom:12px;' }, [
				'Select a layer on the canvas to edit entrance and exit animations.'
			] ) );
			var slide = this.currentSlide();
			if ( slide && slide.layers && slide.layers.length > 0 ) {
				wrap.appendChild( el( 'div', { style: 'font-size:11px;color:#94a3b8;margin-bottom:8px;font-weight:600;text-align:left;' }, [ 'Layers on this slide:' ] ) );
				var list = el( 'div', { style: 'display:flex;flex-direction:column;gap:5px;' } );
				slide.layers.forEach( function ( l, idx ) {
					var raw = ( l.content || l.type || 'Layer' ).replace(/<[^>]*>?/gm, '').trim();
					var title = ( l.type || 'layer' ).toUpperCase() + ': ' + ( raw.length > 28 ? raw.slice(0, 28) + '...' : ( raw || 'Layer #' + ( idx + 1 ) ) );
					var btn = el( 'button', {
						type: 'button',
						class: 'vybog-btn-small',
						style: 'text-align:left;padding:6px 10px;font-size:11px;cursor:pointer;background:#1e242b;color:#e2e8f0;border:1px solid #334155;border-radius:4px;',
						onclick: function () {
							App.selectLayer( l.id );
							App.animTabSubMode = 'layer';
							App.renderPanel();
						}
					}, [ title ] );
					list.appendChild( btn );
				} );
				wrap.appendChild( list );
			}
			return wrap;
		},

		previewCanvasTransition: function ( effect, duration, easing ) {
			var canvas = document.getElementById( 'vybog-canvas' );
			if ( ! canvas ) return;

			duration = parseInt( duration, 10 ) || 600;
			easing = easing || 'ease';
			effect = effect || 'fade';

			if ( effect === 'none' ) {
				return;
			}

			var wrap = document.getElementById( 'vybog-canvas-wrap' );
			if ( ! wrap ) return;

			var oldClone = wrap.querySelector( '.vybog-canvas-preview-clone' );
			if ( oldClone ) {
				oldClone.remove();
			}

			var clone = canvas.cloneNode( true );
			clone.id = 'vybog-canvas-preview-clone';
			clone.className = canvas.className + ' vybog-canvas-preview-clone';
			clone.style.pointerEvents = 'none';
			clone.style.position = 'absolute';
			clone.style.top = canvas.style.top || '0';
			clone.style.left = canvas.style.left || '0';
			clone.style.zIndex = '999';

			var easingMap = {
				'ease':        'ease',
				'ease-in-out': 'ease-in-out',
				'ease-out':    'ease-out',
				'ease-in':     'ease-in',
				'linear':      'linear',
				'spring':      'cubic-bezier(0.25, 1, 0.5, 1)',
				'back':        'cubic-bezier(0.68, -0.55, 0.27, 1.55)'
			};
			var easeCss = easingMap[ easing ] || easing;
			var durSec = ( duration / 1000 ) + 's';
			var baseTransform = canvas.style.transform || '';

			wrap.style.perspective = '1400px';
			wrap.appendChild( clone );

			clone.style.transition = 'all ' + durSec + ' ' + easeCss;
			canvas.style.transition = 'all ' + durSec + ' ' + easeCss;

			switch ( effect ) {
				case 'slide':
					clone.style.transform = baseTransform + ' translate3d(100%, 0, 0)';
					clone.style.opacity = '1';
					void clone.offsetWidth;
					clone.style.transform = baseTransform + ' translate3d(0, 0, 0)';
					canvas.style.transform = baseTransform + ' translate3d(-100%, 0, 0)';
					break;
				case 'slide-vertical':
					clone.style.transform = baseTransform + ' translate3d(0, 100%, 0)';
					clone.style.opacity = '1';
					void clone.offsetWidth;
					clone.style.transform = baseTransform + ' translate3d(0, 0, 0)';
					canvas.style.transform = baseTransform + ' translate3d(0, -100%, 0)';
					break;
				case 'zoom':
					clone.style.transform = baseTransform + ' scale(0.8)';
					clone.style.opacity = '0';
					void clone.offsetWidth;
					clone.style.transform = baseTransform + ' scale(1)';
					clone.style.opacity = '1';
					canvas.style.transform = baseTransform + ' scale(1.15)';
					canvas.style.opacity = '0';
					break;
				case 'zoom-out':
					clone.style.transform = baseTransform + ' scale(1.25)';
					clone.style.opacity = '0';
					void clone.offsetWidth;
					clone.style.transform = baseTransform + ' scale(1)';
					clone.style.opacity = '1';
					canvas.style.transform = baseTransform + ' scale(0.78)';
					canvas.style.opacity = '0';
					break;
				case 'flip-horizontal':
					clone.style.transform = baseTransform + ' rotateY(-90deg)';
					clone.style.opacity = '0';
					void clone.offsetWidth;
					clone.style.transform = baseTransform + ' rotateY(0deg)';
					clone.style.opacity = '1';
					canvas.style.transform = baseTransform + ' rotateY(90deg)';
					canvas.style.opacity = '0';
					break;
				case 'flip-vertical':
					clone.style.transform = baseTransform + ' rotateX(90deg)';
					clone.style.opacity = '0';
					void clone.offsetWidth;
					clone.style.transform = baseTransform + ' rotateX(0deg)';
					clone.style.opacity = '1';
					canvas.style.transform = baseTransform + ' rotateX(-90deg)';
					canvas.style.opacity = '0';
					break;
				case 'cube':
					clone.style.transformOrigin = '0% 50%';
					canvas.style.transformOrigin = '100% 50%';
					clone.style.transform = baseTransform + ' translate3d(100%, 0, 0) rotateY(90deg)';
					clone.style.opacity = '0.5';
					void clone.offsetWidth;
					clone.style.transform = baseTransform + ' translate3d(0, 0, 0) rotateY(0deg)';
					clone.style.opacity = '1';
					canvas.style.transform = baseTransform + ' translate3d(-100%, 0, 0) rotateY(-90deg)';
					canvas.style.opacity = '0.5';
					break;
				case 'rotate':
					clone.style.transform = baseTransform + ' rotate(-15deg) scale(0.85)';
					clone.style.opacity = '0';
					void clone.offsetWidth;
					clone.style.transform = baseTransform + ' rotate(0deg) scale(1)';
					clone.style.opacity = '1';
					canvas.style.transform = baseTransform + ' rotate(15deg) scale(1.1)';
					canvas.style.opacity = '0';
					break;
				case 'skew':
					clone.style.transform = baseTransform + ' translate3d(100%, 0, 0) skewX(-15deg)';
					clone.style.opacity = '0.8';
					void clone.offsetWidth;
					clone.style.transform = baseTransform + ' translate3d(0, 0, 0) skewX(0deg)';
					clone.style.opacity = '1';
					canvas.style.transform = baseTransform + ' translate3d(-100%, 0, 0) skewX(15deg)';
					canvas.style.opacity = '0';
					break;
				case 'parallax':
					clone.style.boxShadow = '-20px 0 40px rgba(0,0,0,0.6)';
					clone.style.transform = baseTransform + ' translate3d(100%, 0, 0)';
					clone.style.opacity = '1';
					void clone.offsetWidth;
					clone.style.transform = baseTransform + ' translate3d(0, 0, 0)';
					canvas.style.transform = baseTransform + ' scale(0.92)';
					canvas.style.opacity = '0.35';
					break;
				case 'emerge-color':
					clone.style.filter = 'grayscale(100%)';
					clone.style.opacity = '0.3';
					void clone.offsetWidth;
					clone.style.filter = 'grayscale(0%)';
					clone.style.opacity = '1';
					canvas.style.opacity = '0';
					break;
				default: // fade
					clone.style.opacity = '0';
					void clone.offsetWidth;
					clone.style.opacity = '1';
					canvas.style.opacity = '0';
					break;
			}

			var self = this;
			setTimeout( function () {
				if ( clone && clone.parentNode ) {
					clone.remove();
				}
				canvas.style.transition = '';
				canvas.style.opacity = '';
				canvas.style.transformOrigin = '';
				canvas.style.filter = '';
				self.scaleCanvas();
			}, duration + 50 );
		},

		_previewRevealTimers: [],

		createRevealSkipButton: function () {
			var skipBtn = this.newLayer( 'button' );
			skipBtn.content = 'Skip Intro';
			skipBtn.href = '#next-slide';
			skipBtn.style.x = 90;
			skipBtn.style.y = 90;
			skipBtn.style.fontSize = 18;
			skipBtn.style.weight = '600';
			skipBtn.style.fontFamily = 'Montserrat';
			skipBtn.style.color = '#374B57';
			skipBtn.style.bgColor = '#ffffff';
			skipBtn.style.hoverColor = '#ffffff';
			skipBtn.style.hoverBgColor = '#282828';
			skipBtn.style.borderStyle = 'none';
			skipBtn.style.borderRadius = '0px';
			skipBtn.anim = { in: 'none', out: 'none', delay: 0, duration: 400, easing: 'ease' };
			skipBtn.responsive = {
				mobile: { x: 80, y: 92, fontSize: 14, hidden: false }
			};
			skipBtn.advanced = Object.assign( {}, skipBtn.advanced || {}, {
				zIndex: 25,
				paddingTop: '16px',
				paddingRight: '25px',
				paddingBottom: '16px',
				paddingLeft: '25px',
				cssClasses: 'vybog-reveal-skip-btn vybog-next-slide-btn'
			} );
			return skipBtn;
		},

		applyThreeImageRevealToSlide: function ( slide, opts ) {
			if ( ! slide ) return;
			opts = opts || {};

			var revealDelay    = opts.revealDelay !== undefined ? parseInt( opts.revealDelay, 10 ) : 2400;
			var revealDuration = parseInt( opts.revealDuration, 10 ) || 5000;
			var fadeOutDelay   = opts.fadeOutDelay !== undefined ? parseInt( opts.fadeOutDelay, 10 ) : 1500;
			var fadeOutDur     = parseInt( opts.fadeOutDuration, 10 ) || 1500;
			var activeDev      = opts.activeDevice || 'desktop';
			var logoX          = opts.logoX !== undefined ? parseFloat( opts.logoX ) : 50;
			var logoY          = opts.logoY !== undefined ? parseFloat( opts.logoY ) : 55;
			var logoWidth      = opts.logoWidth !== undefined ? opts.logoWidth : '80%';
			var logoHeight     = opts.logoHeight !== undefined ? opts.logoHeight : 0;

			if ( opts.bgImage !== undefined ) {
				if ( opts.bgImage ) {
					slide.background.type = 'image';
					slide.background.image = opts.bgImage;
				} else {
					slide.background.image = '';
				}
			}
			slide.background.fit = 'cover';
			slide.background.color = '#000000';
			slide.background.colorReveal = true;
			slide.background.colorRevealDelay = isNaN( revealDelay ) ? 2400 : Math.max( 0, revealDelay );
			slide.background.colorRevealDuration = revealDuration;

			var minDuration = slide.background.colorRevealDelay + slide.background.colorRevealDuration + 1600;
			if ( ! slide.duration || slide.duration < minDuration ) {
				slide.duration = Math.max( 9000, minDuration );
			}

			slide.layers = slide.layers || [];

			// Preserve existing reveal layers' responsive configs if re-applying
			var prevBase = slide.layers.find( function ( l ) {
				return l.advanced && ( l.advanced.cssClasses || '' ).indexOf( 'vybog-reveal-logo-base' ) !== -1;
			} );
			var prevOverlay = slide.layers.find( function ( l ) {
				return l.advanced && ( l.advanced.cssClasses || '' ).indexOf( 'vybog-reveal-logo-overlay' ) !== -1;
			} );
			var prevSkip = slide.layers.find( function ( l ) {
				return l.type === 'button' && ( l.href === '#next-slide' || l.href === '#skip-intro' || ( l.advanced && ( l.advanced.cssClasses || '' ).indexOf( 'vybog-reveal-skip-btn' ) !== -1 ) );
			} );

			// Remove previously managed reveal layers so re-applying updates cleanly
			var isManagedRevealLayer = function ( l ) {
				var cls = ( l.advanced && l.advanced.cssClasses ) ? l.advanced.cssClasses : '';
				return cls.indexOf( 'vybog-reveal-logo-base' ) !== -1 ||
					cls.indexOf( 'vybog-reveal-logo-overlay' ) !== -1 ||
					cls.indexOf( 'vybog-reveal-skip-btn' ) !== -1;
			};
			slide.layers = slide.layers.filter( function ( l ) { return ! isManagedRevealLayer( l ); } );

			var buildLogoLayer = function ( src, prevLayer, anim, zIdx, cls ) {
				var lyr = App.newLayer( 'image' );
				lyr.src = src;
				lyr.style = Object.assign( {}, prevLayer && prevLayer.style ? prevLayer.style : {}, {
					x: ( activeDev === 'desktop' ) ? logoX : ( ( prevLayer && prevLayer.style && prevLayer.style.x !== undefined ) ? prevLayer.style.x : 50 ),
					y: ( activeDev === 'desktop' ) ? logoY : ( ( prevLayer && prevLayer.style && prevLayer.style.y !== undefined ) ? prevLayer.style.y : 55 ),
					width: ( activeDev === 'desktop' ) ? logoWidth : ( ( prevLayer && prevLayer.style && prevLayer.style.width !== undefined ) ? prevLayer.style.width : '80%' ),
					height: ( activeDev === 'desktop' ) ? logoHeight : ( ( prevLayer && prevLayer.style && prevLayer.style.height !== undefined ) ? prevLayer.style.height : 0 )
				} );
				lyr.anim = anim;
				lyr.responsive = ( prevLayer && prevLayer.responsive && ! Array.isArray( prevLayer.responsive ) )
					? JSON.parse( JSON.stringify( prevLayer.responsive ) )
					: { mobile: { x: 50, y: 55, width: '85%', height: 0, hidden: false } };
				if ( activeDev !== 'desktop' ) {
					lyr.responsive[ activeDev ] = Object.assign( {}, lyr.style, { hidden: false }, lyr.responsive[ activeDev ] || {}, {
						x: logoX, y: logoY, width: logoWidth, height: logoHeight
					} );
				}
				lyr.advanced = Object.assign( {}, lyr.advanced || {}, { zIndex: zIdx, cssClasses: cls } );
				return lyr;
			};

			if ( opts.logoBase ) {
				slide.layers.push( buildLogoLayer(
					opts.logoBase,
					prevBase,
					{ in: 'none', out: 'none', delay: 0, duration: 600, easing: 'ease' },
					10,
					'vybog-reveal-logo-base'
				) );
			}

			if ( opts.logoOverlay ) {
				slide.layers.push( buildLogoLayer(
					opts.logoOverlay,
					prevOverlay,
					{
						in: 'fade-out-delayed',
						out: 'none',
						delay: isNaN( fadeOutDelay ) ? 1500 : Math.max( 0, fadeOutDelay ),
						duration: fadeOutDur,
						easing: 'ease'
					},
					11,
					'vybog-reveal-logo-overlay'
				) );
			}

			if ( opts.includeSkipBtn ) {
				slide.layers.push( prevSkip || this.createRevealSkipButton() );
			}

			if ( ( opts.logoBase || opts.logoOverlay ) && this.config && this.config.settings && this.config.settings.responsive && this.config.settings.responsive.mobile ) {
				this.config.settings.responsive.mobile.enabled = true;
			}

			this.markDirty();
			this.snapshot();
			this.renderAll();
		},

		previewColorReveal: function ( duration, delay ) {
			var canvas = document.getElementById( 'vybog-canvas' );
			if ( ! canvas ) return;

			this._previewRevealTimers.forEach( function ( t ) { clearTimeout( t ); } );
			this._previewRevealTimers = [];

			var existingBg = canvas.querySelector( '.vybog-canvas-reveal-bg' );
			if ( existingBg ) existingBg.remove();

			duration = parseInt( duration, 10 ) || 5000;
			delay = ( delay !== undefined && delay !== null ) ? Math.max( 0, parseInt( delay, 10 ) || 0 ) : 2400;

			var slide = this.currentSlide();
			var bg = slide ? slide.background : {};
			var imgUrl = ( bg.type === 'image' && bg.image ) ? bg.image : ( ( bg.type === 'url' && ( bg.urlMediaType || 'image' ) === 'image' && bg.url ) ? bg.url : '' );

			var origBgImg = canvas.style.backgroundImage;
			var origBgCol = canvas.style.backgroundColor;

			if ( imgUrl ) {
				canvas.style.backgroundImage = 'none';
				canvas.style.backgroundColor = '#000000';

				var revealLayer = el( 'div', {
					class: 'vybog-canvas-reveal-bg',
					style: 'position:absolute;inset:0;z-index:0;pointer-events:none;background-image:url(' + imgUrl + ');background-size:' + ( bg.fit || 'cover' ) + ';background-position:center;opacity:0;filter:grayscale(100%);animation:vybogBuilderBgEmergeAndColor ' + duration + 'ms cubic-bezier(.42,0,.25,1) ' + delay + 'ms both;'
				} );
				canvas.insertBefore( revealLayer, canvas.firstChild );
			}

			// Preview fade-out-delayed layers simultaneously
			var maxTime = delay + duration;
			var delayedNodes = [];
			if ( slide && slide.layers ) {
				slide.layers.forEach( function ( layer ) {
					if ( layer.anim && layer.anim.in === 'fade-out-delayed' ) {
						var node = canvas.querySelector( '[data-layer-id="' + layer.id + '"]' );
						if ( node ) {
							var foDel = ( layer.anim.delay !== undefined ) ? ( parseInt( layer.anim.delay, 10 ) || 0 ) : 1500;
							var foDur = parseInt( layer.anim.duration, 10 ) || 1500;
							maxTime = Math.max( maxTime, foDel + foDur );
							node.style.transition = 'none';
							node.style.opacity = '1';
							void node.offsetWidth;
							var tStart = setTimeout( function () {
								node.style.transition = 'opacity ' + foDur + 'ms ease';
								node.style.opacity = '0';
							}, foDel );
							App._previewRevealTimers.push( tStart );
							delayedNodes.push( node );
						}
					}
				} );
			}

				var tEnd = setTimeout( function () {
				var rEl = canvas.querySelector( '.vybog-canvas-reveal-bg' );
				if ( rEl ) rEl.remove();
				canvas.style.backgroundImage = origBgImg;
				canvas.style.backgroundColor = origBgCol;
				delayedNodes.forEach( function ( node ) {
					node.style.transition = '';
					node.style.opacity = '';
				} );
			}, maxTime + 400 );
			this._previewRevealTimers.push( tEnd );
		},

		previewKenBurns: function ( slide ) {
			var canvas = document.getElementById( 'vybog-canvas' );
			if ( ! canvas || ! slide ) return;

			this._previewRevealTimers.forEach( function ( t ) { clearTimeout( t ); } );
			this._previewRevealTimers = [];

			var existing = canvas.querySelector( '.vybog-canvas-kenburns-wrap' );
			if ( existing ) existing.remove();

			var bg = slide.background || {};
			var imgUrl = ( bg.type === 'image' && bg.image ) ? bg.image : ( ( bg.type === 'url' && ( bg.urlMediaType || 'image' ) === 'image' && bg.url ) ? bg.url : '' );
			if ( ! imgUrl ) return;

			if ( ! document.getElementById( 'vybog-kb-preview-kf' ) ) {
				var st = document.createElement( 'style' );
				st.id = 'vybog-kb-preview-kf';
				st.textContent = '@keyframes vybogBuilderKenBurns{0%{transform:translate3d(var(--vybog-kb-sx,0),var(--vybog-kb-sy,0),0) scale(var(--vybog-kb-ss,1));}100%{transform:translate3d(var(--vybog-kb-ex,0),var(--vybog-kb-ey,0),0) scale(var(--vybog-kb-se,1.15));}}';
				document.head.appendChild( st );
			}

			var kbType   = bg.kenBurnsType || 'zoom-in';
			var kbDur    = parseInt( bg.kenBurnsDuration, 10 ) || 10000;
			var kbOrigin = bg.kenBurnsOrigin || 'center center';
			var sScale   = bg.kenBurnsStartScale !== undefined ? parseFloat( bg.kenBurnsStartScale ) : 1.0;
			var eScale   = bg.kenBurnsEndScale !== undefined ? parseFloat( bg.kenBurnsEndScale ) : 1.15;
			var kbSs = sScale, kbSe = eScale, kbSy = '0%';
			if ( kbType === 'zoom-out' ) {
				kbSs = eScale; kbSe = sScale;
			} else if ( kbType === 'pan-zoom-in' ) {
				kbSs = Math.max( 1.06, sScale ); kbSe = Math.max( 1.15, eScale ); kbSy = '2.5%';
			} else if ( kbType === 'pan-zoom-out' ) {
				kbSs = Math.max( 1.15, eScale ); kbSe = Math.max( 1.06, sScale ); kbSy = '-2.5%';
			}

			var origBgImg = canvas.style.backgroundImage;
			canvas.style.backgroundImage = 'none';

			var kbWrap = el( 'div', {
				class: 'vybog-canvas-kenburns-wrap',
				style: 'position:absolute;inset:0;overflow:hidden;z-index:0;pointer-events:none;'
			} );
			var kbLayer = el( 'div', {
				class: 'vybog-canvas-kenburns-bg',
				style: 'position:absolute;inset:0;pointer-events:none;background-image:url(' + imgUrl + ');background-size:' + ( bg.fit || 'cover' ) + ';background-position:center;transform-origin:' + kbOrigin + ';--vybog-kb-ss:' + kbSs + ';--vybog-kb-se:' + kbSe + ';--vybog-kb-sx:0%;--vybog-kb-sy:' + kbSy + ';--vybog-kb-ex:0%;--vybog-kb-ey:0%;animation:vybogBuilderKenBurns ' + kbDur + 'ms ease-out forwards;'
			} );
			kbWrap.appendChild( kbLayer );
			canvas.insertBefore( kbWrap, canvas.firstChild );

			var tEnd = setTimeout( function () {
				if ( kbWrap.parentNode ) kbWrap.remove();
				canvas.style.backgroundImage = origBgImg;
			}, kbDur + 300 );
			this._previewRevealTimers.push( tEnd );
		},

		/* â”€â”€ Animation inspector (anim tab) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
		buildAnimInspector: function ( layer ) {
			var wrap = el( 'div', { class: 'vybog-inspector-panel' } );
			var typeLabel = layer.type.charAt( 0 ).toUpperCase() + layer.type.slice( 1 );
			wrap.appendChild( el( 'h3', {}, [ typeLabel + ' - Animations' ] ) );

			wrap.appendChild( this.field( 'Animate In', this.selectInput( ANIM_OPTIONS, layer.anim.in, function ( v ) {
				layer.anim.in = v; App.markDirty();
			} ) ) );
			wrap.appendChild( this.field( 'Animate Out', this.selectInput( ANIM_OPTIONS, layer.anim.out, function ( v ) {
				layer.anim.out = v; App.markDirty();
			} ) ) );
			wrap.appendChild( this.field( 'Delay (ms)', this.textInput( layer.anim.delay, function ( v ) {
				layer.anim.delay = parseInt( v, 10 ) || 0; App.markDirty();
			}, 'number' ) ) );
			wrap.appendChild( this.field( 'Duration (ms)', this.textInput( layer.anim.duration, function ( v ) {
				layer.anim.duration = parseInt( v, 10 ) || 600; App.markDirty();
			}, 'number' ) ) );
			wrap.appendChild( this.field( 'Easing', this.selectInput( EASING_OPTIONS, layer.anim.easing, function ( v ) {
				layer.anim.easing = v; App.markDirty();
			} ) ) );

			return wrap;
		},

		/* ── Advanced Design inspector (advanced tab) ────────────────── */
		buildAdvancedInspector: function ( layer ) {
			var wrap = el( 'div', { class: 'vybog-inspector-panel' } );
			var typeLabel = layer.type.charAt( 0 ).toUpperCase() + layer.type.slice( 1 );
			wrap.appendChild( el( 'h3', {}, [ typeLabel + ' — Advanced' ] ) );

			if ( ! layer.advanced ) {
				layer.advanced = {
					marginTop: '', marginRight: '', marginBottom: '', marginLeft: '',
					paddingTop: '', paddingRight: '', paddingBottom: '', paddingLeft: '',
					width: '', alignSelf: '', order: '',
					position: '', zIndex: '',
					opacity: '',
					borderRadius: '',
					borderStyle: 'none',
					borderWidth: '',
					borderColor: '',
					boxShadow: '',
					cssId: '',
					cssClasses: '',
					customCss: ''
				};
			}
			var adv = layer.advanced;

			// --- SECTION: LAYOUT ---
			wrap.appendChild( el( 'h4', { class: 'vybog-adv-section-title' }, [ 'Layout & Spacing' ] ) );

			// Margin (Top, Right, Bottom, Left)
			wrap.appendChild( this.fourDimField( 'Margin (px or %)', {
				top: adv.marginTop,
				right: adv.marginRight,
				bottom: adv.marginBottom,
				left: adv.marginLeft
			}, function ( side, val ) {
				var key = 'margin' + side.charAt( 0 ).toUpperCase() + side.slice( 1 );
				adv[ key ] = val;
				App.markDirty();
				App.renderCanvas();
			} ) );

			// Padding (Top, Right, Bottom, Left)
			wrap.appendChild( this.fourDimField( 'Padding (px or %)', {
				top: adv.paddingTop,
				right: adv.paddingRight,
				bottom: adv.paddingBottom,
				left: adv.paddingLeft
			}, function ( side, val ) {
				var key = 'padding' + side.charAt( 0 ).toUpperCase() + side.slice( 1 );
				adv[ key ] = val;
				App.markDirty();
				App.renderCanvas();
			} ) );

			// Background Color (synced with layer.style.bgColor)
			layer.style = layer.style || {};
			wrap.appendChild( this.field( 'Background Color', this.textInput( layer.style.bgColor || '', function ( v ) {
				layer.style.bgColor = v;
				App.markDirty();
				App.renderCanvas();
			}, 'color', 'Background Color' ) ) );

			// Z-Index
			wrap.appendChild( this.field( 'Z-Index', this.textInput( adv.zIndex, function ( v ) {
				adv.zIndex = v;
				App.markDirty();
				App.renderCanvas();
			}, 'number' ) ) );

			// CSS Position
			wrap.appendChild( this.field( 'Position', this.selectInput( [
				[ '', 'Default (Absolute)' ],
				[ 'absolute', 'Absolute' ],
				[ 'relative', 'Relative' ],
				[ 'static', 'Static' ]
			], adv.position || '', function ( v ) {
				adv.position = v;
				App.markDirty();
				App.renderCanvas();
			} ) ) );

			// --- SECTION: BORDER & EFFECTS ---
			wrap.appendChild( el( 'h4', { class: 'vybog-adv-section-title' }, [ 'Border & Effects' ] ) );

			// Border Style
			wrap.appendChild( this.field( 'Border Type', this.selectInput( [
				[ 'none', 'None' ],
				[ 'solid', 'Solid' ],
				[ 'dashed', 'Dashed' ],
				[ 'dotted', 'Dotted' ],
				[ 'double', 'Double' ]
			], adv.borderStyle || 'none', function ( v ) {
				adv.borderStyle = v;
				App.markDirty();
				App.renderCanvas();
			} ) ) );

			// Border Width
			wrap.appendChild( this.field( 'Border Width (e.g. 2px)', this.textInput( adv.borderWidth || '', function ( v ) {
				adv.borderWidth = v;
				App.markDirty();
				App.renderCanvas();
			} ) ) );

			// Border Color
			wrap.appendChild( this.field( 'Border Color', this.textInput( adv.borderColor || '#ffffff', function ( v ) {
				adv.borderColor = v;
				App.markDirty();
				App.renderCanvas();
			}, 'color', 'Border Color' ) ) );

			// Border Radius
			wrap.appendChild( this.field( 'Border Radius (e.g. 8px, 50%)', this.textInput( adv.borderRadius || '', function ( v ) {
				adv.borderRadius = v;
				App.markDirty();
				App.renderCanvas();
			} ) ) );

			// Opacity
			wrap.appendChild( this.field( 'Opacity (0 - 1, e.g. 0.8)', this.textInput( adv.opacity || '', function ( v ) {
				adv.opacity = v;
				App.markDirty();
				App.renderCanvas();
			}, 'text' ) ) );

			// Box Shadow
			wrap.appendChild( this.field( 'Box Shadow (e.g. 0 4px 10px rgba(0,0,0,0.5))', this.textInput( adv.boxShadow || '', function ( v ) {
				adv.boxShadow = v;
				App.markDirty();
				App.renderCanvas();
			} ) ) );

			// --- SECTION: CSS ID & CLASSES (Elementor Style) ---
			wrap.appendChild( el( 'h4', { class: 'vybog-adv-section-title' }, [ 'Attributes & Custom CSS' ] ) );

			// CSS ID
			wrap.appendChild( this.field( 'CSS ID (without #)', this.textInput( adv.cssId || '', function ( v ) {
				adv.cssId = v.replace( /^#/, '' ).trim();
				App.markDirty();
				App.renderCanvas();
			} ) ) );

			// CSS Classes
			wrap.appendChild( this.field( 'CSS Classes (without .)', this.textInput( adv.cssClasses || '', function ( v ) {
				adv.cssClasses = v.replace( /^\./, '' ).trim();
				App.markDirty();
				App.renderCanvas();
			} ) ) );

			// Custom CSS Rules (inline declarations)
			var customCssArea = el( 'textarea', {
				class: 'vybog-adv-custom-css',
				rows: '3',
				placeholder: 'letter-spacing: 2px;\ntext-transform: uppercase;',
				oninput: function ( e ) {
					adv.customCss = e.target.value;
					App.markDirty();
					App.renderCanvas();
				}
			} );
			customCssArea.value = adv.customCss || '';
			wrap.appendChild( el( 'label', { class: 'vybog-field' }, [
				el( 'span', {}, [ 'Custom CSS Rules (inline)' ] ),
				customCssArea
			] ) );

			return wrap;
		},

		fourDimField: function ( labelText, values, onChange ) {
			var fieldWrap = el( 'div', { class: 'vybog-four-dim-group' } );
			fieldWrap.appendChild( el( 'label', {}, [ labelText ] ) );

			var grid = el( 'div', { class: 'vybog-four-dim-wrap' } );
			[ 'top', 'right', 'bottom', 'left' ].forEach( function ( side ) {
				var col = el( 'div', { class: 'vybog-four-dim-col' } );
				var input = el( 'input', {
					type: 'text',
					class: 'vybog-four-dim-input',
					placeholder: '0',
					value: values[ side ] || '',
					oninput: function ( e ) {
						var val = e.target.value.trim();
						if ( val && /^-?\d+(\.\d+)?$/.test( val ) ) {
							val = val + 'px';
						}
						onChange( side, val );
					}
				} );
				var capLabel = el( 'span', { class: 'vybog-four-dim-label' }, [ side.charAt( 0 ).toUpperCase() + side.slice( 1 ) ] );
				col.appendChild( input );
				col.appendChild( capLabel );
				grid.appendChild( col );
			} );

			fieldWrap.appendChild( grid );
			return fieldWrap;
		},

		/* -- Field helpers ------------------------------------------- */
		findLayer: function ( id ) {
			var slide = this.currentSlide();
			return slide.layers.filter( function ( l ) { return l.id === id; } )[ 0 ];
		},

		field: function ( labelText, inputNode ) {
			return el( 'label', { class: 'vybog-field' }, [
				el( 'span', {}, [ labelText ] ),
				inputNode,
			] );
		},

		selectInput: function ( options, value, onChange ) {
			var select = el( 'select', { onchange: function ( e ) { onChange( e.target.value ); } } );
			options.forEach( function ( opt ) {
				var optNode = el( 'option', { value: opt[ 0 ] }, [ opt[ 1 ] ] );
				if ( opt[ 0 ] === String( value ) ) optNode.setAttribute( 'selected', 'selected' );
				select.appendChild( optNode );
			} );
			return select;
		},

		GOOGLE_FONTS: [
			{ name: 'Default / Inherit', value: '' },
			// Popular Sans-Serif
			{ name: 'Inter', value: "'Inter', sans-serif" },
			{ name: 'Roboto', value: "'Roboto', sans-serif" },
			{ name: 'Open Sans', value: "'Open Sans', sans-serif" },
			{ name: 'Lato', value: "'Lato', sans-serif" },
			{ name: 'Montserrat', value: "'Montserrat', sans-serif" },
			{ name: 'Poppins', value: "'Poppins', sans-serif" },
			{ name: 'Oswald', value: "'Oswald', sans-serif" },
			{ name: 'Raleway', value: "'Raleway', sans-serif" },
			{ name: 'Nunito', value: "'Nunito', sans-serif" },
			{ name: 'Work Sans', value: "'Work Sans', sans-serif" },
			{ name: 'DM Sans', value: "'DM Sans', sans-serif" },
			{ name: 'Plus Jakarta Sans', value: "'Plus Jakarta Sans', sans-serif" },
			{ name: 'Outfit', value: "'Outfit', sans-serif" },
			{ name: 'Rubik', value: "'Rubik', sans-serif" },
			{ name: 'Space Grotesk', value: "'Space Grotesk', sans-serif" },
			{ name: 'Quicksand', value: "'Quicksand', sans-serif" },
			{ name: 'Barlow', value: "'Barlow', sans-serif" },
			{ name: 'Ubuntu', value: "'Ubuntu', sans-serif" },
			{ name: 'Fira Sans', value: "'Fira Sans', sans-serif" },
			{ name: 'Kanit', value: "'Kanit', sans-serif" },
			{ name: 'PT Sans', value: "'PT Sans', sans-serif" },
			// Popular Serif
			{ name: 'Playfair Display', value: "'Playfair Display', serif" },
			{ name: 'Merriweather', value: "'Merriweather', serif" },
			{ name: 'Lora', value: "'Lora', serif" },
			{ name: 'PT Serif', value: "'PT Serif', serif" },
			{ name: 'Cinzel', value: "'Cinzel', serif" },
			{ name: 'Cormorant Garamond', value: "'Cormorant Garamond', serif" },
			{ name: 'EB Garamond', value: "'EB Garamond', serif" },
			{ name: 'Libre Baskerville', value: "'Libre Baskerville', serif" },
			{ name: 'Bitter', value: "'Bitter', serif" },
			{ name: 'Bodoni Moda', value: "'Bodoni Moda', serif" },
			// Popular Display & Handwriting
			{ name: 'Bebas Neue', value: "'Bebas Neue', cursive" },
			{ name: 'Abril Fatface', value: "'Abril Fatface', cursive" },
			{ name: 'Syne', value: "'Syne', sans-serif" },
			{ name: 'Righteous', value: "'Righteous', cursive" },
			{ name: 'Lobster', value: "'Lobster', cursive" },
			{ name: 'Dancing Script', value: "'Dancing Script', cursive" },
			{ name: 'Pacifico', value: "'Pacifico', cursive" },
			{ name: 'Caveat', value: "'Caveat', cursive" },
			{ name: 'Satisfy', value: "'Satisfy', cursive" },
			{ name: 'Great Vibes', value: "'Great Vibes', cursive" },
			// Popular Monospace
			{ name: 'JetBrains Mono', value: "'JetBrains Mono', monospace" },
			{ name: 'Fira Code', value: "'Fira Code', monospace" },
			{ name: 'Source Code Pro', value: "'Source Code Pro', monospace" },
			{ name: 'Space Mono', value: "'Space Mono', monospace" }
		],

		loadGoogleFont: function ( fontValue ) {
			if ( ! fontValue || typeof fontValue !== 'string' ) return;
			var parts = fontValue.split( ',' );
			var fontName = parts[0].replace( /['"]/g, '' ).trim();
			if ( ! fontName || fontName.toLowerCase() === 'inherit' || fontName.toLowerCase() === 'initial' ) return;
			var linkId = 'vybog-font-' + fontName.toLowerCase().replace( /[^a-z0-9]+/g, '-' );
			if ( document.getElementById( linkId ) ) return;
			var link = document.createElement( 'link' );
			link.id   = linkId;
			link.rel  = 'stylesheet';
			link.href = 'https://fonts.googleapis.com/css2?family=' + encodeURIComponent( fontName ).replace( /%20/g, '+' ) + ':wght@300;400;500;600;700;800;900&display=swap';
			document.head.appendChild( link );
		},

		applyCustomCssPreview: function ( css ) {
			var styleTag = document.getElementById( 'vybog-custom-css-preview' );
			if ( ! styleTag ) {
				styleTag = document.createElement( 'style' );
				styleTag.id = 'vybog-custom-css-preview';
				document.head.appendChild( styleTag );
			}
			styleTag.textContent = css || '';
		},

		loadConfigFonts: function () {
			var self = this;
			if ( ! this.config || ! this.config.slides ) return;
			this.config.slides.forEach( function ( slide ) {
				( slide.layers || [] ).forEach( function ( layer ) {
					if ( ( layer.type === 'text' || layer.type === 'richtext' || layer.type === 'button' || layer.type === 'counter' ) && layer.style && layer.style.fontFamily ) {
						self.loadGoogleFont( layer.style.fontFamily );
					}
					if ( layer.type === 'container' && layer.modules ) {
						layer.modules.forEach( function ( mod ) {
							if ( ( mod.type === 'text' || mod.type === 'richtext' || mod.type === 'button' || mod.type === 'counter' ) && mod.style && mod.style.fontFamily ) {
								self.loadGoogleFont( mod.style.fontFamily );
							}
						} );
					}
				} );
			} );
		},

		fontFamilyInput: function ( value, onChange ) {
			var self = this;
			var select = el( 'select', {
				class: 'vybog-select-input vybog-font-family-select'
			} );

			var currentVal = ( value || '' ).trim().toLowerCase();
			this.GOOGLE_FONTS.forEach( function ( font ) {
				var opt = el( 'option', { value: font.value }, [ font.name ] );
				if ( font.value ) {
					opt.style.fontFamily = font.value;
				}
				var fVal = ( font.value || '' ).toLowerCase();
				var fName = ( font.name || '' ).toLowerCase();
				if ( currentVal && ( fVal === currentVal || fName === currentVal || fVal.indexOf( currentVal ) !== -1 || currentVal.indexOf( fName ) !== -1 ) ) {
					opt.setAttribute( 'selected', 'selected' );
				}
				select.appendChild( opt );
			} );

			if ( value ) {
				self.loadGoogleFont( value );
			}

			select.addEventListener( 'change', function ( e ) {
				var val = e.target.value;
				if ( val ) {
					self.loadGoogleFont( val );
				}
				onChange( val );
			} );

			return select;
		},

		colorInput: function ( value, onChange, labelText ) {
			var self = this;
			var container = el( 'div', { class: 'vybog-color-input-wrap' } );
			var swatch = el( 'div', {
				class: 'vybog-color-input-swatch',
				style: 'background-color: ' + ( value || '#ffffff' ) + ';'
			} );
			var input = el( 'input', {
				type: 'text',
				class: 'vybog-color-input-field',
				value: value || '',
				placeholder: '#ffffff',
				oninput: function ( e ) {
					var val = e.target.value;
					swatch.style.backgroundColor = val;
					onChange( val );
				}
			} );
			var openPicker = function () {
				self.openColorPicker( input.value, function ( newVal ) {
					input.value = newVal;
					swatch.style.backgroundColor = newVal;
					onChange( newVal );
				}, labelText );
			};
			swatch.addEventListener( 'click', openPicker );
			container.appendChild( swatch );
			container.appendChild( input );
			return container;
		},

		textInput: function ( value, onChange, type, labelText ) {
			if ( type === 'color' ) {
				return this.colorInput( value, onChange, labelText );
			}
			return el( 'input', {
				type:    type || 'text',
				value:   value,
				oninput: function ( e ) { onChange( e.target.value ); },
			} );
		},

		textContentInput: function ( targetObj, onChange ) {
			var self = this;
			var wrap = el( 'div', { class: 'vybog-text-content-wrap' } );

			var textarea = el( 'textarea', {
				class: 'vybog-textarea-input vybog-text-content-textarea',
				rows: '3',
				placeholder: 'Enter text... (Press Enter or click Break Line below)'
			} );
			textarea.value = ( targetObj.content !== undefined && targetObj.content !== null ) ? targetObj.content : '';

			textarea.addEventListener( 'input', function ( e ) {
				onChange( e.target.value );
			} );

			var toolsRow = el( 'div', { class: 'vybog-text-tools-row' } );

			var breakBtn = el( 'button', {
				type: 'button',
				class: 'vybog-btn-break-line',
				title: 'Insert a line break (<br>) at the current cursor position'
			}, [
				svgIcon( '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M19 9l-6 6-6-6M5 19h14"/>' ),
				document.createTextNode( ' ↵ Break Line (<br>)' )
			] );

			breakBtn.addEventListener( 'click', function ( e ) {
				e.preventDefault();
				var start = ( textarea.selectionStart !== undefined ) ? textarea.selectionStart : textarea.value.length;
				var end   = ( textarea.selectionEnd !== undefined ) ? textarea.selectionEnd : textarea.value.length;
				var val   = textarea.value;
				var insert = '<br>\n';
				textarea.value = val.substring( 0, start ) + insert + val.substring( end );
				textarea.focus();
				textarea.selectionStart = textarea.selectionEnd = start + insert.length;
				onChange( textarea.value );
			} );

			var hint = el( 'span', { class: 'vybog-text-tools-hint' }, [ 'Press Enter or click to break lines' ] );

			toolsRow.appendChild( breakBtn );
			toolsRow.appendChild( hint );

			wrap.appendChild( textarea );
			wrap.appendChild( toolsRow );

			return wrap;
		},

		buildResponsiveFontSizeField: function ( wrap, layer, style ) {
			var self = this;
			var curDev = self.activeDevice || 'desktop';
			self.normalizeLayerResponsive( layer );

			var devList = [
				{ key: 'desktop',  label: 'Desktop',  icon: '🖥️' },
				{ key: 'notebook', label: 'Notebook', icon: '💻' },
				{ key: 'tablet',   label: 'Tablet',   icon: '📱' },
				{ key: 'mobile',   label: 'Mobile',   icon: '📱' }
			];

			// Header with Title + Device switcher pills
			var header = el( 'div', { class: 'vybog-responsive-field-header' } );
			header.appendChild( el( 'span', {}, [ 'Font Size (px)' ] ) );

			var pillsWrap = el( 'div', { class: 'vybog-mini-device-pills' } );
			devList.forEach( function ( d ) {
				var isCur = d.key === curDev;
				var hasOverride = d.key !== 'desktop' && !! ( layer.responsive && typeof layer.responsive === 'object' && layer.responsive[ d.key ] && layer.responsive[ d.key ].fontSize !== undefined );
				var pill = el( 'button', {
					type: 'button',
					class: 'vybog-mini-device-pill' + ( isCur ? ' is-active' : '' ) + ( hasOverride ? ' is-overridden' : '' ),
					title: d.label + ( hasOverride ? ' (' + layer.responsive[ d.key ].fontSize + 'px)' : '' )
				}, [ document.createTextNode( d.icon ) ] );

				pill.addEventListener( 'click', function ( e ) {
					e.preventDefault();
					e.stopPropagation();
					self.setActiveDevice( d.key );
				} );
				pillsWrap.appendChild( pill );
			} );
			header.appendChild( pillsWrap );

			// Input value resolution
			var desktopFs = ( layer.style && layer.style.fontSize !== undefined ) ? layer.style.fontSize : ( layer.type === 'button' ? 18 : 32 );
			var currentFsVal;
			if ( curDev === 'desktop' ) {
				currentFsVal = desktopFs;
			} else {
				currentFsVal = ( layer.responsive && typeof layer.responsive === 'object' && layer.responsive[ curDev ] && layer.responsive[ curDev ].fontSize !== undefined )
					? layer.responsive[ curDev ].fontSize
					: '';
			}

			var fsInput = el( 'input', {
				type: 'number',
				id: 'vybog-input-font-size',
				value: currentFsVal,
				placeholder: curDev === 'desktop' ? '32' : ( desktopFs + ' (Desktop)' )
			} );

			fsInput.addEventListener( 'input', function () {
				var raw = fsInput.value.trim();
				var val = parseInt( raw, 10 );
				if ( curDev === 'desktop' ) {
					layer.style.fontSize = val > 0 ? val : 16;
				} else {
					self.normalizeLayerResponsive( layer );
					if ( raw !== '' && ! isNaN( val ) && val > 0 ) {
						layer.responsive[ curDev ] = Object.assign( {}, layer.style, { hidden: false }, layer.responsive[ curDev ] || {}, { fontSize: val } );
						if ( self.config.settings && self.config.settings.responsive && self.config.settings.responsive[ curDev ] ) {
							self.config.settings.responsive[ curDev ].enabled = true;
						}
					} else if ( layer.responsive && typeof layer.responsive === 'object' && layer.responsive[ curDev ] ) {
						delete layer.responsive[ curDev ].fontSize;
					}
				}
				self.markDirty();
				self.renderCanvas();

				// Sync multi-device table input
				var syncTableIn = document.getElementById( 'vybog-multi-fs-' + curDev );
				if ( syncTableIn ) syncTableIn.value = raw;
				var syncSubmodIn = document.getElementById( 'vybog-submod-fs-' + curDev );
				if ( syncSubmodIn ) syncSubmodIn.value = raw;
			} );

			var fieldWrap = el( 'div', { class: 'vybog-field' } );
			fieldWrap.appendChild( header );
			fieldWrap.appendChild( fsInput );

			// If current device has override, show Reset to Desktop button
			if ( curDev !== 'desktop' && layer.responsive && typeof layer.responsive === 'object' && layer.responsive[ curDev ] && layer.responsive[ curDev ].fontSize !== undefined ) {
				var resetBtn = el( 'button', {
					type: 'button',
					class: 'vybog-reset-override-btn',
					title: 'Reset font size to inherit from Desktop (' + desktopFs + 'px)'
				}, [ document.createTextNode( 'Reset to Desktop (' + desktopFs + 'px)' ) ] );
				resetBtn.addEventListener( 'click', function ( e ) {
					e.preventDefault();
					delete layer.responsive[ curDev ].fontSize;
					self.markDirty();
					self.renderCanvas();
					self.renderPanel();
				} );
				fieldWrap.appendChild( resetBtn );
			}

			wrap.appendChild( fieldWrap );
		},

		buildTextFormatControls: function ( wrap, target, isSubmodule ) {
			var self = this;
			var style = isSubmodule ? ( target.style = target.style || {} ) : this.getLayerStyle( target );

			wrap.appendChild( el( 'h4', { class: 'vybog-adv-section-title' }, [ 'Text Typography & Formatting' ] ) );

			// 1. Text Alignment Toolbar
			var alignWrap = el( 'div', { class: 'vybog-field' } );
			alignWrap.appendChild( el( 'span', {}, [ 'Text Alignment' ] ) );
			var alignBar = el( 'div', { style: 'display:grid;grid-template-columns:repeat(4, 1fr);gap:4px;margin-top:4px;' } );
			var aligns = [
				{ val: 'left', label: 'Left', icon: '⬅ Left' },
				{ val: 'center', label: 'Center', icon: '⬛ Center' },
				{ val: 'right', label: 'Right', icon: '➡ Right' },
				{ val: 'justify', label: 'Justify', icon: '⬌ Justify' }
			];
			var curAlign = style.textAlign || 'left';
			aligns.forEach( function ( a ) {
				var aBtn = el( 'button', {
					type: 'button',
					class: 'vybog-topbar__btn' + ( curAlign === a.val ? ' vybog-topbar__btn--primary' : '' ),
					style: 'justify-content:center;padding:6px 2px;font-size:11px;'
				}, [ a.icon ] );
				aBtn.addEventListener( 'click', function () {
					style.textAlign = a.val;
					self.markDirty();
					self.renderCanvas();
					self.renderPanel();
				} );
				alignBar.appendChild( aBtn );
			} );
			alignWrap.appendChild( alignBar );
			wrap.appendChild( alignWrap );

			// 2. Formatting Toggles (Bold, Italic, Underline, Strikethrough)
			var formatWrap = el( 'div', { class: 'vybog-field' } );
			formatWrap.appendChild( el( 'span', {}, [ 'Text Styling Options' ] ) );
			var formatBar = el( 'div', { style: 'display:grid;grid-template-columns:repeat(4, 1fr);gap:4px;margin-top:4px;' } );

			var isBold = ( style.weight === '700' || style.weight === '800' || style.weight === '900' || style.fontWeight === 'bold' || style.fontWeight === '700' || style.fontWeight === '800' || style.fontWeight === '900' );
			var boldBtn = el( 'button', {
				type: 'button',
				class: 'vybog-topbar__btn' + ( isBold ? ' vybog-topbar__btn--primary' : '' ),
				style: 'justify-content:center;font-weight:700;padding:6px 2px;',
				title: 'Bold'
			}, [ 'B' ] );
			boldBtn.addEventListener( 'click', function () {
				style.weight = isBold ? '400' : '700';
				style.fontWeight = isBold ? 'normal' : 'bold';
				self.markDirty();
				self.renderCanvas();
				self.renderPanel();
			} );
			formatBar.appendChild( boldBtn );

			var isItalic = ( style.fontStyle === 'italic' );
			var italicBtn = el( 'button', {
				type: 'button',
				class: 'vybog-topbar__btn' + ( isItalic ? ' vybog-topbar__btn--primary' : '' ),
				style: 'justify-content:center;font-style:italic;padding:6px 2px;',
				title: 'Italic'
			}, [ 'I' ] );
			italicBtn.addEventListener( 'click', function () {
				style.fontStyle = isItalic ? 'normal' : 'italic';
				self.markDirty();
				self.renderCanvas();
				self.renderPanel();
			} );
			formatBar.appendChild( italicBtn );

			var isUnderline = ( style.textDecoration === 'underline' );
			var underlineBtn = el( 'button', {
				type: 'button',
				class: 'vybog-topbar__btn' + ( isUnderline ? ' vybog-topbar__btn--primary' : '' ),
				style: 'justify-content:center;text-decoration:underline;padding:6px 2px;',
				title: 'Underline'
			}, [ 'U' ] );
			underlineBtn.addEventListener( 'click', function () {
				style.textDecoration = isUnderline ? 'none' : 'underline';
				self.markDirty();
				self.renderCanvas();
				self.renderPanel();
			} );
			formatBar.appendChild( underlineBtn );

			var isStrike = ( style.textDecoration === 'line-through' );
			var strikeBtn = el( 'button', {
				type: 'button',
				class: 'vybog-topbar__btn' + ( isStrike ? ' vybog-topbar__btn--primary' : '' ),
				style: 'justify-content:center;text-decoration:line-through;padding:6px 2px;',
				title: 'Strikethrough'
			}, [ 'S' ] );
			strikeBtn.addEventListener( 'click', function () {
				style.textDecoration = isStrike ? 'none' : 'line-through';
				self.markDirty();
				self.renderCanvas();
				self.renderPanel();
			} );
			formatBar.appendChild( strikeBtn );

			formatWrap.appendChild( formatBar );
			wrap.appendChild( formatWrap );

			// 3. Text Transform Dropdown
			wrap.appendChild( this.field( 'Text Transform', this.selectInput( [
				[ 'none', 'Default (None)' ],
				[ 'uppercase', 'UPPERCASE' ],
				[ 'lowercase', 'lowercase' ],
				[ 'capitalize', 'Capitalize' ]
			], style.textTransform || 'none', function ( v ) {
				style.textTransform = v;
				self.markDirty();
				self.renderCanvas();
			} ) ) );

			// 4. Letter Spacing (px)
			wrap.appendChild( this.field( 'Letter Spacing (px)', this.textInput( style.letterSpacing || '', function ( v ) {
				style.letterSpacing = v;
				self.markDirty();
				self.renderCanvas();
			} ) ) );
		},

		buildShapeInspector: function ( wrap, item, isSubModule ) {
			var self = this;
			var sp = item.shapeProps = item.shapeProps || this.defaultShapeProps();
			var style = isSubModule ? ( item.style = item.style || {} ) : this.getEditableLayerStyle( item );

			// 1. Shape Preset Grid (Revolution Slider style)
			var typeCard = el( 'div', { class: 'vybog-shape-section-card' } );
			typeCard.appendChild( el( 'h4', {}, [ 'Shape Type & Presets' ] ) );

			var shapes = [
				{ id: 'rectangle',     label: 'Rectangle', svg: '<rect x="3" y="5" width="14" height="10" fill="currentColor"/>' },
				{ id: 'rounded',       label: 'Rounded',   svg: '<rect x="3" y="5" width="14" height="10" rx="5" fill="currentColor"/>' },
				{ id: 'circle',        label: 'Circle',    svg: '<circle cx="10" cy="10" r="6" fill="currentColor"/>' },
				{ id: 'line-h',        label: 'H-Line',    svg: '<rect x="2" y="9" width="16" height="2" fill="currentColor"/>' },
				{ id: 'line-v',        label: 'V-Line',    svg: '<rect x="9" y="2" width="2" height="16" fill="currentColor"/>' },
				{ id: 'triangle',      label: 'Triangle',  svg: '<polygon points="10,3 18,17 2,17" fill="currentColor"/>' },
				{ id: 'diamond',       label: 'Diamond',   svg: '<polygon points="10,2 18,10 10,18 2,10" fill="currentColor"/>' },
				{ id: 'pentagon',      label: 'Pentagon',  svg: '<polygon points="10,2 18,8 15,17 5,17 2,8" fill="currentColor"/>' },
				{ id: 'hexagon',       label: 'Hexagon',   svg: '<polygon points="10,2 17,6 17,14 10,18 3,14 3,6" fill="currentColor"/>' },
				{ id: 'star',          label: 'Star',      svg: '<polygon points="10,2 12.5,7.5 18,8 14,12 15,17.5 10,14.5 5,17.5 6,12 2,8 7.5,7.5" fill="currentColor"/>' },
				{ id: 'arrow-right',   label: 'Arrow',     svg: '<polygon points="2,7 12,7 12,3 18,10 12,17 12,13 2,13" fill="currentColor"/>' },
				{ id: 'parallelogram', label: 'Slanted',   svg: '<polygon points="5,4 18,4 15,16 2,16" fill="currentColor"/>' }
			];

			var grid = el( 'div', { class: 'vybog-shape-grid' } );
			shapes.forEach( function ( sh ) {
				var pBtn = el( 'button', {
					type: 'button',
					class: 'vybog-shape-preset-btn' + ( ( sp.shapeType || 'rectangle' ) === sh.id ? ' is-active' : '' )
				}, [
					svgIcon( sh.svg ),
					el( 'span', {}, [ sh.label ] )
				] );
				pBtn.addEventListener( 'click', function () {
					sp.shapeType = sh.id;
					if ( sh.id === 'line-h' ) {
						style.width = style.width || 300;
						style.height = 4;
						sp.bgColor = sp.bgColor || '#ffffff';
					} else if ( sh.id === 'line-v' ) {
						style.width = 4;
						style.height = style.height || 180;
						sp.bgColor = sp.bgColor || '#ffffff';
					} else if ( sh.id === 'circle' ) {
						var sz = Math.max( 60, parseInt( style.width, 10 ) || 200 );
						style.width = sz;
						style.height = sz;
					} else if ( sh.id === 'rounded' && sp.cornerTL === '0px' ) {
						sp.cornerTL = sp.cornerTR = sp.cornerBR = sp.cornerBL = '16px';
					}
					self.markDirty();
					self.renderCanvas();
					self.renderPanel();
				} );
				grid.appendChild( pBtn );
			} );
			typeCard.appendChild( grid );

			// Quick Full-Width / Full-Stage Size Presets (RevSlider style)
			if ( ! isSubModule ) {
				typeCard.appendChild( el( 'div', { style: 'font-size:10px;color:#94a3b8;margin-bottom:4px;' }, [ 'Quick Size Presets:' ] ) );
				var sizePills = el( 'div', { style: 'display:flex;flex-wrap:wrap;gap:4px;' } );
				[
					{ label: '300×200 Box', w: 300, h: 200 },
					{ label: '100% Bar',    w: '100%', h: 120 },
					{ label: '100% Line',   w: '100%', h: 4 },
					{ label: 'Full Cover Overlay', w: '100%', h: '100%', center: true }
				].forEach( function ( p ) {
					var b = el( 'button', { type: 'button', class: 'vybog-btn-small', style: 'padding:3px 7px;font-size:10px;' }, [ p.label ] );
					b.addEventListener( 'click', function () {
						style.width = p.w;
						style.height = p.h;
						if ( p.center ) { style.x = 50; style.y = 50; }
						self.markDirty();
						self.renderCanvas();
						self.renderPanel();
					} );
					sizePills.appendChild( b );
				} );
				typeCard.appendChild( sizePills );
			}
			wrap.appendChild( typeCard );

			// 2. Fill & Background (Solid, Gradient, Radial, Transparent, Image)
			var fillCard = el( 'div', { class: 'vybog-shape-section-card' } );
			fillCard.appendChild( el( 'h4', {}, [ 'Fill & Background' ] ) );

			fillCard.appendChild( this.field( 'Fill Type', this.selectInput( [
				[ 'solid',    'Solid Color' ],
				[ 'gradient', 'Linear Gradient' ],
				[ 'radial',   'Radial Gradient' ],
				[ 'none',     'Transparent (Outline Only)' ]
			], sp.fillType || 'solid', function ( v ) {
				sp.fillType = v;
				self.markDirty();
				self.renderCanvas();
				self.renderPanel();
			} ) ) );

			if ( ( sp.fillType || 'solid' ) === 'solid' ) {
				fillCard.appendChild( this.field( 'Shape Color', this.textInput( sp.bgColor || 'rgba(255, 255, 255, 0.2)', function ( v ) {
					sp.bgColor = v || 'transparent';
					style.bgColor = sp.bgColor;
					self.markDirty();
					self.renderCanvas();
				}, 'color', 'Shape Color' ) ) );
			} else if ( sp.fillType === 'gradient' || sp.fillType === 'radial' ) {
				if ( sp.fillType === 'gradient' ) {
					fillCard.appendChild( this.field( 'Gradient Direction', this.selectInput( [
						[ 'to right',  'Left → Right' ],
						[ 'to left',   'Right → Left' ],
						[ 'to bottom', 'Top → Bottom' ],
						[ 'to top',    'Bottom → Top' ],
						[ '135deg',    'Diagonal (135°)' ],
						[ '45deg',     'Diagonal (45°)' ],
						[ '225deg',    'Diagonal (225°)' ],
						[ '315deg',    'Diagonal (315°)' ]
					], sp.gradientDirection || '135deg', function ( v ) {
						sp.gradientDirection = v;
						self.markDirty();
						self.renderCanvas();
					} ) ) );
				}
				var gRow = el( 'div', { style: 'display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:6px;' } );
				gRow.appendChild( this.field( 'Start Color', this.textInput( sp.gradientStart || '#2563eb', function ( v ) {
					sp.gradientStart = v; self.markDirty(); self.renderCanvas();
				}, 'color', 'Start Color' ) ) );
				gRow.appendChild( this.field( 'End Color', this.textInput( sp.gradientEnd || '#7c3aed', function ( v ) {
					sp.gradientEnd = v; self.markDirty(); self.renderCanvas();
				}, 'color', 'End Color' ) ) );
				fillCard.appendChild( gRow );
			}

			// Background Image inside Shape
			var imgCtrl = el( 'div', { style: 'display:flex;gap:4px;align-items:center;' } );
			var imgIn = this.textInput( sp.shapeImage || '', function ( v ) {
				sp.shapeImage = v; self.markDirty(); self.renderCanvas();
			}, 'url' );
			imgIn.placeholder = 'Optional texture image URL';
			var pickImgBtn = el( 'button', { type: 'button', class: 'vybog-btn-small', style: 'flex-shrink:0;' }, [ 'Choose' ] );
			pickImgBtn.addEventListener( 'click', function () {
				self.openMediaPicker( function ( url ) {
					sp.shapeImage = url; imgIn.value = url; self.markDirty(); self.renderCanvas();
				} );
			} );
			imgCtrl.appendChild( imgIn );
			imgCtrl.appendChild( pickImgBtn );
			fillCard.appendChild( this.field( 'Background Image (Optional)', imgCtrl ) );

			fillCard.appendChild( this.field( 'Shape Opacity (%)', this.textInput(
				sp.opacity !== undefined ? sp.opacity : 100,
				function ( v ) {
					var val = parseInt( v, 10 );
					sp.opacity = isNaN( val ) ? 100 : Math.min( 100, Math.max( 0, val ) );
					self.markDirty();
					self.renderCanvas();
				},
				'number'
			) ) );
			wrap.appendChild( fillCard );

			// 3. Borders & 4-Corner Radius
			var borderCard = el( 'div', { class: 'vybog-shape-section-card' } );
			borderCard.appendChild( el( 'h4', {}, [ 'Borders & Corner Radius' ] ) );

			var bRow = el( 'div', { style: 'display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:6px;' } );
			bRow.appendChild( this.field( 'Border Style', this.selectInput( [
				[ 'none', 'None' ], [ 'solid', 'Solid' ], [ 'dashed', 'Dashed' ], [ 'dotted', 'Dotted' ], [ 'double', 'Double' ]
			], sp.borderStyle || 'none', function ( v ) {
				sp.borderStyle = v;
				if ( v !== 'none' && ! parseInt( sp.borderWidth, 10 ) ) sp.borderWidth = 2;
				self.markDirty(); self.renderCanvas(); self.renderPanel();
			} ) ) );
			bRow.appendChild( this.field( 'Border Width (px)', this.textInput( sp.borderWidth || 0, function ( v ) {
				sp.borderWidth = Math.min( 50, Math.max( 0, parseInt( v, 10 ) || 0 ) );
				self.markDirty(); self.renderCanvas();
			}, 'number' ) ) );
			borderCard.appendChild( bRow );

			if ( ( sp.borderStyle || 'none' ) !== 'none' ) {
				borderCard.appendChild( this.field( 'Border Color', this.textInput( sp.borderColor || '#ffffff', function ( v ) {
					sp.borderColor = v; self.markDirty(); self.renderCanvas();
				}, 'color', 'Border Color' ) ) );
			}

			var cornerField = this.fourDimField( 'Corner Radius (TL / TR / BR / BL)', {
				top: sp.cornerTL || '0px', right: sp.cornerTR || '0px',
				bottom: sp.cornerBR || '0px', left: sp.cornerBL || '0px'
			}, function ( side, val ) {
				var map = { top: 'cornerTL', right: 'cornerTR', bottom: 'cornerBR', left: 'cornerBL' };
				sp[ map[ side ] ] = val || '0px';
				self.markDirty(); self.renderCanvas();
			} );
			borderCard.appendChild( cornerField );

			var radPresets = el( 'div', { style: 'display:flex;gap:4px;margin-top:4px;flex-wrap:wrap;' } );
			[ [ 'Sharp', '0px' ], [ '12px', '12px' ], [ '24px', '24px' ], [ 'Pill', '9999px' ], [ '50%', '50%' ] ].forEach( function ( pair ) {
				var rBtn = el( 'button', { type: 'button', class: 'vybog-btn-small', style: 'padding:2px 7px;font-size:10px;' }, [ pair[ 0 ] ] );
				rBtn.addEventListener( 'click', function () {
					sp.cornerTL = sp.cornerTR = sp.cornerBR = sp.cornerBL = pair[ 1 ];
					self.markDirty(); self.renderCanvas(); self.renderPanel();
				} );
				radPresets.appendChild( rBtn );
			} );
			borderCard.appendChild( radPresets );
			wrap.appendChild( borderCard );

			// 4. Effects, Blend Mode & Transform
			var fxCard = el( 'div', { class: 'vybog-shape-section-card' } );
			fxCard.appendChild( el( 'h4', {}, [ 'Effects, Blend & Transform' ] ) );

			fxCard.appendChild( this.field( 'Box Shadow CSS', this.textInput( sp.boxShadow || '', function ( v ) {
				sp.boxShadow = v.trim(); self.markDirty(); self.renderCanvas();
			} ) ) );

			var shPills = el( 'div', { style: 'display:flex;gap:4px;margin:-4px 0 8px;flex-wrap:wrap;' } );
			[
				{ label: 'None',   val: '' },
				{ label: 'Soft',   val: '0 4px 16px rgba(0,0,0,0.25)' },
				{ label: 'Medium', val: '0 10px 30px rgba(0,0,0,0.4)' },
				{ label: 'Glow',   val: '0 0 28px rgba(59,130,246,0.55)' }
			].forEach( function ( s ) {
				var sb = el( 'button', { type: 'button', class: 'vybog-btn-small', style: 'padding:2px 7px;font-size:10px;' }, [ s.label ] );
				sb.addEventListener( 'click', function () {
					sp.boxShadow = s.val; self.markDirty(); self.renderCanvas(); self.renderPanel();
				} );
				shPills.appendChild( sb );
			} );
			fxCard.appendChild( shPills );

			var fxRow = el( 'div', { style: 'display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:6px;' } );
			fxRow.appendChild( this.field( 'Backdrop Blur (px)', this.textInput( sp.backdropBlur || 0, function ( v ) {
				sp.backdropBlur = Math.min( 50, Math.max( 0, parseInt( v, 10 ) || 0 ) );
				self.markDirty(); self.renderCanvas();
			}, 'number' ) ) );
			fxRow.appendChild( this.field( 'Blend Mode', this.selectInput( [
				[ 'normal', 'Normal' ], [ 'multiply', 'Multiply' ], [ 'screen', 'Screen' ],
				[ 'overlay', 'Overlay' ], [ 'darken', 'Darken' ], [ 'lighten', 'Lighten' ],
				[ 'soft-light', 'Soft Light' ], [ 'color-dodge', 'Color Dodge' ], [ 'difference', 'Difference' ]
			], sp.blendMode || 'normal', function ( v ) {
				sp.blendMode = v; self.markDirty(); self.renderCanvas();
			} ) ) );
			fxCard.appendChild( fxRow );

			var trRow = el( 'div', { style: 'display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;' } );
			trRow.appendChild( this.field( 'Rotate (°)', this.textInput( sp.rotate || 0, function ( v ) {
				sp.rotate = parseFloat( v ) || 0; self.markDirty(); self.renderCanvas();
			}, 'number' ) ) );
			trRow.appendChild( this.field( 'Skew X (°)', this.textInput( sp.skewX || 0, function ( v ) {
				sp.skewX = parseFloat( v ) || 0; self.markDirty(); self.renderCanvas();
			}, 'number' ) ) );
			trRow.appendChild( this.field( 'Skew Y (°)', this.textInput( sp.skewY || 0, function ( v ) {
				sp.skewY = parseFloat( v ) || 0; self.markDirty(); self.renderCanvas();
			}, 'number' ) ) );
			fxCard.appendChild( trRow );
			wrap.appendChild( fxCard );

			// 5. Hover Style & Action Link
			var hvCard = el( 'div', { class: 'vybog-shape-section-card' } );
			hvCard.appendChild( el( 'h4', {}, [ 'Hover State & Click Action' ] ) );

			var hvChk = el( 'input', { type: 'checkbox' } );
			hvChk.checked = ! ! sp.hoverEnabled;
			var hvBody = el( 'div', { style: 'display:' + ( sp.hoverEnabled ? 'block' : 'none' ) + ';margin-top:8px;' } );
			hvChk.addEventListener( 'change', function ( e ) {
				sp.hoverEnabled = e.target.checked;
				hvBody.style.display = e.target.checked ? 'block' : 'none';
				self.markDirty(); self.renderCanvas();
			} );
			hvCard.appendChild( el( 'label', { class: 'vybog-checkbox-field' }, [ hvChk, ' Enable Shape Hover Animation' ] ) );

			hvBody.appendChild( this.field( 'Hover Fill Color', this.textInput( sp.hoverBgColor || '#3b82f6', function ( v ) {
				sp.hoverBgColor = v; self.markDirty(); self.renderCanvas();
			}, 'color', 'Hover Fill' ) ) );
			hvBody.appendChild( this.field( 'Hover Border Color', this.textInput( sp.hoverBorderColor || '#ffffff', function ( v ) {
				sp.hoverBorderColor = v; self.markDirty(); self.renderCanvas();
			}, 'color', 'Hover Border' ) ) );
			var hvRow = el( 'div', { style: 'display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;' } );
			hvRow.appendChild( this.field( 'Scale', this.textInput( sp.hoverScale || 1.0, function ( v ) {
				sp.hoverScale = parseFloat( v ) || 1.0; self.markDirty(); self.renderCanvas();
			}, 'number' ) ) );
			hvRow.appendChild( this.field( 'Opacity %', this.textInput( sp.hoverOpacity !== undefined ? sp.hoverOpacity : 100, function ( v ) {
				sp.hoverOpacity = Math.min( 100, Math.max( 0, parseInt( v, 10 ) || 0 ) ); self.markDirty(); self.renderCanvas();
			}, 'number' ) ) );
			hvRow.appendChild( this.field( 'Speed ms', this.textInput( sp.hoverDuration !== undefined ? sp.hoverDuration : 300, function ( v ) {
				sp.hoverDuration = parseInt( v, 10 ) || 300; self.markDirty(); self.renderCanvas();
			}, 'number' ) ) );
			hvBody.appendChild( hvRow );
			hvCard.appendChild( hvBody );

			hvCard.appendChild( this.field( 'Click Link URL (#next-slide or URL)', this.textInput( item.href || '', function ( v ) {
				item.href = v; self.markDirty();
			}, 'url' ) ) );
			hvCard.appendChild( this.field( 'Link Target', this.selectInput(
				[ [ '_self', 'Same tab (_self)' ], [ '_blank', 'New tab (_blank)' ] ],
				item.linkTarget || '_self',
				function ( v ) { item.linkTarget = v; self.markDirty(); }
			) ) );
			wrap.appendChild( hvCard );
		},

		buildCounterInspector: function ( wrap, item, isSubModule ) {
			var self = this;
			var cp = item.counterProps = item.counterProps || this.defaultCounterProps();
			var style = isSubModule ? ( item.style = item.style || {} ) : this.getEditableLayerStyle( item );

			// 1. Counter Values & Animation
			var valCard = el( 'div', { class: 'vybog-shape-section-card' } );
			valCard.appendChild( el( 'h4', {}, [ 'Counter Values & Animation' ] ) );

			var numRow = el( 'div', { class: 'vybog-counter-row-2col' } );
			numRow.appendChild( this.field( 'Start Number', this.textInput( cp.startValue !== undefined ? cp.startValue : 0, function ( v ) {
				var n = parseFloat( v );
				cp.startValue = isNaN( n ) ? 0 : n;
				self.markDirty();
				self.renderCanvas();
			}, 'number' ) ) );
			numRow.appendChild( this.field( 'End Number', this.textInput( cp.endValue !== undefined ? cp.endValue : 1000, function ( v ) {
				var n = parseFloat( v );
				cp.endValue = isNaN( n ) ? 0 : n;
				self.markDirty();
				self.renderCanvas();
			}, 'number' ) ) );
			valCard.appendChild( numRow );

			var fixRow = el( 'div', { class: 'vybog-counter-row-2col' } );
			fixRow.appendChild( this.field( 'Prefix (e.g. $)', this.textInput( cp.prefix || '', function ( v ) {
				cp.prefix = v;
				self.markDirty();
				self.renderCanvas();
			} ) ) );
			fixRow.appendChild( this.field( 'Suffix (e.g. +, %)', this.textInput( cp.suffix !== undefined ? cp.suffix : '+', function ( v ) {
				cp.suffix = v;
				self.markDirty();
				self.renderCanvas();
			} ) ) );
			valCard.appendChild( fixRow );

			var animRow = el( 'div', { class: 'vybog-counter-row-2col' } );
			animRow.appendChild( this.field( 'Duration (ms)', this.textInput( cp.duration || 2000, function ( v ) {
				cp.duration = Math.min( 20000, Math.max( 100, parseInt( v, 10 ) || 2000 ) );
				self.markDirty();
			}, 'number' ) ) );
			animRow.appendChild( this.field( 'Decimals (0-4)', this.textInput( cp.decimals || 0, function ( v ) {
				cp.decimals = Math.min( 4, Math.max( 0, parseInt( v, 10 ) || 0 ) );
				self.markDirty();
				self.renderCanvas();
			}, 'number' ) ) );
			valCard.appendChild( animRow );

			valCard.appendChild( this.field( 'Thousand Separator', this.selectInput(
				[
					[ ',', 'Comma (1,000)' ],
					[ '.', 'Dot (1.000)' ],
					[ ' ', 'Space (1 000)' ],
					[ '',  'None (1000)' ],
				],
				cp.separator !== undefined ? cp.separator : ',',
				function ( v ) {
					cp.separator = v;
					self.markDirty();
					self.renderCanvas();
				}
			) ) );

			valCard.appendChild( this.field( 'Count Easing', this.selectInput(
				[
					[ 'easeOut',   'Ease Out (Smooth Slowdown)' ],
					[ 'linear',    'Linear (Constant Speed)' ],
					[ 'easeInOut', 'Ease In-Out' ],
				],
				cp.easing || 'easeOut',
				function ( v ) {
					cp.easing = v;
					self.markDirty();
				}
			) ) );

			var previewBtn = el( 'button', {
				type: 'button',
				class: 'vybog-topbar__btn vybog-topbar__btn--primary',
				style: 'width:100%;justify-content:center;margin-top:4px;'
			}, [ '▶ Preview Count Animation' ] );
			previewBtn.addEventListener( 'click', function () {
				var targetEl = document.querySelector( '.vybog-canvas-layer[data-layer-id="' + item.id + '"] .vybog-counter-number' );
				if ( ! targetEl && isSubModule && self.selection ) {
					var cNode = document.querySelector( '.vybog-canvas-layer[data-layer-id="' + self.selection.id + '"]' );
					if ( cNode ) {
						var subs = cNode.querySelectorAll( '.vybog-container-submodule' );
						if ( subs[ self.selection.subModuleIndex ] ) {
							targetEl = subs[ self.selection.subModuleIndex ].querySelector( '.vybog-counter-number' );
						}
					}
				}
				if ( targetEl ) {
					self.animateCounterEl( targetEl, cp );
				}
			} );
			valCard.appendChild( previewBtn );
			wrap.appendChild( valCard );

			// 2. Number Typography
			var typoCard = el( 'div', { class: 'vybog-shape-section-card' } );
			typoCard.appendChild( el( 'h4', {}, [ 'Number Typography' ] ) );

			typoCard.appendChild( this.field( 'Font Family (Google Fonts)', this.fontFamilyInput( style.fontFamily || '', function ( v ) {
				style.fontFamily = v;
				if ( v ) self.loadGoogleFont( v );
				self.markDirty();
				self.renderCanvas();
			} ) ) );

			this.buildResponsiveFontSizeField( typoCard, item, style );

			typoCard.appendChild( this.field( 'Font Weight', this.selectInput(
				[ [ '400', 'Regular' ], [ '600', 'Semibold' ], [ '700', 'Bold' ] ],
				style.weight || '700',
				function ( v ) {
					style.weight = v;
					self.markDirty();
					self.renderCanvas();
				}
			) ) );

			typoCard.appendChild( this.field( 'Number Color', this.textInput( style.color || '#ffffff', function ( v ) {
				style.color = v;
				self.markDirty();
				self.renderCanvas();
			}, 'color', 'Number Color' ) ) );

			typoCard.appendChild( this.field( 'Background Color', this.textInput( style.bgColor || '', function ( v ) {
				style.bgColor = v;
				self.markDirty();
				self.renderCanvas();
			}, 'color', 'Background Color' ) ) );

			typoCard.appendChild( this.field( 'Alignment', this.selectInput(
				[ [ 'left', 'Left' ], [ 'center', 'Center' ], [ 'right', 'Right' ] ],
				style.textAlign || 'center',
				function ( v ) {
					style.textAlign = v;
					self.markDirty();
					self.renderCanvas();
				}
			) ) );

			typoCard.appendChild( this.field( 'Letter Spacing (px)', this.textInput( style.letterSpacing || '', function ( v ) {
				style.letterSpacing = v;
				self.markDirty();
				self.renderCanvas();
			} ) ) );
			wrap.appendChild( typoCard );

			// 3. Title / Label
			var titleCard = el( 'div', { class: 'vybog-shape-section-card' } );
			titleCard.appendChild( el( 'h4', {}, [ 'Counter Title / Label' ] ) );

			titleCard.appendChild( this.field( 'Label Text', this.textInput( cp.title || '', function ( v ) {
				cp.title = v;
				self.markDirty();
				self.renderCanvas();
			} ) ) );

			titleCard.appendChild( this.field( 'Label Position', this.selectInput(
				[ [ 'bottom', 'Below Number' ], [ 'top', 'Above Number' ] ],
				cp.titlePosition || 'bottom',
				function ( v ) {
					cp.titlePosition = v;
					self.markDirty();
					self.renderCanvas();
				}
			) ) );

			var tRow = el( 'div', { class: 'vybog-counter-row-2col' } );
			tRow.appendChild( this.field( 'Label Size (px)', this.textInput( cp.titleSize || 16, function ( v ) {
				cp.titleSize = Math.min( 120, Math.max( 8, parseInt( v, 10 ) || 16 ) );
				self.markDirty();
				self.renderCanvas();
			}, 'number' ) ) );
			tRow.appendChild( this.field( 'Gap (px)', this.textInput( cp.gap !== undefined ? cp.gap : 6, function ( v ) {
				cp.gap = Math.min( 100, Math.max( 0, parseInt( v, 10 ) || 0 ) );
				self.markDirty();
				self.renderCanvas();
			}, 'number' ) ) );
			titleCard.appendChild( tRow );

			titleCard.appendChild( this.field( 'Label Color', this.textInput( cp.titleColor || '#cbd5e1', function ( v ) {
				cp.titleColor = v;
				self.markDirty();
				self.renderCanvas();
			}, 'color', 'Label Color' ) ) );
			wrap.appendChild( titleCard );
		},

		buildButtonDesignSettings: function ( wrap, target, isSubmodule ) {
			var self = this;
			var style = isSubmodule ? ( target.style = target.style || {} ) : this.getLayerStyle( target );
			target.advanced = target.advanced || {};

			// Custom Class Name option
			var clsInput = this.textInput( target.advanced.cssClasses || '', function ( v ) {
				target.advanced.cssClasses = v.replace( /^\./, '' ).trim();
				self.markDirty();
				self.renderCanvas();
			} );
			clsInput.placeholder = 'e.g. my-custom-btn';
			wrap.appendChild( this.field( 'Custom CSS Class Name', clsInput ) );

			// Button Typography
			wrap.appendChild( el( 'h4', { class: 'vybog-adv-section-title' }, [ 'Button Typography' ] ) );
			wrap.appendChild( this.field( 'Font Family (Google Fonts)', this.fontFamilyInput( style.fontFamily || '', function ( v ) {
				style.fontFamily = v;
				if ( v ) self.loadGoogleFont( v );
				self.markDirty();
				self.renderCanvas();
			} ) ) );

			// Button Background: Solid or Linear Gradient
			wrap.appendChild( el( 'h4', { class: 'vybog-adv-section-title' }, [ 'Button Background & Gradients' ] ) );

			var curBgType = style.bgType || ( style.gradientEnable ? 'gradient' : 'solid' );
			wrap.appendChild( this.field( 'Background Type', this.selectInput( [
				[ 'solid', 'Solid Color' ],
				[ 'gradient', 'Linear Gradient' ]
			], curBgType, function ( v ) {
				style.bgType = v;
				style.gradientEnable = ( v === 'gradient' );
				self.markDirty();
				self.renderCanvas();
				self.renderPanel();
			} ) ) );

			if ( curBgType === 'gradient' ) {
				wrap.appendChild( this.field( 'Gradient Direction', this.selectInput( [
					[ 'to right', 'Left to Right (→)' ],
					[ 'to left', 'Right to Left (←)' ],
					[ 'to bottom', 'Top to Bottom (↓)' ],
					[ 'to top', 'Bottom to Top (↑)' ],
					[ '135deg', 'Diagonal (135°)' ],
					[ '45deg', 'Diagonal (45°)' ]
				], style.gradientDirection || 'to right', function ( v ) {
					style.gradientDirection = v;
					self.markDirty();
					self.renderCanvas();
				} ) ) );

				wrap.appendChild( this.field( 'Gradient Start Color', this.textInput( style.gradientStart || style.bgColor || '#2563eb', function ( v ) {
					style.gradientStart = v;
					self.markDirty();
					self.renderCanvas();
				}, 'color', 'Gradient Start' ) ) );

				wrap.appendChild( this.field( 'Gradient End Color', this.textInput( style.gradientEnd || '#9333ea', function ( v ) {
					style.gradientEnd = v;
					self.markDirty();
					self.renderCanvas();
				}, 'color', 'Gradient End' ) ) );
			} else {
				wrap.appendChild( this.field( 'Button Color', this.textInput( style.bgColor || '#2563eb', function ( v ) {
					style.bgColor = v;
					self.markDirty();
					self.renderCanvas();
				}, 'color', 'Button Color' ) ) );
			}

			// Text Color
			wrap.appendChild( this.field( 'Text Color', this.textInput( style.color || '#ffffff', function ( v ) {
				style.color = v;
				self.markDirty();
				self.renderCanvas();
			}, 'color', 'Text Color' ) ) );

			// Border & Radius
			wrap.appendChild( el( 'h4', { class: 'vybog-adv-section-title' }, [ 'Border & Border Radius' ] ) );

			wrap.appendChild( this.field( 'Border Radius (px)', this.textInput(
				( style.borderRadius !== undefined && style.borderRadius !== null && style.borderRadius !== '' ) ? style.borderRadius : 4,
				function ( v ) {
					style.borderRadius = v;
					self.markDirty();
					self.renderCanvas();
				},
				'number'
			) ) );

			wrap.appendChild( this.field( 'Border Style', this.selectInput( [
				[ 'none', 'None' ],
				[ 'solid', 'Solid' ],
				[ 'dashed', 'Dashed' ],
				[ 'dotted', 'Dotted' ],
				[ 'double', 'Double' ]
			], style.borderStyle || 'none', function ( v ) {
				style.borderStyle = v;
				self.markDirty();
				self.renderCanvas();
				self.renderPanel();
			} ) ) );

			if ( ( style.borderStyle || 'none' ) !== 'none' ) {
				wrap.appendChild( this.field( 'Border Width (px)', this.textInput(
					( style.borderWidth !== undefined && style.borderWidth !== null && style.borderWidth !== '' ) ? style.borderWidth : 1,
					function ( v ) {
						style.borderWidth = v;
						self.markDirty();
						self.renderCanvas();
					},
					'number'
				) ) );

				wrap.appendChild( this.field( 'Border Color', this.textInput( style.borderColor || '#ffffff', function ( v ) {
					style.borderColor = v;
					self.markDirty();
					self.renderCanvas();
				}, 'color', 'Border Color' ) ) );
			}

			// Hover Options
			wrap.appendChild( el( 'h4', { class: 'vybog-adv-section-title' }, [ 'Hover Options' ] ) );

			var curHoverBgType = style.hoverBgType || ( style.hoverGradientEnable ? 'gradient' : ( style.hoverBgColor ? 'solid' : 'none' ) );
			wrap.appendChild( this.field( 'Hover Background', this.selectInput( [
				[ 'none', 'Same as Normal' ],
				[ 'solid', 'Solid Color' ],
				[ 'gradient', 'Linear Gradient' ]
			], curHoverBgType, function ( v ) {
				style.hoverBgType = v;
				style.hoverGradientEnable = ( v === 'gradient' );
				self.markDirty();
				self.renderCanvas();
				self.renderPanel();
			} ) ) );

			if ( curHoverBgType === 'solid' ) {
				wrap.appendChild( this.field( 'Hover Background Color', this.textInput( style.hoverBgColor || '#1d4ed8', function ( v ) {
					style.hoverBgColor = v;
					self.markDirty();
					self.renderCanvas();
				}, 'color', 'Hover Background' ) ) );
			} else if ( curHoverBgType === 'gradient' ) {
				wrap.appendChild( this.field( 'Hover Gradient Direction', this.selectInput( [
					[ 'to right', 'Left to Right (→)' ],
					[ 'to left', 'Right to Left (←)' ],
					[ 'to bottom', 'Top to Bottom (↓)' ],
					[ 'to top', 'Bottom to Top (↑)' ],
					[ '135deg', 'Diagonal (135°)' ],
					[ '45deg', 'Diagonal (45°)' ]
				], style.hoverGradientDirection || 'to right', function ( v ) {
					style.hoverGradientDirection = v;
					self.markDirty();
					self.renderCanvas();
				} ) ) );

				wrap.appendChild( this.field( 'Hover Gradient Start', this.textInput( style.hoverGradientStart || '#1d4ed8', function ( v ) {
					style.hoverGradientStart = v;
					self.markDirty();
					self.renderCanvas();
				}, 'color', 'Hover Start' ) ) );

				wrap.appendChild( this.field( 'Hover Gradient End', this.textInput( style.hoverGradientEnd || '#7e22ce', function ( v ) {
					style.hoverGradientEnd = v;
					self.markDirty();
					self.renderCanvas();
				}, 'color', 'Hover End' ) ) );
			}

			wrap.appendChild( this.field( 'Hover Text Color', this.textInput( style.hoverColor || style.color || '#ffffff', function ( v ) {
				style.hoverColor = v;
				self.markDirty();
				self.renderCanvas();
			}, 'color', 'Hover Text Color' ) ) );

			wrap.appendChild( this.field( 'Hover Border Color', this.textInput( style.hoverBorderColor || style.borderColor || '#ffffff', function ( v ) {
				style.hoverBorderColor = v;
				self.markDirty();
				self.renderCanvas();
			}, 'color', 'Hover Border Color' ) ) );
		},

		/* WP TinyMCE rich-text editor (Elementor-style) */
		richTextInput: function ( value, onChange, defaultColor ) {
			value = App.normalizeContent( value );
			var container = el( 'div', { class: 'vybog-richtext-input-wp' } );
			var editorId  = 'vybog_editor_' + Math.random().toString( 36 ).slice( 2, 9 );
			var textarea  = el( 'textarea', { id: editorId, class: 'vybog-richtext-wp-textarea' } );
			textarea.value = value || '';
			container.appendChild( textarea );

			setTimeout( function () {
				if ( window.wp && window.wp.editor ) {
					try { wp.editor.remove( editorId ); } catch ( e ) {}
					var isReady = false;
					var lastSyncedContent = value || '';
					setTimeout( function () { isReady = true; }, 400 );
					var defaultTiny = ( window.wp.editor.getDefaultSettings && window.wp.editor.getDefaultSettings().tinymce ) ? window.wp.editor.getDefaultSettings().tinymce : {};
					var basePlugins = String( defaultTiny.plugins || 'charmap,colorpicker,hr,lists,paste,tabfocus,textcolor,wordpress' )
						.split( /[\s,]+/ )
						.filter( function ( p ) { return p && p !== 'wplink' && p !== 'wpdialogs'; } )
						.join( ',' );
					wp.editor.initialize( editorId, {
						tinymce: {
							wpautop:       false,
							height:        220,
							plugins:       basePlugins,
							relative_urls: false,
							remove_script_host: false,
							convert_urls:  false,
							toolbar1:      'formatselect,bold,italic,underline,strikethrough,bullist,numlist,blockquote,alignleft,aligncenter,alignright,alignjustify,forecolor,backcolor,link,unlink,undo,redo',
							block_formats: 'Paragraph=p; Heading 1=h1; Heading 2=h2; Heading 3=h3; Heading 4=h4; Heading 5=h5; Heading 6=h6;',
							content_style: 'body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; font-size: 14px; line-height: 1.5; color: #1e293b; padding: 12px; background: #ffffff; } h1 { font-size: 22px; margin: 0 0 8px; font-weight: 700; color: #0f172a; } h2 { font-size: 18px; margin: 0 0 8px; font-weight: 700; color: #0f172a; } h3 { font-size: 16px; margin: 0 0 6px; font-weight: 600; color: #0f172a; } h4 { font-size: 14px; margin: 0 0 6px; font-weight: 600; color: #0f172a; } h5 { font-size: 13px; margin: 0 0 4px; font-weight: 600; color: #0f172a; } h6 { font-size: 12px; margin: 0 0 4px; font-weight: 600; color: #0f172a; } div, p { margin: 0 0 8px; font-size: 13px; line-height: 1.5; color: #334155; } strong { font-weight: 600; color: #0f172a; } a { color: #2563eb; text-decoration: underline; }',
							setup: function ( tinyEd ) {
								function syncNow() {
									var content = tinyEd.getContent();
									if ( content !== lastSyncedContent ) {
										lastSyncedContent = content;
										onChange( content );
									}
								}

								function openLinkModal() {
									var existingModal = document.getElementById( 'vybog-richtext-link-modal' );
									if ( existingModal ) existingModal.remove();

									var sel = tinyEd.selection;
									var dom = tinyEd.dom;
									var anchorEl = sel ? dom.getParent( sel.getNode(), 'a' ) : null;
									var bookmark = null;
									try { bookmark = sel ? sel.getBookmark( 2, true ) : null; } catch ( err ) {}

									var curHref = anchorEl ? ( dom.getAttrib( anchorEl, 'href' ) || '' ) : '';
									var curText = anchorEl
										? ( anchorEl.textContent || anchorEl.innerText || '' )
										: ( sel ? sel.getContent( { format: 'text' } ) : '' );
									var curTarget = anchorEl ? ( dom.getAttrib( anchorEl, 'target' ) === '_blank' ) : false;

									var backdrop = el( 'div', { id: 'vybog-richtext-link-modal', class: 'vybog-link-modal-backdrop' } );
									var box = el( 'div', { class: 'vybog-link-modal-box', onclick: function ( e ) { e.stopPropagation(); } } );
									box.appendChild( el( 'h4', { class: 'vybog-link-modal-title' }, [ anchorEl ? 'Edit Hyperlink' : 'Insert Hyperlink' ] ) );

									var urlInput = el( 'input', { type: 'url', class: 'vybog-input', placeholder: 'https://example.com', value: curHref } );
									var textInputEl = el( 'input', { type: 'text', class: 'vybog-input', placeholder: 'Link text', value: curText } );
									var blankChk = el( 'input', { type: 'checkbox' } );
									blankChk.checked = curTarget;

									box.appendChild( el( 'label', { class: 'vybog-link-modal-field' }, [
										el( 'span', {}, [ 'URL' ] ),
										urlInput
									] ) );
									box.appendChild( el( 'label', { class: 'vybog-link-modal-field' }, [
										el( 'span', {}, [ 'Link Text' ] ),
										textInputEl
									] ) );
									box.appendChild( el( 'label', { class: 'vybog-checkbox-field', style: 'margin:8px 0 14px;' }, [
										blankChk,
										' Open link in new tab (_blank)'
									] ) );

									var btnRow = el( 'div', { class: 'vybog-link-modal-actions' } );
									var cancelBtn = el( 'button', { type: 'button', class: 'vybog-btn-small' }, [ 'Cancel' ] );
									cancelBtn.addEventListener( 'click', function () {
										backdrop.remove();
										try {
											tinyEd.focus();
											if ( bookmark && sel ) sel.moveToBookmark( bookmark );
										} catch ( err ) {}
									} );

									var applyBtn = el( 'button', { type: 'button', class: 'vybog-topbar__btn vybog-topbar__btn--primary', style: 'padding:6px 14px;' }, [ 'Apply Link' ] );
									function submitLink() {
										var rawUrl = ( urlInput.value || '' ).trim();
										if ( ! rawUrl ) {
											urlInput.focus();
											return;
										}
										if ( ! /^(https?:|mailto:|tel:|\/|#)/i.test( rawUrl ) ) {
											rawUrl = 'https://' + rawUrl;
										}
										var linkLabel = ( textInputEl.value || '' ).trim();
										var attrs = {
											href: rawUrl,
											target: blankChk.checked ? '_blank' : null,
											rel: blankChk.checked ? 'noopener noreferrer' : null
										};

										backdrop.remove();
										tinyEd.focus();
										if ( bookmark && sel ) {
											try { sel.moveToBookmark( bookmark ); } catch ( err ) {}
										}

										tinyEd.undoManager.transact( function () {
											var activeAnchor = dom.getParent( sel.getNode(), 'a' ) || anchorEl;
											if ( activeAnchor && tinyEd.getBody().contains( activeAnchor ) ) {
												dom.setAttribs( activeAnchor, attrs );
												if ( linkLabel && linkLabel !== curText ) {
													activeAnchor.textContent = linkLabel;
												}
											} else if ( ! sel.isCollapsed() && ( ! linkLabel || linkLabel === curText ) ) {
												var selHtml = sel.getContent( { format: 'html' } );
												var wrappedHtml = '<a href="' + dom.encode( rawUrl ) + '"' +
													( blankChk.checked ? ' target="_blank" rel="noopener noreferrer"' : '' ) +
													'>' + ( selHtml || dom.encode( linkLabel || rawUrl ) ) + '</a>';
												tinyEd.insertContent( wrappedHtml );
											} else {
												var escText = dom.encode( linkLabel || rawUrl );
												var html = '<a href="' + dom.encode( rawUrl ) + '"' +
													( blankChk.checked ? ' target="_blank" rel="noopener noreferrer"' : '' ) +
													'>' + escText + '</a>';
												tinyEd.insertContent( html );
											}
										} );

										tinyEd.nodeChanged();
										tinyEd.fire( 'change' );
										syncNow();
									}

									applyBtn.addEventListener( 'click', submitLink );
									urlInput.addEventListener( 'keydown', function ( ev ) {
										if ( ev.key === 'Enter' ) { ev.preventDefault(); submitLink(); }
										if ( ev.key === 'Escape' ) { ev.preventDefault(); cancelBtn.click(); }
									} );
									textInputEl.addEventListener( 'keydown', function ( ev ) {
										if ( ev.key === 'Enter' ) { ev.preventDefault(); submitLink(); }
										if ( ev.key === 'Escape' ) { ev.preventDefault(); cancelBtn.click(); }
									} );

									if ( anchorEl ) {
										var unlinkBtn = el( 'button', { type: 'button', class: 'vybog-btn-small vybog-btn-small--danger' }, [ 'Remove Link' ] );
										unlinkBtn.addEventListener( 'click', function () {
											backdrop.remove();
											tinyEd.focus();
											if ( bookmark && sel ) {
												try { sel.moveToBookmark( bookmark ); } catch ( err ) {}
											}
											tinyEd.execCommand( 'unlink' );
											tinyEd.fire( 'change' );
											syncNow();
										} );
										btnRow.appendChild( unlinkBtn );
									}

									btnRow.appendChild( cancelBtn );
									btnRow.appendChild( applyBtn );
									box.appendChild( btnRow );
									backdrop.appendChild( box );
									backdrop.addEventListener( 'click', function () { cancelBtn.click(); } );
									document.body.appendChild( backdrop );
									setTimeout( function () { urlInput.focus(); urlInput.select(); }, 20 );
								}

								tinyEd.addCommand( 'WP_Link', function () { openLinkModal(); } );
								tinyEd.addCommand( 'mceLink', function () { openLinkModal(); } );
								tinyEd.addButton( 'link', {
									icon: 'link',
									tooltip: 'Insert/edit link (Ctrl+K)',
									cmd: 'mceLink',
									stateSelector: 'a[href]'
								} );
								tinyEd.addButton( 'unlink', {
									icon: 'unlink',
									tooltip: 'Remove link',
									onclick: function () {
										tinyEd.execCommand( 'unlink' );
										tinyEd.fire( 'change' );
										syncNow();
									},
									stateSelector: 'a[href]'
								} );
								tinyEd.addShortcut( 'meta+k', '', 'mceLink' );
								function trimBr( node, fromEnd ) {
									if ( ! node ) return;
									if ( fromEnd ) {
										while ( node.lastChild && ( node.lastChild.nodeName === 'BR' || ( node.lastChild.nodeType === 3 && ! node.lastChild.textContent.trim() ) ) ) {
											var target = node.lastChild;
											node.removeChild( target );
											if ( target.nodeName === 'BR' ) break;
										}
									} else {
										while ( node.firstChild && ( node.firstChild.nodeName === 'BR' || ( node.firstChild.nodeType === 3 && ! node.firstChild.textContent.trim() ) ) ) {
											var target = node.firstChild;
											node.removeChild( target );
											if ( target.nodeName === 'BR' ) break;
										}
									}
								}

								function applyTagToSelection( targetTag ) {
									targetTag = ( targetTag || 'p' ).toLowerCase();
									var sel = tinyEd.selection;
									if ( ! sel ) return;

									// If nothing is selected (cursor collapsed), format the entire current block normally
									if ( sel.isCollapsed() ) {
										if ( tinyEd.formatter && tinyEd.formatter.apply ) {
											tinyEd.formatter.apply( targetTag );
										}
										tinyEd.nodeChanged();
										tinyEd.fire( 'change' );
										onChange( tinyEd.getContent() );
										return;
									}

									var rng = sel.getRng();
									if ( ! rng ) return;

									var dom = tinyEd.dom;
									var startBlock = dom.getParent( sel.getStart(), dom.isBlock );
									var endBlock   = dom.getParent( sel.getEnd(), dom.isBlock );

									if ( ! startBlock || startBlock === tinyEd.getBody() ) startBlock = null;
									if ( ! endBlock || endBlock === tinyEd.getBody() ) endBlock = null;

									tinyEd.undoManager.transact( function () {
										if ( startBlock && startBlock === endBlock ) {
											var block = startBlock;
											var blockTag = block.nodeName.toLowerCase();

											// If the whole text of the block was selected, rename the block directly
											var isEntireBlock = false;
											try {
												var testRng = dom.createRng();
												testRng.selectNodeContents( block );
												if ( rng.toString().trim() === testRng.toString().trim() ) {
													isEntireBlock = true;
												}
											} catch ( e ) {}

											if ( isEntireBlock ) {
												var renamed = dom.rename( block, targetTag );
												sel.select( renamed );
												return;
											}

											// Partial selection: split the block into pre, target, and post
											var preRng = dom.createRng();
											preRng.setStart( block, 0 );
											preRng.setEnd( rng.startContainer, rng.startOffset );
											var preFragment = preRng.cloneContents();

											var postRng = dom.createRng();
											postRng.setStart( rng.endContainer, rng.endOffset );
											postRng.setEnd( block, block.childNodes.length );
											var postFragment = postRng.cloneContents();

											var selFragment = rng.extractContents();

											var hasPre = ( preFragment.textContent.trim().length > 0 || !! preFragment.querySelector( 'img, video, iframe, br' ) );
											var hasPost = ( postFragment.textContent.trim().length > 0 || !! postFragment.querySelector( 'img, video, iframe, br' ) );

											var targetEl = dom.create( targetTag );
											// Unwrap any block wrapper in selFragment so we don't get nested <h2><h1>...</h1></h2>
											[].slice.call( selFragment.childNodes ).forEach( function ( child ) {
												if ( dom.isBlock( child ) && /^(h[1-6]|p|div)$/i.test( child.nodeName ) ) {
													while ( child.firstChild ) {
														targetEl.appendChild( child.firstChild );
													}
												} else {
													targetEl.appendChild( child );
												}
											} );
											if ( ! targetEl.childNodes.length ) {
												targetEl.appendChild( document.createTextNode( rng.toString() ) );
											}

											var parentNode = block.parentNode;

											if ( hasPre ) {
												var preEl = dom.create( blockTag );
												preEl.appendChild( preFragment );
												trimBr( preEl, true );
												parentNode.insertBefore( preEl, block );
											}

											parentNode.insertBefore( targetEl, block );

											if ( hasPost ) {
												var postTag = /^(h[1-6])$/i.test( blockTag ) ? 'p' : blockTag;
												var postEl = dom.create( postTag );
												postEl.appendChild( postFragment );
												trimBr( postEl, false );
												parentNode.insertBefore( postEl, block );
											}

											dom.remove( block );
											sel.select( targetEl );

										} else {
											// Selection spans multiple blocks or uncontained text
											var selFragment2 = rng.extractContents();
											var targetEl2 = dom.create( targetTag );
											[].slice.call( selFragment2.childNodes ).forEach( function ( child ) {
												if ( dom.isBlock( child ) && /^(h[1-6]|p|div)$/i.test( child.nodeName ) ) {
													while ( child.firstChild ) {
														targetEl2.appendChild( child.firstChild );
													}
												} else {
													targetEl2.appendChild( child );
												}
											} );
											rng.insertNode( targetEl2 );
											sel.select( targetEl2 );
										}
									} );

									tinyEd.nodeChanged();
									tinyEd.fire( 'change' );
									onChange( tinyEd.getContent() );
								}

								// Hook into TinyMCE commands and formatters
								tinyEd.addCommand( 'FormatBlock', function ( ui, value ) {
									applyTagToSelection( value );
									return true;
								} );

								tinyEd.on( 'init', function () {
									isReady = true;
									if ( tinyEd.formatter && tinyEd.formatter.apply ) {
										var origFormatterApply = tinyEd.formatter.apply;
										tinyEd.formatter.apply = function ( name, vars, node ) {
											if ( /^(h[1-6]|p|div)$/i.test( name ) && ! tinyEd.selection.isCollapsed() ) {
												applyTagToSelection( name );
												return;
											}
											return origFormatterApply.apply( this, arguments );
										};
									}
								} );

								tinyEd.on( 'change input keyup ExecCommand SetContent NodeChange blur SaveContent', function () {
									if ( ! isReady ) return;
									var content = tinyEd.getContent();
									if ( content !== lastSyncedContent ) {
										lastSyncedContent = content;
										onChange( content );
									}
								} );
							}
						},
						quicktags:    true,
						mediaButtons: true,
					} );
					var ta = document.getElementById( editorId );
					if ( ta ) {
						ta.addEventListener( 'input', function () {
							if ( isReady ) onChange( ta.value );
						} );
						ta.addEventListener( 'change', function () {
							if ( isReady ) onChange( ta.value );
						} );
					}
				} else {
					var taFb = document.getElementById( editorId );
					if ( taFb ) {
						taFb.addEventListener( 'input', function () { onChange( taFb.value ); } );
						taFb.addEventListener( 'change', function () { onChange( taFb.value ); } );
					}
				}
			}, 150 );

			return container;
		},

		/* ---------------------------------------------------------------- */
		/*  Tab navigation                                                   */
		/* ---------------------------------------------------------------- */

		bindTabActions: function () {
			document.querySelectorAll( '.vybog-panel__tab' ).forEach( function ( tab ) {
				tab.addEventListener( 'click', function () {
					var tabId = tab.getAttribute( 'data-tab' );
					App.setActiveTab( tabId );
				} );
			} );
		},

		setActiveTab: function ( tabId ) {
			this.activeTab = tabId;
			if ( tabId === 'anim' ) {
				var hasLayer = ( this.selection && this.selection.type === 'layer' );
				this.animTabSubMode = hasLayer ? 'layer' : 'slide';
			}
			document.querySelectorAll( '.vybog-panel__tab' ).forEach( function ( t ) {
				t.classList.toggle( 'is-active', t.getAttribute( 'data-tab' ) === tabId );
			} );
			var labelEl = document.getElementById( 'vybog-panel-tab-label' );
			if ( labelEl ) {
				var animLabel = ( this.animTabSubMode === 'slide' ) ? 'SLIDE TRANSFORM ANIMATIONS' : 'LAYER ANIMATIONS';
				var labels = {
					title:    'MODULE GENERAL OPTIONS',
					content:  'LAYER CONTENT & STYLES',
					slide:    'SLIDE SETTINGS',
					anim:     animLabel,
					advanced: 'ADVANCED DESIGN SETTINGS'
				};
				labelEl.textContent = labels[ tabId ] || 'SETTINGS';
			}
			this.renderPanel();
		},

		/* ---------------------------------------------------------------- */
		/*  Live Preview                                                     */
		/* ---------------------------------------------------------------- */

		openPreviewSeparate: function () {
			var form = el( 'form', {
				method: 'POST',
				action: VybogSlider.ajaxUrl + '?action=vybog_preview_slider&slider_id=' + this.sliderId + '&nonce=' + VybogSlider.nonce,
				target: '_blank',
				style:  'display:none;'
			} );

			var configInput = el( 'input', {
				type:  'hidden',
				name:  'config',
				value: JSON.stringify( this.config )
			} );

			form.appendChild( configInput );
			document.body.appendChild( form );
			form.submit();
			setTimeout( function () { form.remove(); }, 1000 );
		},

		openPreviewModal: function () {
			var self = this;
			var existing = document.getElementById( 'vybog-preview-modal' );
			if ( existing ) existing.remove();

			var modal = el( 'div', { id: 'vybog-preview-modal', class: 'vybog-modal' } );
			var box   = el( 'div', { class: 'vybog-modal__box vybog-modal__box--preview' } );
			var iframe;
			var viewport;
			var previewDevice = 'desktop';
			var previewControls = el( 'div', { class: 'vybog-preview-devices' } );
			var previewSizes = {
				desktop:  { width: this.config.settings.width, height: this.config.settings.height },
				notebook: this.config.settings.responsive.notebook,
				tablet:   this.config.settings.responsive.tablet,
				mobile:   { width: 320, height: this.config.settings.responsive.mobile.height }
			};
			var setPreviewDevice = function ( device ) {
				previewDevice = device;
				var size = previewSizes[ device ];
				if ( viewport ) {
					viewport.style.width = size.width + 'px';
					viewport.style.height = size.height + 'px';
				}
				previewControls.querySelectorAll( 'button' ).forEach( function ( button ) {
					button.classList.toggle( 'is-active', button.getAttribute( 'data-preview-device' ) === device );
				} );
			};
			[ [ 'desktop', 'Desktop' ], [ 'notebook', 'Notebook' ], [ 'tablet', 'Tablet' ], [ 'mobile', 'Mobile 320' ] ].forEach( function ( item ) {
				var button = el( 'button', { class: 'vybog-preview-device-btn', type: 'button', 'data-preview-device': item[ 0 ] }, [ item[ 1 ] ] );
				button.addEventListener( 'click', function () { setPreviewDevice( item[ 0 ] ); } );
				previewControls.appendChild( button );
			} );

			// Header with close and separate window actions
			var header = el( 'div', {
				style: 'display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;border-bottom:1px solid #2d333b;padding-bottom:10px;flex-shrink:0;'
			}, [
				el( 'h3', { style: 'margin:0;color:#ffffff !important;font-size:14px;font-weight:700;' }, [ 'Live Slider Preview' ] ),
				el( 'div', { style: 'display:flex;align-items:center;gap:8px;margin-left:auto;' }, [
					previewControls,
					el( 'button', {
						class: 'vybog-topbar__btn',
						type:  'button',
						style: 'padding:4px 8px;font-size:11px;background:#2563eb;color:#ffffff !important;',
						onclick: function () { self.openPreviewSeparate(); }
					}, [
						svgIcon( '<path fill-rule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z"/>' ),
						document.createTextNode( ' Open in New Window' )
					] ),
					el( 'button', {
						class: 'vybog-topbar__btn vybog-topbar__btn--preview',
						type:  'button',
						style: 'padding:4px 8px;font-size:11px;',
						onclick: function () { modal.remove(); }
					}, [ 'Close' ] )
				] )
			] );

			var iframeName = 'vybog-preview-iframe-' + Date.now();
			iframe = el( 'iframe', {
				name:  iframeName,
				style: 'border:none;background:#111;border-radius:4px;width:100%;height:100%;display:block;',
			} );
			viewport = el( 'div', { class: 'vybog-preview-viewport' }, [ iframe ] );
			var previewArea = el( 'div', { class: 'vybog-preview-area' }, [ viewport ] );
			setPreviewDevice( previewDevice );

			box.appendChild( header );
			box.appendChild( previewArea );
			modal.appendChild( box );

			modal.addEventListener( 'click', function ( e ) {
				if ( e.target === modal ) modal.remove();
			} );

			document.body.appendChild( modal );

			// Post the current config into the iframe
			var form = el( 'form', {
				method: 'POST',
				action: VybogSlider.ajaxUrl + '?action=vybog_preview_slider&slider_id=' + this.sliderId + '&nonce=' + VybogSlider.nonce,
				target: iframeName,
				style:  'display:none;'
			} );

			var configInput = el( 'input', {
				type:  'hidden',
				name:  'config',
				value: JSON.stringify( this.config )
			} );

			form.appendChild( configInput );
			document.body.appendChild( form );
			form.submit();
			setTimeout( function () { form.remove(); }, 1000 );
		},

		/* ---------------------------------------------------------------- */
		/*  Media pickers                                                    */
		/* ---------------------------------------------------------------- */

		openMediaPicker: function ( callback, type ) {
			var opts = { title: type === 'video' ? 'Select Video' : 'Select Image', multiple: false };
			if ( type === 'video' ) opts.library = { type: 'video' };
			var frame = wp.media( opts );
			frame.on( 'select', function () {
				var attachment = frame.state().get( 'selection' ).first().toJSON();
				callback( attachment.url );
			} );
			frame.open();
		},

		openColorPicker: function ( initialColor, onApply, labelText ) {
			var self = this;
			
			// Remove existing modal if any
			var existing = document.getElementById( 'vybog-color-picker-modal' );
			if ( existing ) existing.remove();
			
			// Load color state
			var parsed = parseColor( initialColor );
			var r = parseInt( parsed.hex.slice( 1, 3 ), 16 );
			var g = parseInt( parsed.hex.slice( 3, 5 ), 16 );
			var b = parseInt( parsed.hex.slice( 5, 7 ), 16 );
			var a = parsed.alpha / 100;
			
			var hsb = rgb2hsb( r, g, b );
			var h = hsb.h;
			var s = hsb.s;
			var v = hsb.v;
			
			// Modal elements
			var overlay = el( 'div', { id: 'vybog-color-picker-modal', class: 'vybog-cp-modal-overlay' } );
			var modal = el( 'div', { class: 'vybog-cp-modal' } );
			
			// Header
			var closeBtn = el( 'button', { class: 'vybog-cp-close', type: 'button', html: '&times;' } );
			closeBtn.onclick = function () { overlay.remove(); };
			
			var header = el( 'div', { class: 'vybog-cp-header' }, [
				el( 'div', { class: 'vybog-cp-header-left' }, [
					el( 'span', { class: 'vybog-cp-title' }, [ 'Color Type' ] ),
					el( 'div', { class: 'vybog-cp-drop-icon' }, [
						svgIcon( '<path d="M10 2a6 6 0 00-6 6c0 3.3 6 10 6 10s6-6.7 6-10a6 6 0 00-6-6z"/>' )
					] )
				] ),
				el( 'div', { class: 'vybog-cp-editing' }, [
					document.createTextNode( 'Currently Editing: ' ),
					el( 'span', { class: 'vybog-cp-editing-name' }, [ labelText || 'Color' ] )
				] ),
				closeBtn
			] );
			
			// Left Column inputs
			var swatchPrev = el( 'span', { class: 'vybog-cp-color-swatch-large' } );
			var hexInput = el( 'input', { type: 'text', class: 'vybog-cp-hex-input' } );
			
			var rInput = el( 'input', { type: 'number', class: 'vybog-cp-rgb-field', min: '0', max: '255' } );
			var gInput = el( 'input', { type: 'number', class: 'vybog-cp-rgb-field', min: '0', max: '255' } );
			var bInput = el( 'input', { type: 'number', class: 'vybog-cp-rgb-field', min: '0', max: '255' } );
			
			var alphaInput = el( 'input', { type: 'text', class: 'vybog-cp-opacity-text-input' } );
			
			var clearBtn = el( 'button', { class: 'vybog-cp-clear-btn', type: 'button' }, [ 'Clear Color' ] );
			clearBtn.onclick = function () {
				onApply( '' );
				overlay.remove();
			};
			
			// Presets section
			var presetSelect = el( 'select', { class: 'vybog-cp-preset-select' }, [
				el( 'option', { value: 'defaults' }, [ 'Defaults' ] ),
				el( 'option', { value: 'saved' }, [ 'Saved Presets' ] )
			] );
			
			var presetNameInput = el( 'input', { type: 'text', class: 'vybog-cp-preset-name', placeholder: 'Enter a Name' } );
			var savePresetBtn = el( 'button', { class: 'vybog-cp-save-preset-btn', type: 'button' }, [ 'Save Preset' ] );
			
			var leftCol = el( 'div', { class: 'vybog-cp-left' }, [
				el( 'div', { class: 'vybog-cp-row' }, [
					el( 'label', {}, [ 'Color' ] ),
					el( 'div', { class: 'vybog-cp-color-preview-row' }, [ swatchPrev, hexInput ] )
				] ),
				el( 'div', { class: 'vybog-cp-row' }, [
					el( 'label', {}, [ 'RGB' ] ),
					el( 'div', { class: 'vybog-cp-rgb-inputs' }, [ rInput, gInput, bInput ] )
				] ),
				el( 'div', { class: 'vybog-cp-row' }, [
					el( 'label', {}, [ 'Opacity' ] ),
					alphaInput
				] ),
				clearBtn,
				el( 'div', { class: 'vybog-cp-presets-section' }, [
					el( 'label', {}, [ 'Preset Group' ] ),
					presetSelect,
					el( 'label', {}, [ 'Save Preset' ] ),
					el( 'div', { class: 'vybog-cp-preset-save-row' }, [ presetNameInput, savePresetBtn ] )
				] )
			] );
			
			// Right Column components
			var spectrumMarker = el( 'div', { class: 'vybog-cp-spectrum-marker' } );
			var spectrum = el( 'div', { class: 'vybog-cp-spectrum' }, [ spectrumMarker ] );
			
			var hueHandle = el( 'div', { class: 'vybog-cp-slider-handle' } );
			var hueSlider = el( 'div', { class: 'vybog-cp-hue-slider' }, [ hueHandle ] );
			
			var alphaGradient = el( 'div', { class: 'vybog-cp-alpha-gradient' } );
			var alphaHandle = el( 'div', { class: 'vybog-cp-slider-handle' } );
			var alphaSlider = el( 'div', { class: 'vybog-cp-alpha-slider' }, [ alphaGradient, alphaHandle ] );
			
			var swatchesContainer = el( 'div', { class: 'vybog-cp-swatches' } );
			
			var rightCol = el( 'div', { class: 'vybog-cp-right' }, [
				el( 'div', { class: 'vybog-cp-picker-container' }, [
					spectrum, hueSlider, alphaSlider
				] ),
				swatchesContainer
			] );
			
			// Body
			var body = el( 'div', { class: 'vybog-cp-body' }, [ leftCol, rightCol ] );
			
			// Footer
			var applyBtn = el( 'button', { class: 'vybog-cp-apply-btn', type: 'button' }, [
				svgIcon( '<path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"/>' )
			] );
			
			var footer = el( 'div', { class: 'vybog-cp-footer' }, [
				el( 'div', { class: 'vybog-cp-skin-toggle' }, [
					el( 'span', {}, [ 'COLOR SKIN ACTIVE' ] ),
					el( 'label', { class: 'vybog-switch' }, [
						el( 'input', { type: 'checkbox' } ),
						el( 'span', { class: 'vybog-slider-toggle' } )
					] )
				] ),
				el( 'div', { class: 'vybog-cp-actions' }, [
					el( 'button', { class: 'vybog-cp-expand-btn', type: 'button' }, [
						svgIcon( '<path fill-rule="evenodd" d="M14.707 12.707a1 1 0 01-1.414 0L10 9.414l-3.293 3.293a1 1 0 01-1.414-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 010 1.414z" clip-rule="evenodd"/>' )
					] ),
					applyBtn
				] )
			] );
			
			modal.appendChild( header );
			modal.appendChild( body );
			modal.appendChild( footer );
			overlay.appendChild( modal );
			
			// Update routine
			var updateAll = function ( source ) {
				// Recompute RGB
				var pureRgb = hsb2rgb( h, s, v );
				var currentRgba = 'rgba(' + pureRgb.r + ',' + pureRgb.g + ',' + pureRgb.b + ',' + a + ')';
				
				// 1. Swatch preview
				swatchPrev.style.backgroundColor = currentRgba;
				
				// 2. Spectrum background color (pure Hue color)
				var pureHueRgb = hsb2rgb( h, 100, 100 );
				spectrum.style.backgroundColor = 'rgb(' + pureHueRgb.r + ',' + pureHueRgb.g + ',' + pureHueRgb.b + ')';
				
				// 3. Alpha gradient
				alphaGradient.style.background = 'linear-gradient(to bottom, rgb(' + pureRgb.r + ',' + pureRgb.g + ',' + pureRgb.b + '), transparent)';
				
				// 4. Input values (avoid feedback loops by checking source)
				if ( source !== 'hex' ) {
					var toHex = function( c ) {
						var hStr = c.toString( 16 );
						return hStr.length === 1 ? '0' + hStr : hStr;
					};
					hexInput.value = '#' + toHex( pureRgb.r ) + toHex( pureRgb.g ) + toHex( pureRgb.b );
				}
				if ( source !== 'rgb' ) {
					rInput.value = pureRgb.r;
					gInput.value = pureRgb.g;
					bInput.value = pureRgb.b;
				}
				if ( source !== 'alpha' ) {
					alphaInput.value = Math.round( a * 100 ) + '%';
				}
				
				// 5. Positioning markers/handles
				// Spectrum marker: left = s%, top = (100 - v)%
				spectrumMarker.style.left = s + '%';
				spectrumMarker.style.top = ( 100 - v ) + '%';
				
				// Hue handle: top = (h / 360) * 100%
				hueHandle.style.top = ( h / 360 ) * 100 + '%';
				
				// Alpha handle: top = (1 - a) * 100%
				alphaHandle.style.top = ( 1 - a ) * 100 + '%';
			};
			
			// Setup drags
			setupDrag( spectrum, function ( x, y, w, hSize ) {
				s = Math.max( 0, Math.min( 100, Math.round( ( x / w ) * 100 ) ) );
				v = Math.max( 0, Math.min( 100, Math.round( ( 1 - ( y / hSize ) ) * 100 ) ) );
				updateAll( 'spectrum' );
			} );
			
			setupDrag( hueSlider, function ( x, y, w, hSize ) {
				h = Math.max( 0, Math.min( 360, Math.round( ( y / hSize ) * 360 ) ) );
				updateAll( 'hue' );
			} );
			
			setupDrag( alphaSlider, function ( x, y, w, hSize ) {
				a = Math.max( 0, Math.min( 1, 1 - ( y / hSize ) ) );
				a = Math.round( a * 100 ) / 100;
				updateAll( 'alpha' );
			} );
			
			// Keyboard inputs change handlers
			hexInput.addEventListener( 'input', function () {
				var val = hexInput.value;
				if ( val.length === 4 || val.length === 7 ) {
					var parsedHex = parseColor( val );
					var hexR = parseInt( parsedHex.hex.slice( 1, 3 ), 16 );
					var hexG = parseInt( parsedHex.hex.slice( 3, 5 ), 16 );
					var hexB = parseInt( parsedHex.hex.slice( 5, 7 ), 16 );
					var newHsb = rgb2hsb( hexR, hexG, hexB );
					h = newHsb.h;
					s = newHsb.s;
					v = newHsb.v;
					updateAll( 'hex' );
				}
			} );
			
			var onRgbInput = function () {
				var rVal = Math.max( 0, Math.min( 255, parseInt( rInput.value, 10 ) || 0 ) );
				var gVal = Math.max( 0, Math.min( 255, parseInt( gInput.value, 10 ) || 0 ) );
				var bVal = Math.max( 0, Math.min( 255, parseInt( bInput.value, 10 ) || 0 ) );
				var newHsb = rgb2hsb( rVal, gVal, bVal );
				h = newHsb.h;
				s = newHsb.s;
				v = newHsb.v;
				updateAll( 'rgb' );
			};
			rInput.addEventListener( 'input', onRgbInput );
			gInput.addEventListener( 'input', onRgbInput );
			bInput.addEventListener( 'input', onRgbInput );
			
			alphaInput.addEventListener( 'input', function () {
				var aVal = parseInt( alphaInput.value, 10 );
				if ( ! isNaN( aVal ) ) {
					a = Math.max( 0, Math.min( 100, aVal ) ) / 100;
					updateAll( 'alpha' );
				}
			} );
			
			// Default swatches
			var defaultSwatches = [
				'#ffffff', '#000000', '#7c0a00', '#2563eb', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899',
				'#f3f4f6', '#9ca3af', '#4b5563', '#1f2937', '#e5e7eb', '#d1d5db', '#6b7280', '#374151'
			];
			
			var renderSwatches = function () {
				swatchesContainer.innerHTML = '';
				var list = defaultSwatches;
				if ( presetSelect.value === 'saved' ) {
					list = JSON.parse( localStorage.getItem( 'vybog_color_presets' ) || '[]' );
				}
				
				list.forEach( function ( col ) {
					var swatch = el( 'span', {
						class: 'vybog-cp-swatch',
						style: 'background-color: ' + col + ';',
						title: col
					} );
					swatch.addEventListener( 'click', function () {
						var parsedCol = parseColor( col );
						var colR = parseInt( parsedCol.hex.slice( 1, 3 ), 16 );
						var colG = parseInt( parsedCol.hex.slice( 3, 5 ), 16 );
						var colB = parseInt( parsedCol.hex.slice( 5, 7 ), 16 );
						a = parsedCol.alpha / 100;
						var newHsb = rgb2hsb( colR, colG, colB );
						h = newHsb.h;
						s = newHsb.s;
						v = newHsb.v;
						updateAll();
					} );
					swatchesContainer.appendChild( swatch );
				} );
			};
			
			presetSelect.addEventListener( 'change', renderSwatches );
			
			// Save custom preset
			savePresetBtn.addEventListener( 'click', function () {
				var name = presetNameInput.value.trim();
				if ( ! name ) return;
				
				var toHex = function( c ) {
					var hStr = c.toString( 16 );
					return hStr.length === 1 ? '0' + hStr : hStr;
				};
				var pureRgb = hsb2rgb( h, s, v );
				var hexVal = '#' + toHex( pureRgb.r ) + toHex( pureRgb.g ) + toHex( pureRgb.b );
				var colorVal = a < 1 ? 'rgba(' + pureRgb.r + ',' + pureRgb.g + ',' + pureRgb.b + ',' + a + ')' : hexVal;
				
				var saved = JSON.parse( localStorage.getItem( 'vybog_color_presets' ) || '[]' );
				if ( saved.indexOf( colorVal ) === -1 ) {
					saved.push( colorVal );
					localStorage.setItem( 'vybog_color_presets', JSON.stringify( saved ) );
				}
				presetNameInput.value = '';
				presetSelect.value = 'saved';
				renderSwatches();
			} );
			
			// Apply button
			applyBtn.addEventListener( 'click', function () {
				var toHex = function( c ) {
					var hStr = c.toString( 16 );
					return hStr.length === 1 ? '0' + hStr : hStr;
				};
				var pureRgb = hsb2rgb( h, s, v );
				var hexVal = '#' + toHex( pureRgb.r ) + toHex( pureRgb.g ) + toHex( pureRgb.b );
				var colorVal = a < 1 ? 'rgba(' + pureRgb.r + ',' + pureRgb.g + ',' + pureRgb.b + ',' + a + ')' : hexVal;
				
				onApply( colorVal );
				overlay.remove();
			} );
			
			// Close on clicking backdrop
			overlay.addEventListener( 'click', function ( e ) {
				if ( e.target === overlay ) overlay.remove();
			} );
			
			// Initial renders
			updateAll();
			renderSwatches();
			
			document.body.appendChild( overlay );
		},

		/* ---------------------------------------------------------------- */
		/*  Slider settings modal                                           */
		/* ---------------------------------------------------------------- */

		toggleSettingsPanel: function () {
			var existing = document.getElementById( 'vybog-settings-modal' );
			if ( existing ) { existing.remove(); return; }

			var s     = this.config.settings;
			var modal = el( 'div', { id: 'vybog-settings-modal', class: 'vybog-modal' } );
			var box   = el( 'div', { class: 'vybog-modal__box' } );

			box.appendChild( el( 'h3', {}, [ 'Slider Settings' ] ) );

			s.layoutType = s.layoutType || 'slider';
			s.sizing     = s.sizing || ( s.fullwidth ? 'fullwidth' : 'auto' );

			box.appendChild( this.field( 'Layout Type', this.selectInput( [
				[ 'slider',   'Slider' ],
				[ 'scene',    'Scene' ],
				[ 'carousel', 'Carousel' ]
			], s.layoutType, function ( v ) {
				s.layoutType = v;
				App.markDirty();
			} ) ) );

			box.appendChild( this.field( 'Layout Sizing', this.selectInput( [
				[ 'auto',       'Auto (Full Width + Capped Height to Prevent Zoom Gap)' ],
				[ 'fullwidth',  'Full-Width (Edge-to-Edge)' ],
				[ 'fullscreen', 'Full-Screen (100vw × 100vh)' ]
			], s.sizing, function ( v ) {
				s.sizing    = v;
				s.fullwidth = ( v !== 'auto' );
				App.markDirty();
				App.renderCanvas();
			} ) ) );

			box.appendChild( this.field( 'Width (px)', this.textInput( s.width, function ( v ) {
				s.width = parseInt( v, 10 ) || 1200;
				App.markDirty();
				App.updateCanvasSizeReadout();
				App.renderCanvas();
			}, 'number' ) ) );
			box.appendChild( this.field( 'Height (px)', this.textInput( s.height, function ( v ) {
				s.height = parseInt( v, 10 ) || 600;
				App.markDirty();
				App.updateCanvasSizeReadout();
				App.renderCanvas();
			}, 'number' ) ) );

			[
				[ 'autoplay',  'Autoplay' ],
				[ 'loop',      'Loop' ],
				[ 'arrows',    'Show arrows' ],
				[ 'bullets',   'Show bullets' ],
				[ 'swipe',     'Enable swipe (touch)' ],
			].forEach( function ( pair ) {
				var checkbox = el( 'input', { type: 'checkbox' } );
				checkbox.checked = !! s[ pair[ 0 ] ];
				checkbox.addEventListener( 'change', function ( e ) {
					s[ pair[ 0 ] ] = e.target.checked;
					App.markDirty();
				} );
				box.appendChild( el( 'label', { class: 'vybog-checkbox-field' }, [ checkbox, ' ' + pair[ 1 ] ] ) );
			} );

			box.appendChild( this.field( 'Autoplay Delay (ms)', this.textInput( s.autoplayDelay, function ( v ) {
				s.autoplayDelay = parseInt( v, 10 ) || 5000;
				App.markDirty();
			}, 'number' ) ) );

			var modalCssArea = el( 'textarea', {
				class: 'vybog-adv-custom-css',
				rows: '5',
				placeholder: '/* Custom CSS for this slider */',
				oninput: function ( e ) {
					s.customCss = e.target.value;
					App.markDirty();
					App.applyCustomCssPreview( s.customCss );
				}
			} );
			modalCssArea.value = s.customCss || '';
			box.appendChild( this.field( 'Custom CSS (Slider-Wide)', modalCssArea ) );

			var closeBtn = el( 'button', { class: 'vybog-topbar__btn vybog-topbar__btn--save', type: 'button', style: 'margin-top:14px;width:100%;justify-content:center;' }, [ 'Done' ] );
			closeBtn.addEventListener( 'click', function () { modal.remove(); } );
			box.appendChild( closeBtn );

			modal.appendChild( box );
			modal.addEventListener( 'click', function ( e ) { if ( e.target === modal ) modal.remove(); } );
			document.body.appendChild( modal );
		},

		/* ---------------------------------------------------------------- */
		/*  Timeline ruler                                                   */
		/* ---------------------------------------------------------------- */

		buildTimelineRuler: function () {
			var ruler = document.getElementById( 'vybog-timeline-ruler' );
			if ( ! ruler ) return;
			ruler.innerHTML = '';

			var ticks = 20; // 0s â€¦ 9s (minor every 0.5s, major every 1s)
			for ( var i = 0; i <= ticks; i++ ) {
				var isMajor = ( i % 2 === 0 );
				var tickEl  = el( 'div', { class: 'vybog-ruler-tick' } );
				var line    = el( 'div', { class: 'vybog-ruler-tick__line' + ( isMajor ? ' vybog-ruler-tick__line--major' : ' vybog-ruler-tick__line--minor' ) } );
				tickEl.appendChild( line );
				if ( isMajor ) {
					var label = el( 'div', { class: 'vybog-ruler-tick__label' }, [ ( i / 2 ) + 's' ] );
					tickEl.appendChild( label );
				}
				tickEl.style.flex = '1';
				ruler.appendChild( tickEl );
			}
		},

		/* ---------------------------------------------------------------- */
		/*  Save                                                             */
		/* ---------------------------------------------------------------- */

		save: function () {
			var self = this;
			var status = document.getElementById( 'vybog-save-status' );
			if ( status ) {
				status.textContent = 'Saving...';
				status.className   = 'vybog-save-status is-saving';
			}

			// Ensure responsive settings and objects are clean before JSON serialization
			self.ensureResponsiveSettings();

			var jsonPayload = JSON.stringify( self.config );
			var postData = {
				action:    'vybog_save_config',
				nonce:     VybogSlider.nonce,
				slider_id: self.sliderId
			};
			try {
				// Base64-encode config so ModSecurity / WAF rules do not block HTML/CSS/URLs in JSON.
				postData.config_b64 = window.btoa( unescape( encodeURIComponent( jsonPayload ) ) );
			} catch ( b64Err ) {
				postData.config = jsonPayload;
			}

			$.ajax( {
				type:     'POST',
				url:      VybogSlider.ajaxUrl,
				data:     postData,
				dataType: 'text'
			} )
				.done( function ( rawResp ) {
					var response = null;
					var trimmed = typeof rawResp === 'string' ? rawResp.trim() : '';
					if ( rawResp && typeof rawResp === 'object' ) {
						response = rawResp;
					} else if ( trimmed === '-1' ) {
						if ( status ) {
							status.textContent = 'Error: session expired (refresh page)';
							status.className   = 'vybog-save-status is-error';
						}
						return;
					} else if ( trimmed === '0' || trimmed === '' ) {
						if ( status ) {
							status.textContent = 'Error: empty server response';
							status.className   = 'vybog-save-status is-error';
						}
						return;
					} else {
						try {
							response = JSON.parse( trimmed );
						} catch ( e1 ) {
							var firstBrace = trimmed.indexOf( '{' );
							var lastBrace  = trimmed.lastIndexOf( '}' );
							if ( firstBrace !== -1 && lastBrace > firstBrace ) {
								try {
									response = JSON.parse( trimmed.slice( firstBrace, lastBrace + 1 ) );
								} catch ( e2 ) {}
							}
						}
					}

					if ( response && response.success ) {
						App.config = response.data.config;
						App.ensureResponsiveSettings();
						App.dirty  = false;
						if ( status ) {
							status.textContent = 'Saved \u2713';
							status.className   = 'vybog-save-status is-saved';
						}
						App.renderAll();
						App.renderPanel();
					} else {
						if ( status ) {
							var errMsg = ( response && response.data && response.data.message )
								? response.data.message
								: 'save failed' + ( trimmed && ! response ? ' (invalid server response)' : '' );
							status.textContent = 'Error: ' + errMsg;
							status.className   = 'vybog-save-status is-error';
						}
					}
				} )
				.fail( function ( xhr ) {
					var errText = 'Network error';
					if ( xhr && xhr.status ) {
						errText = 'Error: HTTP ' + xhr.status;
						if ( xhr.responseText ) {
							try {
								var parsedErr = JSON.parse( xhr.responseText );
								if ( parsedErr && parsedErr.data && parsedErr.data.message ) {
									errText = 'Error: ' + parsedErr.data.message;
								}
							} catch ( e ) {}
						}
					}
					if ( status ) {
						status.textContent = errText;
						status.className   = 'vybog-save-status is-error';
					}
				} );
		},

		/* ---------------------------------------------------------------- */
		/*  Global event bindings                                            */
		/* ---------------------------------------------------------------- */

		bindGlobalActions: function () {
			var deviceMenu = document.getElementById( 'vybog-device-menu' );
			var deviceToggle = document.getElementById( 'vybog-device-menu-toggle' );
			if ( deviceMenu && deviceToggle ) {
				deviceToggle.addEventListener( 'click', function ( e ) {
					e.stopPropagation();
					deviceMenu.classList.toggle( 'is-open' );
					deviceToggle.setAttribute( 'aria-expanded', deviceMenu.classList.contains( 'is-open' ) ? 'true' : 'false' );
				} );
				document.querySelectorAll( '.vybog-device-option' ).forEach( function ( option ) {
					option.addEventListener( 'click', function () {
						App.setActiveDevice( option.getAttribute( 'data-device' ) );
						deviceMenu.classList.remove( 'is-open' );
						deviceToggle.setAttribute( 'aria-expanded', 'false' );
					} );
				} );
				document.addEventListener( 'click', function () { deviceMenu.classList.remove( 'is-open' ); } );
			}

			// Topbar Save
			var topbarSave = document.getElementById( 'vybog-save-btn' );
			if ( topbarSave ) {
				topbarSave.addEventListener( 'click', function ( e ) {
					e.preventDefault();
					App.save();
				} );
			}

			// Panel footer Save
			var panelSave = document.getElementById( 'vybog-panel-save-btn' );
			if ( panelSave ) {
				panelSave.addEventListener( 'click', function ( e ) {
					e.preventDefault();
					App.save();
				} );
			}

			// Topbar Preview
			var topbarPreview = document.getElementById( 'vybog-preview-btn' );
			if ( topbarPreview ) {
				topbarPreview.addEventListener( 'click', function () { App.openPreviewModal(); } );
			}

			// Panel footer Preview
			var panelPreview = document.getElementById( 'vybog-panel-preview-btn' );
			if ( panelPreview ) {
				panelPreview.addEventListener( 'click', function () { App.openPreviewModal(); } );
			}

			// Settings gear
			document.getElementById( 'vybog-tab-settings' ).addEventListener( 'click', function () {
				App.setActiveTab( 'title' );
			} );

			// Add Layer dropdown toggle
			var addLayerMenu   = document.getElementById( 'vybog-add-layer-menu' );
			var addLayerToggle = document.getElementById( 'vybog-add-layer-toggle' );
			addLayerToggle.addEventListener( 'click', function ( e ) {
				e.stopPropagation();
				addLayerMenu.classList.toggle( 'is-open' );
			} );
			document.addEventListener( 'click', function () {
				addLayerMenu.classList.remove( 'is-open' );
			} );

			// Add layer buttons (inside dropdown)
			document.querySelectorAll( '.vybog-add-layer' ).forEach( function ( btn ) {
				btn.addEventListener( 'click', function () {
					var type = btn.getAttribute( 'data-layer-type' );
					var curSlide = App.currentSlide();
					if ( ! curSlide ) return;

					// If a container layer is currently selected and we are adding a submodule (not another container)
					var selectedLayer = ( App.selection && App.selection.type === 'layer' ) ? App.findLayer( App.selection.id ) : null;
					if ( selectedLayer && selectedLayer.type === 'container' && type !== 'container' ) {
						selectedLayer.modules = selectedLayer.modules || [];
						var newMod = {
							id: uid( 'mod' ),
							type: type,
							content: type === 'button' ? 'Click Me' : ( type === 'image' || type === 'video' || type === 'shape' || type === 'counter' ? '' : ( type === 'richtext' ? '<p>New text editor</p>' : 'New text layer' ) ),
							href: ( type === 'shape' || type === 'counter' ) ? '' : '#',
							src: '',
							videoSrc: '',
							style: {
								fontSize: type === 'button' ? 16 : ( type === 'counter' ? 36 : 18 ),
								lineHeight: 1.2,
								color: '#ffffff',
								bgColor: type === 'button' ? '#2563eb' : ( type === 'shape' ? 'rgba(255,255,255,0.2)' : '' ),
								weight: type === 'counter' ? '700' : '600',
								flex: '0 0 auto',
								width: type === 'shape' ? '100%' : 0,
								height: type === 'shape' ? '80px' : 0,
								fontFamily: ''
							}
						};
						if ( type === 'shape' ) {
							newMod.shapeProps = App.defaultShapeProps();
						}
						if ( type === 'counter' ) {
							newMod.counterProps = App.defaultCounterProps();
							newMod.style.textAlign = 'center';
						}
						selectedLayer.modules.push( newMod );
						App.selection = { type: 'layer', id: selectedLayer.id, subModuleIndex: selectedLayer.modules.length - 1 };
						App.activeTab = 'content';
						App.markDirty();
						App.snapshot();
						App.renderAll();
						addLayerMenu.classList.remove( 'is-open' );
						return;
					}

					var layer = App.newLayer( type );
					// Offset position if layers exist so new layer is not hidden directly behind existing layers at (50, 50)
					if ( curSlide.layers && curSlide.layers.length > 0 ) {
						var offsetCount = curSlide.layers.length % 5;
						layer.style.y = Math.min( 85, 35 + ( offsetCount * 12 ) );
					}
					curSlide.layers.push( layer );
					App.markDirty();
					App.snapshot();
					App.selectLayer( layer.id );
					App.renderAll();
					addLayerMenu.classList.remove( 'is-open' );
				} );
			} );

			// Topbar Slides dropdown menu toggle
			var slidesMenu = document.getElementById( 'vybog-slides-menu' );
			var slidesBtn  = document.getElementById( 'vybog-slides-btn' );
			if ( slidesBtn && slidesMenu ) {
				slidesBtn.addEventListener( 'click', function ( e ) {
					e.stopPropagation();
					slidesMenu.classList.toggle( 'is-open' );
				} );
				document.addEventListener( 'click', function () {
					slidesMenu.classList.remove( 'is-open' );
				} );
			}

			// Topbar Add Slide button
			var topbarAddSlideBtn = document.getElementById( 'vybog-topbar-add-slide' );
			if ( topbarAddSlideBtn ) {
				topbarAddSlideBtn.addEventListener( 'click', function () {
					App.config.slides.push( App.newSlide() );
					App.currentSlideIndex = App.config.slides.length - 1;
					App.markDirty();
					App.snapshot();
					App.selectSlideSettings();
					App.renderAll();
					if ( slidesMenu ) slidesMenu.classList.remove( 'is-open' );
				} );
			}

			// Undo / Redo
			document.getElementById( 'vybog-undo-btn' ).addEventListener( 'click', function () {
				var snapshot = History.undo();
				if ( snapshot ) {
					App.config = snapshot;
					App.markDirty();
					App.renderAll();
				}
			} );
			document.getElementById( 'vybog-redo-btn' ).addEventListener( 'click', function () {
				var snapshot = History.redo();
				if ( snapshot ) {
					App.config = snapshot;
					App.markDirty();
					App.renderAll();
				}
			} );

			// Keyboard shortcuts
			document.addEventListener( 'keydown', function ( e ) {
				if ( ( e.ctrlKey || e.metaKey ) && e.key === 's' ) {
					e.preventDefault();
					App.save();
				}
				if ( ( e.ctrlKey || e.metaKey ) && ! e.shiftKey && e.key === 'z' ) {
					e.preventDefault();
					var snapshot = History.undo();
					if ( snapshot ) { App.config = snapshot; App.markDirty(); App.renderAll(); }
				}
				if ( ( e.ctrlKey || e.metaKey ) && ( e.key === 'y' || ( e.shiftKey && e.key === 'z' ) ) ) {
					e.preventDefault();
					var snapshot2 = History.redo();
					if ( snapshot2 ) { App.config = snapshot2; App.markDirty(); App.renderAll(); }
				}
			} );

			// Resize observer â€” rescale canvas when window resizes
			window.addEventListener( 'resize', function () { App.scaleCanvas(); } );

			// Prevent unload when dirty
			window.addEventListener( 'beforeunload', function ( e ) {
				if ( App.dirty ) { e.preventDefault(); e.returnValue = ''; }
			} );
		},
	};

	/* ------------------------------------------------------------------ */
	/*  List Page                                                           */
	/* ------------------------------------------------------------------ */

	var ListPage = {
		init: function () {
			var createBtn = document.getElementById( 'vybog-create-slider' );
			if ( ! createBtn ) return;

			var row        = document.getElementById( 'vybog-create-row' );
			var titleInput = document.getElementById( 'vybog-new-slider-title' );

			createBtn.addEventListener( 'click', function () {
				row.style.display = 'flex';
				titleInput.focus();
			} );

			document.getElementById( 'vybog-cancel-create' ).addEventListener( 'click', function () {
				row.style.display = 'none';
				titleInput.value  = '';
			} );

			document.getElementById( 'vybog-confirm-create' ).addEventListener( 'click', function () {
				$.post( VybogSlider.ajaxUrl, {
					action: 'vybog_create_slider',
					nonce:  VybogSlider.nonce,
					title:  titleInput.value,
				} ).done( function ( response ) {
					if ( response.success ) {
						window.location.href = response.data.editUrl;
					} else {
						window.alert( response.data && response.data.message ? response.data.message : 'Could not create slider.' );
					}
				} );
			} );

			document.querySelectorAll( '.vybog-delete-slider' ).forEach( function ( btn ) {
				btn.addEventListener( 'click', function () {
					var id = btn.getAttribute( 'data-id' );
					if ( ! window.confirm( 'Delete this slider permanently? This cannot be undone.' ) ) return;
					$.post( VybogSlider.ajaxUrl, {
						action:    'vybog_delete_slider',
						nonce:     VybogSlider.nonce,
						slider_id: id,
					} ).done( function ( response ) {
						if ( response.success ) {
							var row = btn.closest( 'tr' );
							if ( row ) row.remove();
						} else {
							window.alert( response.data && response.data.message ? response.data.message : 'Could not delete slider.' );
						}
					} );
				} );
			} );

			function wireRowDuplicate( btn ) {
				btn.addEventListener( 'click', function () {
					var id = btn.getAttribute( 'data-id' );
					btn.disabled = true;
					$.post( VybogSlider.ajaxUrl, {
						action:    'vybog_duplicate_slider',
						nonce:     VybogSlider.nonce,
						slider_id: id,
					} ).done( function ( response ) {
						if ( response.success ) {
							var d       = response.data;
							var origRow = btn.closest( 'tr' );
							var editUrl = d.editUrl;
							var newRow  = document.createElement( 'tr' );
							newRow.setAttribute( 'data-slider-id', d.id );
							newRow.innerHTML =
								'<td><strong><a href="' + editUrl + '">' + d.title + '</a></strong></td>' +
								'<td><code>' + d.shortcode + '</code></td>' +
								'<td>' + d.slides + '</td>' +
								'<td>Just now</td>' +
								'<td class="vybog-row-actions">' +
									'<a class="button button-small" href="' + editUrl + '">Edit</a> ' +
									'<a class="button button-small vybog-export-slider" href="#" data-id="' + d.id + '">' +
										'<svg style="width:12px;height:12px;vertical-align:middle;margin-right:2px;" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z"/></svg>' +
										'Export' +
									'</a> ' +
									'<button class="button button-small vybog-duplicate-slider" data-id="' + d.id + '">' +
										'<svg style="width:12px;height:12px;vertical-align:middle;margin-right:2px;" viewBox="0 0 20 20" fill="currentColor"><path d="M7 9a2 2 0 012-2h6a2 2 0 012 2v6a2 2 0 01-2 2H9a2 2 0 01-2-2V9z"/><path d="M5 3a2 2 0 00-2 2v6a2 2 0 002 2V5h8a2 2 0 00-2-2H5z"/></svg>' +
										'Duplicate' +
									'</button> ' +
									'<button class="button button-small vybog-delete-slider" data-id="' + d.id + '">Delete</button>' +
								'</td>';
							if ( origRow && origRow.parentNode ) {
								origRow.parentNode.insertBefore( newRow, origRow.nextSibling );
							} else {
								var tbody = document.querySelector( '.vybog-slider-table tbody' );
								if ( tbody ) { tbody.insertBefore( newRow, tbody.firstChild ); }
							}
							// Wire up all action buttons on the newly inserted row.
							var expBtn = newRow.querySelector( '.vybog-export-slider' );
							if ( expBtn ) {
								expBtn.addEventListener( 'click', function ( e ) {
									e.preventDefault();
									ExportImport.triggerExport( d.id );
								} );
							}
							var dupBtn = newRow.querySelector( '.vybog-duplicate-slider' );
							if ( dupBtn ) { wireRowDuplicate( dupBtn ); }
							var delBtn = newRow.querySelector( '.vybog-delete-slider' );
							if ( delBtn ) {
								delBtn.addEventListener( 'click', function () {
									if ( ! window.confirm( 'Delete this slider permanently? This cannot be undone.' ) ) return;
									$.post( VybogSlider.ajaxUrl, {
										action: 'vybog_delete_slider', nonce: VybogSlider.nonce, slider_id: d.id,
									} ).done( function ( r ) {
										if ( r.success ) { newRow.remove(); }
										else { window.alert( r.data && r.data.message ? r.data.message : 'Could not delete slider.' ); }
									} );
								} );
							}
						} else {
							window.alert( response.data && response.data.message ? response.data.message : 'Could not duplicate slider.' );
						}
					} ).always( function () {
						btn.disabled = false;
					} );
				} );
			}

			document.querySelectorAll( '.vybog-duplicate-slider' ).forEach( function ( btn ) {
				wireRowDuplicate( btn );
			} );
		},
	};

	/* ------------------------------------------------------------------ */
	/*  Export / Import                                                     */
	/* ------------------------------------------------------------------ */

	var ExportImport = {

		// â”€â”€ Export â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

		/**
		 * Kick off a ZIP download for the given slider ID via AJAX POST so
		 * server/proxy caches or header issues never save admin-ajax.html.
		 */
		triggerExport: async function ( sliderId, triggerBtn ) {
			if ( ! sliderId ) { return; }
			if ( triggerBtn ) {
				triggerBtn.disabled = true;
				triggerBtn.style.pointerEvents = 'none';
				triggerBtn.style.opacity = '0.6';
			}

			var downloadBlob = function ( blob, filename ) {
				var blobUrl = URL.createObjectURL( blob );
				var a = document.createElement( 'a' );
				a.style.display = 'none';
				a.href = blobUrl;
				a.download = filename || ( 'vybog-slider-' + sliderId + '.zip' );
				document.body.appendChild( a );
				a.click();
				setTimeout( function () {
					if ( a.parentNode ) document.body.removeChild( a );
					URL.revokeObjectURL( blobUrl );
				}, 1500 );
			};

			try {
				var body = new URLSearchParams( {
					action:    'vybog_export_slider',
					nonce:     VybogSlider.nonce,
					slider_id: String( sliderId ),
					mode:      'auto'
				} ).toString();

				var resp = await fetch( VybogSlider.ajaxUrl, {
					method:      'POST',
					credentials: 'same-origin',
					headers:     { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
					body:        body
				} );

				var contentType = ( resp.headers.get( 'Content-Type' ) || '' ).toLowerCase();
				if ( contentType.indexOf( 'application/zip' ) !== -1 || contentType.indexOf( 'application/octet-stream' ) !== -1 ) {
					var rawBlob = await resp.blob();
					var cd = resp.headers.get( 'Content-Disposition' ) || '';
					var fnameMatch = cd.match( /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/i );
					var fname = fnameMatch ? fnameMatch[ 1 ].replace( /['"]/g, '' ).trim() : ( 'vybog-slider-' + sliderId + '.zip' );
					if ( ! /\.zip$/i.test( fname ) ) fname += '.zip';
					downloadBlob( rawBlob, fname );
					return;
				}

				var buf = await resp.arrayBuffer();
				var bytes = new Uint8Array( buf );
				// Check for binary PK\x03\x04 ZIP header in case server masked Content-Type.
				if ( bytes.length >= 4 && bytes[ 0 ] === 0x50 && bytes[ 1 ] === 0x4b && bytes[ 2 ] === 0x03 && bytes[ 3 ] === 0x04 ) {
					downloadBlob( new Blob( [ bytes ], { type: 'application/zip' } ), 'vybog-slider-' + sliderId + '.zip' );
					return;
				}

				var text = new TextDecoder( 'utf-8' ).decode( bytes ).trim();
				if ( text === '-1' ) {
					throw new Error( 'Security session expired. Please refresh the page and try again.' );
				}
				var parsed = null;
				try {
					parsed = JSON.parse( text );
				} catch ( e1 ) {
					var fb = text.indexOf( '{' );
					var lb = text.lastIndexOf( '}' );
					if ( fb !== -1 && lb > fb ) {
						try { parsed = JSON.parse( text.slice( fb, lb + 1 ) ); } catch ( e2 ) {}
					}
				}

				if ( parsed && parsed.success && parsed.data && parsed.data.zip_b64 ) {
					var binStr = window.atob( parsed.data.zip_b64 );
					var zipBytes = new Uint8Array( binStr.length );
					for ( var i = 0; i < binStr.length; i++ ) {
						zipBytes[ i ] = binStr.charCodeAt( i );
					}
					var outName = parsed.data.filename || ( 'vybog-slider-' + sliderId + '.zip' );
					downloadBlob( new Blob( [ zipBytes ], { type: 'application/zip' } ), outName );
					return;
				}

				var errMsg = ( parsed && parsed.data && parsed.data.message )
					? parsed.data.message
					: ( 'Export failed (HTTP ' + resp.status + '). Please refresh and try again.' );
				throw new Error( errMsg );
			} catch ( err ) {
				window.alert( err && err.message ? err.message : 'Export failed.' );
			} finally {
				if ( triggerBtn ) {
					triggerBtn.disabled = false;
					triggerBtn.style.pointerEvents = '';
					triggerBtn.style.opacity = '';
				}
			}
		},

		// â”€â”€ Import modal state â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

		_file:   null,
		_modal:  null,
		_submit: null,
		_label:  null,
		_spinner:null,
		_msg:    null,
		_dz:    null,

		openModal: function () {
			ExportImport.resetModal();
			ExportImport._modal.style.display = 'flex';
			document.body.style.overflow = 'hidden';
		},

		closeModal: function () {
			ExportImport._modal.style.display = 'none';
			document.body.style.overflow = '';
			ExportImport.resetModal();
		},

		resetModal: function () {
			ExportImport._file = null;
			var fileInput = document.getElementById( 'vybog-import-file-input' );
			if ( fileInput ) { fileInput.value = ''; }
			var fn = document.getElementById( 'vybog-import-filename' );
			if ( fn ) { fn.textContent = ''; }
			if ( ExportImport._submit ) { ExportImport._submit.disabled = true; }
			ExportImport.hideMessage();
			ExportImport.setLoading( false );
			if ( ExportImport._dz ) {
				ExportImport._dz.classList.remove( 'is-over', 'has-file' );
			}
		},

		setFile: function ( file ) {
			if ( ! file || file.type !== 'application/zip' && ! file.name.endsWith( '.zip' ) ) {
				ExportImport.showMessage( 'error', 'Please select a valid .zip file.' );
				return;
			}
			ExportImport._file = file;
			var fn = document.getElementById( 'vybog-import-filename' );
			if ( fn ) { fn.textContent = file.name; }
			if ( ExportImport._dz ) { ExportImport._dz.classList.add( 'has-file' ); }
			if ( ExportImport._submit ) { ExportImport._submit.disabled = false; }
			ExportImport.hideMessage();
		},

		setLoading: function ( on ) {
			if ( ! ExportImport._submit ) { return; }
			var lbl = ExportImport._submit.querySelector( '.vybog-import-btn-label' );
			var spn = ExportImport._submit.querySelector( '.vybog-import-spinner' );
			if ( lbl ) { lbl.style.display = on ? 'none' : ''; }
			if ( spn ) { spn.style.display = on ? 'inline-flex' : 'none'; }
			ExportImport._submit.disabled = on;
		},

		showMessage: function ( type, text ) {
			var el = document.getElementById( 'vybog-import-message' );
			if ( ! el ) { return; }
			el.className = 'vybog-import-modal__message vybog-import-modal__message--' + type;
			el.textContent = text;
			el.style.display = '';
		},

		hideMessage: function () {
			var el = document.getElementById( 'vybog-import-message' );
			if ( el ) { el.style.display = 'none'; }
		},

		doImport: async function () {
			if ( ! ExportImport._file ) { return; }
			ExportImport.setLoading( true );
			ExportImport.hideMessage();

			var request = async function ( values ) {
				var response = await fetch( VybogSlider.ajaxUrl, {
					method: 'POST',
					credentials: 'same-origin',
					headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
					body: new URLSearchParams( values ).toString()
				} );
				var json;
				try { json = await response.json(); } catch ( e ) { json = null; }
				if ( ! response.ok || ! json || ! json.success ) {
					throw new Error( ( json && json.data && json.data.message ) || ( 'Server error ' + response.status + '.' ) );
				}
				return json;
			};

			var readChunk = function ( blob ) {
				return new Promise( function ( resolve, reject ) {
					var reader = new FileReader();
					reader.onload = function () { resolve( reader.result.split( ',' )[1] ); };
					reader.onerror = function () { reject( new Error( 'Could not read the ZIP file.' ) ); };
					reader.readAsDataURL( blob );
				} );
			};

			try {
				var transferId = ( window.crypto && window.crypto.getRandomValues ) ?
					Array.from( window.crypto.getRandomValues( new Uint32Array( 4 ) ) ).map( function ( n ) { return n.toString( 16 ); } ).join( '' ) :
					String( Date.now() ) + String( Math.random() ).slice( 2 );
				var chunkSize = 48 * 1024;
				for ( var offset = 0; offset < ExportImport._file.size; offset += chunkSize ) {
					var chunk = await readChunk( ExportImport._file.slice( offset, offset + chunkSize ) );
					await request( { action: 'vybog_upload_import_chunk', nonce: VybogSlider.nonce, transfer_id: transferId, chunk: chunk } );
				}
				var resp = await request( { action: 'vybog_import_slider', nonce: VybogSlider.nonce, transfer_id: transferId, zip_name: ExportImport._file.name } );
				ExportImport.showMessage( 'success', '\u2713 ' + resp.data.title + ' imported! Redirecting to editor\u2026' );
				setTimeout( function () { window.location.href = resp.data.editUrl; }, 1400 );
			} catch ( error ) {
				ExportImport.showMessage( 'error', error.message || 'Import failed. Please try again.' );
			} finally {
				ExportImport.setLoading( false );
			}
		},

		// â”€â”€ Initialise â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

		init: function () {

			// â”€â”€ Builder page: Export button in topbar â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
			var builderExportBtn = document.getElementById( 'vybog-export-btn' );
			if ( builderExportBtn ) {
				builderExportBtn.addEventListener( 'click', function () {
					var builder = document.getElementById( 'vybog-builder' );
					var sliderId = builder ? builder.getAttribute( 'data-slider-id' ) : null;
					ExportImport.triggerExport( sliderId, builderExportBtn );
				} );
			}

			// â”€â”€ List page: per-row Export buttons â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
			document.querySelectorAll( '.vybog-export-slider' ).forEach( function ( btn ) {
				btn.addEventListener( 'click', function ( e ) {
					e.preventDefault();
					ExportImport.triggerExport( btn.getAttribute( 'data-id' ), btn );
				} );
			} );

			// â”€â”€ List page: Import modal â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
			var importModal = document.getElementById( 'vybog-import-modal' );
			if ( ! importModal ) { return; }

			ExportImport._modal  = importModal;
			ExportImport._submit = document.getElementById( 'vybog-import-submit' );
			ExportImport._dz     = document.getElementById( 'vybog-import-dropzone' );

			// Open
			var openBtn = document.getElementById( 'vybog-import-slider-btn' );
			if ( openBtn ) {
				openBtn.addEventListener( 'click', ExportImport.openModal );
			}

			// Close (X, Cancel, backdrop)
			var closeBtn = document.getElementById( 'vybog-import-close' );
			if ( closeBtn ) { closeBtn.addEventListener( 'click', ExportImport.closeModal ); }

			var cancelBtn = document.getElementById( 'vybog-import-cancel' );
			if ( cancelBtn ) { cancelBtn.addEventListener( 'click', ExportImport.closeModal ); }

			var backdrop = document.getElementById( 'vybog-import-backdrop' );
			if ( backdrop ) { backdrop.addEventListener( 'click', ExportImport.closeModal ); }

			// Esc key
			document.addEventListener( 'keydown', function ( e ) {
				if ( e.key === 'Escape' && importModal.style.display !== 'none' ) {
					ExportImport.closeModal();
				}
			} );

			// File input (browse)
			var fileInput = document.getElementById( 'vybog-import-file-input' );
			if ( fileInput ) {
				fileInput.addEventListener( 'change', function () {
					if ( fileInput.files && fileInput.files[0] ) {
						ExportImport.setFile( fileInput.files[0] );
					}
				} );
			}

			// Drag-and-drop on the dropzone
			var dz = ExportImport._dz;
			if ( dz ) {
				dz.addEventListener( 'dragover', function ( e ) {
					e.preventDefault();
					dz.classList.add( 'is-over' );
				} );
				dz.addEventListener( 'dragleave', function () {
					dz.classList.remove( 'is-over' );
				} );
				dz.addEventListener( 'drop', function ( e ) {
					e.preventDefault();
					dz.classList.remove( 'is-over' );
					var files = e.dataTransfer && e.dataTransfer.files;
					if ( files && files[0] ) {
						ExportImport.setFile( files[0] );
					}
				} );
			}

			// Submit
			if ( ExportImport._submit ) {
				ExportImport._submit.addEventListener( 'click', ExportImport.doImport );
			}
		},
	};

	/* ------------------------------------------------------------------ */
	/*  Boot                                                                */
	/* ------------------------------------------------------------------ */

	document.addEventListener( 'DOMContentLoaded', function () {
		App.init();
		ListPage.init();
		ExportImport.init();
	} );

} )( jQuery );
