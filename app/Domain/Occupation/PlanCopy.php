<?php

declare(strict_types=1);

namespace App\Domain\Occupation;

use DomainException;

final class PlanCopy
{
    // Use the server's preview rows in source order, never a plan supplied by the client.
    public static function selected(array $rows, mixed $codes, array $rules): array
    {
        insist(is_array($codes) && array_is_list($codes) && $codes && count($codes) <= count($rows), 'Chọn ít nhất một yếu tố hợp lệ.');
        $requested = [];
        foreach ($codes as $code) {
            insist(is_string($code) && ! isset($requested[$code]), 'Mã chính không hợp lệ hoặc bị trùng.');
            $requested[$code] = true;
        }
        $added = [];
        foreach ($rows as $row) {
            if (! isset($requested[$row['code']])) {
                continue;
            }
            insist($row['status'] === 'ready', 'Không thể sao chép yếu tố có mã '.$row['code'].'.');
            $added[] = $row;
            unset($requested[$row['code']]);
        }
        insist(! $requested, 'Chỉ được chọn mã chính thuộc phương án nguồn.');

        return AssessmentPlan::structure($added, $rules);
    }

    public static function preview(array $plan, array $rules, array $destination): array
    {
        $targetRules = $destination['rules'];
        $existing = [];
        foreach (AssessmentPlan::selections($destination['result']['plan'] ?? [], $targetRules) as $item) {
            $existing[$targetRules[$item['code']]['factor']] = $item['code'];
        }
        // Legacy drafts may have two main indicators for one factor. Neither can be chosen implicitly.
        $counts = array_count_values(array_map(fn ($row) => $rules[$row['code']]['factor'] ?? 0, $plan));
        $rows = [];
        foreach ($plan as $entry) {
            $code = (string) $entry['code'];
            $rule = $rules[$code] ?? null;
            $factor = $rule['factor'] ?? 0;
            $targetCode = $existing[$factor] ?? null;
            $ambiguous = $counts[$factor] > 1;
            try {
                $row = AssessmentPlan::structure([$entry], $rules)[0];
                unset($row['limit'], $row['reference']);
                $row += AssessmentPlan::timeSettings($entry);
            } catch (DomainException) {
                $row = ['code' => $code];
                $ambiguous = true;
            }
            $changes = [];
            $missingCodes = [];
            $extras = is_array($entry['supplementaryCodes'] ?? null) ? array_filter($entry['supplementaryCodes'], 'is_string') : [];
            foreach ([$code, ...$extras] as $key) {
                if (! isset($rules[$key], $targetRules[$key])) {
                    $missingCodes[] = $key;
                } elseif (! AssessmentPlan::sameRule($rules[$key], $targetRules[$key])) {
                    $changes[] = ['code' => $key, 'from' => $rules[$key]['version'], 'to' => $targetRules[$key]['version']];
                }
            }
            $rows[] = $row + [
                'name' => $rule['name'] ?? 'Mã ngoài danh mục',
                'group' => $rule['group'] ?? null,
                'factor' => $factor,
                'targetCode' => $targetCode,
                'changes' => $changes,
                'missingCodes' => $missingCodes,
                'status' => match (true) {
                    $missingCodes !== [] => 'missing',
                    $ambiguous => 'ambiguous',
                    $targetCode !== null => 'duplicate',
                    $changes !== [] => 'changed',
                    default => 'ready',
                },
            ];
        }

        return $rows;
    }
}
