<?php
if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
	exit;
}

/**
 * Remove all vybog_slider posts and their meta on uninstall.
 * (Deactivation alone does NOT trigger this — only deleting the plugin does.)
 */
$sliders = get_posts(
	array(
		'post_type'      => 'vybog_slider',
		'posts_per_page' => -1,
		'post_status'    => 'any',
		'fields'         => 'ids',
	)
);

foreach ( $sliders as $slider_id ) {
	wp_delete_post( $slider_id, true );
}
