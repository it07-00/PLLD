<?php

namespace App\Filament\Resources;

use App\Models\User;
use Filament\Actions\EditAction;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Resources\Resource;
use Filament\Schemas\Schema;
use Filament\Tables\Columns\IconColumn;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Illuminate\Support\Facades\Hash;

final class UserResource extends Resource
{
    protected static string|\UnitEnum|null $navigationGroup = 'Hệ thống';

    protected static ?string $model = User::class;

    protected static ?string $modelLabel = 'tài khoản';

    protected static ?string $pluralModelLabel = 'Tài khoản';

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-users';

    public static function form(Schema $schema): Schema
    {
        return $schema->components([
            TextInput::make('username')->label('Tên đăng nhập')->required()->regex('/^[a-z0-9_.-]{3,32}$/D')->unique(ignoreRecord: true)->disabledOn('edit'),
            TextInput::make('full_name')->label('Họ và tên')->required()->maxLength(128),
            Select::make('role')->label('Vai trò')->options(['admin' => 'Quản trị viên', 'staff' => 'Nhân viên'])->default('staff')->required()->disabled(fn (?User $record) => $record?->is(auth()->user()) ?? false),
            Toggle::make('is_active')->label('Đang hoạt động')->default(true)->disabled(fn (?User $record) => $record?->is(auth()->user()) ?? false),
            TextInput::make('new_password')->password()->label('Mật khẩu mới')->minLength(6)->maxLength(72)
                ->required(fn (string $operation) => $operation === 'create')->visible(fn (?User $record) => ! $record?->is(auth()->user()))
                ->autocomplete('new-password')->helperText('Tối thiểu 6 ký tự. Để trống khi sửa nếu muốn giữ mật khẩu.'),
        ]);
    }

    public static function withPassword(array $data): array
    {
        if (filled($data['new_password'] ?? null)) {
            $data['password_hash'] = Hash::make($data['new_password']);
        }
        unset($data['new_password']);

        return $data;
    }

    public static function table(Table $table): Table
    {
        return $table->columns([
            TextColumn::make('username')->label('Tên đăng nhập')->searchable()->sortable(),
            TextColumn::make('full_name')->label('Họ và tên')->searchable(),
            TextColumn::make('role')->label('Vai trò')->badge()->color(fn ($state) => $state === 'admin' ? 'warning' : 'gray')->formatStateUsing(fn ($state) => $state === 'admin' ? 'Quản trị viên' : 'Nhân viên'),
            IconColumn::make('is_active')->label('Hoạt động')->boolean(),
            TextColumn::make('created_at')->label('Ngày tạo')->dateTime('d/m/Y H:i')->sortable(),
        ])->recordActions([EditAction::make()->mutateDataUsing(self::withPassword(...))]);
    }

    public static function getPages(): array
    {
        return ['index' => ManageUsers::route('/')];
    }
}
