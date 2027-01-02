<?php

declare(strict_types=1);

namespace App\Domain\Occupation;

/** Cross-check recorded evidence without changing the engine's score or eligibility. */
final class EvidenceReview
{
    private static function normalized(string $text): string
    {
        return trim((string) preg_replace('/[^\p{L}\p{N}]+/u', ' ', mb_strtolower($text)));
    }

    public static function answer(array $rule, array $input, array $result): array
    {
        $code = (string) $rule['code'];
        $warnings = [];
        if (! empty($input['status'])) {
            return [];
        }
        $description = self::normalized((string) ($input['note'] ?? ''));
        if ($description !== '' && $rule['type'] === 'choice' && isset($result['base'])) {
            foreach ($rule['bands'] as $index => $band) {
                if ($band && self::normalized((string) $band) === $description && $index + 1 !== (int) $result['base']) {
                    $warnings['description'] = 'Mô tả khớp mức '.($index + 1).' nhưng đang chọn mức '.$result['base'].'. Kiểm tra phiếu khảo sát.';
                }
            }
        }
        if (in_array($code, ['22.1', '22.2'], true)) {
            $source = $input['sourceCode'] ?? '';
            if (($source !== '' && $source !== $code)
                || ($code === '22.1' && preg_match('/thời gian lao động mỗi ca|ca hành chính \d+ giờ/u', $description))
                || ($code === '22.2' && preg_match('/ca kíp|ca đêm|thay ca/u', $description))) {
                $warnings['shift'] = 'Kiểm tra tên và nội dung biên bản. 22.1 đánh giá ca kíp, 22.2 đánh giá số giờ mỗi ca.';
            }
        }
        if (in_array($rule['type'], ['increase', 'decrease'], true) && isset($result['value'])) {
            $printed = trim((string) ($input['reportedPercent'] ?? ''));
            $value = round((float) $result['value'], 2);
            if ($printed !== '' && (! is_numeric(str_replace(',', '.', $printed))
                || abs((float) str_replace(',', '.', $printed) - $value) > 0.00500001)) {
                $warnings['percent'] = "Tỷ lệ ghi trên biên bản $printed% khác tỷ lệ tính từ đầu và cuối ca $value%.";
            }
        }

        return $warnings;
    }

    public static function survey(array $rules, array $form, int $minutes): array
    {
        $inspection = inspectSurvey($rules, $form, $minutes);
        foreach ($inspection['answers'] as $code => &$answer) {
            $answer['warnings'] = self::answer($rules[$code], $form['answers'][$code] ?? [], $answer);
        }

        return $inspection;
    }

    public static function findings(array $rules, array $check, ?array $reference): array
    {
        $findings = [];
        foreach ($check['lines'] as $line) {
            $code = (string) $line['code'];
            if (! isset($rules[$code], $line['input'])) {
                continue;
            }
            $source = $reference['evidence'][$code] ?? [];
            $warnings = self::answer($rules[$code], $line['input'], $line);
            if ($source) {
                $warnings += self::answer($rules[$code], $source, $line);
            }
            if (in_array($code, ['16.3.1', '16.3.2'], true) && isset($line['value'], $line['minutes'])) {
                $observed = round($line['value'] * 60, 4);
                [$min, $max] = $source['observedRange'] ?? [$observed, $observed];
                if (abs(($min + $max) / 2 - $observed) > 0.0001) {
                    $min = $max = $observed;
                }
                if ($line['minutes'] < $min - 0.0001 || $line['minutes'] > $max + 0.0001) {
                    $label = $min == $max ? (string) $observed : "{$min}–{$max}";
                    $warnings['duration'] = "Quan sát màn hình $label phút, thời gian tiếp xúc đã chọn ".$line['minutes'].' phút. Đối chiếu nhật ký ca.';
                }
                if (isset($source['exposureMinutes']) && $source['exposureMinutes'] !== $line['minutes']) {
                    $warnings['originalDuration'] = 'Thời gian tiếp xúc khác phiếu gốc ('.$source['exposureMinutes'].' phút).';
                }
            }
            foreach ($warnings as $kind => $message) {
                $findings[] = compact('code', 'kind', 'message');
            }
        }

        return $findings;
    }

    /** Offer independent factors only. Never choose a representative or change the plan. */
    public static function suggestions(array $rules, array $check, array $content, iterable $surveys): array
    {
        $used = [];
        $groups = [];
        foreach ($check['plan'] as $row) {
            if (isset($rules[$row['code']])) {
                $rule = $rules[$row['code']];
                $used[$rule['factor']] = true;
            }
        }
        foreach ($check['lines'] as $line) {
            if (empty($line['excluded'])) {
                $groups[$line['group']] = true;
            }
        }
        if ($check['counted'] >= 6 && count($groups) === 3) {
            return [];
        }
        $options = [];
        $positions = [];
        $collect = static function (array $rule) use (&$options, $groups): void {
            $factor = $rule['factor'];
            $options[$factor] ??= ['factor' => $factor, 'group' => $rule['group'],
                'missingGroup' => ! isset($groups[$rule['group']]), 'codes' => []];
            if (! in_array($rule['code'], $options[$factor]['codes'], true)) {
                $options[$factor]['codes'][] = $rule['code'];
            }
        };
        foreach ($content['workers'] as $worker) {
            $positions[$worker['id']] = $worker['shift'];
        }
        foreach ($surveys as $worker) {
            $answers = inspectSurvey($rules, $worker['payload'], $worker['minutes']);
            foreach ($answers['answers'] as $code => $answer) {
                $rule = $rules[$code];
                if (! isset($used[$rule['factor']]) && isset($answer['base']) && empty($answer['excluded'])
                    && ! empty($worker['payload']['answers'][$code]['observations'])) {
                    $collect($rule);
                }
            }
        }
        $linked = [];
        foreach ($content['exposures'] as $exposure) {
            if ($exposure['minutes'] > 0 && isset($positions[$exposure['worker']])) {
                $linked[$exposure['position_id']][$positions[$exposure['worker']]] = true;
            }
        }
        foreach ($content['measures'] as $measure) {
            $rule = $rules[$measure['code']] ?? null;
            if (! $rule || isset($used[$rule['factor']]) || ! isset($linked[$measure['position_id']][$measure['shift']])) {
                continue;
            }
            try {
                $reading = measureResult($rule, $measure['payload'], true);
                if (isset($reading['base']) && empty($reading['excluded'])) {
                    $collect($rule);
                }
            } catch (\DomainException) {
                continue;
            }
        }
        ksort($options);

        return array_values($options);
    }
}
