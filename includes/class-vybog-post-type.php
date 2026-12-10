<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Registers the `vybog_slider` custom post type.
 * Each post represents one slider; its slides/layers live in post meta
 * (see Vybog_Data) as a single JSON blob for fast, atomic saves from the
 * visual builder.
 */
class Vybog_Post_Type {

	public static function register() {
		$labels = array(
			'name'               => __( 'Vybog Sliders', 'vybog-slider' ),
			'singular_name'      => __( 'Slider', 'vybog-slider' ),
			'add_new'            => __( 'Add New Slider', 'vybog-slider' ),
			'add_new_item'       => __( 'Add New Slider', 'vybog-slider' ),
			'edit_item'          => __( 'Edit Slider', 'vybog-slider' ),
			'new_item'           => __( 'New Slider', 'vybog-slider' ),
			'view_item'          => __( 'View Slider', 'vybog-slider' ),
			'search_items'       => __( 'Search Sliders', 'vybog-slider' ),
			'not_found'          => __( 'No sliders found', 'vybog-slider' ),
			'not_found_in_trash' => __( 'No sliders found in Trash', 'vybog-slider' ),
			'menu_name'          => __( 'Vybog Slider', 'vybog-slider' ),
		);

		register_post_type(
			VYBOG_SLIDER_POST_TYPE,
			array(
				'labels'          => $labels,
				'public'          => false,
				'show_ui'         => false, // We build a fully custom admin UI instead of the default post editor.
				'show_in_menu'    => false,
				'supports'        => array( 'title' ),
				'capability_type' => 'post',
				'map_meta_cap'    => true,
			)
		);
	}
}
