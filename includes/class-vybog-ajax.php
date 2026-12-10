<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * All admin-ajax endpoints the builder JS talks to. Every handler checks
 * capability + nonce before touching data.
 */
class Vybog_Ajax {

	public static function init() {
		add_action( 'wp_ajax_vybog_save_config', array( __CLASS__, 'save_config' ) );
		add_action( 'wp_ajax_vybog_create_slider', array( __CLASS__, 'create_slider' ) );
		add_action( 'wp_ajax_vybog_delete_slider', array( __CLASS__, 'delete_slider' ) );
		add_action( 'wp_ajax_vybog_rename_slider', array( __CLASS__, 'rename_slider' ) );
		add_action( 'wp_ajax_vybog_duplicate_slider', array( __CLASS__, 'duplicate_slider' ) );
		add_action( 'wp_ajax_vybog_preview_slider', array( __CLASS__, 'preview_slider' ) );
		add_action( 'wp_ajax_vybog_export_slider', array( __CLASS__, 'export_slider' ) );
		add_action( 'wp_ajax_vybog_import_slider', array( __CLASS__, 'import_slider' ) );
		add_action( 'wp_ajax_vybog_upload_import_chunk', array( __CLASS__, 'upload_import_chunk' ) );
	}

	private static function verify_request( $slider_id = 0 ) {
		if ( ! current_user_can( 'edit_posts' ) ) {
			wp_send_json_error( array( 'message' => __( 'Permission denied. Please log in again.', 'vybog-slider' ) ), 403 );
		}

		if ( ! check_ajax_referer( 'vybog_slider_nonce', 'nonce', false ) ) {
			wp_send_json_error( array( 'message' => __( 'Security session expired. Please refresh the page and try again.', 'vybog-slider' ) ), 403 );
		}

		if ( $slider_id && get_post_type( $slider_id ) !== VYBOG_SLIDER_POST_TYPE ) {
			wp_send_json_error( array( 'message' => __( 'Invalid slider.', 'vybog-slider' ) ), 404 );
		}
	}

	public static function save_config() {
		$slider_id = isset( $_POST['slider_id'] ) ? absint( $_POST['slider_id'] ) : 0;
		self::verify_request( $slider_id );

		$config = null;

		// Primary path: Base64-encoded JSON avoids WAF/ModSecurity false positives on HTML/CSS/URLs.
		if ( ! empty( $_POST['config_b64'] ) ) {
			$decoded_b64 = base64_decode( strtr( wp_unslash( $_POST['config_b64'] ), ' ', '+' ), true );
			if ( false !== $decoded_b64 ) {
				$config = json_decode( $decoded_b64, true );
			}
		}

		if ( ! is_array( $config ) && isset( $_POST['config'] ) ) {
			$raw_config = wp_unslash( $_POST['config'] );
			$config     = json_decode( $raw_config, true );
			if ( ! is_array( $config ) ) {
				$config = json_decode( $_POST['config'], true );
			}
		}

		if ( ! is_array( $config ) ) {
			$input = file_get_contents( 'php://input' );
			if ( ! empty( $input ) ) {
				parse_str( $input, $parsed );
				if ( ! empty( $parsed['config_b64'] ) ) {
					$decoded_b64 = base64_decode( strtr( wp_unslash( $parsed['config_b64'] ), ' ', '+' ), true );
					if ( false !== $decoded_b64 ) {
						$config = json_decode( $decoded_b64, true );
					}
				} elseif ( ! empty( $parsed['config'] ) ) {
					$config = json_decode( wp_unslash( $parsed['config'] ), true );
				}
			}
		}

		if ( ! is_array( $config ) ) {
			$json_err = function_exists( 'json_last_error_msg' ) ? json_last_error_msg() : '';
			wp_send_json_error(
				array(
					'message' => $json_err
						? sprintf( __( 'Malformed slider data (%s).', 'vybog-slider' ), $json_err )
						: __( 'Malformed slider data.', 'vybog-slider' ),
				)
			);
		}

		$saved = Vybog_Data::save_config( $slider_id, $config );

		// Discard any accidental plugin notices/whitespace buffered before JSON response.
		while ( ob_get_level() > 0 ) {
			ob_end_clean();
		}

		wp_send_json_success(
			array(
				'message' => __( 'Slider saved.', 'vybog-slider' ),
				'config'  => $saved,
			)
		);
	}

	public static function create_slider() {
		self::verify_request();

		$title = isset( $_POST['title'] ) ? sanitize_text_field( wp_unslash( $_POST['title'] ) ) : __( 'Untitled Slider', 'vybog-slider' );

		$slider_id = wp_insert_post(
			array(
				'post_type'   => VYBOG_SLIDER_POST_TYPE,
				'post_title'  => $title ? $title : __( 'Untitled Slider', 'vybog-slider' ),
				'post_status' => 'publish',
			),
			true
		);

		if ( is_wp_error( $slider_id ) ) {
			wp_send_json_error( array( 'message' => $slider_id->get_error_message() ) );
		}

		Vybog_Data::save_config( $slider_id, Vybog_Data::default_config() );

		wp_send_json_success(
			array(
				'id'       => $slider_id,
				'title'    => get_the_title( $slider_id ),
				'editUrl'  => admin_url( 'admin.php?page=vybog-slider-builder&slider_id=' . $slider_id ),
			)
		);
	}

