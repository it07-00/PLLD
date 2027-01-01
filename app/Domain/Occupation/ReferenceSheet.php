<?php

declare(strict_types=1);

namespace App\Domain\Occupation;

final class ReferenceSheet
{
    /** Keep only the original marked rows, never a second copy of personal data. */
    public static function snapshot(array $sheet): array
    {
        $original = $sheet['expected'] ?? $sheet['report'];
        $rows = [];
        foreach ($original['rows'] as $row) {
            if ($row['star']) {
                $rows[(string) $row['code']] = [
                    'base' => (int) $row['base'],
                    'minus' => (int) ($row['minus'] ?? $row['deduct']),
                    'score' => (int) $row['final'],
                ];
            }
        }

        return [
            'sheet' => $sheet['stt'], 'sum' => $original['sum'], 'counted' => $original['n'],
            'level' => $original['level'] ?? $original['grade'], 'rows' => $rows,
            'warning' => $sheet['sourceWarning'] ?? null,
        ];
    }

    public static function differences(?array $reference, array $check): array
    {
        if (! $reference || ! empty($check['errors']) || empty($check['level'])) {
            return [];
        }
        $differences = [];
        $actual = [];
        foreach ($check['lines'] as $line) {
            if (empty($line['excluded'])) {
                $actual[$line['code']] = [
                    'base' => $line['base'] ?? null,
                    'minus' => $line['minus'] ?? 0,
                    'score' => $line['score'],
                ];
            }
        }
        foreach (array_keys($reference['rows'] + $actual) as $code) {
            $word = $reference['rows'][$code] ?? null;
            $engine = $actual[$code] ?? null;
            if ($word !== $engine) {
                $differences[] = ['code' => (string) $code, 'word' => $word, 'engine' => $engine];
            }
        }

        return $differences;
    }
}
