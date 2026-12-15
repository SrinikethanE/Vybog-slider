<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Reads/writes slider config (slides + layers + slider-level settings) as a
 * single JSON document stored in post meta '_vybog_config'. A single blob
 * (rather than one meta row per field) keeps the builder's save operation
 * atomic and fast.
 */
class Vybog_Data {

	const META_KEY = '_vybog_config';

	/**
	 * The shape of a brand-new slider with no slides yet.
	 */
	public static function default_config() {
		return array(
			'settings' => array(
				'width'         => 1200,
				'height'        => 600,
				'layoutType'    => 'slider',
				'sizing'        => 'auto',
				'customCss'     => '',
				'fullwidth'     => false,
				'autoplay'      => true,
				'autoplayDelay' => 5000,
				'loop'          => true,
				'arrows'        => true,
				'bullets'       => true,
				'swipe'         => true,
				'hideUnderWidth'=> 0,
				'hideOnDesktop' => false,
				'hideOnNotebook'=> false,
				'hideOnTablet'  => false,
				'hideOnMobile'  => false,
				// Device layouts inherit the desktop layout until enabled in the builder.
				'responsive'    => array(
					'notebook' => array( 'enabled' => false, 'width' => 1024, 'height' => 512 ),
					'tablet'   => array( 'enabled' => false, 'width' => 768,  'height' => 480 ),
					'mobile'   => array( 'enabled' => false, 'width' => 320,  'height' => 560 ),
				),
			),
			'slides'   => array(
				array(
					'id'         => 'slide-default-1',
					'background' => array(
						'type'  => 'color',
						'color' => '#222222',
						'fit'   => 'cover',
					),
					'transition' => 'fade',
					'duration'   => 5000,
					'layers'     => array(),
				),
			),
		);
	}

	public static function get_config( $slider_id ) {
		$raw = get_post_meta( $slider_id, self::META_KEY, true );

		if ( empty( $raw ) ) {
			return self::default_config();
		}

		if ( is_array( $raw ) ) {
			return self::sanitize_config( $raw );
		}

		$decoded = json_decode( $raw, true );

		// If direct decode failed, try with wp_unslash in case of double escaping
		if ( ! is_array( $decoded ) && is_string( $raw ) ) {
			$decoded = json_decode( wp_unslash( $raw ), true );
		}

		if ( ! is_array( $decoded ) ) {
			return self::default_config();
		}

		/*
		 * Settings contain nested responsive layouts. wp_parse_args() only
		 * merges the first level, so a slider saved before responsive support
		 * would lose the nested defaults on the public page. Run the same
		 * normalisation used on save instead, so the builder and renderer always
		 * receive the identical data shape.
		 */
		return self::sanitize_config( $decoded );
	}

	/**
	 * Sanitizes and saves a config array coming from the builder's AJAX save.
	 * Returns the sanitized config that was actually persisted.
	 */
	public static function save_config( $slider_id, $config ) {
		$clean   = self::sanitize_config( $config );
		$flags   = defined( 'JSON_INVALID_UTF8_SUBSTITUTE' ) ? JSON_INVALID_UTF8_SUBSTITUTE : 0;
		$encoded = wp_json_encode( $clean, $flags );
		if ( false === $encoded ) {
			$encoded = wp_json_encode( $clean, $flags | JSON_PARTIAL_OUTPUT_ON_ERROR );
		}
		if ( false !== $encoded ) {
			// Must use wp_slash() because update_metadata() calls wp_unslash() on strings,
			// which would strip backslashes from JSON quotes/styles and corrupt stored JSON.
			update_post_meta( $slider_id, self::META_KEY, wp_slash( $encoded ) );
		}
		return $clean;
	}

	/**
	 * Deep sanitization so arbitrary/hostile JSON posted to admin-ajax can
	 * never inject scripts or unexpected HTML into stored slider data.
	 */
	public static function sanitize_config( $config ) {
		$defaults = self::default_config();

		if ( ! is_array( $config ) ) {
			return $defaults;
		}

		$clean             = array();
		$raw_slides        = isset( $config['slides'] ) && is_array( $config['slides'] ) ? $config['slides'] : array();
		$clean['settings'] = self::sanitize_settings( isset( $config['settings'] ) ? $config['settings'] : array(), $defaults['settings'], $raw_slides );
		$clean['slides']   = array();

		if ( ! empty( $config['slides'] ) && is_array( $config['slides'] ) ) {
			foreach ( $config['slides'] as $slide ) {
				$clean['slides'][] = self::sanitize_slide( $slide );
			}
		}

		return $clean;
	}

