<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    public function run(): void
    {
        $username = strtolower(trim((string) config('app.bootstrap.admin', '')));
        $password = (string) config('app.bootstrap.password', '');

        if ($username !== '' && strlen($password) >= 12 && ! User::query()->where('username', $username)->exists()) {
            User::query()->create([
                'username' => $username,
                'full_name' => 'Quản trị viên',
                'role' => 'admin',
                'is_active' => true,
                'password_hash' => Hash::make($password),
            ]);
        }

        if ((bool) config('app.bootstrap.seed_sample', false)) {
            $this->call(SampleProjectSeeder::class);
        }
    }
}
