<?php
require 'vendor/autoload.php';
$app = require_once 'bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

$req = Illuminate\Http\Request::create('/api/questions', 'POST', [
    'question_text' => 'test',
    'question_type' => 'multiple_choice',
    'topic' => 'Geography'
]);

$user = App\Models\User::first();
$req->setUserResolver(function() use ($user) { return $user; });

$controller = new App\Http\Controllers\QuestionController(new App\Services\ImageService());
$res = $controller->store($req);
echo "Status: " . $res->getStatusCode() . "\n";
echo "Content: " . $res->getContent() . "\n";
