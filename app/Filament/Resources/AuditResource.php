<?php

declare(strict_types=1);

namespace App\Filament\Resources;

use App\Models\Audit;
use Filament\Resources\Resource;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;

final class AuditResource extends Resource
{
    protected static string|\UnitEnum|null $navigationGroup = 'Hệ thống';

    protected static ?string $model = Audit::class;

    protected static ?string $modelLabel = 'sự kiện';

    protected static ?string $pluralModelLabel = 'Nhật ký dự án';

    protected static string|\BackedEnum|null $navigationIcon = 'heroicon-o-clipboard-document-list';

    /**
     * @return Builder<Audit>
     */
    public static function getEloquentQuery(): Builder
    {
        /** @var Builder<Audit> $query */
        $query = parent::getEloquentQuery()->with(['projectInfo', 'author']);

        return $query;
    }

    public static function table(Table $table): Table
    {
        return $table->defaultSort('id', 'desc')->columns([
            TextColumn::make('id')->label('Mã')->sortable(),
            TextColumn::make('projectInfo.company')->label('Doanh nghiệp')->searchable(),
            TextColumn::make('projectInfo.name')->label('Dự án')->searchable(),
            TextColumn::make('author.username')->label('Tài khoản')->searchable(),
            TextColumn::make('op')->label('Thao tác')->badge()->formatStateUsing(static fn ($state) => [
                'create' => 'Khởi tạo',
                'editProject' => 'Sửa dự án',
                'clone' => 'Sao chép dự án',
                'projectMeta' => 'Lịch dự án',
                'savePlan' => 'Lập phương án',
                'copyPlan' => 'Sao chép phương án từ nghề khác',
                'forkJob' => 'Phiên bản nghề mới',
                'member' => 'Phân quyền',
                'rule' => 'Danh mục',
                'applyRules' => 'Cập nhật quy tắc',
                'job' => 'Thêm nghề',
                'editJob' => 'Sửa mẫu',
                'workers' => 'Nhập người',
                'save' => 'Lưu phiếu',
                'upload' => 'Ảnh',
                'recover' => 'Khôi phục',
                'measures' => 'Đo A',
                'editMeasure' => 'Sửa bộ đo A',
                'exposure' => 'Tiếp xúc',
                'deleteMeasure' => 'Xóa bộ đo',
                'deleteJob' => 'Xóa nghề',
                'removeWorker' => 'Gỡ người',
                'editWorker' => 'Sửa người',
                'calculate' => 'Tính điểm',
                'confirm' => 'Xác nhận',
                'approve' => 'Phê duyệt',
                'return' => 'Trả về sửa',
                'report' => 'Báo cáo',
            ][(string) $state] ?? $state),
            TextColumn::make('created')
                ->label('Giờ Việt Nam')
                ->formatStateUsing(static fn ($state): string => Carbon::parse((string) $state, 'UTC')->setTimezone('Asia/Ho_Chi_Minh')->format('d/m/Y H:i:s')),
        ]);
    }

    public static function getPages(): array
    {
        return ['index' => ListAudit::route('/')];
    }
}
