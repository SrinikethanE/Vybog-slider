<?php
/**
 * Plugin Name:       Vybog Slider
 * Plugin URI:        https://github.com/SrinikethanE/Vybog-slider
 * Update URI:        https://github.com/SrinikethanE/Vybog-slider
 * Description:       A modern, lightweight visual slide builder for WordPress. Create responsive hero sliders, banners, and carousels with a drag-and-drop layer editor.
 * Version:           3.5.1
 * Author:            Vybog
 * Text Domain:       vybog-slider
 * Requires at least: 5.6
 * Requires PHP:      7.4
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit; // No direct access.
}

define( 'VYBOG_SLIDER_VERSION', '3.5.1' );
define( 'VYBOG_SLIDER_FILE', __FILE__ );
define( 'VYBOG_SLIDER_PATH', plugin_dir_path( __FILE__ ) );
define( 'VYBOG_SLIDER_URL', plugin_dir_url( __FILE__ ) );
define( 'VYBOG_SLIDER_POST_TYPE', 'vybog_slider' );

/**
 * Autoload-ish includes. Kept simple/explicit rather than a PSR-4 autoloader
 * so the plugin has zero build step and zero Composer dependency.
 */
require_once VYBOG_SLIDER_PATH . 'includes/class-vybog-post-type.php';
require_once VYBOG_SLIDER_PATH . 'includes/class-vybog-data.php';
require_once VYBOG_SLIDER_PATH . 'includes/class-vybog-renderer.php';
require_once VYBOG_SLIDER_PATH . 'includes/class-vybog-shortcode.php';
require_once VYBOG_SLIDER_PATH . 'includes/class-vybog-ajax.php';
require_once VYBOG_SLIDER_PATH . 'includes/class-vybog-updater.php';

if ( is_admin() ) {
	require_once VYBOG_SLIDER_PATH . 'includes/class-vybog-admin.php';
}

/**
 * Core plugin controller. Wires everything together on 'plugins_loaded'.
 */
final class Vybog_Slider {

	private static $instance = null;

	public static function instance() {
		if ( null === self::$instance ) {
			self::$instance = new self();
		}
		return self::$instance;
	}

	private function __construct() {
		add_action( 'init', array( 'Vybog_Post_Type', 'register' ) );
		add_action( 'init', array( 'Vybog_Shortcode', 'register' ) );

		Vybog_Ajax::init();
		Vybog_Updater::init();

		if ( is_admin() ) {
			Vybog_Admin::init();
		}

		add_action( 'wp_enqueue_scripts', array( $this, 'maybe_enqueue_front_assets' ) );
	}

	/**
	 * Front-end assets are only enqueued on demand (when a shortcode/block
	 * is actually present) to avoid bloating every page load.
	 */
	public function maybe_enqueue_front_assets() {
		$css_ver = file_exists( VYBOG_SLIDER_PATH . 'public/css/vybog-slider.css' ) ? filemtime( VYBOG_SLIDER_PATH . 'public/css/vybog-slider.css' ) : VYBOG_SLIDER_VERSION;
		$js_ver  = file_exists( VYBOG_SLIDER_PATH . 'public/js/vybog-slider.js' ) ? filemtime( VYBOG_SLIDER_PATH . 'public/js/vybog-slider.js' ) : VYBOG_SLIDER_VERSION;

		wp_register_style(
			'vybog-slider-public',
			VYBOG_SLIDER_URL . 'public/css/vybog-slider.css',
			array(),
			$css_ver
		);
		if ( ! is_admin() ) {
			wp_enqueue_style( 'vybog-slider-public' );
		}

		wp_register_script(
			'vybog-slider-public',
			VYBOG_SLIDER_URL . 'public/js/vybog-slider.js',
			array(),
			$js_ver,
			true
		);
	}
}

function vybog_slider() {
	return Vybog_Slider::instance();
}

add_action( 'plugins_loaded', 'vybog_slider' );

/**
 * Activation: flush rewrite rules since we register a CPT.
 */
function vybog_slider_activate() {
	Vybog_Post_Type::register();
	flush_rewrite_rules();
}
register_activation_hook( __FILE__, 'vybog_slider_activate' );

function vybog_slider_deactivate() {
	flush_rewrite_rules();
}
register_deactivation_hook( __FILE__, 'vybog_slider_deactivate' );
