<?php

/**
 * Inspect Users Table Schema
 *
 * Drop this file into `app/Console/Commands/InspectUsersTable.php`
 * on your Laravel backend, then run:
 *
 *   php artisan inspect:users-table
 *
 * This will output the column names, types, and nullability of the
 * `users` table so you can verify which columns exist before deploying
 * the BI dashboard controller fix.
 */

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class InspectUsersTable extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'inspect:users-table
        {--table=users : The table name to inspect (default: users)}
        {--related : Also inspect related tables (departments, universities, subscriptions)}
        {--check : Only check for specific critical columns}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Inspect the users table schema for BI dashboard compatibility';

    /**
     * Critical columns the BI dashboard controller queries on the users table.
     */
    protected array $criticalColumns = [
        'id',
        'role',
        'department_id',
        'university_id',
        'is_premium',
        'is_active',
        'last_activity_at',
        'registration_source',
        'created_at',
    ];

    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        $table = $this->option('table');

        if ($this->option('check')) {
            return $this->checkCriticalColumns($table);
        }

        $this->inspectTable($table);

        if ($this->option('related')) {
            $related = ['departments', 'universities', 'subscriptions', 'subscription_plans', 'payments', 'exam_attempts'];
            foreach ($related as $relatedTable) {
                if (Schema::hasTable($relatedTable)) {
                    $this->newLine();
                    $this->inspectTable($relatedTable);
                } else {
                    $this->warn("Table '{$relatedTable}' does not exist — skipping.");
                }
            }
        }

        return Command::SUCCESS;
    }

    /**
     * Describe a table and print its columns.
     */
    protected function inspectTable(string $table): void
    {
        if (!Schema::hasTable($table)) {
            $this->error("Table '{$table}' does not exist.");
            return;
        }

        $rows = Schema::getColumnListing($table);
        $this->info("📋 Table: {$table} (" . count($rows) . " columns)");
        $this->newLine();

        $headers = ['Column', 'Type', 'Nullable', 'Default', 'Key'];
        $data = [];

        // Use DESCRIBE for detailed schema info
        try {
            $describe = DB::select("DESCRIBE `{$table}`");
            foreach ($describe as $col) {
                $data[] = [
                    $col->Field,
                    $col->Type,
                    $col->Null === 'YES' ? 'YES' : 'NO',
                    $col->Default ?? 'NULL',
                    $col->Key ?: '',
                ];
            }
        } catch (\Throwable $e) {
            // Fallback: just list column names
            foreach ($rows as $col) {
                $data[] = [$col, '—', '—', '—', '—'];
            }
        }

        $this->table($headers, $data);
    }

    /**
     * Check only the critical columns and report pass/fail.
     */
    protected function checkCriticalColumns(string $table): int
    {
        if (!Schema::hasTable($table)) {
            $this->error("Table '{$table}' does not exist.");
            return Command::FAILURE;
        }

        $existing = Schema::getColumnListing($table);
        $missing = [];
        $found = [];

        foreach ($this->criticalColumns as $col) {
            if (in_array($col, $existing)) {
                $found[] = $col;
            } else {
                $missing[] = $col;
            }
        }

        $this->info("✅ Present columns (" . count($found) . "/" . count($this->criticalColumns) . "):");
        $this->line(implode(', ', $found));
        $this->newLine();

        if (!empty($missing)) {
            $this->warn("❌ Missing columns (" . count($missing) . "):");
            $this->line(implode(', ', $missing));
            $this->newLine();
            $this->line("These columns may need to be added to the migration or the controller queries adjusted.");
            return Command::FAILURE;
        }

        $this->info("All critical columns present — the BI dashboard controller should work correctly.");
        return Command::SUCCESS;
    }
}
