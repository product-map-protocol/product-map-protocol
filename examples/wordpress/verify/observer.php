<?php
// requests with ?observe=... never run scheduled work, so they don't count as visits.
if ( isset( $_GET['observe'] ) ) {
	remove_action( 'init', 'wp_cron' );
	add_action( 'init', function () {
		$action = $_GET['observe'];
		$out    = array( 'now' => gmdate( 'c' ) );
		if ( 'schedule' === $action ) {
			$at = time() + (int) $_GET['in'];
			$id = wp_insert_post( array(
				'post_title'    => 'Scheduled for ' . gmdate( 'H:i:s', $at ) . ' UTC',
				'post_status'   => 'future',
				'post_date_gmt' => gmdate( 'Y-m-d H:i:s', $at ),
				'post_date'     => get_date_from_gmt( gmdate( 'Y-m-d H:i:s', $at ) ),
			) );
			$out['post'] = $id;
			$out['due']  = gmdate( 'c', $at );
		}
		if ( 'status' === $action ) {
			$post               = get_post( (int) $_GET['post'] );
			$out['status']      = $post->post_status;
			$out['due']         = $post->post_date_gmt;
			$out['event']       = wp_next_scheduled( 'publish_future_post', array( $post->ID ) );
			$out['event']       = $out['event'] ? gmdate( 'c', $out['event'] ) : null;
			$out['wp_version']  = get_bloginfo( 'version' );
		}
		wp_send_json( $out );
	}, 0 );
}
