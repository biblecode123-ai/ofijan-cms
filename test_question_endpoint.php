<?php
$base = 'https://ofijan.barakaagroplc.com/api';

$tests = [
    ['name' => 'GET /exams/10017/questions', 'url' => "$base/exams/10017/questions", 'method' => 'GET'],
    ['name' => 'GET /debug/question-test', 'url' => "$base/debug/question-test", 'method' => 'GET'],
    ['name' => 'GET /passages/list-all', 'url' => "$base/passages/list-all", 'method' => 'GET'],
    ['name' => 'POST /topics (expect 401)', 'url' => "$base/topics", 'method' => 'POST'],
];

foreach ($tests as $test) {
    echo "=== [{$test['name']}] ===" . PHP_EOL;
    $ch = curl_init($test['url']);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 15,
        CURLOPT_HTTPHEADER => ['Accept: application/json'], CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_CUSTOMREQUEST => $test['method'],
    ]);
    $response = curl_exec($ch);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    echo "HTTP: $httpCode" . PHP_EOL;
    $decoded = json_decode($response, true);
    if (json_last_error() === JSON_ERROR_NONE) {
        echo json_encode($decoded, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . PHP_EOL;
    } else {
        echo substr($response, 0, 500) . PHP_EOL;
    }
    echo PHP_EOL;
}