	private static function sanitize_settings( $settings, $defaults, $slides = array() ) {
		$clean = $defaults;

		if ( ! is_array( $settings ) ) {
			return $clean;
		}

		if ( isset( $settings['width'] ) ) {
			$raw_w = trim( strval( $settings['width'] ) );
			$clean['width'] = preg_match( '/^(auto|[\d.]+(px|%|vw|rem|em)?)$/i', $raw_w ) ? $raw_w : ( absint( $settings['width'] ) ?: $defaults['width'] );
		} else {
			$clean['width'] = $defaults['width'];
		}
		if ( isset( $settings['height'] ) ) {
			$raw_h = trim( strval( $settings['height'] ) );
			$clean['height'] = preg_match( '/^(auto|[\d.]+(px|%|vh|rem|em)?)$/i', $raw_h ) ? $raw_h : ( absint( $settings['height'] ) ?: $defaults['height'] );
		} else {
			$clean['height'] = $defaults['height'];
		}

		$valid_types = array( 'slider', 'scene', 'carousel' );
		$clean['layoutType'] = isset( $settings['layoutType'] ) && in_array( $settings['layoutType'], $valid_types, true )
			? $settings['layoutType']
			: ( isset( $defaults['layoutType'] ) ? $defaults['layoutType'] : 'slider' );

		$valid_sizings = array( 'auto', 'fullwidth', 'fullscreen' );
		if ( isset( $settings['sizing'] ) && in_array( $settings['sizing'], $valid_sizings, true ) ) {
			$clean['sizing']    = $settings['sizing'];
			$clean['fullwidth'] = ( 'auto' !== $clean['sizing'] );
		} elseif ( isset( $settings['fullwidth'] ) ) {
			$clean['fullwidth'] = ! empty( $settings['fullwidth'] );
			$clean['sizing']    = $clean['fullwidth'] ? 'fullwidth' : 'auto';
		} else {
			$clean['sizing']    = isset( $defaults['sizing'] ) ? $defaults['sizing'] : 'auto';
			$clean['fullwidth'] = ( 'auto' !== $clean['sizing'] );
		}

		$clean['autoplay']      = ! empty( $settings['autoplay'] );
		$clean['autoplayDelay'] = isset( $settings['autoplayDelay'] ) ? absint( $settings['autoplayDelay'] ) : $defaults['autoplayDelay'];
		$clean['loop']          = ! empty( $settings['loop'] );
		$clean['arrows']        = ! empty( $settings['arrows'] );
		$clean['bullets']       = ! empty( $settings['bullets'] );
		$clean['swipe']         = ! empty( $settings['swipe'] );
		$clean['hideUnderWidth'] = isset( $settings['hideUnderWidth'] ) ? absint( $settings['hideUnderWidth'] ) : 0;
		$clean['hideOnDesktop']  = ! empty( $settings['hideOnDesktop'] );
		$clean['hideOnNotebook'] = ! empty( $settings['hideOnNotebook'] );
		$clean['hideOnTablet']   = ! empty( $settings['hideOnTablet'] );
		$clean['hideOnMobile']   = ! empty( $settings['hideOnMobile'] );
		$clean['customCss']     = isset( $settings['customCss'] ) ? wp_strip_all_tags( $settings['customCss'] ) : '';
		$clean['responsive']    = array();
		foreach ( array( 'notebook', 'tablet', 'mobile' ) as $device ) {
			$source = isset( $settings['responsive'][ $device ] ) && is_array( $settings['responsive'][ $device ] ) ? $settings['responsive'][ $device ] : array();
			$is_enabled = ! empty( $source['enabled'] );
			if ( ! $is_enabled && ! empty( $slides ) && is_array( $slides ) ) {
				foreach ( $slides as $sl ) {
					if ( ! empty( $sl['layers'] ) && is_array( $sl['layers'] ) ) {
						foreach ( $sl['layers'] as $ly ) {
							if ( ! empty( $ly['responsive'][ $device ] ) && ( is_array( $ly['responsive'][ $device ] ) || is_object( $ly['responsive'][ $device ] ) ) ) {
								$is_enabled = true;
								break 2;
							}
							if ( ! empty( $ly['modules'] ) && is_array( $ly['modules'] ) ) {
								foreach ( $ly['modules'] as $submod ) {
									if ( ! empty( $submod['responsive'][ $device ] ) && ( is_array( $submod['responsive'][ $device ] ) || is_object( $submod['responsive'][ $device ] ) ) ) {
										$is_enabled = true;
										break 3;
									}
								}
							}
						}
					}
				}
			}
			$raw_dw = isset( $source['width'] ) ? trim( strval( $source['width'] ) ) : '';
			$clean_dw = preg_match( '/^(auto|[\d.]+(px|%|vw|rem|em)?)$/i', $raw_dw ) ? $raw_dw : ( ! empty( $source['width'] ) ? max( 1, absint( $source['width'] ) ) : $defaults['responsive'][ $device ]['width'] );

			$raw_dh = isset( $source['height'] ) ? trim( strval( $source['height'] ) ) : '';
			$clean_dh = preg_match( '/^(auto|[\d.]+(px|%|vh|rem|em)?)$/i', $raw_dh ) ? $raw_dh : ( ! empty( $source['height'] ) ? max( 1, absint( $source['height'] ) ) : $defaults['responsive'][ $device ]['height'] );

			$clean['responsive'][ $device ] = array(
				'enabled' => $is_enabled,
				'width'   => $clean_dw,
				'height'  => $clean_dh,
			);
		}

		return $clean;
	}

