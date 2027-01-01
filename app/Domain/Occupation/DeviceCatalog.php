<?php

declare(strict_types=1);

namespace App\Domain\Occupation;

final class DeviceCatalog
{
    public static function validate(mixed $items): array
    {
        insist(is_array($items) && array_is_list($items) && count($items) <= 200, 'Danh mục thiết bị không hợp lệ.');
        $clean = [];
        foreach ($items as $item) {
            insist(is_array($item), 'Thiết bị không hợp lệ.');
            $code = field($item, 'code', 40);
            $key = mb_strtolower($code);
            insist(! isset($clean[$key]), "Trùng mã thiết bị $code.");
            $group = $item['group'] ?? 'A';
            insist(in_array($group, ['A', 'B', 'C'], true), 'Nhóm thiết bị không hợp lệ.');
            $device = compact('code', 'group') + [
                'name' => field($item, 'name', 180),
                'model' => field($item, 'model', 140, false),
                'serial' => field($item, 'serial', 100, false),
                'certificate' => field($item, 'certificate', 140, false),
                'status' => field($item, 'status', 64, false) ?: 'Chưa xác minh',
            ];
            foreach (['calibratedOn', 'calibrationDate'] as $date) {
                $day = field($item, $date, 10, false);
                insist($day === '' || (preg_match('/^(\d{4})-(\d{2})-(\d{2})$/D', $day, $parts)
                    && checkdate((int) $parts[2], (int) $parts[3], (int) $parts[1])), "Ngày hiệu chuẩn của $code không hợp lệ.");
                $device[$date] = $day;
            }
            insist(! $device['calibrationDate'] || $device['calibratedOn'] <= $device['calibrationDate'], "Ngày hết hạn của $code trước ngày hiệu chuẩn.");
            if ($device['status'] === 'Đạt hiệu chuẩn') {
                insist(self::certified($device), "Bổ sung số máy, chứng nhận, ngày và hạn hiệu chuẩn cho $code.");
            }
            $clean[$key] = $device;
        }

        return array_values($clean);
    }

    private static function certified(array $device): bool
    {
        return ($device['status'] ?? '') === 'Đạt hiệu chuẩn' && ! empty($device['serial']) && ! empty($device['certificate'])
            && ! empty($device['calibratedOn']) && ! empty($device['calibrationDate']);
    }

    public static function attach(array $devices, array $row, string $group, mixed $times, bool $complete = true): array
    {
        unset($row['device']);
        $code = field($row, 'deviceCode', 40, false);
        if ($code === '' || (in_array($group, ['B', 'C'], true) && ! empty($row['status']))) {
            unset($row['deviceCode']);

            return $row;
        }
        $device = $devices[$code] ?? null;
        if ($complete) {
            insist($device && $device['group'] === $group && self::certified($device), "Thiết bị $code chưa được xác minh hiệu chuẩn cho nhóm $group.");
            insist(is_array($times) && $times !== [], 'Thiếu ngày đo để kiểm tra thiết bị.');
            foreach ($times as $time) {
                $day = substr(validTime($time), 0, 10);
                insist($day >= $device['calibratedOn'] && $day <= $device['calibrationDate'], "Thiết bị $code ngoài kỳ hiệu chuẩn vào ngày $day.");
            }
        }
        $row['deviceCode'] = $code;
        $row['device'] = $device;

        return $row;
    }
}