	public static function delete_slider() {
		$slider_id = isset( $_POST['slider_id'] ) ? absint( $_POST['slider_id'] ) : 0;
		self::verify_request( $slider_id );

		wp_delete_post( $slider_id, true );

		wp_send_json_success( array( 'message' => __( 'Slider deleted.', 'vybog-slider' ) ) );
	}

	public static function duplicate_slider() {
		$slider_id = isset( $_POST['slider_id'] ) ? absint( $_POST['slider_id'] ) : 0;
		self::verify_request( $slider_id );

		$original = get_post( $slider_id );
		if ( ! $original ) {
			wp_send_json_error( array( 'message' => __( 'Slider not found.', 'vybog-slider' ) ) );
		}

		/* translators: appended to a slider title when duplicating. */
		$new_title = $original->post_title . ' ' . __( '(Copy)', 'vybog-slider' );

		$new_id = wp_insert_post(
			array(
				'post_type'   => VYBOG_SLIDER_POST_TYPE,
				'post_title'  => $new_title,
				'post_status' => 'publish',
			),
			true
		);

		if ( is_wp_error( $new_id ) ) {
			wp_send_json_error( array( 'message' => $new_id->get_error_message() ) );
		}

		// Copy the config from the original slider to the new one.
		$config = Vybog_Data::get_config( $slider_id );
		Vybog_Data::save_config( $new_id, $config );

		wp_send_json_success(
			array(
				'message'   => __( 'Slider duplicated.', 'vybog-slider' ),
				'id'        => $new_id,
				'title'     => $new_title,
				'editUrl'   => admin_url( 'admin.php?page=vybog-slider-builder&slider_id=' . $new_id ),
				'shortcode' => '[vybog_slider id="' . $new_id . '"]',
				'slides'    => count( $config['slides'] ),
			)
		);
	}

	public static function rename_slider() {
		$slider_id = isset( $_POST['slider_id'] ) ? absint( $_POST['slider_id'] ) : 0;
		self::verify_request( $slider_id );

		$title = isset( $_POST['title'] ) ? sanitize_text_field( wp_unslash( $_POST['title'] ) ) : '';

		if ( '' === trim( $title ) ) {
			wp_send_json_error( array( 'message' => __( 'Title cannot be empty.', 'vybog-slider' ) ) );
		}

		wp_update_post(
			array(
				'ID'         => $slider_id,
				'post_title' => $title,
			)
		);

		wp_send_json_success( array( 'message' => __( 'Renamed.', 'vybog-slider' ) ) );
	}

	public static function preview_slider() {
		$slider_id = isset( $_POST['slider_id'] ) ? absint( $_POST['slider_id'] ) : 0;
		if ( ! $slider_id ) {
			$slider_id = isset( $_GET['slider_id'] ) ? absint( $_GET['slider_id'] ) : 0;
		}

		self::verify_request( $slider_id );

		$raw_config = isset( $_POST['config'] ) ? wp_unslash( $_POST['config'] ) : '';
		if ( ! empty( $raw_config ) ) {
			$config = json_decode( $raw_config, true );
			if ( is_array( $config ) ) {
				$config = Vybog_Data::sanitize_config( $config );
			} else {
				$config = Vybog_Data::get_config( $slider_id );
			}
		} else {
			$config = Vybog_Data::get_config( $slider_id );
		}

		?>
		<!DOCTYPE html>
		<html <?php language_attributes(); ?>>
		<head>
			<meta charset="<?php bloginfo( 'charset' ); ?>">
			<meta name="viewport" content="width=device-width, initial-scale=1.0">
			<title><?php esc_html_e( 'Slider Preview', 'vybog-slider' ); ?></title>
			<link rel="stylesheet" href="<?php echo esc_url( VYBOG_SLIDER_URL . 'public/css/vybog-slider.css' ); ?>?ver=<?php echo esc_attr( file_exists( VYBOG_SLIDER_PATH . 'public/css/vybog-slider.css' ) ? filemtime( VYBOG_SLIDER_PATH . 'public/css/vybog-slider.css' ) : VYBOG_SLIDER_VERSION ); ?>">
			<style>
				html, body {
					margin: 0;
					padding: 0;
					background: #111;
					width: 100%;
					height: 100%;
					display: flex;
					align-items: center;
					justify-content: center;
					overflow: hidden;
				}
				.vybog-slider-preview-container {
					width: 100%;
					max-width: <?php echo ( ! empty( $config['settings']['fullwidth'] ) || ( isset( $config['settings']['sizing'] ) && 'auto' !== $config['settings']['sizing'] ) ) ? 'none' : esc_attr( absint( $config['settings']['width'] ) ) . 'px'; ?>;
					padding: <?php echo ( ! empty( $config['settings']['fullwidth'] ) || ( isset( $config['settings']['sizing'] ) && 'auto' !== $config['settings']['sizing'] ) ) ? '0' : '20px'; ?>;
					box-sizing: border-box;
				}
			</style>
		</head>
		<body>
			<div class="vybog-slider-preview-container">
				<?php echo Vybog_Renderer::render_config( $slider_id, $config ); ?>
			</div>
			<script src="<?php echo esc_url( VYBOG_SLIDER_URL . 'public/js/vybog-slider.js' ); ?>?ver=<?php echo esc_attr( file_exists( VYBOG_SLIDER_PATH . 'public/js/vybog-slider.js' ) ? filemtime( VYBOG_SLIDER_PATH . 'public/js/vybog-slider.js' ) : VYBOG_SLIDER_VERSION ); ?>"></script>
		</body>
		</html>
		<?php
		exit;
	}