	private static function sanitize_slide( $slide ) {
		if ( ! is_array( $slide ) ) {
			$slide = array();
		}

		$clean = array(
			'id'         => isset( $slide['id'] ) ? sanitize_key( $slide['id'] ) : 'slide-' . wp_generate_password( 8, false ),
			'title'      => isset( $slide['title'] ) ? sanitize_text_field( $slide['title'] ) : '',
			'hidden'     => ! empty( $slide['hidden'] ),
			'background' => array(
				'type'          => ( isset( $slide['background']['type'] ) && in_array( $slide['background']['type'], array( 'image', 'color', 'video', 'url' ), true ) )
					? $slide['background']['type']
					: 'color',
				'image'         => isset( $slide['background']['image'] ) ? esc_url_raw( $slide['background']['image'] ) : '',
				'color'         => isset( $slide['background']['color'] ) ? self::sanitize_color( $slide['background']['color'] ) : '#111111',
				'fit'           => ( isset( $slide['background']['fit'] ) && in_array( $slide['background']['fit'], array( 'cover', 'contain' ), true ) )
					? $slide['background']['fit']
					: 'cover',
				// Video background fields
				'videoSrc'      => isset( $slide['background']['videoSrc'] ) ? esc_url_raw( $slide['background']['videoSrc'] ) : '',
				'videoAutoplay' => ! empty( $slide['background']['videoAutoplay'] ),
				'videoLoop'     => ! empty( $slide['background']['videoLoop'] ),
				'videoMuted'    => isset( $slide['background']['videoMuted'] ) ? (bool) $slide['background']['videoMuted'] : true,
				// URL background fields
				'url'           => isset( $slide['background']['url'] ) ? esc_url_raw( $slide['background']['url'] ) : '',
				'urlMediaType'  => ( isset( $slide['background']['urlMediaType'] ) && in_array( $slide['background']['urlMediaType'], array( 'image', 'video' ), true ) )
					? $slide['background']['urlMediaType']
					: 'image',
				// Background Overlay fields
				'overlayEnabled' => isset( $slide['background']['overlayEnabled'] ) 
					? ! empty( $slide['background']['overlayEnabled'] ) 
					: ( isset( $slide['background']['overlayOpacity'] ) && intval( $slide['background']['overlayOpacity'] ) > 0 ),
				'overlayColor'   => isset( $slide['background']['overlayColor'] ) ? self::sanitize_color( $slide['background']['overlayColor'] ) : '#000000',
				'overlayOpacity' => isset( $slide['background']['overlayOpacity'] ) ? min( 100, max( 0, absint( $slide['background']['overlayOpacity'] ) ) ) : 0,
				'overlayGradient'=> ( isset( $slide['background']['overlayGradient'] ) && in_array( $slide['background']['overlayGradient'], array( 'none', 'left-to-right', 'right-to-left', 'top-to-bottom', 'bottom-to-top' ), true ) )
					? $slide['background']['overlayGradient']
					: 'none',
				'overlayColor2'  => isset( $slide['background']['overlayColor2'] ) ? self::sanitize_color( $slide['background']['overlayColor2'] ) : 'transparent',
				// Cinematic Color Reveal (B&W to Color)
				'colorReveal'        => ! empty( $slide['background']['colorReveal'] ),
				'colorRevealDuration'=> isset( $slide['background']['colorRevealDuration'] ) ? absint( $slide['background']['colorRevealDuration'] ) : 5000,
				'colorRevealDelay'   => isset( $slide['background']['colorRevealDelay'] ) ? absint( $slide['background']['colorRevealDelay'] ) : 2400,
				// Background Zoom / Ken Burns Animation
				'kenBurns'           => ! empty( $slide['background']['kenBurns'] ),
				'kenBurnsType'       => ( isset( $slide['background']['kenBurnsType'] ) && in_array( $slide['background']['kenBurnsType'], array( 'zoom-in', 'zoom-out', 'pan-zoom-in', 'pan-zoom-out' ), true ) )
					? $slide['background']['kenBurnsType']
					: 'zoom-in',
				'kenBurnsDuration'   => isset( $slide['background']['kenBurnsDuration'] ) ? min( 60000, max( 1000, absint( $slide['background']['kenBurnsDuration'] ) ) ) : 10000,
				'kenBurnsStartScale' => isset( $slide['background']['kenBurnsStartScale'] ) ? min( 2.0, max( 1.0, floatval( $slide['background']['kenBurnsStartScale'] ) ) ) : 1.0,
				'kenBurnsEndScale'   => isset( $slide['background']['kenBurnsEndScale'] ) ? min( 2.5, max( 1.0, floatval( $slide['background']['kenBurnsEndScale'] ) ) ) : 1.15,
				'kenBurnsOrigin'     => ( isset( $slide['background']['kenBurnsOrigin'] ) && in_array( $slide['background']['kenBurnsOrigin'], array( 'center center', 'center top', 'center bottom', 'left center', 'right center', 'left top', 'right bottom' ), true ) )
					? $slide['background']['kenBurnsOrigin']
					: 'center center',
				'kenBurnsLoop'       => ! empty( $slide['background']['kenBurnsLoop'] ),
			),
			'transition' => ( isset( $slide['transition'] ) && in_array( $slide['transition'], array(
				'fade',
				'emerge-color',
				'slide',
				'slide-vertical',
				'zoom',
				'zoom-out',
				'flip-horizontal',
				'flip-vertical',
				'cube',
				'rotate',
				'skew',
				'parallax',
				'none',
			), true ) )
				? $slide['transition']
				: 'fade',
			'transitionDuration' => isset( $slide['transitionDuration'] ) ? min( 5000, max( 100, absint( $slide['transitionDuration'] ) ) ) : 600,
			'transitionEasing'   => ( isset( $slide['transitionEasing'] ) && in_array( $slide['transitionEasing'], array(
				'ease',
				'ease-in-out',
				'ease-out',
				'ease-in',
				'linear',
				'spring',
				'back',
			), true ) )
				? $slide['transitionEasing']
				: 'ease',
			'duration'   => isset( $slide['duration'] ) ? absint( $slide['duration'] ) : 5000,
			'layers'     => array(),
		);

		if ( ! empty( $slide['layers'] ) && is_array( $slide['layers'] ) ) {
			foreach ( $slide['layers'] as $layer ) {
				$clean['layers'][] = self::sanitize_layer( $layer );
			}
		}

		return $clean;
	}

