<?php
require __DIR__ . '/../ofijan-backend/vendor/autoload.php';
$app = require_once __DIR__ . '/../ofijan-backend/bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

use Illuminate\Http\Request;
use App\Models\User;
use App\Http\Controllers\QuestionController;
use App\Services\ImageService;

$req = Request::create('/api/questions', 'POST', [
    'question_text' => 'test',
    'question_type' => 'multiple_choice',
    'topic' => 'Geography'
]);

$user = User::first();
$req->setUserResolver(function () use ($user) {
    return $user; });

$controller = new QuestionController(new ImageService());
$res = $controller->store($req);
echo "Status: " . $res->getStatusCode() . "\n";
echo "Content: " . $res->getContent() . "\n";
