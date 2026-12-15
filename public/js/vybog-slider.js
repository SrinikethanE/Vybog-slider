/**
 * Vybog Slider — front-end runtime.
 * Zero dependencies. One instance is created per `[data-vybog-slider]`
 * element found on the page.
 */
( function () {
	'use strict';

	function VybogSliderInstance( root ) {
		this.root = root;
		this.stage = root.querySelector( '.vybog-slider__stage' );
		this.slides = Array.prototype.slice.call( root.querySelectorAll( '.vybog-slide' ) );
		this.bullets = Array.prototype.slice.call( root.querySelectorAll( '.vybog-bullet' ) );
		this.prevBtn = root.querySelector( '.vybog-nav--prev' );
		this.nextBtn = root.querySelector( '.vybog-nav--next' );

		var configScript = document.querySelector( '.vybog-slider-config[data-for="' + root.id + '"]' );
		this.settings = configScript ? JSON.parse( configScript.textContent ) : {};

		this.current = 0;
		this.timer = null;
		this.layerTimeouts = [];
		this.waitingForVideo = false;
		this.isTransitioning = false;
		this._lastLayoutKey = '';

		this.init();
	}

	VybogSliderInstance.prototype.init = function () {
		var self = this;

		this.bindIframeApi();
		this.preloadImages();
		this.applyResponsiveLayout( true );
		window.addEventListener( 'resize', function () { self.applyResponsiveLayout( false ); } );
		if ( window.ResizeObserver ) {
			this.resizeObserver = new ResizeObserver( function () { self.applyResponsiveLayout( false ); } );
			this.resizeObserver.observe( this.root );
		}

		if ( this.prevBtn ) {
			this.prevBtn.addEventListener( 'click', function ( e ) {
				if ( e ) {
					e.preventDefault();
					e.stopPropagation();
				}
				self.go( self.current - 1 );
			} );
		}

		if ( this.nextBtn ) {
			this.nextBtn.addEventListener( 'click', function ( e ) {
				if ( e ) {
					e.preventDefault();
					e.stopPropagation();
				}
				self.go( self.current + 1 );
			} );
		}

		this.bullets.forEach( function ( bullet, index ) {
			bullet.addEventListener( 'click', function ( e ) {
				if ( e ) {
					e.preventDefault();
					e.stopPropagation();
				}
				self.go( index );
			} );
		} );

		if ( this.settings.swipe ) {
			this.bindSwipe();
		}

		// Optional "Next Slide" / "Skip Intro" button support inside slides
		this.root.addEventListener( 'click', function ( e ) {
			var nextTrigger = e.target && e.target.closest ? e.target.closest( 'a[href="#next-slide"], a[href="#skip-intro"], .vybog-next-slide-btn, .vybog-reveal-skip-btn' ) : null;
			if ( nextTrigger ) {
				e.preventDefault();
				e.stopPropagation();
				if ( self.slides.length > 1 ) {
					self.isTransitioning = false;
					self.go( self.current + 1 );
				}
			}
		} );

		// Pause autoplay on hover/focus for accessibility & UX.
		this.root.addEventListener( 'mouseenter', function () {
			self.stopAutoplay();
		} );
		this.root.addEventListener( 'mouseleave', function () {
			if ( ! self.waitingForVideo ) {
				self.startAutoplay();
			}
		} );

		this.playLayersForSlide( this.slides[ this.current ], true );
		this.handleActiveSlideVideo( this.slides[ this.current ] );
	};

	/* Select the responsive layout that matches the current viewport. */
	VybogSliderInstance.prototype.getResponsiveDevice = function () {
		var layouts = this.settings.responsive || {};
		var viewportWidth = window.innerWidth || document.documentElement.clientWidth;
		var effectiveWidth = viewportWidth || ( this.stage ? this.stage.getBoundingClientRect().width : 1200 );

		function isDeviceActive( dev ) {
			return ! ( layouts[ dev ] && ( layouts[ dev ].enabled === false ) );
		}

		if ( effectiveWidth < 480 ) {
			if ( isDeviceActive( 'mobile' ) ) return 'mobile';
			if ( isDeviceActive( 'tablet' ) ) return 'tablet';
			if ( isDeviceActive( 'notebook' ) ) return 'notebook';
			return 'desktop';
		}
		if ( effectiveWidth <= 777 ) {
			if ( isDeviceActive( 'tablet' ) ) return 'tablet';
			if ( isDeviceActive( 'notebook' ) ) return 'notebook';
			return 'desktop';
		}
		if ( effectiveWidth <= 1024 ) {
			if ( isDeviceActive( 'notebook' ) ) return 'notebook';
			return 'desktop';
		}
		return 'desktop';
	};

	VybogSliderInstance.prototype.applyResponsiveLayout = function ( force ) {
		var viewportWidth = window.innerWidth || document.documentElement.clientWidth || 1200;
		var hideUnder = parseInt( this.settings.hideUnderWidth, 10 ) || 0;
		var isDeviceHidden = (
			( viewportWidth > 1024 && this.settings.hideOnDesktop ) ||
			( viewportWidth >= 778 && viewportWidth <= 1024 && this.settings.hideOnNotebook ) ||
			( viewportWidth >= 480 && viewportWidth <= 777 && this.settings.hideOnTablet ) ||
			( viewportWidth < 480 && this.settings.hideOnMobile ) ||
			( hideUnder > 0 && viewportWidth <= hideUnder )
		);
		if ( isDeviceHidden ) {
			this.root.style.display = 'none';
			this.stopAutoplay();
			return;
		}
		if ( this.root.style.display === 'none' ) {
			this.root.style.display = '';
			if ( this.settings.autoplay && ! this.waitingForVideo ) {
				this.startAutoplay();
			}
		}

		var device = this.getResponsiveDevice();
		var stageWidth = this.stage ? this.stage.getBoundingClientRect().width : viewportWidth;
		if ( stageWidth <= 0 ) stageWidth = viewportWidth;

		var layoutKey = device + '|' + Math.round( stageWidth );
		if ( ! force && this._lastLayoutKey === layoutKey ) {
			return;
		}
		this._lastLayoutKey = layoutKey;

		var layout = device === 'desktop' ? this.settings : ( ( this.settings.responsive && this.settings.responsive[ device ] ) || this.settings );
		var sizing = this.settings.sizing || ( this.settings.fullwidth ? 'fullwidth' : 'auto' );

		var desktopW = parseFloat( this.settings.width ) || 1200;
		var desktopH = parseFloat( this.settings.height ) || 600;

		var activeW = ( layout && parseFloat( layout.width ) > 0 ) ? parseFloat( layout.width ) : desktopW;
		var activeH = ( layout && parseFloat( layout.height ) > 0 ) ? parseFloat( layout.height ) : desktopH;

		if ( sizing === 'fullscreen' ) {
			this.root.style.maxWidth = 'none';
			this.root.style.width = '100vw';
			this.root.style.minHeight = '100vh';
			this.root.classList.add( 'vybog-slider--fullscreen' );
			this.root.classList.add( 'vybog-slider--sizing-fullscreen' );
			this.root.classList.add( 'vybog-slider--fullwidth' );
			this.root.classList.remove( 'vybog-slider--auto' );
			this.root.classList.remove( 'vybog-slider--sizing-auto' );
			if ( this.stage ) {
				this.stage.style.width = '100%';
				this.stage.style.height = '100%';
				this.stage.style.maxHeight = 'none';
				this.stage.style.minHeight = '0px';
				this.stage.style.aspectRatio = 'auto';
			}
		} else {
			this.root.style.maxWidth = 'none';
			this.root.style.width = '100%';
			if ( sizing === 'auto' ) {
				this.root.classList.add( 'vybog-slider--auto' );
				this.root.classList.add( 'vybog-slider--sizing-auto' );
			} else {
				this.root.classList.add( 'vybog-slider--fullwidth' );
				this.root.classList.add( 'vybog-slider--sizing-fullwidth' );
			}
			this.root.classList.remove( 'vybog-slider--fullscreen' );
			this.root.classList.remove( 'vybog-slider--sizing-fullscreen' );
			if ( this.stage ) {
				this.stage.style.width = '100%';
				this.stage.style.maxHeight = 'none';
				this.stage.style.minHeight = '0px';
				this.stage.style.aspectRatio = activeW + ' / ' + activeH;
			}
		}

		/*
		 * Proportional scale calculation from active layout width design baseline.
		 */
		var autoScaleFromDesktop = ( activeW > 0 && stageWidth > 0 ) ? ( stageWidth / activeW ) : 1;
		this.root.style.setProperty( '--vybog-layout-scale', String( Math.min( 1.5, Math.max( 0.4, autoScaleFromDesktop ) ) ) );

		this.root.querySelectorAll( '.vybog-layer' ).forEach( function ( layer ) {
			var prevTransDur  = layer.style.transitionDuration;
			var prevTransEase = layer.style.transitionTimingFunction;
			var prevAnimName  = layer.style.animationName;
			var prevFoDelay   = layer.style.getPropertyValue( '--vybog-fadeout-delay' );
			var prevFoDur     = layer.style.getPropertyValue( '--vybog-fadeout-duration' );
			var base = layer.getAttribute( 'data-base-style' );
			if ( base !== null ) layer.style.cssText = base;
			if ( prevTransDur ) layer.style.transitionDuration = prevTransDur;
			if ( prevTransEase ) layer.style.transitionTimingFunction = prevTransEase;
			if ( prevAnimName ) layer.style.animationName = prevAnimName;
			if ( prevFoDelay ) layer.style.setProperty( '--vybog-fadeout-delay', prevFoDelay );
			if ( prevFoDur ) layer.style.setProperty( '--vybog-fadeout-duration', prevFoDur );

			var layouts;
			try { layouts = JSON.parse( layer.getAttribute( 'data-responsive' ) || '{}' ); } catch ( e ) { layouts = {}; }
			var override = device === 'desktop' ? null : layouts[ device ];
			layer.classList.toggle( 'vybog-layer--hidden-responsive', !! ( override && override.hidden ) );

			var isTextLayer = layer.classList.contains( 'vybog-layer--text' ) || layer.classList.contains( 'vybog-layer--richtext' );
			var button = layer.querySelector( '.vybog-layer__button' );
			if ( button ) {
				if ( button.getAttribute( 'data-vybog-base-style' ) === null ) button.setAttribute( 'data-vybog-base-style', button.style.cssText );
				button.style.cssText = button.getAttribute( 'data-vybog-base-style' );
			}

			// Base desktop attributes
			var rawDataX = layer.getAttribute( 'data-x' );
			var rawDataY = layer.getAttribute( 'data-y' );
			var rawDataFs = layer.getAttribute( 'data-fs' );
			var rawDataW = layer.getAttribute( 'data-w' );
			var baseX = ( rawDataX !== null && rawDataX !== '' ) ? parseFloat( rawDataX ) : ( parseFloat( layer.style.left ) || 50 );
			var baseY = ( rawDataY !== null && rawDataY !== '' ) ? parseFloat( rawDataY ) : ( parseFloat( layer.style.top ) || 50 );
			var baseFs = ( rawDataFs !== null && rawDataFs !== '' ) ? parseFloat( rawDataFs ) : ( parseFloat( layer.style.fontSize ) || 32 );

			// Position: override or desktop baseline (centering translate(-50%, -50%) applies cleanly)
			if ( override && override.x !== undefined ) {
				layer.style.left = override.x + '%';
			} else {
				layer.style.left = baseX + '%';
			}

			if ( override && override.y !== undefined ) {
				layer.style.top = override.y + '%';
			} else {
				layer.style.top = baseY + '%';
			}

			// Width & Max-width: clamp to stage width so center-positioned layers never overflow
			var isShapeLayer = layer.classList.contains( 'vybog-layer--shape' );
			var maxAllowedWidth = isShapeLayer ? stageWidth : Math.max( 120, stageWidth * ( device === 'mobile' ? 0.92 : 0.95 ) );
			layer.style.maxWidth = isShapeLayer ? '100%' : ( device === 'mobile' ? '92%' : '95%' );

			if ( override && override.width !== undefined ) {
				var ovW = String( override.width ).trim();
				if ( ovW === 'auto' || /%$/.test( ovW ) ) {
					layer.style.width = ovW;
				} else {
					var numOvW = parseFloat( ovW );
					layer.style.width = ( ! isNaN( numOvW ) && numOvW > 0 ) ? Math.min( maxAllowedWidth, numOvW ) + 'px' : '';
				}
			} else if ( rawDataW && rawDataW !== '0' && rawDataW !== 'auto' ) {
				if ( /%$/.test( rawDataW ) ) {
					layer.style.width = rawDataW;
				} else {
					var numW = parseFloat( rawDataW );
					if ( ! isNaN( numW ) && numW > 0 ) {
						if ( numW > maxAllowedWidth ) {
							layer.style.width = maxAllowedWidth + 'px';
						} else if ( device !== 'desktop' && autoScaleFromDesktop < 1 ) {
							layer.style.width = Math.min( maxAllowedWidth, Math.round( numW * Math.max( 0.65, autoScaleFromDesktop * 1.1 ) ) ) + 'px';
						} else {
							layer.style.width = numW + 'px';
						}
					}
				}
			} else if ( isTextLayer ) {
				// Text layers without fixed width should use max-content and never collapse letter-by-letter
				layer.style.width = 'max-content';
			} else {
				layer.style.width = '';
			}

			if ( isTextLayer ) {
				layer.style.whiteSpace = 'normal';
				layer.style.wordBreak = 'normal';
				layer.style.overflowWrap = 'break-word';
			}

			if ( override && override.height !== undefined ) {
				var ovH = String( override.height ).trim();
				if ( ovH === 'auto' || /%$/.test( ovH ) ) {
					layer.style.height = ovH;
				} else {
					var numOvH = parseFloat( ovH );
					layer.style.height = ( ! isNaN( numOvH ) && numOvH > 0 ) ? numOvH + 'px' : '';
				}
			}

			// Font size: override or proportional auto-scale from desktop
			if ( override && override.fontSize !== undefined ) {
				layer.style.fontSize = override.fontSize + 'px';
			} else if ( device !== 'desktop' && autoScaleFromDesktop < 1 ) {
				var scaleMultiplier = device === 'mobile' ? 0.65 : ( device === 'tablet' ? 0.82 : 0.92 );
				var scaledFs = Math.max( 14, Math.round( baseFs * scaleMultiplier ) );
				layer.style.fontSize = scaledFs + 'px';
			}

			if ( override && override.textAlign !== undefined && override.textAlign !== '' ) layer.style.textAlign = override.textAlign;
			if ( override && override.lineHeight !== undefined ) layer.style.lineHeight = override.lineHeight;
			if ( override && override.color !== undefined ) layer.style.color = override.color;
			if ( override && override.bgColor !== undefined && ! isShapeLayer ) layer.style.backgroundColor = override.bgColor;
			if ( override && override.weight !== undefined ) layer.style.fontWeight = override.weight;
			if ( isShapeLayer ) {
				var shapeEl = layer.querySelector( '.vybog-shape-el' );
				if ( shapeEl && override && override.bgColor ) {
					shapeEl.style.setProperty( '--vybog-shape-bg', override.bgColor );
				}
				if ( isShapeLayer && ! ( override && override.height !== undefined ) && device !== 'desktop' && autoScaleFromDesktop < 1 && layer.style.height && ! /%|auto$/.test( layer.style.height ) ) {
					var baseHNum = parseFloat( layer.style.height );
					if ( ! isNaN( baseHNum ) && baseHNum > 0 ) {
						layer.style.height = Math.max( 2, Math.round( baseHNum * Math.max( 0.65, autoScaleFromDesktop * 1.1 ) ) ) + 'px';
					}
				}
			}

			// Button element adaptation
			if ( button ) {
				if ( override && override.bgColor !== undefined ) button.style.setProperty( '--vybog-btn-bg', override.bgColor );
				if ( override && override.color !== undefined ) button.style.setProperty( '--vybog-btn-color', override.color );
				if ( override && override.fontSize !== undefined ) {
					button.style.fontSize = override.fontSize + 'px';
				} else if ( device !== 'desktop' && autoScaleFromDesktop < 1 ) {
					var btnBaseFs = parseFloat( button.style.fontSize ) || parseFloat( layer.getAttribute( 'data-fs' ) ) || 18;
					var btnScaledFs = Math.max( 13, Math.round( btnBaseFs * ( device === 'mobile' ? 0.82 : 0.92 ) ) );
					button.style.fontSize = btnScaledFs + 'px';
				}
				if ( override && override.weight !== undefined ) button.style.fontWeight = override.weight;
			}
		} );

		this.root.querySelectorAll( '.vybog-container-submodule' ).forEach( function ( submod ) {
			var base = submod.getAttribute( 'data-base-style' );
			if ( base !== null ) submod.style.cssText = base;
			var layouts;
			try { layouts = JSON.parse( submod.getAttribute( 'data-responsive' ) || '{}' ); } catch ( e ) { layouts = {}; }
			var override = device === 'desktop' ? null : layouts[ device ];

			if ( override && override.hidden ) {
				submod.style.display = 'none';
				return;
			}
			if ( override && override.width !== undefined ) {
				var smW = String( override.width ).trim();
				if ( smW === 'auto' || /%$/.test( smW ) ) {
					submod.style.width = smW;
				} else {
					var numSmW = parseFloat( smW );
					submod.style.width = ( ! isNaN( numSmW ) && numSmW > 0 ) ? ( ( numSmW * ( autoScaleFromDesktop < 1 ? autoScaleFromDesktop : 1 ) ) + 'px' ) : '';
				}
			}
			if ( override && override.height !== undefined ) {
				var smH = String( override.height ).trim();
				if ( smH === 'auto' || /%$/.test( smH ) ) {
					submod.style.height = smH;
				} else {
					var numSmH = parseFloat( smH );
					submod.style.height = ( ! isNaN( numSmH ) && numSmH > 0 ) ? numSmH + 'px' : '';
				}
			}
			if ( override && override.flex !== undefined ) {
				submod.style.flex = override.flex;
			}

			submod.style.boxSizing = 'border-box';
			submod.style.maxWidth = '100%';
			submod.style.whiteSpace = 'normal';
			submod.style.wordBreak = 'normal';
			submod.style.overflowWrap = 'break-word';

			// Font size & styling for submodules
			var smButton = submod.querySelector( '.vybog-layer__button' );
			if ( smButton ) {
				if ( smButton.getAttribute( 'data-vybog-base-style' ) === null ) smButton.setAttribute( 'data-vybog-base-style', smButton.style.cssText );
				smButton.style.cssText = smButton.getAttribute( 'data-vybog-base-style' );
				if ( override && override.bgColor !== undefined && override.bgColor !== '' ) smButton.style.setProperty( '--vybog-btn-bg', override.bgColor );
				if ( override && override.color !== undefined && override.color !== '' ) smButton.style.setProperty( '--vybog-btn-color', override.color );
				if ( override && override.fontSize !== undefined && override.fontSize !== '' && override.fontSize !== 0 && override.fontSize !== '0' ) {
					smButton.style.fontSize = override.fontSize + 'px';
				}
				if ( override && override.weight !== undefined && override.weight !== '' ) smButton.style.fontWeight = override.weight;
			}

			var isRichText = submod.querySelector( '.vybog-richtext-module' );
			var isCounter  = submod.querySelector( '.vybog-counter-el' );
			var textElements = isRichText
				? [ isRichText ]
				: ( isCounter
					? submod.querySelectorAll( '.vybog-counter-number' )
					: submod.querySelectorAll( 'h1,h2,h3,h4,h5,h6,p,div,a:not(.vybog-layer__button),span,strong,b' ) );
			textElements.forEach( function ( textChild ) {
				if ( textChild.getAttribute( 'data-vybog-base-fs' ) === null ) {
					textChild.setAttribute( 'data-vybog-base-fs', textChild.style.fontSize || '' );
				}
				var baseFsStr = textChild.getAttribute( 'data-vybog-base-fs' );
				var hasOverrideFs = ( override && override.fontSize !== undefined && override.fontSize !== '' && override.fontSize !== 0 && override.fontSize !== '0' );
				var targetFs = hasOverrideFs ? ( override.fontSize + 'px' ) : baseFsStr;
				if ( targetFs ) {
					var fsNum = parseFloat( targetFs );
					if ( ! isNaN( fsNum ) && fsNum > 0 ) {
						var effectiveFs = ( device !== 'desktop' && ! hasOverrideFs )
							? Math.max( 14, Math.round( fsNum * ( device === 'mobile' ? 0.65 : 0.85 ) ) )
							: fsNum;
						textChild.style.setProperty( 'font-size', effectiveFs + 'px', 'important' );
					}
				}
				if ( override && override.color !== undefined && override.color !== '' ) textChild.style.color = override.color;
				if ( override && override.lineHeight !== undefined && override.lineHeight !== '' ) textChild.style.lineHeight = override.lineHeight;
				if ( override && override.bgColor !== undefined && override.bgColor !== '' ) textChild.style.backgroundColor = override.bgColor;
				if ( override && override.weight !== undefined && override.weight !== '' ) textChild.style.fontWeight = override.weight;
				if ( override && override.textAlign !== undefined && override.textAlign !== '' ) textChild.style.textAlign = override.textAlign;
			} );
			if ( override && override.bgColor !== undefined ) {
				submod.style.backgroundColor = override.bgColor;
			}
		} );
	};

	VybogSliderInstance.prototype.bindSwipe = function () {
		var self = this;
		var startX = 0;
		var deltaX = 0;

		this.stage.addEventListener(
			'touchstart',
			function ( e ) {
				startX = e.touches[ 0 ].clientX;
				deltaX = 0;
			},
			{ passive: true }
		);

		this.stage.addEventListener(
			'touchmove',
			function ( e ) {
				deltaX = e.touches[ 0 ].clientX - startX;
			},
			{ passive: true }
		);

		this.stage.addEventListener( 'touchend', function () {
			if ( Math.abs( deltaX ) > 40 ) {
				self.go( self.current + ( deltaX < 0 ? 1 : -1 ) );
			}
		} );
	};

	VybogSliderInstance.prototype.preloadImages = function () {
		this.slides.forEach( function ( slide ) {
			var bg = slide.querySelector( '.vybog-slide__bg' );
			if ( bg ) {
				var bgStyle = bg.style.backgroundImage;
				if ( ! bgStyle && window.getComputedStyle ) {
					bgStyle = window.getComputedStyle( bg ).backgroundImage;
				}
				if ( bgStyle && bgStyle !== 'none' ) {
					var match = bgStyle.match( /url\(['"]?(.*?)['"]?\)/ );
					if ( match && match[ 1 ] ) {
						var img = new Image();
						img.src = match[ 1 ];
					}
				}
			}
			var imgTags = slide.querySelectorAll( 'img' );
			imgTags.forEach( function ( imgEl ) {
				if ( imgEl.src ) {
					var img = new Image();
					img.src = imgEl.src;
				}
			} );
		} );
	};

	VybogSliderInstance.prototype.startAutoplay = function () {
		if ( ! this.settings.autoplay || this.slides.length <= 1 || this.waitingForVideo ) {
			return;
		}
		var self = this;
		var delay = this.currentSlideDuration();
		this.stopAutoplay();
		this.timer = window.setTimeout( function () {
			self.go( self.current + 1 );
		}, delay );
	};

	VybogSliderInstance.prototype.stopAutoplay = function () {
		if ( this.timer ) {
			window.clearTimeout( this.timer );
			this.timer = null;
		}
	};

	VybogSliderInstance.prototype.restartAutoplay = function () {
		this.stopAutoplay();
		this.startAutoplay();
	};

	VybogSliderInstance.prototype.currentSlideDuration = function () {
		var slide = this.slides[ this.current ];
		var duration = slide ? parseInt( slide.getAttribute( 'data-duration' ), 10 ) : 0;
		return duration && duration > 500 ? duration : ( this.settings.autoplayDelay || 5000 );
	};

	VybogSliderInstance.prototype.go = function ( index ) {
		var total = this.slides.length;
		if ( total <= 1 || this.isTransitioning ) {
			return;
		}

		var targetIndex = index;
		if ( this.settings.loop ) {
			targetIndex = ( ( targetIndex % total ) + total ) % total;
		} else {
			targetIndex = Math.max( 0, Math.min( total - 1, targetIndex ) );
		}

		if ( targetIndex === this.current ) {
			return;
		}

		// Clear pending autoplay timer before starting transition
		this.stopAutoplay();

		// Determine direction for directional transitions (e.g. slide)
		var isNext = targetIndex > this.current;
		if ( this.settings.loop ) {
			if ( this.current === total - 1 && targetIndex === 0 ) {
				isNext = true;
			} else if ( this.current === 0 && targetIndex === total - 1 ) {
				isNext = false;
			}
		}

		this.isTransitioning = true;
		this.waitingForVideo = false;

		var outgoing = this.slides[ this.current ];
		var incoming = this.slides[ targetIndex ];
		var transition = incoming.getAttribute( 'data-transition' ) || 'fade';
		var duration = parseInt( incoming.getAttribute( 'data-transition-duration' ), 10 ) || 600;
		var easing = incoming.getAttribute( 'data-transition-easing' ) || 'ease';
		var self = this;

		var easingMap = {
			'ease':        'ease',
			'ease-in-out': 'ease-in-out',
			'ease-out':    'ease-out',
			'ease-in':     'ease-in',
			'linear':      'linear',
			'spring':      'cubic-bezier(0.25, 1, 0.5, 1)',
			'back':        'cubic-bezier(0.68, -0.55, 0.27, 1.55)'
		};
		var easeVal = easingMap[ easing ] || easing;

		incoming.style.setProperty( '--vybog-trans-dur', duration + 'ms' );
		incoming.style.setProperty( '--vybog-trans-ease', easeVal );
		outgoing.style.setProperty( '--vybog-trans-dur', duration + 'ms' );
		outgoing.style.setProperty( '--vybog-trans-ease', easeVal );

		this.clearLayerTimeouts();

		// Preserve outgoing slide's current reveal / Ken Burns background state during transition
		// so removing .is-active does not snap it back to opacity:0 or scale(1).
		var outRevealBg = outgoing.querySelector( '.vybog-slide__bg--color-reveal, .vybog-slide__bg--kenburns, .vybog-slide__bg' );
		var outBgFrozen = false;
		if ( outRevealBg && window.getComputedStyle ) {
			var outBgCs = window.getComputedStyle( outRevealBg );
			if (
				( outBgCs.animationName && outBgCs.animationName !== 'none' ) ||
				outRevealBg.classList.contains( 'vybog-slide__bg--color-reveal' ) ||
				outRevealBg.classList.contains( 'vybog-slide__bg--kenburns' )
			) {
				outRevealBg.style.opacity = outBgCs.opacity;
				outRevealBg.style.filter = outBgCs.filter;
				outRevealBg.style.transform = outBgCs.transform;
				outRevealBg.style.animationName = 'none';
				outBgFrozen = true;
			}
		}

		var completed = false;
		var onTransitionComplete = function () {
			if ( completed ) {
				return;
			}
			completed = true;
			if ( outBgFrozen && outRevealBg ) {
				outRevealBg.style.opacity = '';
				outRevealBg.style.filter = '';
				outRevealBg.style.transform = '';
				outRevealBg.style.animationName = '';
			}
			self.isTransitioning = false;
			if ( self.settings.autoplay && ! self.waitingForVideo ) {
				self.startAutoplay();
			}
		};

		// Safety fallback so transition lock cannot hang indefinitely
		window.setTimeout( onTransitionComplete, duration + 600 );

		var directionalMap = {
			'slide':           { key: 'slide',           prefix: 'slide' },
			'slide-vertical':  { key: 'slide-vertical',  prefix: 'slide-v' },
			'flip-horizontal': { key: 'flip-horizontal', prefix: 'flip-h' },
			'flip-vertical':   { key: 'flip-vertical',   prefix: 'flip-v' },
			'cube':            { key: 'cube',            prefix: 'cube' },
			'rotate':          { key: 'rotate',          prefix: 'rotate' },
			'skew':            { key: 'skew',            prefix: 'skew' },
			'parallax':        { key: 'parallax',        prefix: 'parallax' }
		};

		if ( transition === 'none' ) {
			outgoing.classList.remove( 'is-active', 'is-leaving' );
			incoming.classList.remove( 'is-leaving' );
			incoming.classList.add( 'is-active' );
			onTransitionComplete();
		} else if ( directionalMap[ transition ] ) {
			var d = directionalMap[ transition ];
			var fromClass = d.prefix + '-from-' + ( isNext ? 'next' : 'prev' );
			var toClass = d.prefix + '-to-' + ( isNext ? 'next' : 'prev' );
			var transClass = 'transition-' + d.key;

			// 1. Position incoming slide offscreen without transition
			incoming.classList.remove( transClass, 'is-active', d.prefix + '-from-next', d.prefix + '-from-prev', d.prefix + '-to-next', d.prefix + '-to-prev' );
			incoming.classList.add( fromClass );

			// 2. Prepare outgoing slide to remain visible while leaving
			outgoing.classList.remove( 'is-active' );
			outgoing.classList.add( 'is-leaving' );

			// 3. Force reflow so browser applies starting coordinates
			void incoming.offsetWidth;

			// 4. Start simultaneous transition
			outgoing.classList.add( transClass, toClass );
			incoming.classList.add( transClass, 'is-active' );
			incoming.classList.remove( fromClass );

			window.setTimeout( function () {
				outgoing.classList.remove( 'is-leaving', transClass, toClass );
				incoming.classList.remove( transClass );
				onTransitionComplete();
			}, duration + 30 );
		} else if ( transition === 'zoom' ) {
			outgoing.classList.remove( 'is-active' );
			outgoing.classList.add( 'is-leaving', 'transition-zoom' );

			incoming.classList.remove( 'transition-zoom', 'is-active' );
			incoming.classList.add( 'zoom-preparing' );
			void incoming.offsetWidth;

			incoming.classList.add( 'transition-zoom', 'is-active' );
			incoming.classList.remove( 'zoom-preparing' );

			window.setTimeout( function () {
				outgoing.classList.remove( 'is-leaving', 'transition-zoom' );
				incoming.classList.remove( 'transition-zoom' );
				onTransitionComplete();
			}, duration + 30 );
		} else if ( transition === 'zoom-out' ) {
			outgoing.classList.remove( 'is-active' );
			outgoing.classList.add( 'is-leaving', 'transition-zoom-out' );

			incoming.classList.remove( 'transition-zoom-out', 'is-active' );
			incoming.classList.add( 'zoomout-preparing' );
			void incoming.offsetWidth;

			incoming.classList.add( 'transition-zoom-out', 'is-active' );
			incoming.classList.remove( 'zoomout-preparing' );

			window.setTimeout( function () {
				outgoing.classList.remove( 'is-leaving', 'transition-zoom-out' );
				incoming.classList.remove( 'transition-zoom-out' );
				onTransitionComplete();
			}, duration + 30 );
		} else if ( transition === 'emerge-color' ) {
			outgoing.classList.remove( 'is-active' );
			outgoing.classList.add( 'is-leaving', 'transition-fade' );

			incoming.classList.remove( 'transition-emerge-color', 'is-active' );
			incoming.classList.add( 'fade-preparing' );
			void incoming.offsetWidth;

			incoming.classList.add( 'transition-emerge-color', 'is-active' );
			incoming.classList.remove( 'fade-preparing' );

			window.setTimeout( function () {
				outgoing.classList.remove( 'is-leaving', 'transition-fade' );
				incoming.classList.remove( 'transition-emerge-color' );
				onTransitionComplete();
			}, duration + 30 );
		} else {
			// Default 'fade' transition
			outgoing.classList.remove( 'is-active' );
			outgoing.classList.add( 'is-leaving' );

			incoming.classList.remove( 'transition-fade', 'is-active' );
			incoming.classList.add( 'fade-preparing' );
			void incoming.offsetWidth;

			outgoing.classList.add( 'transition-fade' );
			incoming.classList.add( 'transition-fade', 'is-active' );
			incoming.classList.remove( 'fade-preparing' );

			window.setTimeout( function () {
				outgoing.classList.remove( 'is-leaving', 'transition-fade' );
				incoming.classList.remove( 'transition-fade' );
				onTransitionComplete();
			}, duration + 30 );
		}

		// Replay background color reveal / Ken Burns animation cleanly whenever incoming slide becomes active
		var incomingRevealBg = incoming.querySelector( '.vybog-slide__bg--color-reveal, .vybog-slide__bg--kenburns' ) || ( transition === 'emerge-color' ? incoming.querySelector( '.vybog-slide__bg' ) : null );
		if ( incomingRevealBg ) {
			incomingRevealBg.style.opacity = '';
			incomingRevealBg.style.filter = '';
			incomingRevealBg.style.transform = '';
			incomingRevealBg.style.animationName = 'none';
			void incomingRevealBg.offsetWidth;
			incomingRevealBg.style.animationName = '';
		}
		this.current = targetIndex;

		this.bullets.forEach( function ( b, i ) {
			b.classList.toggle( 'is-active', i === targetIndex );
		} );

		this.applyResponsiveLayout( false );
		this.playLayersForSlide( incoming, false );
		this.handleActiveSlideVideo( incoming );
	};

	VybogSliderInstance.prototype.handleActiveSlideVideo = function ( slideEl ) {
		if ( ! slideEl ) {
			return;
		}
		var self = this;

		// 1. Pause all videos and iframes in other slides
		this.slides.forEach( function ( otherSlide ) {
			if ( otherSlide !== slideEl ) {
				var otherVideos = otherSlide.querySelectorAll( 'video' );
				otherVideos.forEach( function ( vid ) {
					vid.pause();
					window.setTimeout( function () {
						vid.currentTime = 0;
					}, 700 );
				} );
				var otherIframes = otherSlide.querySelectorAll( '.vybog-video-iframe' );
				otherIframes.forEach( function ( iframe ) {
					if ( iframe.contentWindow ) {
						if ( iframe.classList.contains( 'vybog-video-iframe--youtube' ) ) {
							iframe.contentWindow.postMessage( '{"event":"command","func":"pauseVideo","args":[]}', '*' );
						} else if ( iframe.classList.contains( 'vybog-video-iframe--vimeo' ) ) {
							iframe.contentWindow.postMessage( '{"method":"pause"}', '*' );
						}
					}
				} );
			}
		} );

		// 2. Clear previous handlers from all HTML5 videos
		var allVideos = this.root.querySelectorAll( 'video' );
		allVideos.forEach( function ( vid ) {
			if ( vid._onEndedHandler ) {
				vid.removeEventListener( 'ended', vid._onEndedHandler );
				vid._onEndedHandler = null;
			}
			if ( vid._onErrorHandler ) {
				vid.removeEventListener( 'error', vid._onErrorHandler );
				vid._onErrorHandler = null;
			}
		} );

		// 3. Find and play videos and iframes in the active slide
		var videos = slideEl.querySelectorAll( 'video' );
		var iframes = slideEl.querySelectorAll( '.vybog-video-iframe' );

		if ( videos.length > 0 || iframes.length > 0 ) {
			this.stopAutoplay();
			this.waitingForVideo = true;

			// Handle HTML5 videos
			if ( videos.length > 0 ) {
				var primaryVideo = videos[ 0 ];

				videos.forEach( function ( video ) {
					video.currentTime = 0;

					if ( video === primaryVideo ) {
						var onVideoEnded = function () {
							video.removeEventListener( 'ended', onVideoEnded );
							video.removeEventListener( 'error', onVideoError );
							video._onEndedHandler = null;
							video._onErrorHandler = null;
							self.waitingForVideo = false;
							if ( self.settings.autoplay ) {
								self.go( self.current + 1 );
							}
						};
						var onVideoError = function () {
							video.removeEventListener( 'ended', onVideoEnded );
							video.removeEventListener( 'error', onVideoError );
							video._onEndedHandler = null;
							video._onErrorHandler = null;
							self.waitingForVideo = false;
							if ( self.settings.autoplay && self.slides.length > 1 ) {
								self.startAutoplay();
							}
						};
						video._onEndedHandler = onVideoEnded;
						video._onErrorHandler = onVideoError;
						video.addEventListener( 'ended', onVideoEnded );
						video.addEventListener( 'error', onVideoError );
					}

					var playPromise = video.play();
					if ( playPromise !== undefined ) {
						playPromise.catch( function ( error ) {
							console.log( 'Vybog Slider: Video playback prevented.', error );
							if ( video === primaryVideo && iframes.length === 0 ) {
								self.waitingForVideo = false;
								if ( self.settings.autoplay && self.slides.length > 1 ) {
									self.startAutoplay();
								}
							}
						} );
					}
				} );
			}

			// Handle YouTube/Vimeo iframe videos
			if ( iframes.length > 0 ) {
				iframes.forEach( function ( iframe ) {
					var playCommand = function () {
						if ( iframe.contentWindow ) {
							if ( iframe.classList.contains( 'vybog-video-iframe--youtube' ) ) {
								iframe.contentWindow.postMessage( '{"event":"command","func":"playVideo","args":[]}', '*' );
								if ( iframe.getAttribute( 'data-muted' ) === '1' ) {
									iframe.contentWindow.postMessage( '{"event":"command","func":"mute","args":[]}', '*' );
								}
							} else if ( iframe.classList.contains( 'vybog-video-iframe--vimeo' ) ) {
								iframe.contentWindow.postMessage( '{"method":"play"}', '*' );
								iframe.contentWindow.postMessage( '{"method":"addEventListener","value":"finish"}', '*' );
							}
						}
					};

					iframe.addEventListener( 'load', playCommand );
					setTimeout( playCommand, 500 );
					setTimeout( playCommand, 1000 );
				} );
			}
		} else {
			this.waitingForVideo = false;
			if ( ! this.isTransitioning && this.settings.autoplay && this.slides.length > 1 ) {
				this.startAutoplay();
			}
		}
	};

	VybogSliderInstance.prototype.bindIframeApi = function () {
		var self = this;

		window.addEventListener( 'message', function ( e ) {
			var data;
			try {
				data = typeof e.data === 'string' ? JSON.parse( e.data ) : e.data;
			} catch ( err ) {
				return;
			}

			if ( ! data ) {
				return;
			}

			// YouTube ended event
			if ( data.event === 'onStateChange' && data.info === 0 ) {
				self.handleIframeEnded( e.source );
			}

			// Vimeo ended event
			if ( data.event === 'finish' ) {
				self.handleIframeEnded( e.source );
			}
		} );
	};

	VybogSliderInstance.prototype.handleIframeEnded = function ( sourceWindow ) {
		var activeSlide = this.slides[ this.current ];
		if ( ! activeSlide ) {
			return;
		}

		var iframes = activeSlide.querySelectorAll( '.vybog-video-iframe' );
		var matched = false;
		iframes.forEach( function ( iframe ) {
			if ( iframe.contentWindow === sourceWindow ) {
				matched = true;
			}
		} );

		if ( matched && this.waitingForVideo ) {
			this.waitingForVideo = false;
			if ( this.settings.autoplay ) {
				this.go( this.current + 1 );
			}
		}
	};

	VybogSliderInstance.prototype.clearLayerTimeouts = function () {
		this._slideAnimToken = ( this._slideAnimToken || 0 ) + 1;
		this.layerTimeouts.forEach( function ( t ) {
			window.clearTimeout( t );
		} );
		this.layerTimeouts = [];
		if ( this.counterRafs ) {
			this.counterRafs.forEach( function ( id ) {
				window.cancelAnimationFrame( id );
			} );
		}
		this.counterRafs = [];
	};

	/**
	 * Applies each layer's "in" animation class after its configured delay,
	 * and schedules the "out" animation shortly before the slide changes.
	 */
	VybogSliderInstance.prototype.playLayersForSlide = function ( slideEl, isInitial ) {
		if ( ! slideEl ) {
			return;
		}
		var self = this;
		var token = ( this._slideAnimToken = ( this._slideAnimToken || 0 ) + 1 );
		var layers = slideEl.querySelectorAll( '.vybog-layer' );
		var pendingEntries = [];
		var needsReflow = false;

		layers.forEach( function ( layerEl ) {
			var rawDelay = layerEl.getAttribute( 'data-delay' );
			var rawDur   = layerEl.getAttribute( 'data-anim-duration' );
			var animIn   = layerEl.getAttribute( 'data-in' ) || 'fade';
			var easing   = layerEl.getAttribute( 'data-easing' ) || 'ease-out';
			var delay    = ( rawDelay !== null && rawDelay !== '' ) ? ( parseInt( rawDelay, 10 ) || 0 ) : ( animIn === 'fade-out-delayed' ? 1500 : 0 );
			var duration = ( rawDur !== null && rawDur !== '' ) ? ( parseInt( rawDur, 10 ) || 600 ) : ( animIn === 'fade-out-delayed' ? 1500 : 600 );

			// On initial load, leave already-running CSS animations (fade-out-delayed / static none) intact so they don't stutter.
			if ( isInitial && animIn === 'fade-out-delayed' && layerEl.classList.contains( 'vybog-anim-fade-out-delayed' ) && layerEl.classList.contains( 'is-visible' ) ) {
				layerEl.style.setProperty( '--vybog-fadeout-delay', delay + 'ms' );
				layerEl.style.setProperty( '--vybog-fadeout-duration', duration + 'ms' );
				return;
			}
			if ( isInitial && animIn === 'none' && delay <= 0 && layerEl.classList.contains( 'vybog-anim-none' ) && layerEl.classList.contains( 'is-visible' ) ) {
				return;
			}

			// Prepare starting state with 0ms transition duration BEFORE reflow so nothing transitions into .is-hidden.
			layerEl.style.transitionDuration = '0ms';
			layerEl.classList.remove( 'is-visible', 'is-hidden' );
			Array.prototype.slice.call( layerEl.classList ).forEach( function ( cls ) {
				if ( cls.indexOf( 'vybog-anim-' ) === 0 ) {
					layerEl.classList.remove( cls );
				}
			} );

			if ( ! isInitial ) {
				layerEl.style.animationName = 'none';
			}

			if ( animIn === 'fade-out-delayed' ) {
				layerEl.style.setProperty( '--vybog-fadeout-delay', delay + 'ms' );
				layerEl.style.setProperty( '--vybog-fadeout-duration', duration + 'ms' );
				needsReflow = true;
				pendingEntries.push( { el: layerEl, animIn: animIn, delay: delay, duration: duration, easing: easing, mode: 'fade-out-delayed' } );
				return;
			}

			if ( animIn === 'none' && delay <= 0 ) {
				layerEl.classList.add( 'vybog-anim-none', 'is-visible' );
				return;
			}

			layerEl.classList.add( 'vybog-anim-' + animIn, 'is-hidden' );
			needsReflow = true;
			pendingEntries.push( { el: layerEl, animIn: animIn, delay: delay, duration: duration, easing: easing, mode: 'entrance' } );
		} );

		if ( needsReflow ) {
			void slideEl.offsetWidth;
		}

		pendingEntries.forEach( function ( entry ) {
			var layerEl = entry.el;
			layerEl.style.animationName = '';

			if ( entry.mode === 'fade-out-delayed' ) {
				layerEl.classList.add( 'vybog-anim-fade-out-delayed', 'is-visible' );
				return;
			}

			layerEl.style.transitionDuration = entry.duration + 'ms';
			layerEl.style.transitionTimingFunction = self.easingToCss( entry.easing );

			if ( entry.delay <= 0 && window.requestAnimationFrame ) {
				window.requestAnimationFrame( function () {
					if ( self._slideAnimToken !== token ) return;
					layerEl.classList.remove( 'is-hidden' );
					layerEl.classList.add( 'is-visible' );
				} );
			} else {
				var t = window.setTimeout( function () {
					if ( self._slideAnimToken !== token ) return;
					layerEl.classList.remove( 'is-hidden' );
					layerEl.classList.add( 'is-visible' );
				}, entry.delay );
				self.layerTimeouts.push( t );
			}
		} );

		this.animateCountersInSlide( slideEl, token );
	};

	VybogSliderInstance.prototype.formatCounterValue = function ( value, decimals, sep, prefix, suffix ) {
		var num   = Number( value );
		if ( ! isFinite( num ) ) num = 0;
		var fixed = Math.abs( num ).toFixed( decimals );
		var parts = fixed.split( '.' );
		if ( sep ) {
			parts[0] = parts[0].replace( /\B(?=(\d{3})+(?!\d))/g, sep );
		}
		var sign = num < 0 ? '-' : '';
		return ( prefix || '' ) + sign + parts.join( '.' ) + ( suffix || '' );
	};

	VybogSliderInstance.prototype.animateCountersInSlide = function ( slideEl, token ) {
		var self = this;
		var counters = slideEl.querySelectorAll( '.vybog-counter-el' );
		if ( ! counters.length ) return;

		this.counterRafs = this.counterRafs || [];

		counters.forEach( function ( counterEl ) {
			var numEl = counterEl.querySelector( '.vybog-counter-number' );
			if ( ! numEl ) return;

			var startVal = parseFloat( counterEl.getAttribute( 'data-start' ) );
			var endVal   = parseFloat( counterEl.getAttribute( 'data-end' ) );
			if ( ! isFinite( startVal ) ) startVal = 0;
			if ( ! isFinite( endVal ) ) endVal = 0;

			var duration = Math.max( 100, parseInt( counterEl.getAttribute( 'data-duration' ), 10 ) || 2000 );
			var decimals = Math.min( 4, Math.max( 0, parseInt( counterEl.getAttribute( 'data-decimals' ), 10 ) || 0 ) );
			var sepAttr  = counterEl.getAttribute( 'data-separator' );
			var sep      = sepAttr !== null ? sepAttr : ',';
			var easing   = counterEl.getAttribute( 'data-easing' ) || 'easeOut';
			var prefix   = counterEl.getAttribute( 'data-prefix' ) || '';
			var suffix   = counterEl.getAttribute( 'data-suffix' ) || '';

			var parentLayer = counterEl.closest ? counterEl.closest( '.vybog-layer' ) : null;
			var delay = 0;
			if ( parentLayer ) {
				var rawDelay = parentLayer.getAttribute( 'data-delay' );
				delay = ( rawDelay !== null && rawDelay !== '' ) ? ( parseInt( rawDelay, 10 ) || 0 ) : 0;
			}

			numEl.textContent = self.formatCounterValue( startVal, decimals, sep, prefix, suffix );

			function startAnim() {
				if ( self._slideAnimToken !== token ) return;
				var startTs = null;

				function ease( t ) {
					if ( easing === 'linear' ) return t;
					if ( easing === 'easeInOut' ) return t < 0.5 ? 2 * t * t : 1 - Math.pow( -2 * t + 2, 2 ) / 2;
					return 1 - Math.pow( 1 - t, 3 );
				}

				function step( ts ) {
					if ( self._slideAnimToken !== token ) return;
					if ( ! startTs ) startTs = ts;
					var progress = Math.min( 1, ( ts - startTs ) / duration );
					var current  = startVal + ( endVal - startVal ) * ease( progress );
					numEl.textContent = self.formatCounterValue( current, decimals, sep, prefix, suffix );
					if ( progress < 1 ) {
						var rafId = window.requestAnimationFrame( step );
						self.counterRafs.push( rafId );
					} else {
						numEl.textContent = self.formatCounterValue( endVal, decimals, sep, prefix, suffix );
					}
				}

				var rafId = window.requestAnimationFrame( step );
				self.counterRafs.push( rafId );
			}

			if ( delay > 0 ) {
				var t = window.setTimeout( startAnim, delay );
				self.layerTimeouts.push( t );
			} else {
				startAnim();
			}
		} );
	};

	VybogSliderInstance.prototype.easingToCss = function ( easing ) {
		var map = {
			linear: 'linear',
			ease: 'ease',
			'ease-in-out': 'ease-in-out',
			'ease-out': 'ease-out',
			back: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
		};
		return map[ easing ] || 'ease-out';
	};

	function boot() {
		var sliders = document.querySelectorAll( '[data-vybog-slider]' );
		sliders.forEach( function ( root ) {
			new VybogSliderInstance( root );
		} );
	}

	if ( document.readyState === 'loading' ) {
		document.addEventListener( 'DOMContentLoaded', boot );
	} else {
		boot();
	}
} )();
