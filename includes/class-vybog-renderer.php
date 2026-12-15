<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Renders a slider's saved config into front-end markup. The DOM is kept
 * minimal (container + per-slide <div>s + per-layer <div>s); all animation
 * timing and transition logic lives in public/js/vybog-slider.js so this
 * class only needs to emit structure + a JSON boot payload.
 */
class Vybog_Renderer {

	public static function render( $slider_id ) {
		if ( get_post_type( $slider_id ) !== VYBOG_SLIDER_POST_TYPE ) {
			return '';
		}

		$config = Vybog_Data::get_config( $slider_id );
		return self::render_config( $slider_id, $config );
	}

	public static function render_config( $slider_id, $config ) {
		if ( empty( $config['slides'] ) ) {
			if ( current_user_can( 'edit_posts' ) ) {
				return '<p class="vybog-empty-notice">' . esc_html__( 'Vybog Slider: this slider has no slides yet.', 'vybog-slider' ) . '</p>';
			}
			return '';
		}

		$visible_slides = array_values(
			array_filter(
				$config['slides'],
				function ( $slide ) {
					return empty( $slide['hidden'] );
				}
			)
		);

		if ( empty( $visible_slides ) ) {
			return '';
		}

		wp_enqueue_style( 'vybog-slider-public' );
		wp_enqueue_script( 'vybog-slider-public' );

		$fonts_link_tag = '';
		$google_fonts   = self::extract_google_fonts( $config );
		if ( ! empty( $google_fonts ) ) {
			$font_families = array();
			foreach ( $google_fonts as $gf ) {
				$font_families[] = 'family=' . str_replace( ' ', '+', $gf ) . ':wght@300;400;500;600;700;800;900';
			}
			$fonts_url = 'https://fonts.googleapis.com/css2?' . implode( '&', $font_families ) . '&display=swap';
			wp_enqueue_style( 'vybog-google-fonts-' . $slider_id, $fonts_url, array(), null );
			$fonts_link_tag = '<link rel="stylesheet" href="' . esc_url( $fonts_url ) . '" />';
		}

		$uid     = 'vybog-' . $slider_id . '-' . wp_rand( 1000, 9999 );
		$s       = $config['settings'];
		$sizing  = isset( $s['sizing'] ) ? $s['sizing'] : ( ! empty( $s['fullwidth'] ) ? 'fullwidth' : 'auto' );
		$layout  = isset( $s['layoutType'] ) ? $s['layoutType'] : 'slider';

		$classes = array(
			'vybog-slider',
			'vybog-slider--layout-' . sanitize_html_class( $layout ),
			'vybog-slider--sizing-' . sanitize_html_class( $sizing ),
		);

		$raw_w = isset( $s['width'] ) ? trim( strval( $s['width'] ) ) : '1200';
		$raw_h = isset( $s['height'] ) ? trim( strval( $s['height'] ) ) : '600';
		$w_num = floatval( $raw_w ) > 0 ? floatval( $raw_w ) : 1200;
		$h_num = floatval( $raw_h ) > 0 ? floatval( $raw_h ) : 600;

		$is_auto_h = ( 'auto' === strtolower( $raw_h ) || 'auto' === $sizing );
		$is_auto_w = ( 'auto' === strtolower( $raw_w ) || '100%' === $raw_w );

		$custom_w_style = '';
		if ( ! $is_auto_w && preg_match( '/^([\d.]+(%|px|vw|em|rem))$/i', $raw_w ) ) {
			$custom_w_style = 'width:' . esc_attr( $raw_w ) . ';';
		}
		$custom_h_style = '';
		if ( ! $is_auto_h && preg_match( '/^([\d.]+(%|px|vh|em|rem))$/i', $raw_h ) ) {
			$custom_h_style = 'height:' . esc_attr( $raw_h ) . ';';
		}

		if ( 'fullscreen' === $sizing ) {
			$classes[]   = 'vybog-slider--fullscreen';
			$classes[]   = 'vybog-slider--fullwidth';
			$root_style  = 'width:100vw;min-height:100vh;max-width:none;';
			$stage_style = 'width:100%;height:100%;aspect-ratio:auto;';
		} elseif ( 'auto' === $sizing || $is_auto_h ) {
			$classes[]   = 'vybog-slider--auto';
			$classes[]   = 'vybog-slider--sizing-auto';
			$classes[]   = 'vybog-slider--fullwidth';
			$root_style  = ( $custom_w_style ?: 'width:100%;' ) . 'max-width:none;--vybog-base-width:' . esc_attr( $w_num ) . 'px;--vybog-base-height:' . esc_attr( $h_num ) . 'px;';
			$stage_style = 'width:100%;aspect-ratio:' . esc_attr( $w_num ) . ' / ' . esc_attr( $h_num ) . ';';
		} else {
			// fullwidth
			$classes[]   = 'vybog-slider--fullwidth';
			$root_style  = ( $custom_w_style ?: 'width:100%;' ) . 'max-width:none;--vybog-base-width:' . esc_attr( $w_num ) . 'px;--vybog-base-height:' . esc_attr( $h_num ) . 'px;';
			$stage_style = ( $custom_h_style ?: ( 'aspect-ratio: ' . esc_attr( $w_num ) . ' / ' . esc_attr( $h_num ) . ';' ) ) . 'width:100%;';
		}

		$resp_stage_css = self::build_responsive_stage_css( $uid, $s, $visible_slides, $w_num );

		ob_start();
		static $critical_css_printed = false;
		if ( ! $critical_css_printed ) {
			$critical_css_printed = true;
			echo '<style class="vybog-slider-critical-css">.vybog-slider{position:relative;margin:0 auto;width:100%;overflow:hidden}.vybog-slider__stage{position:relative;width:100%;overflow:hidden}.vybog-slide{position:absolute;inset:0;opacity:0;visibility:hidden;z-index:1;pointer-events:none}.vybog-slide.is-active{opacity:1;visibility:visible;z-index:2;pointer-events:auto}.vybog-slide__bg,.vybog-slide__overlay,.vybog-slide__layers{position:absolute;inset:0}.vybog-slide__bg{background-repeat:no-repeat;background-position:center;z-index:0}.vybog-slide__overlay{z-index:1;pointer-events:none}.vybog-slide__layers{z-index:2}.vybog-layer{position:absolute;transform:translate(-50%,-50%);box-sizing:border-box;max-width:95%}.vybog-layer.is-hidden{opacity:0;pointer-events:none}.vybog-slide__bg--color-reveal{opacity:0;filter:grayscale(100%)}.vybog-nav{position:absolute;top:50%;transform:translateY(-50%);z-index:20}.vybog-nav--prev{left:16px}.vybog-nav--next{right:16px}.vybog-bullets{position:absolute;bottom:16px;left:50%;transform:translateX(-50%);display:flex;gap:8px;z-index:20}@media (max-width:479px){.vybog-layer{max-width:92%}.vybog-nav{width:32px;height:32px;font-size:13px}}</style>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		}
		if ( $fonts_link_tag ) {
			echo $fonts_link_tag; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		}
		if ( $resp_stage_css ) {
			printf( '<style class="vybog-slider-resp-stage" data-slider="%s">%s</style>', esc_attr( $uid ), $resp_stage_css ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		}
		if ( ! empty( $s['customCss'] ) ) {
			printf(
				'<style class="vybog-slider-custom-css" data-slider="%s">%s</style>',
				esc_attr( $uid ),
				wp_strip_all_tags( $s['customCss'] )
			);
		}
		?>
		<div
			id="<?php echo esc_attr( $uid ); ?>"
			class="<?php echo esc_attr( implode( ' ', $classes ) ); ?>"
			style="<?php echo esc_attr( $root_style ); ?>"
			data-vybog-slider
		>
			<div class="vybog-slider__stage" style="<?php echo esc_attr( $stage_style ); ?>">
				<?php foreach ( $visible_slides as $index => $slide ) : ?>
					<div
						class="vybog-slide<?php echo 0 === $index ? ' is-active' : ''; ?>"
						data-transition="<?php echo esc_attr( $slide['transition'] ); ?>"
						data-transition-duration="<?php echo esc_attr( isset( $slide['transitionDuration'] ) ? absint( $slide['transitionDuration'] ) : 600 ); ?>"
						data-transition-easing="<?php echo esc_attr( isset( $slide['transitionEasing'] ) ? $slide['transitionEasing'] : 'ease' ); ?>"
						data-duration="<?php echo esc_attr( absint( $slide['duration'] ) ); ?>"
						<?php if ( ! empty( $slide['background']['colorReveal'] ) ) : ?>
							style="background-color:#000000;"
						<?php elseif ( ! empty( $slide['background']['color'] ) && 'color' === ( isset( $slide['background']['type'] ) ? $slide['background']['type'] : 'color' ) ) : ?>
							style="background-color:<?php echo esc_attr( $slide['background']['color'] ); ?>;"
						<?php endif; ?>
					>
						<?php echo self::render_background( $slide['background'] ); ?>
						<?php echo self::render_overlay( $slide['background'] ); ?>
						<div class="vybog-slide__layers">
							<?php foreach ( $slide['layers'] as $layer_idx => $layer ) : ?>
								<?php echo self::render_layer( $layer, 0 === $index, $index, $layer_idx ); ?>
							<?php endforeach; ?>
						</div>
					</div>
				<?php endforeach; ?>
			</div>
			<?php if ( ! empty( $s['arrows'] ) && count( $visible_slides ) > 1 ) : ?><button type="button" class="vybog-nav vybog-nav--prev" aria-label="<?php esc_attr_e( 'Previous slide', 'vybog-slider' ); ?>">&#10094;</button><button type="button" class="vybog-nav vybog-nav--next" aria-label="<?php esc_attr_e( 'Next slide', 'vybog-slider' ); ?>">&#10095;</button><?php endif; ?>
			<?php if ( ! empty( $s['bullets'] ) && count( $visible_slides ) > 1 ) : ?>
				<div class="vybog-bullets">
					<?php foreach ( $visible_slides as $index => $slide ) : ?>
						<button
							type="button"
							class="vybog-bullet<?php echo 0 === $index ? ' is-active' : ''; ?>"
							data-index="<?php echo esc_attr( $index ); ?>"
							aria-label="<?php echo esc_attr( sprintf( __( 'Go to slide %d', 'vybog-slider' ), $index + 1 ) ); ?>"
						></button>
					<?php endforeach; ?>
				</div>
			<?php endif; ?>
		</div>

		<script type="application/json" class="vybog-slider-config" data-for="<?php echo esc_attr( $uid ); ?>">
			<?php echo wp_json_encode( $s ); ?>
		</script>
		<?php
		return ob_get_clean();
	}

	private static function render_background( $bg ) {
		$type = isset( $bg['type'] ) ? $bg['type'] : 'color';
		$fit  = isset( $bg['fit'] ) ? $bg['fit'] : 'cover';

		$cr_class = ! empty( $bg['colorReveal'] ) ? ' vybog-slide__bg--color-reveal' : '';
		$cr_style = '';
		if ( ! empty( $bg['colorReveal'] ) ) {
			$cr_dur = isset( $bg['colorRevealDuration'] ) ? absint( $bg['colorRevealDuration'] ) : 5000;
			$cr_del = isset( $bg['colorRevealDelay'] ) ? absint( $bg['colorRevealDelay'] ) : 2400;
			$cr_style = sprintf( '--vybog-color-reveal-duration:%dms;--vybog-color-reveal-delay:%dms;', $cr_dur, $cr_del );
		}

		if ( ! empty( $bg['kenBurns'] ) ) {
			$cr_class .= ' vybog-slide__bg--kenburns';
			if ( ! empty( $bg['kenBurnsLoop'] ) ) {
				$cr_class .= ' vybog-slide__bg--kenburns-loop';
			}
			$kb_type   = ! empty( $bg['kenBurnsType'] ) ? $bg['kenBurnsType'] : 'zoom-in';
			$kb_dur    = isset( $bg['kenBurnsDuration'] ) ? min( 60000, max( 1000, absint( $bg['kenBurnsDuration'] ) ) ) : 10000;
			$kb_origin = ! empty( $bg['kenBurnsOrigin'] ) ? $bg['kenBurnsOrigin'] : 'center center';
			$s_scale   = isset( $bg['kenBurnsStartScale'] ) ? min( 2.0, max( 1.0, floatval( $bg['kenBurnsStartScale'] ) ) ) : 1.0;
			$e_scale   = isset( $bg['kenBurnsEndScale'] ) ? min( 2.5, max( 1.0, floatval( $bg['kenBurnsEndScale'] ) ) ) : 1.15;

			$kb_ss = $s_scale;
			$kb_se = $e_scale;
			$kb_sx = '0%';
			$kb_sy = '0%';
			$kb_ex = '0%';
			$kb_ey = '0%';

			if ( 'zoom-out' === $kb_type ) {
				$kb_ss = $e_scale;
				$kb_se = $s_scale;
			} elseif ( 'pan-zoom-in' === $kb_type ) {
				// Smooth upward pan + zoom matching firebird97 panzoom while keeping 100% bleed.
				$kb_ss = max( 1.06, $s_scale );
				$kb_se = max( 1.15, $e_scale );
				$kb_sy = '2.5%';
			} elseif ( 'pan-zoom-out' === $kb_type ) {
				$kb_ss = max( 1.15, $e_scale );
				$kb_se = max( 1.06, $s_scale );
				$kb_sy = '-2.5%';
			}

			$cr_style .= sprintf(
				'--vybog-kb-ss:%s;--vybog-kb-se:%s;--vybog-kb-sx:%s;--vybog-kb-sy:%s;--vybog-kb-ex:%s;--vybog-kb-ey:%s;--vybog-kb-dur:%dms;--vybog-kb-origin:%s;',
				esc_attr( strval( $kb_ss ) ),
				esc_attr( strval( $kb_se ) ),
				esc_attr( $kb_sx ),
				esc_attr( $kb_sy ),
				esc_attr( $kb_ex ),
				esc_attr( $kb_ey ),
				$kb_dur,
				esc_attr( $kb_origin )
			);
		}

		// ── Image ──────────────────────────────────────────────────
		if ( 'image' === $type && ! empty( $bg['image'] ) ) {
			return sprintf(
				'<div class="vybog-slide__bg%s" style="background-image:url(%s);background-size:%s;background-position:center;%s"></div>',
				esc_attr( $cr_class ),
				esc_url( $bg['image'] ),
				esc_attr( $fit ),
				$cr_style
			);
		}

		// ── Video upload ────────────────────────────────────────────
		if ( 'video' === $type && ! empty( $bg['videoSrc'] ) ) {
			$attrs = 'playsinline style="position:absolute;inset:0;width:100%;height:100%;object-fit:' . esc_attr( $fit ) . ';z-index:0;"';
			if ( ! empty( $bg['videoAutoplay'] ) ) { $attrs .= ' autoplay'; }
			if ( ! empty( $bg['videoLoop'] ) )     { $attrs .= ' loop'; }
			if ( ! empty( $bg['videoMuted'] ) )    { $attrs .= ' muted'; }
			return sprintf(
				'<video src="%s" %s></video>',
				esc_url( $bg['videoSrc'] ),
				$attrs
			);
		}

		// ── URL (image or video) ────────────────────────────────────
		if ( 'url' === $type && ! empty( $bg['url'] ) ) {
			$url_type = isset( $bg['urlMediaType'] ) ? $bg['urlMediaType'] : 'image';
			if ( 'video' === $url_type ) {
				$yt_id = self::get_youtube_id( $bg['url'] );
				$vimeo_id = self::get_vimeo_id( $bg['url'] );

				if ( $yt_id ) {
					$args = array(
						'enablejsapi'    => 1,
						'controls'       => 0,
						'rel'            => 0,
						'showinfo'       => 0,
						'iv_load_policy' => 3,
						'autoplay'       => ! empty( $bg['videoAutoplay'] ) ? 1 : 0,
						'mute'           => ! empty( $bg['videoMuted'] ) ? 1 : 0,
						'loop'           => ! empty( $bg['videoLoop'] ) ? 1 : 0,
						'playlist'       => $yt_id,
					);
					$embed_url = add_query_arg( $args, 'https://www.youtube.com/embed/' . $yt_id );
					return sprintf(
						'<iframe src="%s" class="vybog-video-iframe vybog-video-iframe--youtube" style="position:absolute;inset:0;width:100%;height:100%;border:none;pointer-events:none;z-index:0;" allow="autoplay; encrypted-media" data-autoplay="%d" data-loop="%d" data-muted="%d"></iframe>',
						esc_url( $embed_url ),
						! empty( $bg['videoAutoplay'] ) ? 1 : 0,
						! empty( $bg['videoLoop'] ) ? 1 : 0,
						! empty( $bg['videoMuted'] ) ? 1 : 0
					);
				} elseif ( $vimeo_id ) {
					$args = array(
						'autoplay'   => ! empty( $bg['videoAutoplay'] ) ? 1 : 0,
						'muted'      => ! empty( $bg['videoMuted'] ) ? 1 : 0,
						'loop'       => ! empty( $bg['videoLoop'] ) ? 1 : 0,
						'api'        => 1,
						'controls'   => 0,
						'background' => 1,
					);
					$embed_url = add_query_arg( $args, 'https://player.vimeo.com/video/' . $vimeo_id );
					return sprintf(
						'<iframe src="%s" class="vybog-video-iframe vybog-video-iframe--vimeo" style="position:absolute;inset:0;width:100%;height:100%;border:none;pointer-events:none;z-index:0;" allow="autoplay; fullscreen" data-autoplay="%d" data-loop="%d" data-muted="%d"></iframe>',
						esc_url( $embed_url ),
						! empty( $bg['videoAutoplay'] ) ? 1 : 0,
						! empty( $bg['videoLoop'] ) ? 1 : 0,
						! empty( $bg['videoMuted'] ) ? 1 : 0
					);
				} else {
					$attrs = 'playsinline style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0;"';
					if ( ! empty( $bg['videoAutoplay'] ) ) { $attrs .= ' autoplay'; }
					if ( ! empty( $bg['videoLoop'] ) )     { $attrs .= ' loop'; }
					if ( ! empty( $bg['videoMuted'] ) )    { $attrs .= ' muted'; }
					return sprintf(
						'<video src="%s" %s></video>',
						esc_url( $bg['url'] ),
						$attrs
					);
				}
			}
			return sprintf(
				'<div class="vybog-slide__bg%s" style="background-image:url(%s);background-size:%s;background-position:center;%s"></div>',
				esc_attr( $cr_class ),
				esc_url( $bg['url'] ),
				esc_attr( $fit ),
				$cr_style
			);
		}

		// ── Solid color (default) ───────────────────────────────────
		return sprintf(
			'<div class="vybog-slide__bg" style="background-color:%s;"></div>',
			esc_attr( isset( $bg['color'] ) ? $bg['color'] : '#111111' )
		);
	}

	private static function render_layer( $layer, $is_first_slide = false, $slide_idx = 0, $layer_idx = 0 ) {
		// A theme often assigns its own colour to headings and links. Apply the
		// saved layer colour directly to the rendered element as an important
		// inline declaration so the public slider matches the builder preview.
		$layer_type = $layer['type'] ?? 'text';
		$color = ! empty( $layer['style']['color'] ) ? $layer['style']['color'] : '#ffffff';

		$w_val = ! empty( $layer['style']['width'] ) ? trim( strval( $layer['style']['width'] ) ) : ( ! empty( $layer['containerProps']['width'] ) ? trim( strval( $layer['containerProps']['width'] ) ) : '' );
		$w_css = '';
		if ( $w_val && '0' !== $w_val ) {
			$w_css = is_numeric( $w_val ) ? 'width:' . esc_attr( $w_val ) . 'px;' : 'width:' . esc_attr( $w_val ) . ';';
		}
		$max_w_val = ! empty( $layer['style']['maxWidth'] ) ? trim( strval( $layer['style']['maxWidth'] ) ) : ( ! empty( $layer['containerProps']['maxWidth'] ) ? trim( strval( $layer['containerProps']['maxWidth'] ) ) : '' );
		$max_w_css = '';
		if ( $max_w_val && 'none' !== $max_w_val ) {
			$max_w_css = is_numeric( $max_w_val ) ? 'max-width:' . esc_attr( $max_w_val ) . 'px;' : 'max-width:' . esc_attr( $max_w_val ) . ';';
		}

		$text_align_css  = ! empty( $layer['style']['textAlign'] ) ? 'text-align:' . esc_attr( $layer['style']['textAlign'] ) . ';' : '';
		$font_style_css  = ! empty( $layer['style']['fontStyle'] ) ? 'font-style:' . esc_attr( $layer['style']['fontStyle'] ) . ';' : '';
		$text_decor_css  = ! empty( $layer['style']['textDecoration'] ) ? 'text-decoration:' . esc_attr( $layer['style']['textDecoration'] ) . ';' : '';
		$text_trans_css  = ! empty( $layer['style']['textTransform'] ) ? 'text-transform:' . esc_attr( $layer['style']['textTransform'] ) . ';' : '';
		$letter_sp_css   = ! empty( $layer['style']['letterSpacing'] ) ? 'letter-spacing:' . esc_attr( $layer['style']['letterSpacing'] ) . ';' : '';
		$font_family_css = ( ( 'text' === $layer_type || 'richtext' === $layer_type || 'counter' === $layer_type ) && ! empty( $layer['style']['fontFamily'] ) ) ? 'font-family:' . esc_attr( $layer['style']['fontFamily'] ) . ';' : '';

		$h_val = ! empty( $layer['style']['height'] ) ? trim( strval( $layer['style']['height'] ) ) : '';
		$h_css = '';
		if ( $h_val && '0' !== $h_val && 'auto' !== strtolower( $h_val ) ) {
			$h_css = is_numeric( $h_val ) ? 'height:' . esc_attr( $h_val ) . 'px;' : 'height:' . esc_attr( $h_val ) . ';';
		}

		// Full base style string preserved in data-base-style for JS resize resets.
		$style = sprintf(
			'left:%s%%;top:%s%%;font-size:%spx;line-height:%s;color:%s;font-weight:%s;box-sizing:border-box;%s%s%s%s%s%s%s%s%s%s',
			esc_attr( $layer['style']['x'] ),
			esc_attr( $layer['style']['y'] ),
			esc_attr( $layer['style']['fontSize'] ),
			esc_attr( isset( $layer['style']['lineHeight'] ) ? $layer['style']['lineHeight'] : 1.2 ),
			esc_attr( $color ),
			esc_attr( $layer['style']['weight'] ),
			( ! empty( $layer['style']['bgColor'] ) && 'button' !== $layer_type && 'container' !== $layer_type && 'shape' !== $layer_type ) ? 'background-color:' . esc_attr( $layer['style']['bgColor'] ) . ';' : '',
			$w_css,
			$max_w_css,
			$h_css,
			$font_family_css,
			$text_align_css,
			$font_style_css,
			$text_decor_css,
			$text_trans_css,
			$letter_sp_css
		);

		// Inline initial style omits desktop left/top/font-size/width/height so
		// pre-paint @media rules in <style> apply cleanly on mobile/tablet before JS loads.
		$inline_style = sprintf(
			'line-height:%s;color:%s;font-weight:%s;box-sizing:border-box;%s%s%s%s%s%s%s%s',
			esc_attr( isset( $layer['style']['lineHeight'] ) ? $layer['style']['lineHeight'] : 1.2 ),
			esc_attr( $color ),
			esc_attr( $layer['style']['weight'] ),
			( ! empty( $layer['style']['bgColor'] ) && 'button' !== $layer_type && 'container' !== $layer_type && 'shape' !== $layer_type ) ? 'background-color:' . esc_attr( $layer['style']['bgColor'] ) . ';' : '',
			$max_w_css,
			$font_family_css,
			$text_align_css,
			$font_style_css,
			$text_decor_css,
			$text_trans_css,
			$letter_sp_css
		);

		// Advanced styles (margins, paddings, z-index, opacity, borders, box-shadow, custom CSS)
		$adv = ! empty( $layer['advanced'] ) ? $layer['advanced'] : array();
		if ( ! empty( $adv ) ) {
			$adv_css = '';
			if ( ! empty( $adv['marginTop'] ) )    $adv_css .= 'margin-top:' . esc_attr( $adv['marginTop'] ) . ';';
			if ( ! empty( $adv['marginRight'] ) )  $adv_css .= 'margin-right:' . esc_attr( $adv['marginRight'] ) . ';';
			if ( ! empty( $adv['marginBottom'] ) ) $adv_css .= 'margin-bottom:' . esc_attr( $adv['marginBottom'] ) . ';';
			if ( ! empty( $adv['marginLeft'] ) )   $adv_css .= 'margin-left:' . esc_attr( $adv['marginLeft'] ) . ';';
			if ( 'button' !== $layer_type ) {
				if ( ! empty( $adv['paddingTop'] ) )    $adv_css .= 'padding-top:' . esc_attr( $adv['paddingTop'] ) . ';';
				if ( ! empty( $adv['paddingRight'] ) )  $adv_css .= 'padding-right:' . esc_attr( $adv['paddingRight'] ) . ';';
				if ( ! empty( $adv['paddingBottom'] ) ) $adv_css .= 'padding-bottom:' . esc_attr( $adv['paddingBottom'] ) . ';';
				if ( ! empty( $adv['paddingLeft'] ) )   $adv_css .= 'padding-left:' . esc_attr( $adv['paddingLeft'] ) . ';';
			}
			if ( isset( $adv['zIndex'] ) && '' !== $adv['zIndex'] ) $adv_css .= 'z-index:' . intval( $adv['zIndex'] ) . ';';
			if ( ! empty( $adv['position'] ) )     $adv_css .= 'position:' . esc_attr( $adv['position'] ) . ';';
			if ( ! empty( $adv['opacity'] ) )      $adv_css .= 'opacity:' . esc_attr( $adv['opacity'] ) . ';';
			if ( ! empty( $adv['borderWidth'] ) && ! empty( $adv['borderStyle'] ) && 'none' !== $adv['borderStyle'] ) {
				$adv_css .= 'border:' . esc_attr( $adv['borderWidth'] ) . ' ' . esc_attr( $adv['borderStyle'] ) . ' ' . esc_attr( ! empty( $adv['borderColor'] ) ? $adv['borderColor'] : '#ffffff' ) . ';';
			}
			if ( ! empty( $adv['borderRadius'] ) ) $adv_css .= 'border-radius:' . esc_attr( $adv['borderRadius'] ) . ';';
			if ( ! empty( $adv['boxShadow'] ) )    $adv_css .= 'box-shadow:' . esc_attr( $adv['boxShadow'] ) . ';';
			if ( ! empty( $adv['customCss'] ) )    $adv_css .= esc_attr( $adv['customCss'] ) . ';';
			$style        .= $adv_css;
			$inline_style .= $adv_css;
		}

		if ( isset( $layer['anim']['in'] ) && 'fade-out-delayed' === $layer['anim']['in'] ) {
			$fo_delay      = isset( $layer['anim']['delay'] ) ? absint( $layer['anim']['delay'] ) : 1500;
			$fo_dur        = ! empty( $layer['anim']['duration'] ) ? absint( $layer['anim']['duration'] ) : 1500;
			$fo_css        = sprintf( '--vybog-fadeout-delay:%dms;--vybog-fadeout-duration:%dms;', $fo_delay, $fo_dur );
			$style        .= $fo_css;
			$inline_style .= $fo_css;
		}

		$data_anim = sprintf(
			'data-in="%s" data-out="%s" data-delay="%s" data-anim-duration="%s" data-easing="%s"',
			esc_attr( $layer['anim']['in'] ),
			esc_attr( $layer['anim']['out'] ),
			esc_attr( $layer['anim']['delay'] ),
			esc_attr( $layer['anim']['duration'] ),
			esc_attr( $layer['anim']['easing'] )
		);

		$has_w = ! empty( $layer['style']['width'] ) && '0' !== strval( $layer['style']['width'] );
		$has_h = ! empty( $layer['style']['height'] ) && '0' !== strval( $layer['style']['height'] ) && 'auto' !== strtolower( strval( $layer['style']['height'] ) );
		if ( $has_w && $has_h ) {
			$media_style = 'width:100%;height:100%;object-fit:cover;display:block;';
		} elseif ( $has_w ) {
			$media_style = 'width:100%;height:auto;display:block;';
		} else {
			$media_style = 'max-width:100%;display:block;';
		}

		switch ( $layer['type'] ) {
			case 'container':
				$cp = isset( $layer['containerProps'] ) && is_array( $layer['containerProps'] ) ? $layer['containerProps'] : array();
				$flex_dir = ! empty( $cp['flexDirection'] ) ? $cp['flexDirection'] : 'row';
				$justify  = ! empty( $cp['justifyContent'] ) ? $cp['justifyContent'] : 'flex-start';
				$align    = ! empty( $cp['alignItems'] ) ? $cp['alignItems'] : 'center';
				$gap      = isset( $cp['gap'] ) ? intval( $cp['gap'] ) . 'px' : '15px';
				$bg_col   = ! empty( $cp['bgColor'] ) ? $cp['bgColor'] : 'rgba(0, 0, 0, 0.4)';
				$b_width  = isset( $cp['borderWidth'] ) ? $cp['borderWidth'] : '1px';
				$b_style  = ! empty( $cp['borderStyle'] ) ? $cp['borderStyle'] : 'solid';
				$b_color  = ! empty( $cp['borderColor'] ) ? $cp['borderColor'] : 'rgba(255, 255, 255, 0.15)';
				$b_radius = isset( $cp['borderRadius'] ) ? $cp['borderRadius'] : '8px';
				$shadow   = ( ! empty( $cp['boxShadow'] ) && 'none' !== $cp['boxShadow'] ) ? $cp['boxShadow'] : '';

				$pad_top    = isset( $cp['paddingTop'] ) && '' !== $cp['paddingTop'] ? $cp['paddingTop'] : '';
				$pad_right  = isset( $cp['paddingRight'] ) && '' !== $cp['paddingRight'] ? $cp['paddingRight'] : '';
				$pad_bottom = isset( $cp['paddingBottom'] ) && '' !== $cp['paddingBottom'] ? $cp['paddingBottom'] : '';
				$pad_left   = isset( $cp['paddingLeft'] ) && '' !== $cp['paddingLeft'] ? $cp['paddingLeft'] : '';
				$pad_css = '';
				if ( '' !== $pad_top || '' !== $pad_right || '' !== $pad_bottom || '' !== $pad_left ) {
					$pad_css .= 'padding:' . esc_attr( ( '' !== $pad_top ? ( is_numeric( $pad_top ) ? $pad_top . 'px' : $pad_top ) : '0' ) . ' ' .
					                         ( '' !== $pad_right ? ( is_numeric( $pad_right ) ? $pad_right . 'px' : $pad_right ) : '0' ) . ' ' .
					                         ( '' !== $pad_bottom ? ( is_numeric( $pad_bottom ) ? $pad_bottom . 'px' : $pad_bottom ) : '0' ) . ' ' .
					                         ( '' !== $pad_left ? ( is_numeric( $pad_left ) ? $pad_left . 'px' : $pad_left ) : '0' ) ) . ';';
				} else {
					$pad_css = 'padding:' . esc_attr( ! empty( $cp['padding'] ) ? $cp['padding'] : '20px' ) . ';';
				}

				// Check margins specifically on container
				$m_top    = isset( $cp['marginTop'] ) && '' !== $cp['marginTop'] ? $cp['marginTop'] : '';
				$m_right  = isset( $cp['marginRight'] ) && '' !== $cp['marginRight'] ? $cp['marginRight'] : '';
				$m_bottom = isset( $cp['marginBottom'] ) && '' !== $cp['marginBottom'] ? $cp['marginBottom'] : '';
				$m_left   = isset( $cp['marginLeft'] ) && '' !== $cp['marginLeft'] ? $cp['marginLeft'] : '';
				if ( '' !== $m_top )    $style .= 'margin-top:' . esc_attr( is_numeric( $m_top ) ? $m_top . 'px' : $m_top ) . ';';
				if ( '' !== $m_right )  $style .= 'margin-right:' . esc_attr( is_numeric( $m_right ) ? $m_right . 'px' : $m_right ) . ';';
				if ( '' !== $m_bottom ) $style .= 'margin-bottom:' . esc_attr( is_numeric( $m_bottom ) ? $m_bottom . 'px' : $m_bottom ) . ';';
				if ( '' !== $m_left )   $style .= 'margin-left:' . esc_attr( is_numeric( $m_left ) ? $m_left . 'px' : $m_left ) . ';';

				$box_style = sprintf(
					'display:flex;flex-direction:%s;justify-content:%s;align-items:%s;gap:%s;%sbackground-color:%s;border:%s %s %s;border-radius:%s;%sbox-sizing:border-box;width:100%%;height:100%%;',
					esc_attr( $flex_dir ),
					esc_attr( $justify ),
					esc_attr( $align ),
					esc_attr( $gap ),
					$pad_css,
					esc_attr( $bg_col ),
					esc_attr( $b_width ),
					esc_attr( $b_style ),
					esc_attr( $b_color ),
					esc_attr( $b_radius ),
					$shadow ? 'box-shadow:' . esc_attr( $shadow ) . ';' : ''
				);

				$modules_html = '';
				if ( ! empty( $layer['modules'] ) && is_array( $layer['modules'] ) ) {
					foreach ( $layer['modules'] as $mod ) {
						$modules_html .= self::render_sub_module( $mod );
					}
				}
				$inner = sprintf( '<div class="vybog-container-box" style="%s">%s</div>', $box_style, $modules_html );
				break;

			case 'image':
				$img_attrs = $is_first_slide ? 'decoding="sync" fetchpriority="high"' : 'decoding="async"';
				$inner = sprintf( '<img src="%s" alt="" style="%s" %s />', esc_url( $layer['src'] ), esc_attr( $media_style ), $img_attrs );
				break;

			case 'video':
				$yt_id = self::get_youtube_id( $layer['videoSrc'] );
				$vimeo_id = self::get_vimeo_id( $layer['videoSrc'] );

				if ( $yt_id ) {
					$args = array(
						'enablejsapi' => 1,
						'controls'    => 1,
						'rel'         => 0,
						'autoplay'    => ! empty( $layer['autoplay'] ) ? 1 : 0,
						'mute'        => ! empty( $layer['muted'] ) ? 1 : 0,
						'loop'        => ! empty( $layer['loop'] ) ? 1 : 0,
						'playlist'    => $yt_id,
					);
					$embed_url = add_query_arg( $args, 'https://www.youtube.com/embed/' . $yt_id );
					$inner = sprintf(
						'<iframe src="%s" class="vybog-video-iframe vybog-video-iframe--youtube" style="%sborder:none;" allow="autoplay; encrypted-media" data-autoplay="%d" data-loop="%d" data-muted="%d"></iframe>',
						esc_url( $embed_url ),
						esc_attr( $media_style ),
						! empty( $layer['autoplay'] ) ? 1 : 0,
						! empty( $layer['loop'] ) ? 1 : 0,
						! empty( $layer['muted'] ) ? 1 : 0
					);
				} elseif ( $vimeo_id ) {
					$args = array(
						'autoplay' => ! empty( $layer['autoplay'] ) ? 1 : 0,
						'muted'    => ! empty( $layer['muted'] ) ? 1 : 0,
						'loop'     => ! empty( $layer['loop'] ) ? 1 : 0,
						'api'      => 1,
					);
					$embed_url = add_query_arg( $args, 'https://player.vimeo.com/video/' . $vimeo_id );
					$inner = sprintf(
						'<iframe src="%s" class="vybog-video-iframe vybog-video-iframe--vimeo" style="%sborder:none;" allow="autoplay; fullscreen" data-autoplay="%d" data-loop="%d" data-muted="%d"></iframe>',
						esc_url( $embed_url ),
						esc_attr( $media_style ),
						! empty( $layer['autoplay'] ) ? 1 : 0,
						! empty( $layer['loop'] ) ? 1 : 0,
						! empty( $layer['muted'] ) ? 1 : 0
					);
				} else {
					$video_attrs = '';
					if ( ! empty( $layer['poster'] ) ) {
						$video_attrs .= sprintf( ' poster="%s"', esc_url( $layer['poster'] ) );
					}
					if ( ! empty( $layer['autoplay'] ) ) {
						$video_attrs .= ' autoplay';
					}
					if ( ! empty( $layer['loop'] ) ) {
						$video_attrs .= ' loop';
					}
					if ( ! empty( $layer['muted'] ) ) {
						$video_attrs .= ' muted';
					}
					$inner = sprintf(
						'<video src="%s" playsinline style="%s"%s></video>',
						esc_url( $layer['videoSrc'] ?? '' ),
						esc_attr( $media_style ),
						$video_attrs
					);
				}
				break;

			case 'button':
				$btn_target = ( ! empty( $layer['linkTarget'] ) && '_blank' === $layer['linkTarget'] ) ? ' target="_blank" rel="noopener noreferrer"' : '';
				$btn_style  = self::get_button_inline_styles( $layer['style'] ?? array(), $color, false );
				if ( ! empty( $adv['paddingTop'] ) || ! empty( $adv['paddingRight'] ) || ! empty( $adv['paddingBottom'] ) || ! empty( $adv['paddingLeft'] ) ) {
					$pt = ! empty( $adv['paddingTop'] ) ? $adv['paddingTop'] : '12px';
					$pr = ! empty( $adv['paddingRight'] ) ? $adv['paddingRight'] : '28px';
					$pb = ! empty( $adv['paddingBottom'] ) ? $adv['paddingBottom'] : '12px';
					$pl = ! empty( $adv['paddingLeft'] ) ? $adv['paddingLeft'] : '28px';
					$btn_style .= sprintf( 'padding:%s %s %s %s!important;', esc_attr( $pt ), esc_attr( $pr ), esc_attr( $pb ), esc_attr( $pl ) );
				}
				$inner      = sprintf(
					'<a class="vybog-layer__button" href="%s"%s style="%s">%s</a>',
					esc_url( ! empty( $layer['href'] ) ? $layer['href'] : '#' ),
					$btn_target,
					esc_attr( $btn_style ),
					wp_kses_post( ! empty( $layer['content'] ) ? $layer['content'] : 'Button' )
				);
				break;

			case 'shape':
				$inner = self::render_shape_inner( $layer, false );
				break;

			case 'counter':
				$inner = self::render_counter_inner( $layer, false );
				break;

			case 'richtext':
				$text_content = Vybog_Data::normalize_content( $layer['content'] ?? '' );
				$text_content = wp_kses_post( $text_content );
				if ( ! empty( $layer['textLink'] ) ) {
					$text_content = sprintf( '<a href="%s"%s style="color:%s!important;text-decoration:underline;">%s</a>', esc_url( $layer['textLink'] ), ( ! empty( $layer['textLinkTarget'] ) && '_blank' === $layer['textLinkTarget'] ? ' target="_blank" rel="noopener noreferrer"' : '' ), esc_attr( $color ), $text_content );
				}
				$inner = sprintf( '<div class="vybog-richtext-layer" style="margin:0;padding:0;color:%s;">%s</div>', esc_attr( $color ), $text_content );
				break;

			case 'text':
		default:
			// Resolve the HTML tag (div, p, h1–h6, strong, b). Allowlist for safety.
			$allowed_tags = array( 'div', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'strong', 'b' );
			$text_tag     = ( isset( $layer['textTag'] ) && in_array( $layer['textTag'], $allowed_tags, true ) ) ? $layer['textTag'] : 'p';

			$text_content = Vybog_Data::normalize_content( $layer['content'] ?? '' );
			$text_content = preg_replace( '/<br\s*\/?>\s*\r?\n/i', '<br />', $text_content );
			$text_content = preg_replace( '/\r\n|\r|\n/', '<br />', $text_content );
			$text_content = wp_kses_post( $text_content );

			// Optionally wrap in an anchor
			$text_link        = ! empty( $layer['textLink'] ) ? esc_url( $layer['textLink'] ) : '';
			$text_link_target = ! empty( $layer['textLinkTarget'] ) && '_blank' === $layer['textLinkTarget']
				? ' target="_blank" rel="noopener noreferrer"'
				: '';

			if ( $text_link ) {
				$text_content = sprintf(
					'<a href="%s"%s style="color:%s!important;text-decoration:underline;">%s</a>',
					$text_link,
					$text_link_target,
					esc_attr( $color ),
					$text_content
				);
			}

			$inner = sprintf( '<%1$s style="margin:0;padding:0;color:%2$s;">%3$s</%1$s>', $text_tag, esc_attr( $color ), $text_content );
			break;
		}

		$extra_classes = ! empty( $adv['cssClasses'] ) ? ' ' . esc_attr( trim( $adv['cssClasses'] ) ) : '';
		$id_attr       = ! empty( $adv['cssId'] ) ? sprintf( ' id="%s"', esc_attr( trim( $adv['cssId'] ) ) ) : '';

		$anim_in_type  = isset( $layer['anim']['in'] ) && '' !== $layer['anim']['in'] ? $layer['anim']['in'] : 'fade';
		$anim_delay_ms = isset( $layer['anim']['delay'] ) ? absint( $layer['anim']['delay'] ) : ( 'fade-out-delayed' === $anim_in_type ? 1500 : 0 );
		if ( 'fade-out-delayed' === $anim_in_type ) {
			$init_anim_classes = ' vybog-anim-fade-out-delayed is-visible';
		} elseif ( 'none' === $anim_in_type && $anim_delay_ms <= 0 ) {
			$init_anim_classes = ' vybog-anim-none is-visible';
		} else {
			$init_anim_classes = ' vybog-anim-' . esc_attr( $anim_in_type ) . ' is-hidden';
		}

		$layer_uid_class = sprintf( ' vybog-l-%d-%d', absint( $slide_idx ), absint( $layer_idx ) );
		$responsive = ! empty( $layer['responsive'] ) ? wp_json_encode( $layer['responsive'] ) : '';
		$base_x = isset( $layer['style']['x'] ) ? $layer['style']['x'] : 50;
		$base_y = isset( $layer['style']['y'] ) ? $layer['style']['y'] : 50;
		$base_fs = isset( $layer['style']['fontSize'] ) ? $layer['style']['fontSize'] : 32;
		return sprintf(
			'<div%s class="vybog-layer vybog-layer--%s%s%s%s" style="%s" data-base-style="%s" %s data-responsive="%s" data-x="%s" data-y="%s" data-fs="%s" data-w="%s">%s</div>',
			$id_attr,
			esc_attr( $layer['type'] ),
			$layer_uid_class,
			$init_anim_classes,
			$extra_classes,
			$inline_style,
			esc_attr( $style ),
			$data_anim,
			esc_attr( $responsive ),
			esc_attr( $base_x ),
			esc_attr( $base_y ),
			esc_attr( $base_fs ),
			esc_attr( $w_val ),
			$inner
		);
	}

	private static function render_sub_module( $mod ) {
		$mod_type = $mod['type'] ?? 'text';
		$color = ! empty( $mod['style']['color'] ) ? $mod['style']['color'] : '#ffffff';
		$flex  = ! empty( $mod['style']['flex'] ) ? $mod['style']['flex'] : '0 0 auto';
		$w_val = ! empty( $mod['style']['width'] ) ? trim( strval( $mod['style']['width'] ) ) : '';
		$w     = ( $w_val && '0' !== $w_val ) ? ( is_numeric( $w_val ) ? 'width:' . esc_attr( $w_val ) . 'px;' : 'width:' . esc_attr( $w_val ) . ';' ) : '';
		$mod_wrapper_style = sprintf( 'flex:%s;%sbox-sizing:border-box;', esc_attr( $flex ), $w );

		if ( ! empty( $mod['style']['bgColor'] ) && 'button' !== $mod_type ) {
			$mod_wrapper_style .= 'background-color:' . esc_attr( $mod['style']['bgColor'] ) . ';';
		}

		$adv = ! empty( $mod['advanced'] ) ? $mod['advanced'] : array();
		if ( ! empty( $adv['marginTop'] ) )    $mod_wrapper_style .= 'margin-top:' . esc_attr( $adv['marginTop'] ) . ';';
		if ( ! empty( $adv['marginRight'] ) )  $mod_wrapper_style .= 'margin-right:' . esc_attr( $adv['marginRight'] ) . ';';
		if ( ! empty( $adv['marginBottom'] ) ) $mod_wrapper_style .= 'margin-bottom:' . esc_attr( $adv['marginBottom'] ) . ';';
		if ( ! empty( $adv['marginLeft'] ) )   $mod_wrapper_style .= 'margin-left:' . esc_attr( $adv['marginLeft'] ) . ';';
		if ( 'button' !== $mod_type ) {
			if ( ! empty( $adv['paddingTop'] ) )    $mod_wrapper_style .= 'padding-top:' . esc_attr( $adv['paddingTop'] ) . ';';
			if ( ! empty( $adv['paddingRight'] ) )  $mod_wrapper_style .= 'padding-right:' . esc_attr( $adv['paddingRight'] ) . ';';
			if ( ! empty( $adv['paddingBottom'] ) ) $mod_wrapper_style .= 'padding-bottom:' . esc_attr( $adv['paddingBottom'] ) . ';';
			if ( ! empty( $adv['paddingLeft'] ) )   $mod_wrapper_style .= 'padding-left:' . esc_attr( $adv['paddingLeft'] ) . ';';
		}

		$font_family_style = ( ! empty( $mod['style']['fontFamily'] ) ) ? 'font-family:' . esc_attr( $mod['style']['fontFamily'] ) . ';' : '';
		$text_align_style  = ! empty( $mod['style']['textAlign'] ) ? 'text-align:' . esc_attr( $mod['style']['textAlign'] ) . ';' : '';
		$font_style_style  = ! empty( $mod['style']['fontStyle'] ) ? 'font-style:' . esc_attr( $mod['style']['fontStyle'] ) . ';' : '';
		$text_decor_style  = ! empty( $mod['style']['textDecoration'] ) ? 'text-decoration:' . esc_attr( $mod['style']['textDecoration'] ) . ';' : '';
		$text_trans_style  = ! empty( $mod['style']['textTransform'] ) ? 'text-transform:' . esc_attr( $mod['style']['textTransform'] ) . ';' : '';
		$letter_sp_style   = ! empty( $mod['style']['letterSpacing'] ) ? 'letter-spacing:' . esc_attr( $mod['style']['letterSpacing'] ) . ';' : '';

		switch ( $mod_type ) {
			case 'image':
				$m_inner = sprintf( '<img src="%s" alt="" style="max-width:100%%;display:block;" />', esc_url( $mod['src'] ?? '' ) );
				break;

			case 'video':
				$m_inner = sprintf( '<video src="%s" controls style="max-width:100%%;display:block;"></video>', esc_url( $mod['videoSrc'] ?? '' ) );
				break;

			case 'button':
				$btn_target = ( ! empty( $mod['linkTarget'] ) && '_blank' === $mod['linkTarget'] ) ? ' target="_blank" rel="noopener noreferrer"' : '';
				$btn_style  = self::get_button_inline_styles( $mod['style'] ?? array(), $color, true );
				if ( ! empty( $adv['paddingTop'] ) || ! empty( $adv['paddingRight'] ) || ! empty( $adv['paddingBottom'] ) || ! empty( $adv['paddingLeft'] ) ) {
					$pt = ! empty( $adv['paddingTop'] ) ? $adv['paddingTop'] : '10px';
					$pr = ! empty( $adv['paddingRight'] ) ? $adv['paddingRight'] : '22px';
					$pb = ! empty( $adv['paddingBottom'] ) ? $adv['paddingBottom'] : '10px';
					$pl = ! empty( $adv['paddingLeft'] ) ? $adv['paddingLeft'] : '22px';
					$btn_style .= sprintf( 'padding:%s %s %s %s!important;', esc_attr( $pt ), esc_attr( $pr ), esc_attr( $pb ), esc_attr( $pl ) );
				}
				$m_inner    = sprintf(
					'<a class="vybog-layer__button" href="%s"%s style="%s">%s</a>',
					esc_url( ! empty( $mod['href'] ) ? $mod['href'] : '#' ),
					$btn_target,
					esc_attr( $btn_style ),
					wp_kses_post( ! empty( $mod['content'] ) ? $mod['content'] : 'Button' )
				);
				break;

			case 'shape':
				$m_inner = self::render_shape_inner( $mod, true );
				break;

			case 'counter':
				$m_inner = self::render_counter_inner( $mod, true );
				break;

			case 'richtext':
				$text_content = Vybog_Data::normalize_content( $mod['content'] ?? '' );
				$text_content = wp_kses_post( $text_content );
				if ( ! empty( $mod['textLink'] ) ) {
					$sm_link_target = ( ! empty( $mod['textLinkTarget'] ) && '_blank' === $mod['textLinkTarget'] ) ? ' target="_blank" rel="noopener noreferrer"' : '';
					$text_content = sprintf( '<a href="%s"%s style="color:%s!important;text-decoration:underline;">%s</a>', esc_url( $mod['textLink'] ), $sm_link_target, esc_attr( $color ), $text_content );
				}
				$m_inner = sprintf(
					'<div class="vybog-richtext-module" style="margin:0;padding:0;color:%s;font-size:%spx;line-height:%s;font-weight:%s;%s%s%s%s%s%s">%s</div>',
					esc_attr( $color ),
					esc_attr( ! empty( $mod['style']['fontSize'] ) ? $mod['style']['fontSize'] : 18 ),
					esc_attr( ! empty( $mod['style']['lineHeight'] ) ? $mod['style']['lineHeight'] : 1.2 ),
					esc_attr( ! empty( $mod['style']['weight'] ) ? $mod['style']['weight'] : '400' ),
					$font_family_style,
					$text_align_style,
					$font_style_style,
					$text_decor_style,
					$text_trans_style,
					$letter_sp_style,
					$text_content
				);
				break;

			case 'text':
			default:
				$allowed_tags = array( 'div', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'strong', 'b' );
				$tag = ( isset( $mod['textTag'] ) && in_array( $mod['textTag'], $allowed_tags, true ) ) ? $mod['textTag'] : 'p';
				$text_content = Vybog_Data::normalize_content( $mod['content'] ?? '' );
				$text_content = preg_replace( '/<br\s*\/?>\s*\r?\n/i', '<br />', $text_content );
				$text_content = preg_replace( '/\r\n|\r|\n/', '<br />', $text_content );
				$text_content = wp_kses_post( $text_content );

				if ( ! empty( $mod['textLink'] ) ) {
					$sm_link_target = ( ! empty( $mod['textLinkTarget'] ) && '_blank' === $mod['textLinkTarget'] ) ? ' target="_blank" rel="noopener noreferrer"' : '';
					$text_content = sprintf( '<a href="%s"%s style="color:%s!important;text-decoration:underline;">%s</a>', esc_url( $mod['textLink'] ), $sm_link_target, esc_attr( $color ), $text_content );
				}
				$m_inner = sprintf(
					'<%1$s style="margin:0;padding:0;color:%2$s;font-size:%3$spx;font-weight:%4$s;line-height:%5$s;%7$s%8$s%9$s%10$s%11$s%12$s">%6$s</%1$s>',
					$tag,
					esc_attr( $color ),
					esc_attr( ! empty( $mod['style']['fontSize'] ) ? $mod['style']['fontSize'] : 18 ),
					esc_attr( ! empty( $mod['style']['weight'] ) ? $mod['style']['weight'] : '400' ),
					esc_attr( ! empty( $mod['style']['lineHeight'] ) ? $mod['style']['lineHeight'] : 1.2 ),
					$text_content,
					$font_family_style,
					$text_align_style,
					$font_style_style,
					$text_decor_style,
					$text_trans_style,
					$letter_sp_style
				);
				break;
		}

		$submod_extra_classes = ! empty( $adv['cssClasses'] ) ? ' ' . esc_attr( trim( $adv['cssClasses'] ) ) : '';
		$submod_id_attr       = ! empty( $adv['cssId'] ) ? sprintf( ' id="%s"', esc_attr( trim( $adv['cssId'] ) ) ) : '';
		$submod_responsive    = ! empty( $mod['responsive'] ) ? wp_json_encode( $mod['responsive'] ) : '';
		return sprintf( '<div%s class="vybog-container-submodule%s" style="%s" data-base-style="%s" data-responsive="%s">%s</div>', $submod_id_attr, $submod_extra_classes, $mod_wrapper_style, esc_attr( $mod_wrapper_style ), esc_attr( $submod_responsive ), $m_inner );
	}

	private static function get_youtube_id( $url ) {
		$pattern = '/(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/ ]{11})/i';
		if ( preg_match( $pattern, $url, $matches ) ) {
			return $matches[1];
		}
		return false;
	}

	private static function get_vimeo_id( $url ) {
		$pattern = '/vimeo\.com\/(?:video\/)?([0-9]+)/i';
		if ( preg_match( $pattern, $url, $matches ) ) {
			return $matches[1];
		}
		return false;
	}

	private static function render_overlay( $bg ) {
		$type = isset( $bg['type'] ) ? $bg['type'] : 'color';
		if ( 'color' === $type ) {
			return '';
		}

		if ( empty( $bg['overlayEnabled'] ) ) {
			return '';
		}

		$color   = isset( $bg['overlayColor'] ) ? $bg['overlayColor'] : '#000000';
		$opacity = isset( $bg['overlayOpacity'] ) ? intval( $bg['overlayOpacity'] ) : 0;

		if ( $opacity <= 0 || empty( $color ) ) {
			return '';
		}

		$opacity_decimal = $opacity / 100;
		$gradient        = isset( $bg['overlayGradient'] ) ? $bg['overlayGradient'] : 'none';
		$color2          = ! empty( $bg['overlayColor2'] ) ? $bg['overlayColor2'] : 'transparent';

		$bg_css = 'background:' . esc_attr( $color ) . ';';
		if ( 'left-to-right' === $gradient || 'to right' === $gradient ) {
			$bg_css = 'background:linear-gradient(to right, ' . esc_attr( $color ) . ', ' . esc_attr( $color2 ) . ');';
		} elseif ( 'right-to-left' === $gradient || 'to left' === $gradient ) {
			$bg_css = 'background:linear-gradient(to left, ' . esc_attr( $color ) . ', ' . esc_attr( $color2 ) . ');';
		} elseif ( 'top-to-bottom' === $gradient || 'to bottom' === $gradient ) {
			$bg_css = 'background:linear-gradient(to bottom, ' . esc_attr( $color ) . ', ' . esc_attr( $color2 ) . ');';
		} elseif ( 'bottom-to-top' === $gradient || 'to top' === $gradient ) {
			$bg_css = 'background:linear-gradient(to top, ' . esc_attr( $color ) . ', ' . esc_attr( $color2 ) . ');';
		}

		return sprintf(
			'<div class="vybog-slide__overlay" style="%sopacity:%s;"></div>',
			$bg_css,
			esc_attr( $opacity_decimal )
		);
	}

	private static function extract_google_fonts( $config ) {
		$fonts = array();
		if ( empty( $config['slides'] ) || ! is_array( $config['slides'] ) ) {
			return $fonts;
		}

		foreach ( $config['slides'] as $slide ) {
			if ( empty( $slide['layers'] ) || ! is_array( $slide['layers'] ) ) {
				continue;
			}
			foreach ( $slide['layers'] as $layer ) {
				$l_type = $layer['type'] ?? '';
				if ( ( 'text' === $l_type || 'richtext' === $l_type || 'button' === $l_type || 'counter' === $l_type ) && ! empty( $layer['style']['fontFamily'] ) ) {
					$fonts[] = $layer['style']['fontFamily'];
				}
				if ( 'container' === $l_type && ! empty( $layer['modules'] ) && is_array( $layer['modules'] ) ) {
					foreach ( $layer['modules'] as $mod ) {
						$m_type = $mod['type'] ?? '';
						if ( ( 'text' === $m_type || 'richtext' === $m_type || 'button' === $m_type || 'counter' === $m_type ) && ! empty( $mod['style']['fontFamily'] ) ) {
							$fonts[] = $mod['style']['fontFamily'];
						}
					}
				}
			}
		}

		$cleaned = array();
		foreach ( array_unique( $fonts ) as $font ) {
			$parts = explode( ',', $font );
			$name  = trim( str_replace( array( '"', "'" ), '', $parts[0] ) );
			if ( $name && 'inherit' !== strtolower( $name ) && 'initial' !== strtolower( $name ) ) {
				$cleaned[] = $name;
			}
		}

		return array_unique( $cleaned );
	}

	/**
	 * Generate button inline styles including gradients, border, border-radius, and CSS variables for hover effects.
	 *
	 * @param array  $style
	 * @param string $default_color
	 * @param bool   $is_submodule
	 * @return string
	 */
	public static function get_button_inline_styles( $style, $default_color = '#ffffff', $is_submodule = false ) {
		$style = is_array( $style ) ? $style : array();

		// Background / Gradient
		$bg_type = ! empty( $style['bgType'] ) ? $style['bgType'] : ( ! empty( $style['gradientEnable'] ) ? 'gradient' : 'solid' );
		if ( 'gradient' === $bg_type && ! empty( $style['gradientStart'] ) && ! empty( $style['gradientEnd'] ) ) {
			$dir = ! empty( $style['gradientDirection'] ) ? $style['gradientDirection'] : 'to right';
			$bg  = sprintf( 'linear-gradient(%s, %s, %s)', esc_attr( $dir ), esc_attr( $style['gradientStart'] ), esc_attr( $style['gradientEnd'] ) );
		} else {
			$bg = ! empty( $style['bgColor'] ) ? esc_attr( $style['bgColor'] ) : '#2563eb';
		}

		// Hover Background / Gradient
		$hover_bg_type = ! empty( $style['hoverBgType'] ) ? $style['hoverBgType'] : ( ! empty( $style['hoverGradientEnable'] ) ? 'gradient' : ( ! empty( $style['hoverBgColor'] ) ? 'solid' : 'none' ) );
		if ( 'gradient' === $hover_bg_type && ! empty( $style['hoverGradientStart'] ) && ! empty( $style['hoverGradientEnd'] ) ) {
			$h_dir    = ! empty( $style['hoverGradientDirection'] ) ? $style['hoverGradientDirection'] : 'to right';
			$hover_bg = sprintf( 'linear-gradient(%s, %s, %s)', esc_attr( $h_dir ), esc_attr( $style['hoverGradientStart'] ), esc_attr( $style['hoverGradientEnd'] ) );
		} elseif ( ! empty( $style['hoverBgColor'] ) ) {
			$hover_bg = esc_attr( $style['hoverBgColor'] );
		} else {
			$hover_bg = $bg;
		}

		$text_color  = ! empty( $style['color'] ) ? esc_attr( $style['color'] ) : esc_attr( $default_color );
		$hover_color = ! empty( $style['hoverColor'] ) ? esc_attr( $style['hoverColor'] ) : $text_color;

		// Border
		$b_style       = ! empty( $style['borderStyle'] ) ? esc_attr( $style['borderStyle'] ) : 'none';
		$b_width       = ( isset( $style['borderWidth'] ) && '' !== $style['borderWidth'] ) ? intval( $style['borderWidth'] ) . 'px' : ( 'none' !== $b_style ? '1px' : '0px' );
		$b_color       = ! empty( $style['borderColor'] ) ? esc_attr( $style['borderColor'] ) : 'transparent';
		$hover_b_color = ! empty( $style['hoverBorderColor'] ) ? esc_attr( $style['hoverBorderColor'] ) : $b_color;

		// Border Radius
		$b_radius = isset( $style['borderRadius'] ) && '' !== $style['borderRadius']
			? ( is_numeric( $style['borderRadius'] ) ? intval( $style['borderRadius'] ) . 'px' : esc_attr( $style['borderRadius'] ) )
			: '4px';

		$fs = ! empty( $style['fontSize'] ) ? intval( $style['fontSize'] ) . 'px' : ( $is_submodule ? '16px' : '18px' );
		$fw = ! empty( $style['weight'] ) ? esc_attr( $style['weight'] ) : '600';

		$css  = sprintf( '--vybog-btn-bg:%s;', $bg );
		$css .= sprintf( '--vybog-btn-color:%s;', $text_color );
		$css .= sprintf( '--vybog-btn-hover-bg:%s;', $hover_bg );
		$css .= sprintf( '--vybog-btn-hover-color:%s;', $hover_color );
		$css .= sprintf( '--vybog-btn-border-color:%s;', $b_color );
		$css .= sprintf( '--vybog-btn-hover-border:%s;', $hover_b_color );
		$css .= 'background:var(--vybog-btn-active-bg,var(--vybog-btn-bg))!important;';
		$css .= 'color:var(--vybog-btn-active-color,var(--vybog-btn-color))!important;';
		if ( 'none' !== $b_style && '0px' !== $b_width ) {
			$css .= sprintf( 'border:%s %s var(--vybog-btn-active-border,var(--vybog-btn-border-color));', $b_width, $b_style );
		} else {
			$css .= 'border:none;';
		}
		$css .= sprintf( 'border-radius:%s;', $b_radius );
		$css .= sprintf( 'font-size:var(--vybog-btn-fs,%s);', $fs );
		$css .= sprintf( 'font-weight:%s;', $fw );
		if ( ! empty( $style['fontFamily'] ) ) {
			$css .= sprintf( 'font-family:%s;', esc_attr( $style['fontFamily'] ) );
		}
		$css .= 'text-decoration:none;display:inline-block;transition:all 0.25s ease;cursor:pointer;box-sizing:border-box;';
		if ( $is_submodule ) {
			$css .= 'padding:10px 22px;';
		}
		return $css;
	}

	/**
	 * Render a Revolution-style Shape layer (geometric presets, gradient/image fills,
	 * 4-corner radii, border, blur, blend mode, rotation/skew, hover, and click link).
	 */
	private static function render_shape_inner( $layer, $is_submodule = false ) {
		$sp         = isset( $layer['shapeProps'] ) && is_array( $layer['shapeProps'] ) ? $layer['shapeProps'] : array();
		$shape_type = ! empty( $sp['shapeType'] ) ? $sp['shapeType'] : 'rectangle';
		$fill_type  = ! empty( $sp['fillType'] ) ? $sp['fillType'] : 'solid';
		$bg_color   = isset( $sp['bgColor'] ) && '' !== $sp['bgColor'] ? $sp['bgColor'] : 'rgba(255, 255, 255, 0.2)';
		$g_start    = ! empty( $sp['gradientStart'] ) ? $sp['gradientStart'] : '#2563eb';
		$g_end      = ! empty( $sp['gradientEnd'] ) ? $sp['gradientEnd'] : '#7c3aed';
		$g_dir      = ! empty( $sp['gradientDirection'] ) ? $sp['gradientDirection'] : '135deg';
		$shape_img  = ! empty( $sp['shapeImage'] ) ? $sp['shapeImage'] : '';
		$img_fit    = ! empty( $sp['shapeImageFit'] ) ? $sp['shapeImageFit'] : 'cover';

		$b_style = ! empty( $sp['borderStyle'] ) ? $sp['borderStyle'] : 'none';
		$b_width = isset( $sp['borderWidth'] ) ? absint( $sp['borderWidth'] ) : 0;
		$b_color = ! empty( $sp['borderColor'] ) ? $sp['borderColor'] : '#ffffff';

		$ctl = ! empty( $sp['cornerTL'] ) ? $sp['cornerTL'] : '0px';
		$ctr = ! empty( $sp['cornerTR'] ) ? $sp['cornerTR'] : '0px';
		$cbr = ! empty( $sp['cornerBR'] ) ? $sp['cornerBR'] : '0px';
		$cbl = ! empty( $sp['cornerBL'] ) ? $sp['cornerBL'] : '0px';
		$radius = sprintf( '%s %s %s %s', $ctl, $ctr, $cbr, $cbl );
		if ( 'circle' === $shape_type ) {
			$radius = '50%';
		} elseif ( 'rounded' === $shape_type && '0px' === $ctl && '0px' === $ctr && '0px' === $cbr && '0px' === $cbl ) {
			$radius = '9999px';
		}

		$opacity_pct = isset( $sp['opacity'] ) ? min( 100, max( 0, absint( $sp['opacity'] ) ) ) : 100;
		$opacity     = round( $opacity_pct / 100, 3 );
		$blur        = isset( $sp['backdropBlur'] ) ? absint( $sp['backdropBlur'] ) : 0;
		$blend       = ! empty( $sp['blendMode'] ) ? $sp['blendMode'] : 'normal';
		$rotate      = isset( $sp['rotate'] ) ? floatval( $sp['rotate'] ) : 0;
		$skew_x      = isset( $sp['skewX'] ) ? floatval( $sp['skewX'] ) : 0;
		$skew_y      = isset( $sp['skewY'] ) ? floatval( $sp['skewY'] ) : 0;
		$overflow    = ! empty( $sp['overflow'] ) ? $sp['overflow'] : 'hidden';
		$shadow      = ! empty( $sp['boxShadow'] ) ? $sp['boxShadow'] : '';

		$transforms = array();
		if ( 0.0 !== $rotate ) { $transforms[] = 'rotate(' . $rotate . 'deg)'; }
		if ( 0.0 !== $skew_x ) { $transforms[] = 'skewX(' . $skew_x . 'deg)'; }
		if ( 0.0 !== $skew_y ) { $transforms[] = 'skewY(' . $skew_y . 'deg)'; }
		$transform_css = ! empty( $transforms ) ? implode( ' ', $transforms ) : 'none';

		$hover_on    = ! empty( $sp['hoverEnabled'] );
		$h_bg        = ! empty( $sp['hoverBgColor'] ) ? $sp['hoverBgColor'] : $bg_color;
		$h_border    = ! empty( $sp['hoverBorderColor'] ) ? $sp['hoverBorderColor'] : $b_color;
		$h_scale     = isset( $sp['hoverScale'] ) ? floatval( $sp['hoverScale'] ) : 1.0;
		$h_opacity   = isset( $sp['hoverOpacity'] ) ? round( min( 100, max( 0, absint( $sp['hoverOpacity'] ) ) ) / 100, 3 ) : $opacity;
		$h_dur       = isset( $sp['hoverDuration'] ) ? absint( $sp['hoverDuration'] ) : 300;

		$poly_points = array(
			'triangle'      => '50,2 98,98 2,98',
			'diamond'       => '50,2 98,50 50,98 2,50',
			'pentagon'      => '50,2 97,36 79,95 21,95 3,36',
			'hexagon'       => '50,2 93,26 93,74 50,98 7,74 7,26',
			'star'          => '50,2 63,36 98,38 71,61 80,96 50,76 20,96 29,61 2,38 37,36',
			'arrow-right'   => '2,28 60,28 60,8 98,50 60,92 60,72 2,72',
			'parallelogram' => '18,2 98,2 82,98 2,98',
		);

		$common_vars = sprintf(
			'--vybog-shape-opacity:%s;--vybog-shape-transform:%s;--vybog-shape-hover-bg:%s;--vybog-shape-hover-border:%s;--vybog-shape-hover-scale:%s;--vybog-shape-hover-opacity:%s;--vybog-shape-hover-dur:%dms;',
			esc_attr( strval( $opacity ) ),
			esc_attr( $transform_css ),
			esc_attr( $h_bg ),
			esc_attr( $h_border ),
			esc_attr( strval( $h_scale ) ),
			esc_attr( strval( $h_opacity ) ),
			$h_dur
		);

		$common_style = $common_vars . 'display:block;width:100%;height:100%;box-sizing:border-box;opacity:var(--vybog-shape-opacity);transform:var(--vybog-shape-transform);transition:all ' . $h_dur . 'ms ease;';
		if ( 'normal' !== $blend ) {
			$common_style .= 'mix-blend-mode:' . esc_attr( $blend ) . ';';
		}
		if ( $is_submodule ) {
			$sm_w = ! empty( $layer['style']['width'] ) ? $layer['style']['width'] : '100%';
			$sm_h = ! empty( $layer['style']['height'] ) ? $layer['style']['height'] : '80px';
			$common_style .= 'width:' . esc_attr( is_numeric( $sm_w ) ? $sm_w . 'px' : $sm_w ) . ';height:' . esc_attr( is_numeric( $sm_h ) ? $sm_h . 'px' : $sm_h ) . ';';
		}

		$content_html = '';
		if ( isset( $poly_points[ $shape_type ] ) ) {
			$grad_id   = 'vybog_sg_' . sanitize_key( $layer['id'] ?? wp_generate_password( 6, false ) );
			$svg_defs  = '';
			$svg_fill  = 'none' === $fill_type ? 'none' : $bg_color;
			if ( 'gradient' === $fill_type ) {
				$svg_defs = sprintf( '<defs><linearGradient id="%s" x1="0%%" y1="0%%" x2="100%%" y2="100%%"><stop offset="0%%" stop-color="%s"/><stop offset="100%%" stop-color="%s"/></linearGradient></defs>', esc_attr( $grad_id ), esc_attr( $g_start ), esc_attr( $g_end ) );
				$svg_fill = 'url(#' . $grad_id . ')';
			} elseif ( 'radial' === $fill_type ) {
				$svg_defs = sprintf( '<defs><radialGradient id="%s" cx="50%%" cy="50%%" r="50%%"><stop offset="0%%" stop-color="%s"/><stop offset="100%%" stop-color="%s"/></radialGradient></defs>', esc_attr( $grad_id ), esc_attr( $g_start ), esc_attr( $g_end ) );
				$svg_fill = 'url(#' . $grad_id . ')';
			}
			$stroke_attr = ( 'none' !== $b_style && $b_width > 0 ) ? esc_attr( $b_color ) : 'none';
			$stroke_w    = ( 'none' !== $b_style && $b_width > 0 ) ? max( 1, $b_width ) : 0;
			if ( $shadow ) {
				$common_style .= 'filter:drop-shadow(0 6px 18px rgba(0,0,0,0.35));';
			}
			$content_html = sprintf(
				'<svg class="vybog-shape-svg" viewBox="0 0 100 100" preserveAspectRatio="none" style="width:100%%;height:100%%;display:block;overflow:visible;">%s<polygon class="vybog-shape-poly" points="%s" fill="%s" stroke="%s" stroke-width="%d" vector-effect="non-scaling-stroke" /></svg>',
				$svg_defs,
				esc_attr( $poly_points[ $shape_type ] ),
				esc_attr( $svg_fill ),
				$stroke_attr,
				$stroke_w
			);
		} else {
			if ( 'none' === $fill_type ) {
				$bg_css = 'transparent';
			} elseif ( 'gradient' === $fill_type ) {
				$bg_css = sprintf( 'linear-gradient(%s, %s, %s)', esc_attr( $g_dir ), esc_attr( $g_start ), esc_attr( $g_end ) );
			} elseif ( 'radial' === $fill_type ) {
				$bg_css = sprintf( 'radial-gradient(circle, %s, %s)', esc_attr( $g_start ), esc_attr( $g_end ) );
			} else {
				$bg_css = esc_attr( $bg_color );
			}
			$common_style .= '--vybog-shape-bg:' . $bg_css . ';background:var(--vybog-shape-bg);';
			if ( $shape_img ) {
				$common_style .= sprintf( 'background-image:url(%s);background-size:%s;background-position:center;', esc_url( $shape_img ), esc_attr( $img_fit ) );
			}
			$common_style .= 'border-radius:' . esc_attr( $radius ) . ';';
			if ( 'none' !== $b_style && $b_width > 0 ) {
				$common_style .= sprintf( 'border:%dpx %s var(--vybog-shape-border,%s);--vybog-shape-border:%s;', $b_width, esc_attr( $b_style ), esc_attr( $b_color ), esc_attr( $b_color ) );
			} else {
				$common_style .= 'border:none;';
			}
			if ( $shadow ) {
				$common_style .= 'box-shadow:' . esc_attr( $shadow ) . ';';
			}
			if ( $blur > 0 ) {
				$common_style .= sprintf( 'backdrop-filter:blur(%dpx);-webkit-backdrop-filter:blur(%dpx);', $blur, $blur );
			}
			$common_style .= 'overflow:' . esc_attr( $overflow ) . ';';
		}

		$el_classes = 'vybog-shape-el vybog-shape-el--' . esc_attr( $shape_type ) . ( $hover_on ? ' has-hover' : '' );
		$href       = ! empty( $layer['href'] ) ? trim( $layer['href'] ) : '';
		$target     = ( ! empty( $layer['linkTarget'] ) && '_blank' === $layer['linkTarget'] ) ? ' target="_blank" rel="noopener noreferrer"' : '';

		if ( $href ) {
			return sprintf(
				'<a class="%s vybog-shape-link" href="%s"%s style="%stext-decoration:none;cursor:pointer;">%s</a>',
				$el_classes,
				esc_url( $href ),
				$target,
				esc_attr( $common_style ),
				$content_html
			);
		}

		return sprintf(
			'<div class="%s" style="%s">%s</div>',
			$el_classes,
			esc_attr( $common_style ),
			$content_html
		);
	}

	private static function format_counter_number( $value, $decimals, $separator, $prefix, $suffix ) {
		$num       = is_numeric( $value ) ? floatval( $value ) : 0;
		$sign      = $num < 0 ? '-' : '';
		$formatted = number_format( abs( $num ), $decimals, '.', $separator );
		return $prefix . $sign . $formatted . $suffix;
	}

	private static function render_counter_inner( $item, $is_sub_module = false ) {
		$cp             = isset( $item['counterProps'] ) && is_array( $item['counterProps'] ) ? $item['counterProps'] : array();
		$start_val      = isset( $cp['startValue'] ) && is_numeric( $cp['startValue'] ) ? floatval( $cp['startValue'] ) : 0;
		$end_val        = isset( $cp['endValue'] ) && is_numeric( $cp['endValue'] ) ? floatval( $cp['endValue'] ) : 1000;
		$duration       = isset( $cp['duration'] ) ? min( 20000, max( 100, absint( $cp['duration'] ) ) ) : 2000;
		$decimals       = isset( $cp['decimals'] ) ? min( 4, max( 0, absint( $cp['decimals'] ) ) ) : 0;
		$separator      = isset( $cp['separator'] ) ? strval( $cp['separator'] ) : ',';
		$easing         = ! empty( $cp['easing'] ) ? $cp['easing'] : 'easeOut';
		$prefix         = isset( $cp['prefix'] ) ? strval( $cp['prefix'] ) : '';
		$suffix         = isset( $cp['suffix'] ) ? strval( $cp['suffix'] ) : '+';
		$title          = isset( $cp['title'] ) ? trim( strval( $cp['title'] ) ) : '';
		$title_pos      = ( ! empty( $cp['titlePosition'] ) && 'top' === $cp['titlePosition'] ) ? 'top' : 'bottom';
		$title_size     = isset( $cp['titleSize'] ) ? min( 120, max( 8, absint( $cp['titleSize'] ) ) ) : 16;
		$title_color    = ! empty( $cp['titleColor'] ) ? $cp['titleColor'] : '#cbd5e1';
		$gap            = isset( $cp['gap'] ) ? min( 100, max( 0, absint( $cp['gap'] ) ) ) : 6;

		$style          = isset( $item['style'] ) && is_array( $item['style'] ) ? $item['style'] : array();
		$color          = ! empty( $style['color'] ) ? $style['color'] : '#ffffff';
		$weight         = ! empty( $style['weight'] ) ? $style['weight'] : '700';
		$line_height    = ! empty( $style['lineHeight'] ) ? $style['lineHeight'] : 1.1;
		$text_align     = ! empty( $style['textAlign'] ) ? $style['textAlign'] : 'center';
		$align_flex     = 'left' === $text_align ? 'flex-start' : ( 'right' === $text_align ? 'flex-end' : 'center' );
		$font_family    = ! empty( $style['fontFamily'] ) ? 'font-family:' . esc_attr( $style['fontFamily'] ) . ';' : '';
		$letter_spacing = ! empty( $style['letterSpacing'] ) ? 'letter-spacing:' . esc_attr( is_numeric( $style['letterSpacing'] ) ? $style['letterSpacing'] . 'px' : $style['letterSpacing'] ) . ';' : '';

		$wrap_style = sprintf(
			'display:flex;flex-direction:column;align-items:%s;text-align:%s;gap:%dpx;%s',
			esc_attr( $align_flex ),
			esc_attr( $text_align ),
			$gap,
			$font_family
		);

		$num_fs_css = $is_sub_module
			? 'font-size:' . absint( ! empty( $style['fontSize'] ) ? $style['fontSize'] : 36 ) . 'px;'
			: 'font-size:inherit;';

		$num_style = sprintf(
			'%sfont-weight:%s;line-height:%s;color:%s;%s',
			$num_fs_css,
			esc_attr( $weight ),
			esc_attr( $line_height ),
			esc_attr( $color ),
			$letter_spacing
		);

		$start_text = self::format_counter_number( $start_val, $decimals, $separator, $prefix, $suffix );
		$end_text   = self::format_counter_number( $end_val, $decimals, $separator, $prefix, $suffix );
		$aria_label = trim( $end_text . ( $title ? ' ' . $title : '' ) );

		$num_html = sprintf(
			'<span class="vybog-counter-number" style="%s" aria-label="%s">%s</span>',
			esc_attr( $num_style ),
			esc_attr( $aria_label ),
			esc_html( $start_text )
		);

		$title_html = '';
		if ( '' !== $title ) {
			$title_html = sprintf(
				'<span class="vybog-counter-title" style="font-size:%dpx;color:%s;font-weight:500;">%s</span>',
				$title_size,
				esc_attr( $title_color ),
				esc_html( $title )
			);
		}

		$inner_html = ( 'top' === $title_pos )
			? ( $title_html . $num_html )
			: ( $num_html . $title_html );

		return sprintf(
			'<div class="vybog-counter-el" style="%s" data-start="%s" data-end="%s" data-duration="%d" data-decimals="%d" data-separator="%s" data-easing="%s" data-prefix="%s" data-suffix="%s">%s</div>',
			esc_attr( $wrap_style ),
			esc_attr( strval( $start_val ) ),
			esc_attr( strval( $end_val ) ),
			$duration,
			$decimals,
			esc_attr( $separator ),
			esc_attr( $easing ),
			esc_attr( $prefix ),
			esc_attr( $suffix ),
			$inner_html
		);
	}

	/**
	 * Build pre-paint CSS rules for stage aspect ratios, visibility, layout scale,
	 * and per-layer desktop + responsive rules so mobile/tablet match JS on first paint.
	 */
	private static function build_responsive_stage_css( $uid, $settings, $visible_slides, $desktop_w ) {
		$css      = '';
		$resp_cfg = isset( $settings['responsive'] ) && is_array( $settings['responsive'] ) ? $settings['responsive'] : array();
		$r_mob    = isset( $resp_cfg['mobile'] ) ? $resp_cfg['mobile'] : array();
		$r_tab    = isset( $resp_cfg['tablet'] ) ? $resp_cfg['tablet'] : array();
		$r_not    = isset( $resp_cfg['notebook'] ) ? $resp_cfg['notebook'] : array();

		if ( ! empty( $r_mob['width'] ) && ! empty( $r_mob['height'] ) && 'auto' !== strtolower( strval( $r_mob['height'] ) ) ) {
			$css .= sprintf( '@media (max-width: 479px) { #%s .vybog-slider__stage { aspect-ratio: %s / %s !important; min-height: 0 !important; } } ', esc_attr( $uid ), esc_attr( $r_mob['width'] ), esc_attr( $r_mob['height'] ) );
		}
		if ( ! empty( $r_tab['width'] ) && ! empty( $r_tab['height'] ) && 'auto' !== strtolower( strval( $r_tab['height'] ) ) ) {
			$css .= sprintf( '@media (min-width: 480px) and (max-width: 777px) { #%s .vybog-slider__stage { aspect-ratio: %s / %s !important; min-height: 0 !important; } } ', esc_attr( $uid ), esc_attr( $r_tab['width'] ), esc_attr( $r_tab['height'] ) );
		}
		if ( ! empty( $r_not['width'] ) && ! empty( $r_not['height'] ) && 'auto' !== strtolower( strval( $r_not['height'] ) ) ) {
			$css .= sprintf( '@media (min-width: 778px) and (max-width: 1024px) { #%s .vybog-slider__stage { aspect-ratio: %s / %s !important; min-height: 0 !important; } } ', esc_attr( $uid ), esc_attr( $r_not['width'] ), esc_attr( $r_not['height'] ) );
		}

		// Slider Revolution style device visibility & Hide Under Width rules.
		if ( ! empty( $settings['hideOnDesktop'] ) ) {
			$css .= sprintf( '@media (min-width: 1025px) { #%s { display: none !important; } } ', esc_attr( $uid ) );
		}
		if ( ! empty( $settings['hideOnNotebook'] ) ) {
			$css .= sprintf( '@media (min-width: 778px) and (max-width: 1024px) { #%s { display: none !important; } } ', esc_attr( $uid ) );
		}
		if ( ! empty( $settings['hideOnTablet'] ) ) {
			$css .= sprintf( '@media (min-width: 480px) and (max-width: 777px) { #%s { display: none !important; } } ', esc_attr( $uid ) );
		}
		if ( ! empty( $settings['hideOnMobile'] ) ) {
			$css .= sprintf( '@media (max-width: 479px) { #%s { display: none !important; } } ', esc_attr( $uid ) );
		}
		if ( ! empty( $settings['hideUnderWidth'] ) && absint( $settings['hideUnderWidth'] ) > 0 ) {
			$css .= sprintf( '@media (max-width: %dpx) { #%s { display: none !important; } } ', absint( $settings['hideUnderWidth'] ), esc_attr( $uid ) );
		}

		// Desktop base layer positions/dimensions (overridden cleanly by @media rules below).
		foreach ( $visible_slides as $s_idx => $slide ) {
			if ( empty( $slide['layers'] ) || ! is_array( $slide['layers'] ) ) {
				continue;
			}
			foreach ( $slide['layers'] as $l_idx => $layer ) {
				$l_type   = $layer['type'] ?? 'text';
				$l_style  = isset( $layer['style'] ) && is_array( $layer['style'] ) ? $layer['style'] : array();
				$l_cp     = isset( $layer['containerProps'] ) && is_array( $layer['containerProps'] ) ? $layer['containerProps'] : array();
				$x        = isset( $l_style['x'] ) ? $l_style['x'] : 50;
				$y        = isset( $l_style['y'] ) ? $l_style['y'] : 50;
				$fs       = isset( $l_style['fontSize'] ) ? absint( $l_style['fontSize'] ) : 32;
				$w_val    = ! empty( $l_style['width'] ) ? trim( strval( $l_style['width'] ) ) : ( ! empty( $l_cp['width'] ) ? trim( strval( $l_cp['width'] ) ) : '' );
				$h_val    = ! empty( $l_style['height'] ) ? trim( strval( $l_style['height'] ) ) : '';

				$rule = sprintf( 'left:%s%%;top:%s%%;font-size:%dpx;', esc_attr( $x ), esc_attr( $y ), $fs );
				if ( $w_val && '0' !== $w_val ) {
					$rule .= is_numeric( $w_val ) ? 'width:' . esc_attr( $w_val ) . 'px;' : 'width:' . esc_attr( $w_val ) . ';';
				} elseif ( 'text' === $l_type || 'richtext' === $l_type ) {
					$rule .= 'width:max-content;';
				}
				if ( $h_val && '0' !== $h_val && 'auto' !== strtolower( $h_val ) ) {
					$rule .= is_numeric( $h_val ) ? 'height:' . esc_attr( $h_val ) . 'px;' : 'height:' . esc_attr( $h_val ) . ';';
				}
				$css .= sprintf( '#%s .vybog-l-%d-%d{%s} ', esc_attr( $uid ), absint( $s_idx ), absint( $l_idx ), $rule );
			}
		}

		// Per-breakpoint @media layout scale & per-layer pre-paint rules.
		$breakpoints = array(
			'mobile'   => array(
				'media'  => '(max-width: 479px)',
				'simW'   => 375,
				'maxPct' => '92%',
				'txtMul' => 0.65,
				'btnMul' => 0.82,
			),
			'tablet'   => array(
				'media'  => '(min-width: 480px) and (max-width: 777px)',
				'simW'   => 680,
				'maxPct' => '94%',
				'txtMul' => 0.82,
				'btnMul' => 0.92,
			),
			'notebook' => array(
				'media'  => '(min-width: 778px) and (max-width: 1024px)',
				'simW'   => 960,
				'maxPct' => '95%',
				'txtMul' => 0.92,
				'btnMul' => 0.92,
			),
		);

		$is_dev_enabled = function ( $dev ) use ( $resp_cfg ) {
			return ! ( isset( $resp_cfg[ $dev ]['enabled'] ) && false === $resp_cfg[ $dev ]['enabled'] );
		};

		foreach ( $breakpoints as $bp_key => $bp ) {
			$eff_dev = $bp_key;
			if ( 'mobile' === $bp_key && ! $is_dev_enabled( 'mobile' ) ) {
				$eff_dev = $is_dev_enabled( 'tablet' ) ? 'tablet' : ( $is_dev_enabled( 'notebook' ) ? 'notebook' : 'desktop' );
			} elseif ( 'tablet' === $bp_key && ! $is_dev_enabled( 'tablet' ) ) {
				$eff_dev = $is_dev_enabled( 'notebook' ) ? 'notebook' : 'desktop';
			} elseif ( 'notebook' === $bp_key && ! $is_dev_enabled( 'notebook' ) ) {
				$eff_dev = 'desktop';
			}

			$dev_cfg  = ( 'desktop' !== $eff_dev && isset( $resp_cfg[ $eff_dev ] ) ) ? $resp_cfg[ $eff_dev ] : array();
			$active_w = ( ! empty( $dev_cfg['width'] ) && floatval( $dev_cfg['width'] ) > 0 ) ? floatval( $dev_cfg['width'] ) : $desktop_w;
			$scale    = ( $active_w > 0 ) ? ( $bp['simW'] / $active_w ) : 1;
			$clamped  = round( min( 1.5, max( 0.4, $scale ) ), 4 );

			$block = sprintf( '#%s{--vybog-layout-scale:%s;}', esc_attr( $uid ), esc_attr( strval( $clamped ) ) );

			foreach ( $visible_slides as $s_idx => $slide ) {
				if ( empty( $slide['layers'] ) || ! is_array( $slide['layers'] ) ) {
					continue;
				}
				foreach ( $slide['layers'] as $l_idx => $layer ) {
					$l_type   = $layer['type'] ?? 'text';
					$l_style  = isset( $layer['style'] ) && is_array( $layer['style'] ) ? $layer['style'] : array();
					$l_cp     = isset( $layer['containerProps'] ) && is_array( $layer['containerProps'] ) ? $layer['containerProps'] : array();
					$l_resp   = isset( $layer['responsive'] ) && is_array( $layer['responsive'] ) ? $layer['responsive'] : array();
					$ov       = ( 'desktop' !== $eff_dev && isset( $l_resp[ $eff_dev ] ) && is_array( $l_resp[ $eff_dev ] ) ) ? $l_resp[ $eff_dev ] : null;
					$base_fs  = isset( $l_style['fontSize'] ) ? absint( $l_style['fontSize'] ) : 32;
					$base_w   = ! empty( $l_style['width'] ) ? trim( strval( $l_style['width'] ) ) : ( ! empty( $l_cp['width'] ) ? trim( strval( $l_cp['width'] ) ) : '' );
					$l_css    = '';

					if ( $ov && ! empty( $ov['hidden'] ) ) {
						$block .= sprintf( '#%s .vybog-l-%d-%d{display:none!important;}', esc_attr( $uid ), absint( $s_idx ), absint( $l_idx ) );
						continue;
					}

					if ( $ov && isset( $ov['x'] ) ) {
						$l_css .= 'left:' . esc_attr( $ov['x'] ) . '%;';
					}
					if ( $ov && isset( $ov['y'] ) ) {
						$l_css .= 'top:' . esc_attr( $ov['y'] ) . '%;';
					}

					if ( $ov && isset( $ov['width'] ) ) {
						$ov_w = trim( strval( $ov['width'] ) );
						if ( 'auto' === strtolower( $ov_w ) || preg_match( '/%$/', $ov_w ) ) {
							$l_css .= 'width:' . esc_attr( $ov_w ) . ';';
						} elseif ( floatval( $ov_w ) > 0 ) {
							$l_css .= sprintf( 'width:min(%s,%dpx);', $bp['maxPct'], absint( round( floatval( $ov_w ) ) ) );
						} else {
							$l_css .= ( 'text' === $l_type || 'richtext' === $l_type ) ? 'width:max-content;' : 'width:auto;';
						}
					} elseif ( $base_w && '0' !== $base_w && 'auto' !== strtolower( $base_w ) && ! preg_match( '/%$/', $base_w ) ) {
						$num_w = floatval( $base_w );
						if ( $num_w > 0 && 'desktop' !== $eff_dev && $scale < 1 ) {
							$scaled_w = round( $num_w * max( 0.65, $scale * 1.1 ) );
							$l_css .= sprintf( 'width:min(%s,%dpx);', $bp['maxPct'], absint( $scaled_w ) );
						}
					}

					if ( $ov && isset( $ov['height'] ) ) {
						$ov_h = trim( strval( $ov['height'] ) );
						if ( 'auto' === strtolower( $ov_h ) || preg_match( '/%$/', $ov_h ) ) {
							$l_css .= 'height:' . esc_attr( $ov_h ) . ';';
						} elseif ( floatval( $ov_h ) > 0 ) {
							$l_css .= 'height:' . absint( round( floatval( $ov_h ) ) ) . 'px;';
						}
					}

					if ( 'button' === $l_type ) {
						if ( $ov && isset( $ov['fontSize'] ) && absint( $ov['fontSize'] ) > 0 ) {
							$l_css .= '--vybog-btn-fs:' . absint( $ov['fontSize'] ) . 'px;';
						} elseif ( 'desktop' !== $eff_dev && $scale < 1 ) {
							$l_css .= '--vybog-btn-fs:' . max( 13, absint( round( $base_fs * $bp['btnMul'] ) ) ) . 'px;';
						}
					} else {
						if ( $ov && isset( $ov['fontSize'] ) && absint( $ov['fontSize'] ) > 0 ) {
							$l_css .= 'font-size:' . absint( $ov['fontSize'] ) . 'px;';
						} elseif ( 'desktop' !== $eff_dev && $scale < 1 && ( 'text' === $l_type || 'richtext' === $l_type || 'counter' === $l_type ) ) {
							$l_css .= 'font-size:' . max( 14, absint( round( $base_fs * $bp['txtMul'] ) ) ) . 'px;';
						}
					}

					if ( $ov && ! empty( $ov['lineHeight'] ) ) {
						$l_css .= 'line-height:' . esc_attr( $ov['lineHeight'] ) . ';';
					}
					if ( $ov && ! empty( $ov['weight'] ) ) {
						$l_css .= 'font-weight:' . esc_attr( $ov['weight'] ) . ';';
					}
					if ( $ov && ! empty( $ov['textAlign'] ) ) {
						$l_css .= 'text-align:' . esc_attr( $ov['textAlign'] ) . ';';
					}
					if ( $ov && ! empty( $ov['color'] ) ) {
						if ( 'button' === $l_type ) {
							$l_css .= '--vybog-btn-color:' . esc_attr( $ov['color'] ) . ';';
						} else {
							$l_css .= 'color:' . esc_attr( $ov['color'] ) . ';';
						}
					}
					if ( $ov && ! empty( $ov['bgColor'] ) ) {
						if ( 'button' === $l_type ) {
							$l_css .= '--vybog-btn-bg:' . esc_attr( $ov['bgColor'] ) . ';';
						} elseif ( 'container' !== $l_type ) {
							$l_css .= 'background-color:' . esc_attr( $ov['bgColor'] ) . ';';
						}
					}

					if ( '' !== $l_css ) {
						$block .= sprintf( '#%s .vybog-l-%d-%d{%s}', esc_attr( $uid ), absint( $s_idx ), absint( $l_idx ), $l_css );
					}
				}
			}

			$css .= sprintf( '@media %s{%s} ', $bp['media'], $block );
		}

		return $css;
	}
}