	// =========================================================================
	// Export
	// =========================================================================

	/**
	 * Builds a ZIP file containing slider.json + locally-hosted media and either
	 * returns it as JSON base64 (default for POST/AJAX up to 15 MB, immune to
	 * server header/buffer/WAF issues) or streams binary application/zip.
	 */
	public static function export_slider() {
		$wants_json = ( isset( $_REQUEST['mode'] ) && 'json' === $_REQUEST['mode'] )
			|| ( isset( $_REQUEST['mode'] ) && 'auto' === $_REQUEST['mode'] )
			|| ( 'POST' === strtoupper( $_SERVER['REQUEST_METHOD'] ?? 'GET' ) );

		$fail = function ( $message, $code = 400 ) use ( $wants_json ) {
			if ( $wants_json ) {
				while ( ob_get_level() > 0 ) {
					ob_end_clean();
				}
				wp_send_json_error( array( 'message' => $message ), $code );
			}
			wp_die( esc_html( $message ), $code );
		};

		if ( ! current_user_can( 'edit_posts' ) ) {
			$fail( __( 'Permission denied. Please log in again.', 'vybog-slider' ), 403 );
		}
		if ( ! check_ajax_referer( 'vybog_slider_nonce', 'nonce', false ) ) {
			$fail( __( 'Security session expired. Please refresh the page and try again.', 'vybog-slider' ), 403 );
		}

		$slider_id = isset( $_REQUEST['slider_id'] ) ? absint( $_REQUEST['slider_id'] ) : 0;
		if ( ! $slider_id || get_post_type( $slider_id ) !== VYBOG_SLIDER_POST_TYPE ) {
			$fail( __( 'Invalid slider.', 'vybog-slider' ), 404 );
		}

		if ( ! class_exists( 'ZipArchive' ) ) {
			$fail( __( 'ZipArchive PHP extension is required on your server for export.', 'vybog-slider' ), 500 );
		}

		$config       = Vybog_Data::get_config( $slider_id );
		$slider_title = get_the_title( $slider_id );
		$site_url     = untrailingslashit( get_site_url() );
		$home_url     = untrailingslashit( get_home_url() );
		$upload_dir   = wp_upload_dir();
		$base_url     = untrailingslashit( $upload_dir['baseurl'] );
		$base_path    = trailingslashit( $upload_dir['basedir'] );

		// Collect all local media URLs from the config.
		$media_urls = self::collect_media_urls( $config, $site_url, $home_url, $base_url );

		// Build a temp directory in uploads, falling back to PHP system temp dir.
		$work_base = ( ! empty( $upload_dir['basedir'] ) && wp_is_writable( $upload_dir['basedir'] ) )
			? untrailingslashit( $upload_dir['basedir'] )
			: untrailingslashit( get_temp_dir() );
		$tmp_dir = $work_base . DIRECTORY_SEPARATOR . 'vybog-tmp-export-' . $slider_id . '-' . time() . '-' . wp_rand( 100, 999 );
		if ( ! wp_mkdir_p( $tmp_dir . DIRECTORY_SEPARATOR . 'media' ) ) {
			$tmp_dir = untrailingslashit( get_temp_dir() ) . DIRECTORY_SEPARATOR . 'vybog-tmp-export-' . $slider_id . '-' . time() . '-' . wp_rand( 100, 999 );
			if ( ! wp_mkdir_p( $tmp_dir . DIRECTORY_SEPARATOR . 'media' ) ) {
				$fail( __( 'Could not create temporary export folder on server.', 'vybog-slider' ), 500 );
			}
		}

		// Build scheme-insensitive token replacement pairs (longest base URL first).
		$export_token_pairs = self::build_token_pairs( $base_url, $site_url, $home_url, true );

		// Copy media files + build tokenized-URL -> zippath map.
		$media_map = array();
		foreach ( $media_urls as $url ) {
			$relative = self::extract_upload_relative_path( $url, $base_url );
			if ( false === $relative || strpos( $relative, '..' ) !== false ) {
				continue;
			}
			// Convert URL slashes to OS separator for safe file lookup.
			$src_path = $base_path . str_replace( '/', DIRECTORY_SEPARATOR, $relative );
			if ( ! file_exists( $src_path ) || ! is_readable( $src_path ) ) {
				continue;
			}
			// Prefix with MD5 to avoid collisions from same filename in different dirs.
			$dest_name = md5( $relative ) . '_' . sanitize_file_name( basename( $relative ) );
			$dest_path = $tmp_dir . DIRECTORY_SEPARATOR . 'media' . DIRECTORY_SEPARATOR . $dest_name;
			if ( @copy( $src_path, $dest_path ) ) { // phpcs:ignore WordPress.PHP.NoSilencedErrors
				$tokenized_url               = strtr( $url, $export_token_pairs );
				$media_map[ $tokenized_url ] = 'media/' . $dest_name;
			}
		}

		// Replace local base URLs in config with portable {{VYBOG_*_URL}} tokens.
		$export_config = self::replace_strings_recursive( $config, $export_token_pairs );

		// Build slider.json content string.
		$manifest = array(
			'vybog_version' => VYBOG_SLIDER_VERSION,
			'exported_at'   => gmdate( 'c' ),
			'site_url'      => trailingslashit( $site_url ),
			'home_url'      => trailingslashit( $home_url ),
			'upload_url'    => trailingslashit( $base_url ),
			'title'         => $slider_title,
			'config'        => $export_config,
			'media_map'     => $media_map,
		);
		$json_flags    = JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | ( defined( 'JSON_INVALID_UTF8_SUBSTITUTE' ) ? JSON_INVALID_UTF8_SUBSTITUTE : 0 );
		$manifest_json = wp_json_encode( $manifest, $json_flags );
		if ( false === $manifest_json ) {
			$manifest_json = wp_json_encode( $manifest, $json_flags | JSON_PARTIAL_OUTPUT_ON_ERROR );
		}
		if ( false === $manifest_json ) {
			self::cleanup_dir( $tmp_dir );
			$fail( __( 'Could not encode slider manifest JSON.', 'vybog-slider' ), 500 );
		}

		// Create ZIP — addFromString for manifest, addFile for binary media.
		$zip_path = $tmp_dir . '.zip';
		$zip      = new ZipArchive();
		if ( true !== $zip->open( $zip_path, ZipArchive::CREATE | ZipArchive::OVERWRITE ) ) {
			self::cleanup_dir( $tmp_dir );
			$fail( __( 'Could not create ZIP file.', 'vybog-slider' ), 500 );
		}

		$zip->addFromString( 'slider.json', $manifest_json );

		foreach ( $media_map as $zip_rel ) {
			$abs = $tmp_dir . DIRECTORY_SEPARATOR . str_replace( '/', DIRECTORY_SEPARATOR, $zip_rel );
			if ( file_exists( $abs ) ) {
				$zip->addFile( $abs, $zip_rel );
			}
		}
		$zip->close(); // Must close BEFORE reading/deleting on Windows.

		self::cleanup_dir( $tmp_dir );

		if ( ! file_exists( $zip_path ) || 0 === filesize( $zip_path ) ) {
			@unlink( $zip_path ); // phpcs:ignore WordPress.PHP.NoSilencedErrors
			$fail( __( 'ZIP creation failed.', 'vybog-slider' ), 500 );
		}

		$file_size = filesize( $zip_path );
		$base_slug = sanitize_file_name( $slider_title );
		if ( '' === $base_slug ) {
			$base_slug = 'vybog-slider-' . $slider_id;
		}
		$safe_name = $base_slug . '.zip';

		// If AJAX JSON mode is requested and ZIP is <= 15 MB (or headers already sent),
		// return base64 inside JSON so server/proxy headers can never corrupt it to admin-ajax.html.
		$req_mode = isset( $_REQUEST['mode'] ) ? sanitize_key( $_REQUEST['mode'] ) : '';
		if ( 'json' === $req_mode || ( $wants_json && ( $file_size <= 15 * 1024 * 1024 || headers_sent() ) ) ) {
			// phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
			$zip_bytes = file_get_contents( $zip_path );
			@unlink( $zip_path ); // phpcs:ignore WordPress.PHP.NoSilencedErrors
			if ( false === $zip_bytes ) {
				$fail( __( 'Could not read created ZIP file.', 'vybog-slider' ), 500 );
			}
			while ( ob_get_level() > 0 ) {
				ob_end_clean();
			}
			wp_send_json_success(
				array(
					'filename' => $safe_name,
					'zip_b64'  => base64_encode( $zip_bytes ),
				)
			);
		}

		// Flush ALL WordPress/PHP output buffers so binary headers can be sent cleanly.
		@ini_set( 'zlib.output_compression', 'Off' ); // phpcs:ignore
		while ( ob_get_level() > 0 ) {
			ob_end_clean();
		}

		status_header( 200 );
		nocache_headers();
		header( 'Content-Description: File Transfer' );
		header( 'Content-Type: application/zip' );
		header( 'Content-Disposition: attachment; filename="' . $safe_name . '"' );
		header( 'Content-Length: ' . $file_size );
		header( 'Content-Transfer-Encoding: binary' );
		readfile( $zip_path ); // phpcs:ignore WordPress.WP.AlternativeFunctions
		@unlink( $zip_path );  // phpcs:ignore WordPress.PHP.NoSilencedErrors
		exit;
	}