	private static function sanitize_layer( $layer ) {
		if ( ! is_array( $layer ) ) {
			$layer = array();
		}

		$type = isset( $layer['type'] ) && in_array( $layer['type'], array( 'text', 'richtext', 'image', 'button', 'shape', 'video', 'counter', 'container' ), true )
			? $layer['type']
			: 'text';

		$clean = array(
			'id'             => isset( $layer['id'] ) ? sanitize_key( $layer['id'] ) : 'layer-' . wp_generate_password( 8, false ),
			'type'           => $type,
			'content'        => isset( $layer['content'] ) ? wp_kses_post( self::normalize_content( $layer['content'] ) ) : '',
			'href'           => isset( $layer['href'] ) ? esc_url_raw( $layer['href'] ) : '',
			'linkTarget'     => ( isset( $layer['linkTarget'] ) && in_array( $layer['linkTarget'], array( '_self', '_blank' ), true ) )
				? $layer['linkTarget']
				: '_self',
			'src'            => isset( $layer['src'] ) ? esc_url_raw( $layer['src'] ) : '',
			// Text-layer semantic tag (div, p, h1–h6, strong, b)
			'textTag'        => ( isset( $layer['textTag'] ) && in_array( $layer['textTag'], array( 'div', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'strong', 'b' ), true ) )
				? $layer['textTag']
				: 'p',
			// Text-layer link
			'textLink'       => isset( $layer['textLink'] ) ? esc_url_raw( $layer['textLink'] ) : '',
			'textLinkTarget' => ( isset( $layer['textLinkTarget'] ) && in_array( $layer['textLinkTarget'], array( '_self', '_blank' ), true ) )
				? $layer['textLinkTarget']
				: '_self',
			// Video-specific fields
			'videoSrc'  => isset( $layer['videoSrc'] ) ? esc_url_raw( $layer['videoSrc'] ) : '',
			'videoType' => ( isset( $layer['videoType'] ) && in_array( $layer['videoType'], array( 'url', 'media' ), true ) )
				? $layer['videoType']
				: 'url',
			'poster'    => isset( $layer['poster'] ) ? esc_url_raw( $layer['poster'] ) : '',
			'autoplay'  => ! empty( $layer['autoplay'] ),
			'loop'      => ! empty( $layer['loop'] ),
			'muted'     => isset( $layer['muted'] ) ? (bool) $layer['muted'] : true,
			'style'     => array(
				'x'        => isset( $layer['style']['x'] ) ? floatval( $layer['style']['x'] ) : 50,
				'y'        => isset( $layer['style']['y'] ) ? floatval( $layer['style']['y'] ) : 50,
				'fontSize' => isset( $layer['style']['fontSize'] ) ? absint( $layer['style']['fontSize'] ) : 32,
				'lineHeight'=> isset( $layer['style']['lineHeight'] ) ? min( 5, max( 0.5, floatval( $layer['style']['lineHeight'] ) ) ) : 1.2,
				'color'    => isset( $layer['style']['color'] ) ? self::sanitize_color( $layer['style']['color'] ) : '#ffffff',
				'bgColor'  => isset( $layer['style']['bgColor'] ) ? self::sanitize_color( $layer['style']['bgColor'] ) : '',
				'weight'   => ( isset( $layer['style']['weight'] ) && in_array( $layer['style']['weight'], array( '400', '600', '700' ), true ) )
					? $layer['style']['weight']
					: '600',
				'width'    => isset( $layer['style']['width'] ) ? ( preg_match( '/^(auto|[\d.]+(px|%|vw|em|rem)?)$/i', trim( strval( $layer['style']['width'] ) ) ) ? trim( strval( $layer['style']['width'] ) ) : 0 ) : 0,
				'height'   => isset( $layer['style']['height'] ) ? ( preg_match( '/^(auto|[\d.]+(px|%|vh|em|rem)?)$/i', trim( strval( $layer['style']['height'] ) ) ) ? trim( strval( $layer['style']['height'] ) ) : 0 ) : 0,
				'maxWidth' => isset( $layer['style']['maxWidth'] ) ? ( preg_match( '/^(none|auto|[\d.]+(px|%|vw|em|rem)?)$/i', trim( strval( $layer['style']['maxWidth'] ) ) ) ? trim( strval( $layer['style']['maxWidth'] ) ) : '' ) : '',
				'flex'     => isset( $layer['style']['flex'] ) ? sanitize_text_field( $layer['style']['flex'] ) : '0 0 auto',
				'fontFamily' => isset( $layer['style']['fontFamily'] ) ? sanitize_text_field( $layer['style']['fontFamily'] ) : '',
				'textAlign' => ( isset( $layer['style']['textAlign'] ) && in_array( $layer['style']['textAlign'], array( 'left', 'center', 'right', 'justify' ), true ) ) ? $layer['style']['textAlign'] : '',
				'fontStyle' => ( isset( $layer['style']['fontStyle'] ) && in_array( $layer['style']['fontStyle'], array( 'normal', 'italic', 'oblique' ), true ) ) ? $layer['style']['fontStyle'] : '',
				'textDecoration' => ( isset( $layer['style']['textDecoration'] ) && in_array( $layer['style']['textDecoration'], array( 'none', 'underline', 'line-through' ), true ) ) ? $layer['style']['textDecoration'] : '',
				'textTransform' => ( isset( $layer['style']['textTransform'] ) && in_array( $layer['style']['textTransform'], array( 'none', 'uppercase', 'lowercase', 'capitalize' ), true ) ) ? $layer['style']['textTransform'] : '',
				'letterSpacing' => isset( $layer['style']['letterSpacing'] ) ? sanitize_text_field( $layer['style']['letterSpacing'] ) : '',
				// Button styling & hover options
				'bgType'        => ( isset( $layer['style']['bgType'] ) && in_array( $layer['style']['bgType'], array( 'solid', 'gradient' ), true ) ) ? $layer['style']['bgType'] : '',
				'gradientEnable'=> ! empty( $layer['style']['gradientEnable'] ),
				'gradientDirection' => isset( $layer['style']['gradientDirection'] ) ? sanitize_text_field( $layer['style']['gradientDirection'] ) : '',
				'gradientStart' => isset( $layer['style']['gradientStart'] ) ? self::sanitize_color( $layer['style']['gradientStart'] ) : '',
				'gradientEnd'   => isset( $layer['style']['gradientEnd'] ) ? self::sanitize_color( $layer['style']['gradientEnd'] ) : '',
				'borderRadius'  => isset( $layer['style']['borderRadius'] ) ? ( preg_match( '/^[\d.]+(px|%|em|rem)?$/', trim( strval( $layer['style']['borderRadius'] ) ) ) ? trim( strval( $layer['style']['borderRadius'] ) ) : sanitize_text_field( $layer['style']['borderRadius'] ) ) : '',
				'borderStyle'   => ( isset( $layer['style']['borderStyle'] ) && in_array( $layer['style']['borderStyle'], array( 'none', 'solid', 'dashed', 'dotted', 'double' ), true ) ) ? $layer['style']['borderStyle'] : '',
				'borderWidth'   => isset( $layer['style']['borderWidth'] ) ? sanitize_text_field( $layer['style']['borderWidth'] ) : '',
				'borderColor'   => isset( $layer['style']['borderColor'] ) ? self::sanitize_color( $layer['style']['borderColor'] ) : '',
				'hoverBgType'   => ( isset( $layer['style']['hoverBgType'] ) && in_array( $layer['style']['hoverBgType'], array( 'none', 'solid', 'gradient' ), true ) ) ? $layer['style']['hoverBgType'] : '',
				'hoverBgColor'  => isset( $layer['style']['hoverBgColor'] ) ? self::sanitize_color( $layer['style']['hoverBgColor'] ) : '',
				'hoverGradientEnable' => ! empty( $layer['style']['hoverGradientEnable'] ),
				'hoverGradientDirection' => isset( $layer['style']['hoverGradientDirection'] ) ? sanitize_text_field( $layer['style']['hoverGradientDirection'] ) : '',
				'hoverGradientStart' => isset( $layer['style']['hoverGradientStart'] ) ? self::sanitize_color( $layer['style']['hoverGradientStart'] ) : '',
				'hoverGradientEnd'   => isset( $layer['style']['hoverGradientEnd'] ) ? self::sanitize_color( $layer['style']['hoverGradientEnd'] ) : '',
				'hoverColor'    => isset( $layer['style']['hoverColor'] ) ? self::sanitize_color( $layer['style']['hoverColor'] ) : '',
				'hoverBorderColor' => isset( $layer['style']['hoverBorderColor'] ) ? self::sanitize_color( $layer['style']['hoverBorderColor'] ) : '',
			),
			'anim'      => array(
				'in'       => self::sanitize_anim_type( $layer, 'in' ),
				'out'      => self::sanitize_anim_type( $layer, 'out' ),
				'delay'    => isset( $layer['anim']['delay'] ) ? absint( $layer['anim']['delay'] ) : 0,
				'duration' => isset( $layer['anim']['duration'] ) ? absint( $layer['anim']['duration'] ) : 600,
				'easing'   => ( isset( $layer['anim']['easing'] ) && in_array( $layer['anim']['easing'], array( 'linear', 'ease', 'ease-in-out', 'ease-out', 'back' ), true ) )
					? $layer['anim']['easing']
					: 'ease-out',
			),
			'responsive' => self::sanitize_layer_responsive( $layer ),
			'advanced'   => self::sanitize_layer_advanced( isset( $layer['advanced'] ) ? $layer['advanced'] : array() ),
		);

		if ( 'shape' === $type || ! empty( $layer['shapeProps'] ) ) {
			$clean['shapeProps'] = self::sanitize_shape_props( isset( $layer['shapeProps'] ) ? $layer['shapeProps'] : array() );
		}

		if ( 'counter' === $type || ! empty( $layer['counterProps'] ) ) {
			$clean['counterProps'] = self::sanitize_counter_props( isset( $layer['counterProps'] ) ? $layer['counterProps'] : array() );
		}

		if ( 'container' === $type ) {
			$cp = isset( $layer['containerProps'] ) && is_array( $layer['containerProps'] ) ? $layer['containerProps'] : array();
			$clean['containerProps'] = array(
				'flexDirection'  => ( isset( $cp['flexDirection'] ) && in_array( $cp['flexDirection'], array( 'row', 'column', 'row-reverse', 'column-reverse' ), true ) ) ? $cp['flexDirection'] : 'row',
				'justifyContent' => ( isset( $cp['justifyContent'] ) && in_array( $cp['justifyContent'], array( 'flex-start', 'center', 'flex-end', 'space-between', 'space-around', 'space-evenly' ), true ) ) ? $cp['justifyContent'] : 'flex-start',
				'alignItems'     => ( isset( $cp['alignItems'] ) && in_array( $cp['alignItems'], array( 'stretch', 'flex-start', 'center', 'flex-end' ), true ) ) ? $cp['alignItems'] : 'center',
				'gap'            => isset( $cp['gap'] ) ? absint( $cp['gap'] ) : 15,
				'padding'        => isset( $cp['padding'] ) ? sanitize_text_field( $cp['padding'] ) : '20px',
				'paddingTop'     => isset( $cp['paddingTop'] ) ? sanitize_text_field( $cp['paddingTop'] ) : '',
				'paddingRight'   => isset( $cp['paddingRight'] ) ? sanitize_text_field( $cp['paddingRight'] ) : '',
				'paddingBottom'  => isset( $cp['paddingBottom'] ) ? sanitize_text_field( $cp['paddingBottom'] ) : '',
				'paddingLeft'    => isset( $cp['paddingLeft'] ) ? sanitize_text_field( $cp['paddingLeft'] ) : '',
				'marginTop'      => isset( $cp['marginTop'] ) && preg_match( '/^(auto|-?[\d.]+(px|%|em|rem)?)$/i', trim( $cp['marginTop'] ) ) ? trim( $cp['marginTop'] ) : '',
				'marginRight'    => isset( $cp['marginRight'] ) && preg_match( '/^(auto|-?[\d.]+(px|%|em|rem)?)$/i', trim( $cp['marginRight'] ) ) ? trim( $cp['marginRight'] ) : '',
				'marginBottom'   => isset( $cp['marginBottom'] ) && preg_match( '/^(auto|-?[\d.]+(px|%|em|rem)?)$/i', trim( $cp['marginBottom'] ) ) ? trim( $cp['marginBottom'] ) : '',
				'marginLeft'     => isset( $cp['marginLeft'] ) && preg_match( '/^(auto|-?[\d.]+(px|%|em|rem)?)$/i', trim( $cp['marginLeft'] ) ) ? trim( $cp['marginLeft'] ) : '',
				'width'          => isset( $cp['width'] ) ? ( preg_match( '/^(auto|[\d.]+(px|%|vw|em|rem)?)$/i', trim( $cp['width'] ) ) ? trim( $cp['width'] ) : '' ) : '',
				'maxWidth'       => isset( $cp['maxWidth'] ) ? ( preg_match( '/^(none|auto|[\d.]+(px|%|vw|em|rem)?)$/i', trim( $cp['maxWidth'] ) ) ? trim( $cp['maxWidth'] ) : '' ) : '',
				'bgColor'        => isset( $cp['bgColor'] ) ? self::sanitize_color( $cp['bgColor'] ) : 'rgba(0, 0, 0, 0.4)',
				'borderWidth'    => isset( $cp['borderWidth'] ) ? sanitize_text_field( $cp['borderWidth'] ) : '1px',
				'borderStyle'    => ( isset( $cp['borderStyle'] ) && in_array( $cp['borderStyle'], array( 'none', 'solid', 'dashed', 'dotted', 'double' ), true ) ) ? $cp['borderStyle'] : 'solid',
				'borderColor'    => isset( $cp['borderColor'] ) ? self::sanitize_color( $cp['borderColor'] ) : 'rgba(255, 255, 255, 0.15)',
				'borderRadius'   => isset( $cp['borderRadius'] ) ? sanitize_text_field( $cp['borderRadius'] ) : '8px',
				'boxShadow'      => isset( $cp['boxShadow'] ) ? preg_replace( '/[<>"\']/', '', $cp['boxShadow'] ) : '',
			);

			$clean['modules'] = array();
			if ( ! empty( $layer['modules'] ) && is_array( $layer['modules'] ) ) {
				foreach ( $layer['modules'] as $mod ) {
					$clean['modules'][] = self::sanitize_layer( $mod );
				}
			}
		}

		return $clean;
	}

