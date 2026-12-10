<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Vybog_Admin {

	public static function init() {
		add_action( 'admin_menu', array( __CLASS__, 'register_menu' ) );
		add_action( 'admin_enqueue_scripts', array( __CLASS__, 'enqueue_assets' ) );
		add_filter( 'admin_body_class', array( __CLASS__, 'add_builder_body_class' ) );
	}

	public static function add_builder_body_class( $classes ) {
		if ( isset( $_GET['page'] ) && 'vybog-slider-builder' === $_GET['page'] ) {
			$classes .= ' vybog-is-builder-page';
		}
		return $classes;
	}

	public static function register_menu() {
		$icon = 'data:image/svg+xml;base64,' . base64_encode(
			'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path fill="#a7aaad" d="M2 4a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V4zm2 0v9h12V4H4zm2 11h8v1.5H6V15z"/></svg>'
		);

		add_menu_page(
			__( 'Vybog Slider', 'vybog-slider' ),
			__( 'Vybog Slider', 'vybog-slider' ),
			'edit_posts',
			'vybog-slider',
			array( __CLASS__, 'render_list_page' ),
			$icon,
			30
		);

		add_submenu_page(
			'vybog-slider',
			__( 'All Sliders', 'vybog-slider' ),
			__( 'All Sliders', 'vybog-slider' ),
			'edit_posts',
			'vybog-slider',
			array( __CLASS__, 'render_list_page' )
		);

		// Hidden page (no submenu entry) that hosts the visual builder.
		add_submenu_page(
			null,
			__( 'Slider Builder', 'vybog-slider' ),
			__( 'Slider Builder', 'vybog-slider' ),
			'edit_posts',
			'vybog-slider-builder',
			array( __CLASS__, 'render_builder_page' )
		);
	}

	public static function enqueue_assets( $hook ) {
		if ( strpos( $hook, 'vybog-slider' ) === false ) {
			return;
		}

		$css_ver = file_exists( VYBOG_SLIDER_PATH . 'admin/css/builder.css' ) ? filemtime( VYBOG_SLIDER_PATH . 'admin/css/builder.css' ) : VYBOG_SLIDER_VERSION;
		$js_ver  = file_exists( VYBOG_SLIDER_PATH . 'admin/js/builder.js' ) ? filemtime( VYBOG_SLIDER_PATH . 'admin/js/builder.js' ) : VYBOG_SLIDER_VERSION;

		wp_enqueue_style( 'vybog-montserrat-font', 'https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700&display=swap', array(), null );
		wp_enqueue_style( 'vybog-slider-public', VYBOG_SLIDER_URL . 'public/css/vybog-slider.css', array(), $css_ver );
		wp_enqueue_style( 'vybog-admin', VYBOG_SLIDER_URL . 'admin/css/builder.css', array( 'vybog-slider-public' ), $css_ver );
		wp_enqueue_media(); // WP media library for image layers/backgrounds.
		wp_enqueue_editor(); // Load WP TinyMCE for richtext layers.
		wp_enqueue_script( 'vybog-admin-builder', VYBOG_SLIDER_URL . 'admin/js/builder.js', array( 'jquery', 'wp-tinymce' ), $js_ver, true );

		wp_localize_script(
			'vybog-admin-builder',
			'VybogSlider',
			array(
				'ajaxUrl'   => admin_url( 'admin-ajax.php' ),
				'nonce'     => wp_create_nonce( 'vybog_slider_nonce' ),
				'listUrl'   => admin_url( 'admin.php?page=vybog-slider' ),
				'exportUrl' => add_query_arg(
					array(
						'action' => 'vybog_export_slider',
						'nonce'  => wp_create_nonce( 'vybog_slider_nonce' ),
					),
					admin_url( 'admin-ajax.php' )
				),
			)
		);
	}

	public static function render_list_page() {
		require VYBOG_SLIDER_PATH . 'admin/views/list-page.php';
	}

	public static function render_builder_page() {
		$slider_id = isset( $_GET['slider_id'] ) ? absint( $_GET['slider_id'] ) : 0;

		if ( ! $slider_id || get_post_type( $slider_id ) !== VYBOG_SLIDER_POST_TYPE ) {
			wp_die( esc_html__( 'Slider not found.', 'vybog-slider' ) );
		}

		$config = Vybog_Data::get_config( $slider_id );
		require VYBOG_SLIDER_PATH . 'admin/views/builder-page.php';
	}
}
