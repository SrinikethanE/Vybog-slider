<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * GitHub-backed self-updater for Vybog Slider.
 *
 * Checks the latest published GitHub Release and integrates with WordPress's
 * native plugin update UI, "View details" modal, and zip extraction.
 */
class Vybog_Updater {

	const GITHUB_REPO     = 'SrinikethanE/Vybog-slider';
	const CACHE_KEY       = 'vybog_slider_github_release';
	const CACHE_TTL       = 60;  // 1 minute for fast dashboard detection.
	const ERROR_CACHE_TTL = 60;  // 1 minute on transient API failure.

	public static function init() {
		add_filter( 'pre_set_site_transient_update_plugins', array( __CLASS__, 'check_for_update' ) );
		add_filter( 'site_transient_update_plugins', array( __CLASS__, 'inject_cached_update' ) );
		add_filter( 'plugins_api', array( __CLASS__, 'plugin_info' ), 20, 3 );
		add_filter( 'upgrader_source_selection', array( __CLASS__, 'fix_source_folder' ), 10, 4 );
		add_action( 'upgrader_process_complete', array( __CLASS__, 'purge_cache' ), 10, 2 );
		add_action( 'admin_init', array( __CLASS__, 'maybe_refresh_on_admin_screen' ) );
	}

	/**
	 * Refresh the cached GitHub release right before Dashboard, Plugins, or Updates render
	 * (throttled by CACHE_TTL, or immediately when "Check again" sets force-check=1).
	 */
	public static function maybe_refresh_on_admin_screen() {
		if ( wp_doing_ajax() ) {
			return;
		}

		global $pagenow;
		$watch_screens = array( 'index.php', 'plugins.php', 'update-core.php' );
		if ( empty( $pagenow ) || ! in_array( $pagenow, $watch_screens, true ) ) {
			return;
		}

		if ( ! empty( $_GET['force-check'] ) ) {
			delete_site_transient( self::CACHE_KEY );
		}

		self::get_latest_release();
	}

	/**
	 * Inject cached GitHub release metadata when WordPress reads the update_plugins transient
	 * so Dashboard badges and Plugins rows show new releases without waiting 12 hours.
	 */
	public static function inject_cached_update( $transient ) {
		if ( ! is_object( $transient ) ) {
			return $transient;
		}

		if ( ! is_admin() && ! wp_doing_cron() && ! ( defined( 'WP_CLI' ) && WP_CLI ) ) {
			return $transient;
		}

		$cached = get_site_transient( self::CACHE_KEY );
		if ( ! is_array( $cached ) || ! empty( $cached['error'] ) ) {
			return $transient;
		}

		return self::apply_release_to_transient( $transient, $cached );
	}

	/**
	 * Inject update metadata into WordPress's update_plugins transient.
	 */
	public static function check_for_update( $transient ) {
		if ( empty( $transient->checked ) || ! is_object( $transient ) ) {
			return $transient;
		}

		$release = self::get_latest_release();
		if ( ! $release ) {
			return $transient;
		}

		return self::apply_release_to_transient( $transient, $release );
	}

	/**
	 * Populate response or no_update on the update_plugins transient object.
	 */
	private static function apply_release_to_transient( $transient, $release ) {
		if ( empty( $release['version'] ) || empty( $release['package'] ) ) {
			return $transient;
		}

		$plugin_file = plugin_basename( VYBOG_SLIDER_FILE );
		$plugin_slug = dirname( $plugin_file );

		if ( ! isset( $transient->response ) || ! is_array( $transient->response ) ) {
			$transient->response = array();
		}
		if ( ! isset( $transient->no_update ) || ! is_array( $transient->no_update ) ) {
			$transient->no_update = array();
		}

		$update_obj = (object) array(
			'slug'         => $plugin_slug,
			'plugin'       => $plugin_file,
			'new_version'  => $release['version'],
			'url'          => $release['html_url'],
			'package'      => $release['package'],
			'tested'       => $release['tested'],
			'requires'     => $release['requires'],
			'requires_php' => $release['requires_php'],
		);

		if ( version_compare( $release['version'], VYBOG_SLIDER_VERSION, '>' ) ) {
			$transient->response[ $plugin_file ] = $update_obj;
			unset( $transient->no_update[ $plugin_file ] );
		} else {
			$transient->no_update[ $plugin_file ] = $update_obj;
			unset( $transient->response[ $plugin_file ] );
		}

		return $transient;
	}

	/**
	 * Provide release details for the "View version X.Y details" modal.
	 */
	public static function plugin_info( $result, $action, $args ) {
		if ( 'plugin_information' !== $action || empty( $args->slug ) ) {
			return $result;
		}

		$plugin_slug = dirname( plugin_basename( VYBOG_SLIDER_FILE ) );
		if ( $args->slug !== $plugin_slug ) {
			return $result;
		}

		$release = self::get_latest_release();
		if ( ! $release ) {
			return $result;
		}

		if ( ! function_exists( 'get_plugin_data' ) ) {
			require_once ABSPATH . 'wp-admin/includes/plugin.php';
		}

		$plugin_data = get_plugin_data( VYBOG_SLIDER_FILE, false, false );
		$changelog   = ! empty( $release['body'] )
			? nl2br( esc_html( $release['body'] ) )
			: esc_html__( 'See the GitHub release notes for details.', 'vybog-slider' );

		return (object) array(
			'name'          => ! empty( $plugin_data['Name'] ) ? $plugin_data['Name'] : 'Vybog Slider',
			'slug'          => $plugin_slug,
			'version'       => $release['version'],
			'author'        => ! empty( $plugin_data['Author'] ) ? $plugin_data['Author'] : 'Vybog',
			'homepage'      => 'https://github.com/' . self::GITHUB_REPO,
			'requires'      => $release['requires'],
			'tested'        => $release['tested'],
			'requires_php'  => $release['requires_php'],
			'last_updated'  => $release['published_at'],
			'download_link' => $release['package'],
			'sections'      => array(
				'description' => ! empty( $plugin_data['Description'] ) ? esc_html( $plugin_data['Description'] ) : '',
				'changelog'   => $changelog,
			),
		);
	}