	private static function sanitize_shape_props( $sp ) {
		if ( ! is_array( $sp ) ) {
			$sp = array();
		}
		$valid_shapes = array( 'rectangle', 'rounded', 'circle', 'line-h', 'line-v', 'triangle', 'diamond', 'pentagon', 'hexagon', 'star', 'arrow-right', 'parallelogram' );
		$valid_fills  = array( 'solid', 'gradient', 'radial', 'none' );
		$valid_blends = array( 'normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten', 'soft-light', 'color-dodge', 'difference' );
		$valid_dirs   = array( 'to right', 'to left', 'to bottom', 'to top', '135deg', '45deg', '225deg', '315deg' );

		$sanitize_radius = function ( $v, $fallback = '0px' ) {
			$v = trim( strval( $v ) );
			return preg_match( '/^[\d.]+(px|%|em|rem)?$/i', $v ) ? ( is_numeric( $v ) ? $v . 'px' : $v ) : $fallback;
		};

		return array(
			'shapeType'         => ( isset( $sp['shapeType'] ) && in_array( $sp['shapeType'], $valid_shapes, true ) ) ? $sp['shapeType'] : 'rectangle',
			'fillType'          => ( isset( $sp['fillType'] ) && in_array( $sp['fillType'], $valid_fills, true ) ) ? $sp['fillType'] : 'solid',
			'bgColor'           => isset( $sp['bgColor'] ) && '' !== trim( strval( $sp['bgColor'] ) ) ? self::sanitize_color( $sp['bgColor'] ) : 'rgba(255, 255, 255, 0.2)',
			'gradientStart'     => ! empty( $sp['gradientStart'] ) ? self::sanitize_color( $sp['gradientStart'] ) : '#2563eb',
			'gradientEnd'       => ! empty( $sp['gradientEnd'] ) ? self::sanitize_color( $sp['gradientEnd'] ) : '#7c3aed',
			'gradientDirection' => ( isset( $sp['gradientDirection'] ) && in_array( $sp['gradientDirection'], $valid_dirs, true ) ) ? $sp['gradientDirection'] : '135deg',
			'shapeImage'        => isset( $sp['shapeImage'] ) ? esc_url_raw( $sp['shapeImage'] ) : '',
			'shapeImageFit'     => ( isset( $sp['shapeImageFit'] ) && in_array( $sp['shapeImageFit'], array( 'cover', 'contain' ), true ) ) ? $sp['shapeImageFit'] : 'cover',
			'borderStyle'       => ( isset( $sp['borderStyle'] ) && in_array( $sp['borderStyle'], array( 'none', 'solid', 'dashed', 'dotted', 'double' ), true ) ) ? $sp['borderStyle'] : 'none',
			'borderWidth'       => isset( $sp['borderWidth'] ) ? min( 50, max( 0, absint( $sp['borderWidth'] ) ) ) : 0,
			'borderColor'       => ! empty( $sp['borderColor'] ) ? self::sanitize_color( $sp['borderColor'] ) : '#ffffff',
			'cornerTL'          => isset( $sp['cornerTL'] ) ? $sanitize_radius( $sp['cornerTL'], '0px' ) : '0px',
			'cornerTR'          => isset( $sp['cornerTR'] ) ? $sanitize_radius( $sp['cornerTR'], '0px' ) : '0px',
			'cornerBR'          => isset( $sp['cornerBR'] ) ? $sanitize_radius( $sp['cornerBR'], '0px' ) : '0px',
			'cornerBL'          => isset( $sp['cornerBL'] ) ? $sanitize_radius( $sp['cornerBL'], '0px' ) : '0px',
			'boxShadow'         => isset( $sp['boxShadow'] ) ? preg_replace( '/[<>"\']/', '', trim( strval( $sp['boxShadow'] ) ) ) : '',
			'opacity'           => isset( $sp['opacity'] ) ? min( 100, max( 0, absint( $sp['opacity'] ) ) ) : 100,
			'backdropBlur'      => isset( $sp['backdropBlur'] ) ? min( 50, max( 0, absint( $sp['backdropBlur'] ) ) ) : 0,
			'blendMode'         => ( isset( $sp['blendMode'] ) && in_array( $sp['blendMode'], $valid_blends, true ) ) ? $sp['blendMode'] : 'normal',
			'rotate'            => isset( $sp['rotate'] ) ? min( 360, max( -360, floatval( $sp['rotate'] ) ) ) : 0,
			'skewX'             => isset( $sp['skewX'] ) ? min( 60, max( -60, floatval( $sp['skewX'] ) ) ) : 0,
			'skewY'             => isset( $sp['skewY'] ) ? min( 60, max( -60, floatval( $sp['skewY'] ) ) ) : 0,
			'overflow'          => ( isset( $sp['overflow'] ) && in_array( $sp['overflow'], array( 'hidden', 'visible' ), true ) ) ? $sp['overflow'] : 'hidden',
			'hoverEnabled'      => ! empty( $sp['hoverEnabled'] ),
			'hoverBgColor'      => ! empty( $sp['hoverBgColor'] ) ? self::sanitize_color( $sp['hoverBgColor'] ) : '#3b82f6',
			'hoverBorderColor'  => ! empty( $sp['hoverBorderColor'] ) ? self::sanitize_color( $sp['hoverBorderColor'] ) : '#ffffff',
			'hoverScale'        => isset( $sp['hoverScale'] ) ? min( 2.0, max( 0.5, floatval( $sp['hoverScale'] ) ) ) : 1.0,
			'hoverOpacity'      => isset( $sp['hoverOpacity'] ) ? min( 100, max( 0, absint( $sp['hoverOpacity'] ) ) ) : 100,
			'hoverDuration'     => isset( $sp['hoverDuration'] ) ? min( 3000, max( 0, absint( $sp['hoverDuration'] ) ) ) : 300,
		);
	}