	// =========================================================================
	// Import
	// =========================================================================

	/**
	 * Stores one small, base64-encoded portion of an import ZIP. Chunked text
	 * requests are accepted by hosts that reject ZIP/multipart request bodies.
	 */
	public static function upload_import_chunk() {
		if ( ! current_user_can( 'upload_files' ) ) {
			wp_send_json_error( array( 'message' => __( 'Permission denied.', 'vybog-slider' ) ), 403 );
		}
		check_ajax_referer( 'vybog_slider_nonce', 'nonce' );

		$transfer_id = isset( $_POST['transfer_id'] ) ? sanitize_key( wp_unslash( $_POST['transfer_id'] ) ) : '';
		$chunk       = isset( $_POST['chunk'] ) ? wp_unslash( $_POST['chunk'] ) : '';
		if ( ! preg_match( '/^[a-z0-9]{16,64}$/', $transfer_id ) || '' === $chunk ) {
			wp_send_json_error( array( 'message' => __( 'Invalid upload chunk.', 'vybog-slider' ) ) );
		}

		$data = base64_decode( $chunk, true );
		// Limit a request to 64 KB of decoded data; the browser sends chunks in order.
		if ( false === $data || 65536 < strlen( $data ) ) {
			wp_send_json_error( array( 'message' => __( 'Invalid or oversized upload chunk.', 'vybog-slider' ) ) );
		}

		$path = self::import_transfer_path( $transfer_id );
		wp_mkdir_p( dirname( $path ) );
		// phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_read_file_put_contents
		if ( false === file_put_contents( $path, $data, FILE_APPEND | LOCK_EX ) ) {
			wp_send_json_error( array( 'message' => __( 'Could not save upload data. Check uploads folder permissions.', 'vybog-slider' ) ) );
		}

		wp_send_json_success();
	}

