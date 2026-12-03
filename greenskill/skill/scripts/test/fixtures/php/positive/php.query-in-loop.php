<?php
function load($db, $slugs) {
    foreach ($slugs as $slug) {
        $db->query($slug);
    }
}