	private static function sanitize_counter_props( $cp ) {
		if ( ! is_array( $cp ) ) {
			$cp = array();
		}

		$valid_separators = array( '', ',', '.', ' ' );
		$valid_easings    = array( 'easeOut', 'linear', 'easeInOut' );
		$valid_positions  = array( 'bottom', 'top' );

		$separator = isset( $cp['separator'] ) ? strval( $cp['separator'] ) : ',';
		if ( ! in_array( $separator, $valid_separators, true ) ) {
			$separator = ',';
		}

		return array(
			'startValue'    => isset( $cp['startValue'] ) && is_numeric( $cp['startValue'] ) ? floatval( $cp['startValue'] ) : 0,
			'endValue'      => isset( $cp['endValue'] ) && is_numeric( $cp['endValue'] ) ? floatval( $cp['endValue'] ) : 1000,
			'duration'      => isset( $cp['duration'] ) ? min( 20000, max( 100, absint( $cp['duration'] ) ) ) : 2000,
			'decimals'      => isset( $cp['decimals'] ) ? min( 4, max( 0, absint( $cp['decimals'] ) ) ) : 0,
			'separator'     => $separator,
			'easing'        => ( isset( $cp['easing'] ) && in_array( $cp['easing'], $valid_easings, true ) ) ? $cp['easing'] : 'easeOut',
			'prefix'        => isset( $cp['prefix'] ) ? sanitize_text_field( $cp['prefix'] ) : '',
			'suffix'        => isset( $cp['suffix'] ) ? sanitize_text_field( $cp['suffix'] ) : '+',
			'title'         => isset( $cp['title'] ) ? sanitize_text_field( $cp['title'] ) : '',
			'titlePosition' => ( isset( $cp['titlePosition'] ) && in_array( $cp['titlePosition'], $valid_positions, true ) ) ? $cp['titlePosition'] : 'bottom',
			'titleSize'     => isset( $cp['titleSize'] ) ? min( 120, max( 8, absint( $cp['titleSize'] ) ) ) : 16,
			'titleColor'    => ! empty( $cp['titleColor'] ) ? self::sanitize_color( $cp['titleColor'] ) : '#cbd5e1',
			'gap'           => isset( $cp['gap'] ) ? min( 100, max( 0, absint( $cp['gap'] ) ) ) : 6,
		);
	}

