<?php

declare(strict_types=1);

namespace App\Domain\Occupation;

final class EnvironmentStandards
{
    public const KEY = 'occ_environment:shared';

    public static function catalog(OccRepository $db): array
    {
        $changes = $db->setting(self::KEY) ?? [];

        return ['revision' => count($changes), 'rows' => [...EnvironmentDefaults::rows(), ...$changes]];
    }

    public static function save(OccRepository $db, array $input): array
    {
        $changes = $db->setting(self::KEY) ?? [];
        insist(($input['revision'] ?? null) === count($changes), 'Danh mục đã thay đổi, tải lại trước khi cập nhật.', 409);
        $item = $input['standard'] ?? null;
        insist(is_array($item), 'Thiếu cấu hình quy chuẩn.');
        $code = field($item, 'code', 40);
        $id = field($item, 'id', 48);
        insist(preg_match('/^[a-zA-Z0-9_-]+$/D', $id), 'Mã điều kiện chỉ gồm chữ không dấu, số, dấu gạch ngang hoặc gạch dưới.');
        $rows = array_filter([...EnvironmentDefaults::rows(), ...$changes], fn ($r) => $r['code'] === $code);
        insist($rows, 'Không có chỉ tiêu nhóm A này.');
        if (($item['creating'] ?? false) === true) {
            insist(! in_array($id, array_column($rows, 'id'), true), 'Mã điều kiện đã tồn tại. Hãy cập nhật phiên bản của mã này.');
        }
        $example = reset($rows);
        $direct = $example['limit'] === null;
        insist(! $direct || $id === 'direct', 'Chỉ tiêu này dùng thang điểm trực tiếp.');
        $from = field($item, 'from', 10);
        insist(preg_match('/^(\d{4})-(\d{2})-(\d{2})$/D', $from, $date) && checkdate((int) $date[2], (int) $date[3], (int) $date[1]), 'Ngày hiệu lực không hợp lệ.');
        $label = field($item, 'label', 140);
        $ref = field($item, 'ref', 240);
        $unit = $example['unit'] === '' ? '' : field($item, 'unit', 32);
        $limit = $direct ? null : numberOf($item['limit'] ?? null);
        insist($direct || $limit > 0, 'Giới hạn phải lớn hơn 0.');
        $formula = field($item, 'formula', 20, false);
        insist($formula === '' || ($formula === 'hours' && $code === '8.1') ||
            ($formula === 'frequency' && in_array($code, ['7.1', '7.2'], true) && in_array($id, ['mid', 'high'], true)), 'Công thức không phù hợp.');
        $disabled = ($item['disabled'] ?? false) === true;
        $changes[] = compact('code', 'id', 'label', 'ref', 'limit', 'unit', 'from', 'disabled', 'formula') +
            ['actor' => $db->uid, 'at' => gmdate('c'), 'version' => count($changes) + 1];
        $db->saveSetting(self::KEY, $changes);

        return self::catalog($db);
    }

    private static function active(array $rows, string $code, string $id, string $date): array
    {
        $match = null;
        foreach ($rows as $row) {
            if ($row['code'] === $code && $row['id'] === $id && $row['from'] <= $date && (! $match || $row['from'] >= $match['from'])) {
                $match = $row;
            }
        }
        insist($match && ! $match['disabled'], 'Không có điều kiện còn hiệu lực cho ngày đo. Kiểm tra danh mục nhóm A.');

        return $match;
    }

    public static function apply(array $catalog, array $row, array $rule, array $old = []): array
    {
        // Older clients and existing manual imports have no catalog selection.
        if (! isset($row['standardId'])) {
            insist(! isset($old['standardId']) || ($row['readingMode'] ?? '') === 'converted', 'Cần chọn lại quy chuẩn khi sửa bộ đo.');
            unset($row['standardVersion'], $row['appliedRef'], $row['standardParameter']);

            return $row;
        }
        $code = (string) $rule['code'];
        $id = field($row, 'standardId', 48);
        observations($row);
        $dates = array_map(fn ($t) => substr($t, 0, 10), $row['times']);
        if (($old['standardId'] ?? null) === $id && ($old['code'] ?? null) === $code &&
            $old['times'] === $row['times'] && ($old['standardParameter'] ?? '') === ($row['standardParameter'] ?? '') &&
            ($old['standardVersion'] ?? null) === ($row['standardVersion'] ?? null)) {
            foreach (['standardLimit', 'standardRef', 'readingUnit', 'readingMode', 'appliedRef'] as $key) {
                $row[$key] = $old[$key] ?? '';
            }

            return $row;
        }
        $profile = self::active($catalog['rows'], $code, $id, $dates[0]);
        if ($dates[0] !== $dates[2]) {
            insist($profile === self::active($catalog['rows'], $code, $id, $dates[2]), 'Ba thời điểm thuộc các phiên bản quy chuẩn khác nhau.');
        }
        $version = $profile['from'].'/'.($profile['version'] ?? 0);
        insist(($row['standardVersion'] ?? $version) === $version, 'Quy chuẩn đã thay đổi. Tải lại và kiểm tra giới hạn.', 409);
        $row['standardVersion'] = $version;
        $ref = $profile['ref'].' · '.$profile['label'];
        $limit = $profile['limit'];
        if ($limit === null) {
            $row['appliedRef'] = $ref;
            $row['readingMode'] = 'converted';

            return $row;
        }
        static $expectedRules;
        $expectedRules ??= occCatalog();
        $expected = $expectedRules[$code];
        insist($rule['unit'] === $expected['unit'] && $rule['type'] === 'number', 'Đơn vị hoặc kiểu chỉ tiêu khác danh mục quy chuẩn.');
        $formula = $profile['formula'];
        if ($formula !== '') {
            $parameter = numberOf($row['standardParameter'] ?? null);
            if ($formula === 'frequency') {
                insist($id === 'mid' ? ($parameter > 0.065 && $parameter <= 1) : ($parameter > 1 && $parameter <= 10), 'Tần số MHz ngoài dải đã chọn.');
                $limit /= $parameter;
                $ref .= " · $parameter MHz";
            } else {
                insist($parameter >= 30 && $parameter <= 480, 'Thời gian áp dụng từ 30 đến 480 phút.');
                $limit /= ($parameter / 60 + 2);
                $ref .= " · $parameter phút";
            }
            $row['standardParameter'] = (string) $parameter;
        } else {
            unset($row['standardParameter']);
        }
        unset($row['appliedRef']);
        $row['readingMode'] = 'raw';
        $row['standardLimit'] = $limit;
        $row['standardRef'] = $ref;
        $row['readingUnit'] = $profile['unit'];

        return $row;
    }
}
