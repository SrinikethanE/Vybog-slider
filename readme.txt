=== Vybog Slider ===
Contributors: vybog
Tags: slider, carousel, banner, visual builder, layers
Requires at least: 5.6
Tested up to: 6.6
Requires PHP: 7.4
Stable tag: 3.5.1
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

A modern, lightweight visual slide builder for WordPress. Build responsive hero sliders and banners with a drag-and-drop layer editor — no page-builder lock-in required.

== Description ==

Vybog Slider gives you a dedicated admin screen to create sliders made of one or more slides, each with freely positioned text, image, and button layers. Every layer has its own entrance/exit animation, delay, duration, and easing, so you can build the kind of staggered hero-banner effect that used to require heavyweight plugins.

**Features**

* Custom "Vybog Sliders" admin screen (list, create, rename, delete)
* Visual canvas builder — drag layers directly on a live preview
* Text, image, and button layer types
* Per-layer animation: fade, slide (4 directions), zoom, with configurable delay/duration/easing
* Per-slide background (color or image, cover/contain), transition (fade/slide/zoom), and on-screen duration
* Slider-level settings: autoplay, loop, arrows, bullets, swipe, fixed or full width
* Insert anywhere via `[vybog_slider id="123"]` shortcode or `vybog_slider_render( $id )` PHP function
* No page builder, no external services, no build step — pure PHP + vanilla JS

== Installation ==

1. Upload the `vybog-slider` folder to `/wp-content/plugins/`.
2. Activate the plugin through the "Plugins" screen in WordPress.
3. Go to the new "Vybog Slider" menu item to create your first slider.
4. Copy the shortcode shown in the sliders list into any post, page, or widget.

== Frequently Asked Questions ==

= Does this work with the block editor? =
Yes — paste the `[vybog_slider id="X"]` shortcode into a Shortcode block, or use it in a Classic block/widget.

= Can I use my own images? =
Yes, the builder uses the standard WordPress Media Library for both slide backgrounds and image layers.

== Changelog ==

= 3.5.1 =
* Fix workflow YAML syntax for auto-release

= 3.5 =
* Added animated Counter module for standalone layers and containers.
* Improved dashboard update detection to reflect new GitHub releases immediately.

= 3.4 =
* Added automatic GitHub Release update checker for WordPress plugins screen.

= 3.3 =
* Top bar slides dropdown with "+ Add Slide(s)" and slide listing.
* Duplicate and delete slide actions directly in top bar and slides dropdown.
* Button module enhancements: border radius, border width/style/color, hover options, and linear gradients.
* Container submodule typography inheritance and styling improvements.

= 1.0.0 =
* Initial release.
