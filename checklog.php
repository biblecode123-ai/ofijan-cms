<?php
$urls = [
    'https://ofijan.barakaagroplc.com/storage/logs/laravel.log',
];
foreach ($urls as $url) {
    $ch = curl_init($url);
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 10, CURLOPT_FOLLOWLOCATION => false]);
    $resp = curl_exec($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    echo "$url => $code" . PHP_EOL;
    if ($code === 200) {
        echo substr($resp, 0, 2000) . PHP_EOL;
    }
}
 