	/**
	 * Accepts a ZIP uploaded as base64-encoded POST data (zip_data + zip_name),
	 * extracts it, sideloads media into the WP Media Library, remaps URLs in the
	 * config, and creates a new slider post.
	 *
	 * We use base64 POST rather than a multipart $_FILES upload because many
	 * hosting servers run ModSecurity / WAF rules that return a 503 before PHP
	 * even starts when they see a ZIP being uploaded as a file field.
	 */
	public static function import_slider() {
		if ( ! current_user_can( 'upload_files' ) ) {
			wp_send_json_error( array( 'message' => __( 'Permission denied.', 'vybog-slider' ) ), 403 );
		}
		// Since we append action and nonce to the URL query string in JS,
		// WordPress reads it correctly via $_REQUEST inside check_ajax_referer.
		check_ajax_referer( 'vybog_slider_nonce', 'nonce' );

		if ( ! class_exists( 'ZipArchive' ) ) {
			wp_send_json_error( array( 'message' => __( 'ZipArchive PHP extension is required for import.', 'vybog-slider' ) ) );
		}

		// ── Receive raw binary ZIP stream ─────────────────────────────────────
		// We read directly from php://input (application/octet-stream).
		// This bypasses strict ModSecurity / WAF rules that return a 503 on
		// multipart/form-data .zip uploads or massive base64 text payloads.
		$transfer_id = isset( $_POST['transfer_id'] ) ? sanitize_key( wp_unslash( $_POST['transfer_id'] ) ) : '';
		$filename    = isset( $_POST['zip_name'] ) ? sanitize_file_name( wp_unslash( $_POST['zip_name'] ) ) : 'slider.zip';
		$ext      = strtolower( pathinfo( $filename, PATHINFO_EXTENSION ) );
		if ( 'zip' !== $ext ) {
			wp_send_json_error( array( 'message' => __( 'Only .zip files are accepted.', 'vybog-slider' ) ) );
		}

		// ── Write binary to a temp file ───────────────────────────────────────
		$upload_dir  = wp_upload_dir();
		$ds          = DIRECTORY_SEPARATOR;
		$tmp_zip     = $transfer_id ? self::import_transfer_path( $transfer_id ) : $upload_dir['basedir'] . $ds . 'vybog-import-' . time() . '-' . wp_rand( 100, 999 ) . '.zip';
		$tmp_dir     = $upload_dir['basedir'] . $ds . 'vybog-tmp-import-' . time() . '-' . wp_rand( 100, 999 );

		if ( $transfer_id ) {
			if ( ! file_exists( $tmp_zip ) || ! is_readable( $tmp_zip ) ) {
				wp_send_json_error( array( 'message' => __( 'Upload was not found or has expired. Please try again.', 'vybog-slider' ) ) );
			}
		} else {
			// Backward compatibility for clients using the old raw upload request.
			$input = file_get_contents( 'php://input' );
			if ( empty( $input ) || false === file_put_contents( $tmp_zip, $input ) ) { // phpcs:ignore WordPress.WP.AlternativeFunctions
				wp_send_json_error( array( 'message' => __( 'No file data received. Please select a .zip file and try again.', 'vybog-slider' ) ) );
			}
			unset( $input );
		}

		wp_mkdir_p( $tmp_dir );

		// ── Open & validate ZIP ────────────────────────────────────────────────
		$zip = new ZipArchive();
		if ( true !== $zip->open( $tmp_zip ) ) {
			@unlink( $tmp_zip ); // phpcs:ignore WordPress.PHP.NoSilencedErrors
			self::cleanup_dir( $tmp_dir );
			wp_send_json_error( array( 'message' => __( 'Could not open ZIP file. The file may be corrupted.', 'vybog-slider' ) ) );
		}

		// Guard against path traversal.
		for ( $i = 0; $i < $zip->numFiles; $i++ ) {
			$entry = $zip->getNameIndex( $i );
			if ( strpos( $entry, '..' ) !== false || strpos( $entry, '\\' ) !== false ) {
				$zip->close();
				@unlink( $tmp_zip ); // phpcs:ignore WordPress.PHP.NoSilencedErrors
				self::cleanup_dir( $tmp_dir );
				wp_send_json_error( array( 'message' => __( 'Invalid ZIP contents.', 'vybog-slider' ) ) );
			}
		}

		$zip->extractTo( $tmp_dir );
		$zip->close();
		@unlink( $tmp_zip ); // phpcs:ignore WordPress.PHP.NoSilencedErrors

		// ── Read manifest ─────────────────────────────────────────────────────
		$manifest_path = $tmp_dir . $ds . 'slider.json';
		if ( ! file_exists( $manifest_path ) ) {
			self::cleanup_dir( $tmp_dir );
			wp_send_json_error( array( 'message' => __( 'Invalid package: slider.json not found. This ZIP was not exported by Vybog Slider.', 'vybog-slider' ) ) );
		}

		// phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
		$manifest = json_decode( file_get_contents( $manifest_path ), true );
		if ( ! is_array( $manifest ) || empty( $manifest['config'] ) ) {
			self::cleanup_dir( $tmp_dir );
			wp_send_json_error( array( 'message' => __( 'Invalid or corrupted slider.json.', 'vybog-slider' ) ) );
		}

		$config    = $manifest['config'];
		$media_map = isset( $manifest['media_map'] ) ? $manifest['media_map'] : array();

		// ── Sideload media files + build old-URL → new-URL remap ─────────────
		require_once ABSPATH . 'wp-admin/includes/media.php';
		require_once ABSPATH . 'wp-admin/includes/file.php';
		require_once ABSPATH . 'wp-admin/includes/image.php';

		$target_site_url   = untrailingslashit( get_site_url() );
		$target_home_url   = untrailingslashit( get_home_url() );
		$target_upload_url = untrailingslashit( $upload_dir['baseurl'] );

		$src_site_url   = ! empty( $manifest['site_url'] ) ? untrailingslashit( $manifest['site_url'] ) : '';
		$src_home_url   = ! empty( $manifest['home_url'] ) ? untrailingslashit( $manifest['home_url'] ) : $src_site_url;
		$src_upload_url = ! empty( $manifest['upload_url'] )
			? untrailingslashit( $manifest['upload_url'] )
			: ( $src_site_url ? $src_site_url . '/wp-content/uploads' : '' );

		$url_remap = array();

		foreach ( $media_map as $original_url => $zip_rel_path ) {
			// ZIP always stores paths with forward slashes; convert to OS separator.
			$rel      = ltrim( str_replace( '/', $ds, $zip_rel_path ), $ds );
			$abs_path = $tmp_dir . $ds . $rel;
			if ( ! file_exists( $abs_path ) ) {
				continue;
			}

			$file_array = array(
				'name'     => basename( $abs_path ),
				'tmp_name' => $abs_path,
			);

			$attachment_id = media_handle_sideload( $file_array, 0 );

			if ( ! is_wp_error( $attachment_id ) ) {
				$new_url = wp_get_attachment_url( $attachment_id );
				self::add_url_remap_variants( $url_remap, $original_url, $new_url, $src_upload_url, $src_site_url, $src_home_url );
			}
		}

		// Also replace portable tokens and any remaining legacy base URLs from the source site.
		$base_replacements = self::build_token_pairs( $target_upload_url, $target_site_url, $target_home_url, false );
		if ( $src_upload_url ) {
			self::add_scheme_variants( $base_replacements, $src_upload_url, $target_upload_url );
		}
		if ( $src_site_url ) {
			self::add_scheme_variants( $base_replacements, $src_site_url, $target_site_url );
		}
		if ( $src_home_url ) {
			self::add_scheme_variants( $base_replacements, $src_home_url, $target_home_url );
		}

		$all_replacements = array_merge( $base_replacements, $url_remap );
		if ( ! empty( $all_replacements ) ) {
			$config = self::replace_strings_recursive( $config, $all_replacements );
		}

		// ── Create new slider post ────────────────────────────────────────────
		$import_title = isset( $manifest['title'] ) ? sanitize_text_field( $manifest['title'] ) : __( 'Imported Slider', 'vybog-slider' );
		// Append "(Imported)" when a slider with that title already exists.
		$existing = get_page_by_title( $import_title, OBJECT, VYBOG_SLIDER_POST_TYPE );
		if ( $existing ) {
			/* translators: appended to a slider title when an identical title already exists. */
			$import_title .= ' ' . __( '(Imported)', 'vybog-slider' );
		}

		$slider_id = wp_insert_post(
			array(
				'post_type'   => VYBOG_SLIDER_POST_TYPE,
				'post_title'  => $import_title,
				'post_status' => 'publish',
			),
			true
		);

		if ( is_wp_error( $slider_id ) ) {
			self::cleanup_dir( $tmp_dir );
			wp_send_json_error( array( 'message' => $slider_id->get_error_message() ) );
		}

		Vybog_Data::save_config( $slider_id, $config );
		self::cleanup_dir( $tmp_dir );

		wp_send_json_success(
			array(
				'message' => __( 'Slider imported successfully.', 'vybog-slider' ),
				'id'      => $slider_id,
				'title'   => $import_title,
				'editUrl' => admin_url( 'admin.php?page=vybog-slider-builder&slider_id=' . $slider_id ),
			)
		);
	}

