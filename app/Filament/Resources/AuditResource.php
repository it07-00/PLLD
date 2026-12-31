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
            TextColumn::make('op')->label('Thao tác')->badge()->color(static fn ($state) => match ((string) $state) {
                'approve' => 'success',
                'deleteMeasure', 'deleteJob', 'removeWorker', 'return' => 'danger',
                'calculate', 'confirm', 'savePlan', 'copyPlan' => 'warning',
                default => 'info',
            })->formatStateUsing(static fn ($state) => [
                'create' => 'Khởi tạo dự án',
                'editProject' => 'Sửa dự án',
                'clone' => 'Sao chép dự án',
                'projectMeta' => 'Cập nhật lịch',
                'savePlan' => 'Lập phương án',
                'expertPropose' => 'Đề xuất chuyên môn',
                'expertReview' => 'Soát xét chuyên môn',
                'expertDecide' => 'Quyết định chuyên môn',
                'expertGrant' => 'Phân quyền duyệt quy tắc chung',
                'copyPlan' => 'Sao chép phương án từ nghề khác',
                'forkJob' => 'Phiên bản nghề mới',
                'member' => 'Phân quyền nhân sự',
                'rule' => 'Cập nhật quy tắc',
                'applyRules' => 'Đồng bộ quy tắc',
                'job' => 'Thêm hồ sơ nghề',
                'editJob' => 'Sửa hồ sơ nghề',
                'workers' => 'Nhập danh sách NLĐ',
                'save' => 'Lưu phiếu B/C',
                'upload' => 'Tải ảnh hiện trường',
                'recover' => 'Khôi phục phiên bản phiếu',
                'measures' => 'Nhập bộ đo Nhóm A',
                'editMeasure' => 'Sửa bộ đo Nhóm A',
                'exposure' => 'Phân bổ tiếp xúc',
                'deleteMeasure' => 'Xóa bộ đo Nhóm A',
                'deleteJob' => 'Xóa hồ sơ nghề',
                'removeWorker' => 'Gỡ NLĐ',
                'editWorker' => 'Sửa thông tin NLĐ',
                'calculate' => 'Tính điểm phân loại',
                'confirm' => 'Xác nhận soát xét',
                'approve' => 'Phê duyệt & khóa hồ sơ',
                'return' => 'Trả về bổ sung',
                'report' => 'Xuất báo cáo',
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
