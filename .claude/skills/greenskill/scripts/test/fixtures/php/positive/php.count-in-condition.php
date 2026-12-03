<?php
function render($items) {
    for ($i = 0; $i < count($items); $i++) {
        renderItem($items[$i]);
    }
}
