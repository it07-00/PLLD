<?php

declare(strict_types=1);

namespace App\Models;

use Filament\Models\Contracts\FilamentUser;
use Filament\Models\Contracts\HasName;
use Filament\Panel;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Support\Carbon;
use Laravel\Sanctum\HasApiTokens;
use Laravel\Sanctum\PersonalAccessToken;

/**
 * @property int $id
 * @property string $username
 * @property string $full_name
 * @property string $password_hash
 * @property string $role
 * @property bool $is_active
 * @property Carbon|null $created_at
 */
class User extends Authenticatable implements FilamentUser, HasName
{
    /** @use HasApiTokens<PersonalAccessToken> */
    use HasApiTokens;

    public $timestamps = false;

    protected $table = 'plld_users';

    protected $fillable = ['username', 'full_name', 'password_hash', 'role', 'is_active'];

    protected $hidden = ['password_hash'];

    protected $rememberTokenName = null;

    protected $authPasswordName = 'password_hash';

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'created_at' => 'datetime',
            'password_hash' => 'hashed',
        ];
    }

    protected static function booted(): void
    {
        static::updated(function (User $user): void {
            if ($user->wasChanged(['password_hash', 'role', 'is_active'])) {
                $user->tokens()->delete();
            }
        });
    }

    public function getFilamentName(): string
    {
        return $this->full_name ?: $this->username;
    }

    public function isAdmin(): bool
    {
        return $this->is_active && $this->role === 'admin';
    }

    public function canAccessPanel(Panel $panel): bool
    {
        return $this->isAdmin();
    }

    /**
     * @return array{id: int, username: string, fullName: string, role: string}
     */
    public function profile(): array
    {
        return [
            'id' => $this->id,
            'username' => $this->username,
            'fullName' => $this->full_name,
            'role' => $this->role,
        ];
    }

    public function issueToken(): string
    {
        return $this->createToken('plld', ['*'], now()->addDays(30))->plainTextToken;
    }
}
