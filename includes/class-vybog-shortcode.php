<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Vybog_Shortcode {

	public static function register() {
		add_shortcode( 'vybog_slider', array( __CLASS__, 'render' ) );
	}

	public static function render( $atts ) {
		$atts = shortcode_atts(
			array(
				'id' => 0,
			),
			$atts,
			'vybog_slider'
		);

		$slider_id = absint( $atts['id'] );

		if ( ! $slider_id ) {
			return '';
		}

		$html = Vybog_Renderer::render( $slider_id );
		return function_exists( 'shortcode_unautop' ) ? shortcode_unautop( $html ) : $html;
	}
}

/**
 * Convenience PHP function for theme templates:
 *   <?php vybog_slider_render( 12 ); ?>
 */
function vybog_slider_render( $slider_id ) {
	echo Vybog_Renderer::render( absint( $slider_id ) ); // phpcs:ignore WordPress.Security.EscapeOutput -- already escaped internally.
}