	// =========================================================================
	// Private helpers
	// =========================================================================

	/**
	 * Walk every field in the config that can contain a URL and return a
	 * deduplicated list of all local/media URL strings found.
	 *
	 * @param array  $config     Slider config array.
	 * @param string $site_url   Site URL without trailing slash.
	 * @param string $home_url   Home URL without trailing slash.
	 * @param string $upload_url Uploads base URL without trailing slash.
	 * @return string[]
	 */
	private static function collect_media_urls( $config, $site_url, $home_url = '', $upload_url = '' ) {
		$urls = array();

		if ( empty( $config['slides'] ) || ! is_array( $config['slides'] ) ) {
			return $urls;
		}

		$collect_item = function ( $item ) use ( &$urls, $site_url, $home_url, $upload_url ) {
			if ( ! empty( $item['src'] ) ) {
				$urls[] = $item['src'];
			}
			if ( ! empty( $item['poster'] ) ) {
				$urls[] = $item['poster'];
			}
			if ( ! empty( $item['shapeProps']['shapeImage'] ) ) {
				$urls[] = $item['shapeProps']['shapeImage'];
			}
			if ( ! empty( $item['videoSrc'] ) && (
				false !== self::extract_upload_relative_path( $item['videoSrc'], $upload_url ) ||
				self::url_matches_base( $item['videoSrc'], $site_url ) ||
				self::url_matches_base( $item['videoSrc'], $home_url )
			) ) {
				$urls[] = $item['videoSrc'];
			}
			// Collect upload URLs embedded in richtext/HTML content.
			if ( ! empty( $item['content'] ) && preg_match_all( '/https?:\/\/[^\s"\'<>]+/i', $item['content'], $matches ) ) {
				foreach ( $matches[0] as $found_url ) {
					if ( false !== self::extract_upload_relative_path( $found_url, $upload_url ) ) {
						$urls[] = $found_url;
					}
				}
			}
		};

		foreach ( $config['slides'] as $slide ) {
			$bg = isset( $slide['background'] ) ? $slide['background'] : array();

			if ( ! empty( $bg['image'] ) ) {
				$urls[] = $bg['image'];
			}
			if ( ! empty( $bg['videoSrc'] ) ) {
				$urls[] = $bg['videoSrc'];
			}
			if ( ! empty( $bg['url'] ) && false !== self::extract_upload_relative_path( $bg['url'], $upload_url ) ) {
				$urls[] = $bg['url'];
			}

			if ( ! empty( $slide['layers'] ) && is_array( $slide['layers'] ) ) {
				foreach ( $slide['layers'] as $layer ) {
					$collect_item( $layer );
					if ( ! empty( $layer['modules'] ) && is_array( $layer['modules'] ) ) {
						foreach ( $layer['modules'] as $mod ) {
							$collect_item( $mod );
						}
					}
				}
			}
		}

		return array_values( array_unique( array_filter( $urls ) ) );
	}