	private static function sanitize_layer_advanced( $adv ) {
		if ( ! is_array( $adv ) ) {
			$adv = array();
		}

		$clean = array();

		// Spacing — allow CSS length values like "10px", "5%", "1em", etc.
		$spacing_keys = array(
			'marginTop', 'marginRight', 'marginBottom', 'marginLeft',
			'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
		);
		foreach ( $spacing_keys as $key ) {
			$val = isset( $adv[ $key ] ) ? trim( $adv[ $key ] ) : '';
			$clean[ $key ] = preg_match( '/^(auto|-?[\d.]+(px|%|em|rem|vh|vw)?)$/i', $val ) ? $val : '';
		}

		// Z-index — integer (may be negative)
		$clean['zIndex'] = isset( $adv['zIndex'] ) && '' !== $adv['zIndex'] ? intval( $adv['zIndex'] ) : '';

		// Position
		$clean['position'] = ( isset( $adv['position'] ) && in_array( $adv['position'], array( '', 'relative', 'absolute', 'fixed', 'sticky' ), true ) )
			? $adv['position']
			: '';

		// Opacity — 0.0 – 1.0
		if ( isset( $adv['opacity'] ) && '' !== $adv['opacity'] ) {
			$clean['opacity'] = min( 1, max( 0, floatval( $adv['opacity'] ) ) );
		} else {
			$clean['opacity'] = '';
		}

		// Border
		$clean['borderStyle'] = ( isset( $adv['borderStyle'] ) && in_array( $adv['borderStyle'], array( 'none', 'solid', 'dashed', 'dotted', 'double' ), true ) )
			? $adv['borderStyle']
			: 'none';
		$bw = isset( $adv['borderWidth'] ) ? trim( $adv['borderWidth'] ) : '';
		$clean['borderWidth'] = preg_match( '/^[\d.]+(px|em|rem)?$/', $bw ) ? $bw : '';
		$clean['borderColor'] = isset( $adv['borderColor'] ) ? self::sanitize_color( $adv['borderColor'] ) : '';
		$br = isset( $adv['borderRadius'] ) ? trim( $adv['borderRadius'] ) : '';
		$clean['borderRadius'] = preg_match( '/^[\d.]+(px|%|em|rem)?$/', $br ) ? $br : '';

		// Box shadow — free-form but strip anything that looks like script injection
		$bs = isset( $adv['boxShadow'] ) ? trim( $adv['boxShadow'] ) : '';
		$clean['boxShadow'] = preg_replace( '/[<>"\']/', '', $bs );

		// CSS ID — valid HTML id (no spaces, no leading #)
		$clean['cssId'] = isset( $adv['cssId'] ) ? sanitize_html_class( ltrim( trim( $adv['cssId'] ), '#' ) ) : '';

		// CSS Classes — space-separated list of class names
		$raw_classes = isset( $adv['cssClasses'] ) ? trim( $adv['cssClasses'] ) : '';
		if ( '' !== $raw_classes ) {
			$parts = preg_split( '/\s+/', ltrim( $raw_classes, '.' ) );
			$parts = array_map( 'sanitize_html_class', array_filter( $parts ) );
			$clean['cssClasses'] = implode( ' ', $parts );
		} else {
			$clean['cssClasses'] = '';
		}

		// Custom inline CSS — strip tags but allow CSS property syntax
		$custom = isset( $adv['customCss'] ) ? trim( $adv['customCss'] ) : '';
		$clean['customCss'] = wp_strip_all_tags( $custom );

		// Width / alignSelf / order (layout helpers)
		$w = isset( $adv['width'] ) ? trim( $adv['width'] ) : '';
		$clean['width'] = preg_match( '/^[\d.]+(px|%|em|rem|vw)?$/', $w ) ? $w : '';
		$clean['alignSelf'] = ( isset( $adv['alignSelf'] ) && in_array( $adv['alignSelf'], array( '', 'auto', 'flex-start', 'flex-end', 'center', 'stretch', 'baseline' ), true ) )
			? $adv['alignSelf']
			: '';
		$clean['order'] = isset( $adv['order'] ) && '' !== $adv['order'] ? intval( $adv['order'] ) : '';

		return $clean;
	}

