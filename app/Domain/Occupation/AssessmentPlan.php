<?php

declare(strict_types=1);

namespace App\Domain\Occupation;

final class AssessmentPlan
{
    public static function sameRule(?array $before, array $after): bool
    {
        if ($before === null) {
            return false;
        }
        // Fields are unordered, but bands and options are ordered lists. Preserve string versions.
        ksort($before);
        ksort($after);

        return packOcc($before) === packOcc($after);
    }

    public static function codes(array $plan): array
    {
        return array_map(fn ($row) => [
            'code' => $row['code'], 'supplementaryCodes' => $row['supplementaryCodes'] ?? [],
        ], $plan);
    }

    public static function timeSettings(array $row): array
    {
        $settings = [];
        if (isset($row['limit']) && $row['limit'] !== '') {
            $settings['limit'] = numberOf($row['limit'], 0.000001, 1440);
        }
        if (isset($row['reference']) && $row['reference'] !== '') {
            $settings['reference'] = field($row, 'reference', 500, false);
        }

        return $settings;
    }

    public static function structure(array $plan, array $rules): array
    {
        $fields = array_flip(['code', 'supplementaryCodes', 'limit', 'reference']);

        return array_map(fn ($row) => array_intersect_key($row, $fields), self::selections($plan, $rules));
    }

    public static function fromRequest(array $plan, array $job, bool $supportsSupplements): array
    {
        $previous = array_column($job['result']['plan'] ?? [], 'supplementaryCodes', 'code');
        foreach ($plan as &$row) {
            $code = field($row, 'code', 40);
            // Older desktop versions rebuild rows without the new field. An explicit [] clears it.
            if (! empty($previous[$code]) && ! array_key_exists('supplementaryCodes', $row)) {
                $row['supplementaryCodes'] = $previous[$code];
            }
            unset($previous[$code]);
        }
        insist($supportsSupplements || ! array_filter($previous), 'Phương án có chỉ tiêu tham khảo. Cập nhật ứng dụng trước khi đổi hoặc gỡ yếu tố.', 409);

        return self::selections($plan, $job['rules']);
    }

    // A plan has one row per factor. Only its main code enters inspectJob's scoring loop.
    public static function selections(array $plan, array $rules): array
    {
        $factors = [];
        foreach ($plan as &$row) {
            $main = field($row, 'code', 40);
            $factor = $rules[$main]['factor'] ?? null;
            insist($factor, "Mã $main không có trong danh mục nghề.");
            insist(! isset($factors[$factor]), "Yếu tố $factor chỉ được chọn một chỉ tiêu chính.");
            $factors[$factor] = true;
            $row['code'] = $main;
            if (! array_key_exists('supplementaryCodes', $row)) {
                continue;
            }
            $codes = $row['supplementaryCodes'];
            insist(is_array($codes) && array_is_list($codes) && count($codes) < count($rules), "Danh sách tham khảo của $main không hợp lệ.");
            $seen = [$main => true];
            foreach ($codes as $code) {
                insist(is_string($code) && ($rules[$code]['factor'] ?? null) === $factor, "Mã tham khảo phải thuộc yếu tố $factor của chỉ tiêu $main.");
                insist(! isset($seen[$code]), "Chỉ tiêu $code bị chọn trùng.");
                $seen[$code] = true;
            }
        }

        return $plan;
    }
}