	/**
	 * Build token replacement map between live site base URLs and portable tokens.
	 */
	private static function build_token_pairs( $upload_url, $site_url, $home_url, $to_tokens = true ) {
		$pairs = array();
		if ( $to_tokens ) {
			if ( $upload_url ) {
				self::add_scheme_variants( $pairs, $upload_url, '{{VYBOG_UPLOAD_URL}}' );
			}
			if ( $site_url ) {
				self::add_scheme_variants( $pairs, $site_url, '{{VYBOG_SITE_URL}}' );
			}
			if ( $home_url ) {
				self::add_scheme_variants( $pairs, $home_url, '{{VYBOG_HOME_URL}}' );
			}
		} else {
			if ( $upload_url ) {
				$pairs['{{VYBOG_UPLOAD_URL}}'] = $upload_url;
			}
			if ( $site_url ) {
				$pairs['{{VYBOG_SITE_URL}}'] = $site_url;
			}
			if ( $home_url ) {
				$pairs['{{VYBOG_HOME_URL}}'] = $home_url;
			}
		}
		return $pairs;
	}

	/**
	 * Add http:// and https:// variants of a source URL mapped to a replacement.
	 */
	private static function add_scheme_variants( &$map, $source_url, $replacement ) {
		$source_url = untrailingslashit( trim( strval( $source_url ) ) );
		if ( '' === $source_url ) {
			return;
		}
		$variants = array(
			$source_url,
			preg_replace( '#^http://#i', 'https://', $source_url ),
			preg_replace( '#^https://#i', 'http://', $source_url ),
		);
		foreach ( array_unique( $variants ) as $variant ) {
			if ( '' !== $variant && ! isset( $map[ $variant ] ) ) {
				$map[ $variant ] = $replacement;
			}
		}
	}