	private static function sanitize_layer_responsive( $layer ) {
		$clean = array();
		$allowed = array( 'x', 'y', 'fontSize', 'lineHeight', 'color', 'bgColor', 'weight', 'width', 'height', 'fontFamily', 'textAlign' );
		foreach ( array( 'notebook', 'tablet', 'mobile' ) as $device ) {
			if ( empty( $layer['responsive'][ $device ] ) || ! is_array( $layer['responsive'][ $device ] ) ) {
				continue;
			}
			$source = $layer['responsive'][ $device ];
			$style  = array();
			foreach ( $allowed as $key ) {
				if ( ! array_key_exists( $key, $source ) ) {
					continue;
				}
				if ( in_array( $key, array( 'x', 'y' ), true ) ) {
					$style[ $key ] = min( 100, max( 0, floatval( $source[ $key ] ) ) );
				} elseif ( 'fontSize' === $key ) {
					$style[ $key ] = absint( $source[ $key ] );
				} elseif ( in_array( $key, array( 'width', 'height' ), true ) ) {
					$raw_dim = trim( strval( $source[ $key ] ) );
					if ( preg_match( '/^(auto|[\d.]+(px|%|vw|vh|em|rem)?)$/i', $raw_dim ) ) {
						$style[ $key ] = $raw_dim;
					} else {
						$style[ $key ] = absint( $source[ $key ] );
					}
				} elseif ( 'lineHeight' === $key ) {
					$style[ $key ] = min( 5, max( 0.5, floatval( $source[ $key ] ) ) );
				} elseif ( in_array( $key, array( 'color', 'bgColor' ), true ) ) {
					$style[ $key ] = self::sanitize_color( $source[ $key ] );
				} elseif ( 'weight' === $key && in_array( strval( $source[ $key ] ), array( '300', '400', '500', '600', '700', '800', '900', 'normal', 'bold' ), true ) ) {
					$style[ $key ] = strval( $source[ $key ] );
				} elseif ( 'textAlign' === $key && in_array( $source[ $key ], array( 'left', 'center', 'right', 'justify' ), true ) ) {
					$style[ $key ] = $source[ $key ];
				} elseif ( 'fontFamily' === $key ) {
					$style[ $key ] = sanitize_text_field( $source[ $key ] );
				}
			}
			$style['hidden'] = ! empty( $source['hidden'] );
			$clean[ $device ] = $style;
		}
		return ! empty( $clean ) ? $clean : (object) array();
	}

	private static function sanitize_anim_type( $layer, $key ) {
		$allowed = array( 'none', 'fade', 'fade-out-delayed', 'grayscale-to-color', 'slide-left', 'slide-right', 'slide-up', 'slide-down', 'zoom' );
		$val     = isset( $layer['anim'][ $key ] ) ? $layer['anim'][ $key ] : 'fade';
		return in_array( $val, $allowed, true ) ? $val : 'fade';
	}

	public static function sanitize_color( $color ) {
		$color = trim( $color );
		if ( empty( $color ) ) {
			return '';
		}
		if ( 'transparent' === strtolower( $color ) ) {
			return 'transparent';
		}
		// Check if hex (#FFF, #FFFFFF, #FFFFFFFF)
		if ( preg_match( '/^#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/', $color ) ) {
			return $color;
		}
		// Check if rgb or rgba
		if ( preg_match( '/^rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*(?:,\s*[0-9.]+\s*)?\)$/i', $color ) ) {
			return $color;
		}
		return '';
	}

	/**
	 * Cleans and normalizes layer content strings, repairing corrupted unslashed unicode
	 * entities (e.g. u2019 -> ’, u201c -> “, u201d -> ”, u2014 -> —), accidental 'n' artifacts
	 * from unescaped newlines, and unslashed line breaks between tags and sentences.
	 */
	public static function normalize_content( $content ) {
		if ( empty( $content ) || ! is_string( $content ) ) {
			return $content;
		}

		// 1. Decode unicode escapes without backslash (e.g. u2019, u201c, u201d, u2014)
		$unicode_map = array(
			'\\u2019' => '’',
			'u2019'   => '’',
			'\\u2018' => '‘',
			'u2018'   => '‘',
			'\\u201c' => '“',
			'u201c'   => '“',
			'\\u201d' => '”',
			'u201d'   => '”',
			'\\u2014' => ' — ',
			'u2014'   => ' — ',
			'\\u2013' => ' – ',
			'u2013'   => ' – ',
			'\\u00a0' => ' ',
			'u00a0'   => ' ',
			'\\u0026' => '&',
			'u0026'   => '&',
		);
		$content = str_replace( array_keys( $unicode_map ), array_values( $unicode_map ), $content );

		// 2. Remove accidental unslashed 'n' artifacts between tags (e.g. </h1>nnn<div>)
		$content = preg_replace( '/>\s*n+\s*</i', '><', $content );
		$content = preg_replace( '/(<\/[a-z0-9]+>)\s*n+/i', '$1', $content );
		$content = preg_replace( '/n+\s*(<[a-z0-9]+>)/i', '$1', $content );

		// 3. Fix unslashed newlines between sentences: '.nnOur name' -> '.</p><p>Our name'
		$content = preg_replace( '/\.\s*n+\s*([A-Z])/', '.</p><p>$1', $content );

		// 4. Fix unslashed inline breaks: ',nfamilies' -> ',<br> families'
		$content = preg_replace( '/,\s*n([a-z])/i', ',<br> $1', $content );

		// 5. Wrap orphan bold block after div only when not inside an anchor/paragraph
		if ( false === strpos( $content, '<a ' ) && false === strpos( $content, '<a>' ) ) {
			$content = preg_replace( '/(<\/div>)\s*(<strong|<b)/i', '$1<p>$2', $content );
		}
		$content = preg_replace( '/<p>\s*<\/p>/i', '', $content );

		// 6. Ensure closing tags if <p> opened and unclosed
		$trimmed = trim( $content );
		if ( false !== strpos( $content, '<p>' ) && ! preg_match( '/<\/[a-z0-9]+>$/i', $trimmed ) ) {
			$content .= '</p>';
		}

		return $content;
	}
}