	/**
	 * Ensure the extracted folder matches the installed plugin directory name.
	 * GitHub source zipballs extract as "<repo>-<ref>/" which would otherwise break updates.
	 */
	public static function fix_source_folder( $source, $remote_source, $upgrader, $hook_extra ) {
		global $wp_filesystem;

		$plugin_file = plugin_basename( VYBOG_SLIDER_FILE );
		if ( empty( $hook_extra['plugin'] ) || $hook_extra['plugin'] !== $plugin_file ) {
			return $source;
		}

		$expected_slug = dirname( $plugin_file );
		if ( '.' === $expected_slug || empty( $wp_filesystem ) ) {
			return $source;
		}

		$current_folder = basename( untrailingslashit( $source ) );
		if ( $current_folder === $expected_slug ) {
			return $source;
		}

		$corrected_source = trailingslashit( $remote_source ) . $expected_slug . '/';
		if ( $wp_filesystem->move( $source, $corrected_source, true ) ) {
			return $corrected_source;
		}

		return new WP_Error(
			'vybog_updater_rename_failed',
			__( 'Could not rename the extracted Vybog Slider update directory.', 'vybog-slider' )
		);
	}

	/**
	 * Purge cached release data after this plugin is upgraded.
	 */
	public static function purge_cache( $upgrader, $options ) {
		if ( empty( $options['action'] ) || 'update' !== $options['action'] || empty( $options['type'] ) || 'plugin' !== $options['type'] ) {
			return;
		}

		$plugin_file = plugin_basename( VYBOG_SLIDER_FILE );
		$updated     = ! empty( $options['plugins'] ) && is_array( $options['plugins'] ) ? $options['plugins'] : array();
		if ( in_array( $plugin_file, $updated, true ) ) {
			delete_site_transient( self::CACHE_KEY );
		}
	}

	/**
	 * Fetch and cache the latest published GitHub Release metadata.
	 *
	 * @return array|false Normalized release array, or false if unavailable.
	 */
	private static function get_latest_release() {
		$cached = get_site_transient( self::CACHE_KEY );
		if ( is_array( $cached ) ) {
			return ! empty( $cached['error'] ) ? false : $cached;
		}

		$api_url  = 'https://api.github.com/repos/' . self::GITHUB_REPO . '/releases/latest';
		$response = wp_remote_get(
			$api_url,
			array(
				'timeout' => 10,
				'headers' => array(
					'Accept'     => 'application/vnd.github+json',
					'User-Agent' => 'Vybog-Slider-Updater/' . VYBOG_SLIDER_VERSION,
				),
			)
		);

		if ( is_wp_error( $response ) || 200 !== (int) wp_remote_retrieve_response_code( $response ) ) {
			set_site_transient( self::CACHE_KEY, array( 'error' => true ), self::ERROR_CACHE_TTL );
			return false;
		}

		$data = json_decode( wp_remote_retrieve_body( $response ), true );
		if ( ! is_array( $data ) || empty( $data['tag_name'] ) ) {
			set_site_transient( self::CACHE_KEY, array( 'error' => true ), self::ERROR_CACHE_TTL );
			return false;
		}

		$version = ltrim( trim( (string) $data['tag_name'] ), 'vV' );
		$package = self::select_package_url( $data );

		if ( '' === $version || '' === $package ) {
			set_site_transient( self::CACHE_KEY, array( 'error' => true ), self::ERROR_CACHE_TTL );
			return false;
		}

		$release = array(
			'version'      => $version,
			'package'      => $package,
			'html_url'     => ! empty( $data['html_url'] ) ? esc_url_raw( $data['html_url'] ) : 'https://github.com/' . self::GITHUB_REPO,
			'published_at' => ! empty( $data['published_at'] ) ? sanitize_text_field( $data['published_at'] ) : '',
			'body'         => ! empty( $data['body'] ) ? (string) $data['body'] : '',
			'requires'     => '5.6',
			'tested'       => '6.6',
			'requires_php' => '7.4',
		);

		set_site_transient( self::CACHE_KEY, $release, self::CACHE_TTL );

		return $release;
	}

	/**
	 * Prefer an attached .zip release asset (e.g. vybog-slider.zip) over GitHub's raw zipball.
	 */
	private static function select_package_url( $release_data ) {
		if ( ! empty( $release_data['assets'] ) && is_array( $release_data['assets'] ) ) {
			$fallback_zip = '';
			foreach ( $release_data['assets'] as $asset ) {
				if ( empty( $asset['browser_download_url'] ) || empty( $asset['name'] ) ) {
					continue;
				}
				if ( 'vybog-slider.zip' === strtolower( $asset['name'] ) ) {
					return esc_url_raw( $asset['browser_download_url'] );
				}
				if ( '' === $fallback_zip && '.zip' === strtolower( substr( $asset['name'], -4 ) ) ) {
					$fallback_zip = esc_url_raw( $asset['browser_download_url'] );
				}
			}
			if ( '' !== $fallback_zip ) {
				return $fallback_zip;
			}
		}

		return ! empty( $release_data['zipball_url'] ) ? esc_url_raw( $release_data['zipball_url'] ) : '';
	}
}