	/**
	 * Register exact and scheme/token variants for a sideloaded media URL.
	 */
	private static function add_url_remap_variants( &$remap, $original_url, $new_url, $src_upload_url, $src_site_url, $src_home_url ) {
		$remap[ $original_url ] = $new_url;

		if ( strpos( $original_url, '{{VYBOG_UPLOAD_URL}}' ) === 0 ) {
			$suffix = substr( $original_url, strlen( '{{VYBOG_UPLOAD_URL}}' ) );
			if ( $src_upload_url ) {
				self::add_scheme_variants( $remap, $src_upload_url . $suffix, $new_url );
			}
		} elseif ( preg_match( '#^https?://#i', $original_url ) ) {
			self::add_scheme_variants( $remap, $original_url, $new_url );
			$rel = self::extract_upload_relative_path( $original_url, $src_upload_url );
			if ( false !== $rel ) {
				$remap[ '{{VYBOG_UPLOAD_URL}}/' . ltrim( $rel, '/' ) ] = $new_url;
			}
		}

		foreach ( array( '{{VYBOG_SITE_URL}}' => $src_site_url, '{{VYBOG_HOME_URL}}' => $src_home_url ) as $token => $base ) {
			if ( strpos( $original_url, $token ) === 0 && $base ) {
				self::add_scheme_variants( $remap, $base . substr( $original_url, strlen( $token ) ), $new_url );
			}
		}
	}

	/**
	 * Check whether a URL starts with a base URL, ignoring http/https scheme.
	 */
	private static function url_matches_base( $url, $base ) {
		$url  = trim( strval( $url ) );
		$base = untrailingslashit( trim( strval( $base ) ) );
		if ( '' === $url || '' === $base ) {
			return false;
		}
		$norm_url  = preg_replace( '#^https?://#i', '//', $url );
		$norm_base = preg_replace( '#^https?://#i', '//', $base ) . '/';
		return strpos( $norm_url, $norm_base ) === 0;
	}

	/**
	 * Return the relative upload path if $url lives under $upload_base_url (scheme-insensitive).
	 */
	private static function extract_upload_relative_path( $url, $upload_base_url ) {
		$url             = trim( strval( $url ) );
		$upload_base_url = untrailingslashit( trim( strval( $upload_base_url ) ) );
		if ( '' === $url || '' === $upload_base_url ) {
			return false;
		}
		$norm_url  = preg_replace( '#^https?://#i', '//', $url );
		$norm_base = preg_replace( '#^https?://#i', '//', $upload_base_url ) . '/';
		if ( strpos( $norm_url, $norm_base ) !== 0 ) {
			return false;
		}
		return substr( $norm_url, strlen( $norm_base ) );
	}

	/**
	 * Recursively apply longest-match string replacements across all string values.
	 */
	private static function replace_strings_recursive( $data, $replacements ) {
		if ( empty( $replacements ) ) {
			return $data;
		}
		uksort(
			$replacements,
			function ( $a, $b ) {
				return strlen( $b ) - strlen( $a );
			}
		);
		return self::walk_replace_strings( $data, $replacements );
	}

	private static function walk_replace_strings( $data, $replacements ) {
		if ( is_string( $data ) ) {
			return strtr( $data, $replacements );
		}
		if ( is_array( $data ) ) {
			foreach ( $data as $key => $val ) {
				$data[ $key ] = self::walk_replace_strings( $val, $replacements );
			}
		}
		return $data;
	}

	/**
	 * Recursively delete a directory and all its contents.
	 *
	 * @param string $dir Absolute path to directory.
	 */
	private static function cleanup_dir( $dir ) {
		if ( ! is_dir( $dir ) ) {
			return;
		}
		$items = new RecursiveIteratorIterator(
			new RecursiveDirectoryIterator( $dir, RecursiveDirectoryIterator::SKIP_DOTS ),
			RecursiveIteratorIterator::CHILD_FIRST
		);
		foreach ( $items as $item ) {
			if ( $item->isDir() ) {
				rmdir( $item->getRealPath() );
			} else {
				unlink( $item->getRealPath() );
			}
		}
		rmdir( $dir );
	}

	/**
	 * Returns the private temporary location for a chunked import transfer.
	 *
	 * @param string $transfer_id Browser-generated transfer identifier.
	 * @return string
	 */
	private static function import_transfer_path( $transfer_id ) {
		$upload_dir = wp_upload_dir();
		return trailingslashit( $upload_dir['basedir'] ) . 'vybog-imports' . DIRECTORY_SEPARATOR . $transfer_id . '.zip';
	}
}
