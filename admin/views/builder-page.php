<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
/**
 * @var int   $slider_id
 * @var array $config
 */
$slider_title = get_the_title( $slider_id );
$slider_slug  = get_post_field( 'post_name', $slider_id );
$shortcode    = '[vybog_slider id="' . $slider_id . '"]';
?>
<div class="wrap vybog-builder-wrap">
	<div class="vybog-builder" id="vybog-builder" data-slider-id="<?php echo esc_attr( $slider_id ); ?>">

		<!-- ===================== TOP BAR ===================== -->
		<div class="vybog-topbar">

			<div class="vybog-topbar__left">
				<a href="<?php echo esc_url( admin_url( 'admin.php?page=vybog-slider' ) ); ?>" class="vybog-topbar__btn vybog-topbar__btn--icon" title="<?php esc_attr_e( 'Back to All Sliders', 'vybog-slider' ); ?>">
					<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5l-6 5 6 5"/></svg>
					<span><?php esc_html_e( 'Back', 'vybog-slider' ); ?></span>
				</a>

				<div class="vybog-topbar__divider"></div>

				<!-- Slides dropdown menu -->
				<div class="vybog-slides-menu" id="vybog-slides-menu">
					<button type="button" class="vybog-topbar__btn" id="vybog-slides-btn" title="<?php esc_attr_e( 'Manage Slides', 'vybog-slider' ); ?>" aria-expanded="false">
						<svg viewBox="0 0 20 20" fill="currentColor"><rect x="2" y="3" width="16" height="11" rx="1.5" opacity=".35"/><rect x="4" y="5" width="12" height="9" rx="1"/><rect x="6" y="15" width="8" height="1.5" rx=".75"/></svg>
						<span><?php esc_html_e( 'Slides', 'vybog-slider' ); ?></span>
						<svg class="vybog-chevron" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"/></svg>
					</button>
					<div class="vybog-slides-dropdown" id="vybog-slides-dropdown">
						<button type="button" class="vybog-slides-dropdown__add-btn" id="vybog-topbar-add-slide">
							<svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z"/></svg>
							<span><?php esc_html_e( '+ Add Slide(s)', 'vybog-slider' ); ?></span>
						</button>
						<div class="vybog-slides-dropdown__list" id="vybog-slides-dropdown-list"></div>
					</div>
				</div>

				<div class="vybog-topbar__divider"></div>

				<!-- Add Layer dropdown -->
				<div class="vybog-add-layer-menu" id="vybog-add-layer-menu">
					<button class="vybog-topbar__btn vybog-topbar__btn--primary" id="vybog-add-layer-toggle">
						<svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z"/></svg>
						<span><?php esc_html_e( 'Add Layer', 'vybog-slider' ); ?></span>
						<svg class="vybog-chevron" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"/></svg>
					</button>
					<div class="vybog-add-layer-dropdown" id="vybog-add-layer-dropdown">
						<button class="vybog-dropdown-item vybog-add-layer" data-layer-type="text">
							<svg viewBox="0 0 20 20" fill="currentColor"><path d="M4 4h12v2H11v10H9V6H4V4z"/></svg>
							<?php esc_html_e( 'Text', 'vybog-slider' ); ?>
						</button>
						<button class="vybog-dropdown-item vybog-add-layer" data-layer-type="richtext">
							<svg viewBox="0 0 20 20" fill="currentColor"><path d="M3 4h14v2H3zM3 8h10v2H3zM3 12h14v2H3zM3 16h10v2H3z"/></svg>
							<?php esc_html_e( 'Text Editor', 'vybog-slider' ); ?>
						</button>
						<button class="vybog-dropdown-item vybog-add-layer" data-layer-type="image">
							<svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z"/></svg>
							<?php esc_html_e( 'Image', 'vybog-slider' ); ?>
						</button>
						<button class="vybog-dropdown-item vybog-add-layer" data-layer-type="video">
							<svg viewBox="0 0 20 20" fill="currentColor"><path d="M2 6a2 2 0 012-2h6a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V6zm12.553 1.106A1 1 0 0014 8v4a1 1 0 00.553.894l2 1A1 1 0 0018 13V7a1 1 0 00-1.447-.894l-2 1z"/></svg>
							<?php esc_html_e( 'Video', 'vybog-slider' ); ?>
						</button>
						<button class="vybog-dropdown-item vybog-add-layer" data-layer-type="button">
							<svg viewBox="0 0 20 20" fill="currentColor"><rect x="2" y="6" width="16" height="8" rx="3"/></svg>
							<?php esc_html_e( 'Button', 'vybog-slider' ); ?>
						</button>
						<button class="vybog-dropdown-item vybog-add-layer" data-layer-type="shape">
							<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="14" height="12" rx="1.5"/></svg>
							<?php esc_html_e( 'Shape', 'vybog-slider' ); ?>
						</button>
						<button class="vybog-dropdown-item vybog-add-layer" data-layer-type="counter">
							<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="2.5" y="4" width="15" height="12" rx="2"/><path d="M6.5 12V8l-1.5 1M10 12h3m-3-2.2c0-.9.7-1.6 1.5-1.6s1.5.6 1.5 1.4c0 .7-.5 1.2-1.5 1.8L10 12" stroke-linecap="round" stroke-linejoin="round"/></svg>
							<?php esc_html_e( 'Counter', 'vybog-slider' ); ?>
						</button>
						<button class="vybog-dropdown-item vybog-add-layer" data-layer-type="container">
							<svg viewBox="0 0 20 20" fill="currentColor"><rect x="2" y="3" width="16" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="4" y="5" width="5" height="10" rx="1"/><rect x="11" y="5" width="5" height="10" rx="1"/></svg>
							<?php esc_html_e( 'Container', 'vybog-slider' ); ?>
						</button>
					</div>
				</div>
			</div>

			<!-- Canvas size readout -->
			<div class="vybog-topbar__center">
				<div class="vybog-device-menu" id="vybog-device-menu">
					<button class="vybog-topbar__btn vybog-device-menu__toggle" id="vybog-device-menu-toggle" type="button" aria-expanded="false" title="<?php esc_attr_e( 'Responsive device preview', 'vybog-slider' ); ?>">
						<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="3" width="14" height="10" rx="1"/><path d="M8 17h4M10 13v4"/></svg>
						<span id="vybog-active-device-label"><?php esc_html_e( 'Desktop', 'vybog-slider' ); ?></span>
						<svg class="vybog-chevron" viewBox="0 0 20 20" fill="currentColor"><path d="M5 7l5 5 5-5z"/></svg>
					</button>
					<div class="vybog-device-menu__dropdown" id="vybog-device-menu-dropdown">
						<button type="button" class="vybog-device-option" data-device="desktop"><span>Desktop</span><small><?php esc_html_e( 'Base layout', 'vybog-slider' ); ?></small></button>
						<button type="button" class="vybog-device-option" data-device="notebook"><span>Notebook</span><small>1024px</small><i class="vybog-device-option__state"></i></button>
						<button type="button" class="vybog-device-option" data-device="tablet"><span>Tablet</span><small>768px</small><i class="vybog-device-option__state"></i></button>
						<button type="button" class="vybog-device-option" data-device="mobile"><span>Mobile</span><small>320px</small><i class="vybog-device-option__state"></i></button>
					</div>
				</div>
				<span class="vybog-canvas-size" id="vybog-canvas-size">
					<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="4" width="16" height="12" rx="1.5"/><path d="M6 16v1.5M14 16v1.5M6 17.5h8"/></svg>
					<span id="vybog-canvas-w"><?php echo esc_html( $config['settings']['width'] ); ?></span>px &times; <span id="vybog-canvas-h"><?php echo esc_html( $config['settings']['height'] ); ?></span>px
				</span>
			</div>

			<!-- Right actions -->
			<div class="vybog-topbar__right">
				<span class="vybog-save-status" id="vybog-save-status"></span>

				<button class="vybog-topbar__icon-btn" id="vybog-undo-btn" title="<?php esc_attr_e( 'Undo (Ctrl+Z)', 'vybog-slider' ); ?>" disabled>
					<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 7H13a5 5 0 010 10H7"/><path d="M7 4L4 7l3 3" stroke-linecap="round" stroke-linejoin="round"/></svg>
				</button>
				<button class="vybog-topbar__icon-btn" id="vybog-redo-btn" title="<?php esc_attr_e( 'Redo (Ctrl+Y)', 'vybog-slider' ); ?>" disabled>
					<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M16 7H7a5 5 0 000 10h6"/><path d="M13 4l3 3-3 3" stroke-linecap="round" stroke-linejoin="round"/></svg>
				</button>

				<div class="vybog-topbar__divider"></div>

				<button class="vybog-topbar__icon-btn" id="vybog-tab-settings" title="<?php esc_attr_e( 'Slider Settings', 'vybog-slider' ); ?>">
					<svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M11.49 3.17c-.38-1.56-2.6-1.56-2.98 0a1.532 1.532 0 01-2.286.948c-1.372-.836-2.942.734-2.106 2.106.54.886.061 2.042-.947 2.287-1.561.379-1.561 2.6 0 2.978a1.532 1.532 0 01.947 2.287c-.836 1.372.734 2.942 2.106 2.106a1.532 1.532 0 012.287.947c.379 1.561 2.6 1.561 2.978 0a1.533 1.533 0 012.287-.947c1.372.836 2.942-.734 2.106-2.106a1.533 1.533 0 01.947-2.287c1.561-.379 1.561-2.6 0-2.978a1.532 1.532 0 01-.947-2.287c.836-1.372-.734-2.942-2.106-2.106a1.532 1.532 0 01-2.287-.947zM10 13a3 3 0 100-6 3 3 0 000 6z"/></svg>
				</button>

				<button class="vybog-topbar__btn vybog-topbar__btn--preview" id="vybog-preview-btn">
					<svg viewBox="0 0 20 20" fill="currentColor"><path d="M10 12a2 2 0 100-4 2 2 0 000 4z"/><path fill-rule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z"/></svg>
					<?php esc_html_e( 'Preview', 'vybog-slider' ); ?>
				</button>

				<button class="vybog-topbar__btn vybog-topbar__btn--export" id="vybog-export-btn" title="<?php esc_attr_e( 'Export slider as .zip', 'vybog-slider' ); ?>">
					<svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z"/></svg>
					<?php esc_html_e( 'Export', 'vybog-slider' ); ?>
				</button>

				<button type="button" class="vybog-topbar__btn vybog-topbar__btn--save" id="vybog-save-btn">
					<svg viewBox="0 0 20 20" fill="currentColor"><path d="M4 3a1 1 0 00-1 1v12a1 1 0 001 1h12a1 1 0 001-1V7.414L13.586 4H4zm8 0v4H7V3h5zm-5 9h6v4H7v-4z"/></svg>
					<?php esc_html_e( 'Save', 'vybog-slider' ); ?>
				</button>
			</div>
		</div>

		<!-- ===================== MAIN AREA ===================== -->
		<div class="vybog-builder__body">

			<!-- Canvas -->
			<div class="vybog-canvas-wrap" id="vybog-canvas-wrap">
				<div class="vybog-canvas" id="vybog-canvas">
					<!-- layers rendered here by JS, absolutely positioned -->
				</div>
			</div>

			<!-- ===================== RIGHT PANEL ===================== -->
			<div class="vybog-panel" id="vybog-panel">

				<!-- Tab icon row -->
				<div class="vybog-panel__tabs">
					<button class="vybog-panel__tab is-active" data-tab="title" title="<?php esc_attr_e( 'Title / Module Info', 'vybog-slider' ); ?>">
						<svg viewBox="0 0 20 20" fill="currentColor"><path d="M4 4h12v2H11v10H9V6H4V4z"/></svg>
						<span><?php esc_html_e( 'Title', 'vybog-slider' ); ?></span>
					</button>
					<button class="vybog-panel__tab" data-tab="content" title="<?php esc_attr_e( 'Content / Properties', 'vybog-slider' ); ?>">
						<svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M4 4a2 2 0 012-2h8a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 0h8v12H6V4zm1 2h6v1H7V6zm0 3h6v1H7V9zm0 3h4v1H7v-1z"/></svg>
						<span><?php esc_html_e( 'Content', 'vybog-slider' ); ?></span>
					</button>
					<button class="vybog-panel__tab" data-tab="slide" title="<?php esc_attr_e( 'Slide Settings', 'vybog-slider' ); ?>">
						<svg viewBox="0 0 20 20" fill="currentColor"><rect x="2" y="4" width="16" height="12" rx="1.5"/><circle cx="10" cy="10" r="3"/></svg>
						<span><?php esc_html_e( 'Slide', 'vybog-slider' ); ?></span>
					</button>
					<button class="vybog-panel__tab" data-tab="anim" title="<?php esc_attr_e( 'Animations', 'vybog-slider' ); ?>">
						<svg viewBox="0 0 20 20" fill="currentColor"><path d="M10 2a8 8 0 100 16A8 8 0 0010 2zM6 10l3-4v3h4l-3 4v-3H6z"/></svg>
						<span><?php esc_html_e( 'Anim', 'vybog-slider' ); ?></span>
					</button>
					<button class="vybog-panel__tab" data-tab="advanced" title="<?php esc_attr_e( 'Advanced Design Settings', 'vybog-slider' ); ?>">
						<svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M11.49 3.17c-.38-1.56-2.6-1.56-2.98 0a1.532 1.532 0 01-2.286.948c-1.372-.836-2.942.734-2.106 2.106.54.886.061 2.042-.947 2.287-1.561.379-1.561 2.6 0 2.978a1.532 1.532 0 01.947 2.287c-.836 1.372.734 2.942 2.106 2.106a1.532 1.532 0 012.287.947c.379 1.561 2.6 1.561 2.978 0a1.533 1.533 0 012.287-.947c1.372.836 2.942-.734 2.106-2.106a1.533 1.533 0 01.947-2.287c1.561-.379 1.561-2.6 0-2.978a1.532 1.532 0 01-.947-2.287c.836-1.372-.734-2.942-2.106-2.106a1.532 1.532 0 01-2.287-.947zM10 13a3 3 0 100-6 3 3 0 000 6z"/></svg>
						<span><?php esc_html_e( 'Adv', 'vybog-slider' ); ?></span>
					</button>
				</div>

				<div class="vybog-panel__tab-label" id="vybog-panel-tab-label"><?php esc_html_e( 'MODULE GENERAL OPTIONS', 'vybog-slider' ); ?></div>

				<!-- Panel body (scrollable) -->
				<div class="vybog-panel__body" id="vybog-panel-body">
					<!-- Rendered by JS -->
				</div>

				<!-- Bottom action bar -->
				<div class="vybog-panel__footer">
					<button type="button" class="vybog-panel__footer-btn vybog-panel__footer-btn--save" id="vybog-panel-save-btn">
						<svg viewBox="0 0 20 20" fill="currentColor"><path d="M4 3a1 1 0 00-1 1v12a1 1 0 001 1h12a1 1 0 001-1V7.414L13.586 4H4zm8 0v4H7V3h5zm-5 9h6v4H7v-4z"/></svg>
						<?php esc_html_e( 'Save', 'vybog-slider' ); ?>
					</button>
					<button class="vybog-panel__footer-btn vybog-panel__footer-btn--preview" id="vybog-panel-preview-btn">
						<svg viewBox="0 0 20 20" fill="currentColor"><path d="M10 12a2 2 0 100-4 2 2 0 000 4z"/><path fill-rule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z"/></svg>
						<?php esc_html_e( 'Preview', 'vybog-slider' ); ?>
					</button>
				</div>
			</div>
		</div>

		<!-- ===================== BOTTOM FILMSTRIP ===================== -->
		<div class="vybog-filmstrip" id="vybog-filmstrip">
			<div class="vybog-filmstrip__label"><?php esc_html_e( 'EDITOR', 'vybog-slider' ); ?></div>

			<!-- Timeline ruler -->
			<div class="vybog-filmstrip__timeline">
				<div class="vybog-timeline-ruler" id="vybog-timeline-ruler"></div>
				<div class="vybog-slide-strip-list" id="vybog-slide-strip-list"><!-- rendered by JS --></div>
			</div>
		</div>

	</div><!-- .vybog-builder -->
</div><!-- .wrap -->

<script type="application/json" id="vybog-initial-config">
	<?php echo wp_json_encode( $config ); ?>
</script>
<script type="application/json" id="vybog-slider-meta">
	<?php echo wp_json_encode( array(
		'title' => $slider_title,
		'slug'  => $slider_slug,
		'shortcode' => $shortcode,
	) ); ?>
</script>
