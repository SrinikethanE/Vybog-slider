<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

$sliders = get_posts(
	array(
		'post_type'      => VYBOG_SLIDER_POST_TYPE,
		'posts_per_page' => -1,
		'orderby'        => 'date',
		'order'          => 'DESC',
	)
);
?>
<div class="wrap vybog-wrap">
	<h1 class="vybog-page-title">
		<?php esc_html_e( 'Vybog Slider', 'vybog-slider' ); ?>
		<button class="button button-primary" id="vybog-create-slider"><?php esc_html_e( '+ Add New Slider', 'vybog-slider' ); ?></button>
		<button class="button" id="vybog-import-slider-btn">
			<svg style="width:14px;height:14px;vertical-align:middle;margin-right:4px;" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z"/></svg>
			<?php esc_html_e( 'Import Slider', 'vybog-slider' ); ?>
		</button>
	</h1>

	<div class="vybog-create-row" id="vybog-create-row" style="display:none;">
		<input type="text" id="vybog-new-slider-title" placeholder="<?php esc_attr_e( 'Slider name…', 'vybog-slider' ); ?>" />
		<button class="button button-primary" id="vybog-confirm-create"><?php esc_html_e( 'Create', 'vybog-slider' ); ?></button>
		<button class="button" id="vybog-cancel-create"><?php esc_html_e( 'Cancel', 'vybog-slider' ); ?></button>
	</div>

	<?php if ( empty( $sliders ) ) : ?>
		<div class="vybog-empty-state">
			<p><?php esc_html_e( 'You don\'t have any sliders yet. Create your first one to get started.', 'vybog-slider' ); ?></p>
		</div>
	<?php else : ?>
		<table class="widefat striped vybog-slider-table">
			<thead>
				<tr>
					<th><?php esc_html_e( 'Name', 'vybog-slider' ); ?></th>
					<th><?php esc_html_e( 'Shortcode', 'vybog-slider' ); ?></th>
					<th><?php esc_html_e( 'Slides', 'vybog-slider' ); ?></th>
					<th><?php esc_html_e( 'Last Modified', 'vybog-slider' ); ?></th>
					<th></th>
				</tr>
			</thead>
			<tbody>
				<?php foreach ( $sliders as $slider ) : ?>
					<?php $config = Vybog_Data::get_config( $slider->ID ); ?>
					<tr data-slider-id="<?php echo esc_attr( $slider->ID ); ?>">
						<td>
							<strong>
								<a href="<?php echo esc_url( admin_url( 'admin.php?page=vybog-slider-builder&slider_id=' . $slider->ID ) ); ?>">
									<?php echo esc_html( $slider->post_title ); ?>
								</a>
							</strong>
						</td>
						<td><code>[vybog_slider id="<?php echo esc_attr( $slider->ID ); ?>"]</code></td>
						<td><?php echo esc_html( count( $config['slides'] ) ); ?></td>
						<td><?php echo esc_html( get_the_modified_date( '', $slider->ID ) ); ?></td>
						<td class="vybog-row-actions">
							<a class="button button-small" href="<?php echo esc_url( admin_url( 'admin.php?page=vybog-slider-builder&slider_id=' . $slider->ID ) ); ?>">
								<?php esc_html_e( 'Edit', 'vybog-slider' ); ?>
							</a>
							<a class="button button-small vybog-export-slider"
							   href="#"
							   data-id="<?php echo esc_attr( $slider->ID ); ?>"
							   title="<?php esc_attr_e( 'Export as ZIP', 'vybog-slider' ); ?>">
								<svg style="width:12px;height:12px;vertical-align:middle;margin-right:2px;" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z"/></svg>
								<?php esc_html_e( 'Export', 'vybog-slider' ); ?>
							</a>
							<button class="button button-small vybog-duplicate-slider" data-id="<?php echo esc_attr( $slider->ID ); ?>" title="<?php esc_attr_e( 'Duplicate slider', 'vybog-slider' ); ?>">
								<svg style="width:12px;height:12px;vertical-align:middle;margin-right:2px;" viewBox="0 0 20 20" fill="currentColor"><path d="M7 9a2 2 0 012-2h6a2 2 0 012 2v6a2 2 0 01-2 2H9a2 2 0 01-2-2V9z"/><path d="M5 3a2 2 0 00-2 2v6a2 2 0 002 2V5h8a2 2 0 00-2-2H5z"/></svg>
								<?php esc_html_e( 'Duplicate', 'vybog-slider' ); ?>
							</button>
							<button class="button button-small vybog-delete-slider" data-id="<?php echo esc_attr( $slider->ID ); ?>">
								<?php esc_html_e( 'Delete', 'vybog-slider' ); ?>
							</button>
						</td>
					</tr>
				<?php endforeach; ?>
			</tbody>
		</table>
	<?php endif; ?>
</div>

<!-- ===================== IMPORT MODAL ===================== -->
<div class="vybog-import-modal" id="vybog-import-modal" style="display:none;" role="dialog" aria-modal="true" aria-label="<?php esc_attr_e( 'Import Slider', 'vybog-slider' ); ?>">
	<div class="vybog-import-modal__backdrop" id="vybog-import-backdrop"></div>
	<div class="vybog-import-modal__card">
		<div class="vybog-import-modal__header">
			<span class="vybog-import-modal__title">
				<svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z"/></svg>
				<?php esc_html_e( 'Import Slider', 'vybog-slider' ); ?>
			</span>
			<button class="vybog-import-modal__close" id="vybog-import-close" aria-label="<?php esc_attr_e( 'Close', 'vybog-slider' ); ?>">
				<svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"/></svg>
			</button>
		</div>

		<div class="vybog-import-modal__body">
			<div class="vybog-import-dropzone" id="vybog-import-dropzone">
				<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2">
					<rect x="6" y="6" width="36" height="36" rx="4"/>
					<path d="M24 32V18M18 24l6-6 6 6" stroke-linecap="round" stroke-linejoin="round"/>
					<path d="M16 36h16" stroke-linecap="round"/>
				</svg>
				<p class="vybog-import-dropzone__label"><?php esc_html_e( 'Drop a .zip file here or', 'vybog-slider' ); ?></p>
				<label class="vybog-import-dropzone__btn" for="vybog-import-file-input">
					<?php esc_html_e( 'Browse File', 'vybog-slider' ); ?>
				</label>
				<input type="file" id="vybog-import-file-input" accept=".zip" style="display:none;" />
				<p class="vybog-import-dropzone__filename" id="vybog-import-filename"></p>
			</div>

			<div class="vybog-import-modal__message" id="vybog-import-message" style="display:none;"></div>
		</div>

		<div class="vybog-import-modal__footer">
			<button class="button" id="vybog-import-cancel"><?php esc_html_e( 'Cancel', 'vybog-slider' ); ?></button>
			<button class="button button-primary" id="vybog-import-submit" disabled>
				<span class="vybog-import-btn-label"><?php esc_html_e( 'Import Slider', 'vybog-slider' ); ?></span>
				<span class="vybog-import-spinner" style="display:none;">
					<svg class="vybog-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10" opacity=".25"/><path d="M12 2a10 10 0 0110 10" stroke-linecap="round"/></svg>
					<?php esc_html_e( 'Importing…', 'vybog-slider' ); ?>
				</span>
			</button>
		</div>
	</div>
</div>
