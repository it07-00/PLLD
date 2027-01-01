<?php

declare(strict_types=1);

namespace App\Domain\Occupation;

use DateTimeImmutable;
use DomainException;

function insist($condition, string $message, int $status = 422): void
{
    if (! $condition) {
        throw new DomainException($message, $status);
    }
}
function field(array $data, string $key, int $max = 1000, bool $required = true): string
{
    static $labels = [
        'standardRef' => 'căn cứ giới hạn áp dụng', 'readingUnit' => 'đơn vị nồng độ',
        'name' => 'tên', 'company' => 'doanh nghiệp', 'agency' => 'đơn vị đánh giá', 'username' => 'tài khoản', 'role' => 'vai trò',
        'factory' => 'nhà máy', 'department' => 'bộ phận', 'site' => 'nơi đánh giá', 'shift' => 'ca', 'position' => 'vị trí',
        'code' => 'mã', 'reason' => 'lý do chọn nguồn', 'basis' => 'căn cứ', 'reference' => 'căn cứ thời gian', 'note' => 'ghi chú',
        'version' => 'phiên bản', 'condition' => 'điều kiện áp dụng', 'legal' => 'căn cứ pháp lý', 'type' => 'kiểu dữ liệu',
        'method' => 'phương pháp', 'unit' => 'đơn vị', 'image' => 'ảnh', 'weight' => 'căn cứ tổng hợp', 'evidence' => 'minh chứng',
    ];
    $label = $labels[$key] ?? $key;
    $v = $data[$key] ?? '';
    insist(is_scalar($v) && ! is_bool($v), "Sai định dạng trường $label.");
    $v = trim((string) $v);
    insist((! $required || $v !== '') && mb_strlen($v) <= $max, "Thiếu hoặc quá dài ở trường $label (tối đa $max ký tự).");

    return $v;
}
function numberOf($v, $min = null, $max = null): float
{
    insist(is_int($v) || is_float($v) || (is_string($v) && preg_match('/^-?\d+(?:[.,]\d+)?$/D', trim($v))), 'Cần nhập số hợp lệ.');
    $n = is_string($v) ? (float) str_replace(',', '.', $v) : (float) $v;
    insist(is_finite($n) && ($min === null || $n >= $min) && ($max === null || $n <= $max), 'Giá trị ngoài miền cho phép.');

    return $n;
}
function whole($v, int $min = 1, int $max = 100000000): int
{
    $n = numberOf($v, $min, $max);
    insist(floor($n) === $n, 'Cần nhập số nguyên.');

    return (int) $n;
}
function validTime($v): string
{
    insist(is_string($v) && preg_match('/^\d{4}-\d\d-\d\dT\d\d:\d\d$/D', $v)
        && DateTimeImmutable::createFromFormat('!Y-m-d\TH:i', $v)->format('Y-m-d\TH:i') === $v, 'Ngày giờ không hợp lệ.');

    return $v;
}
function observations(array $data, ?int $minutes = null): void
{
    if (($data['sourceMode'] ?? 'field') === 'summary') {
        insist(($data['times'] ?? null) === [], 'Nguồn tổng hợp không sử dụng thời điểm đo thực địa.');
        field($data, 'surveyDates', 180);

        return;
    }
    $t = $data['times'] ?? [];
    insist(is_array($t) && array_keys($t) === [0, 1, 2], 'Cần ba thời điểm.');
    foreach ($t as $v) {
        validTime($v);
    }
    insist($t[0] < $t[1] && $t[1] < $t[2], 'Nhập ba thời điểm theo thứ tự tăng dần.');
    if ($minutes) {
        insist(strtotime($t[2]) - strtotime($t[0]) <= $minutes * 60, 'Ba lần khảo sát phải trong cùng ca.');
    }
}
// Printed intervals can be descending, open-ended, or have an excluded upper endpoint.
function bandParts(string $text): array
{
    $s = str_replace([' ', ',', 'Tới', 'Dưới'], ['', '.', '≤', '<'], $text);
    if ($s === '') {
        return [];
    }
    insist(preg_match('/^([<>≤≥]?)(-?\d+(?:\.\d+)?)(?:-([<>]?)(-?\d+(?:\.\d+)?))?$/uD', $s, $m), "Khoảng điểm không hợp lệ ($text).");
    $a = (float) $m[2];
    $b = isset($m[4]) ? (float) $m[4] : null;

    return [$m, $a, $b];
}

function inBand(string $text, float $v): bool
{
    $parts = bandParts($text);
    if (! $parts) {
        return false;
    }
    [$m, $a, $b] = $parts;
    $ok = match ($m[1]) {
        '>' => $v > $a, '<' => $v < $a, '≤' => $v <= $a, '≥' => $v >= $a,
        default => $b === null ? $v === $a : ($a <= $b ? $v >= $a : $v <= $a)
    };

    return $ok && ($b === null || match ($m[3]) {
        '<' => $v < $b,'>' => $v > $b,default => $a <= $b ? $v <= $b : $v >= $b
    });
}
function ruleInput(array $r): array
{
    $code = field($r, 'code', 40);
    insist(preg_match('/^[1-9]\d?(?:\.[a-zA-Z0-9]+)*$/D', $code), 'Mã bắt đầu bằng số yếu tố.');
    $factor = whole($code === (string) ((int) $code) ? $code : explode('.', $code)[0], 1, 23);
    $group = $factor <= 10 ? 'A' : ($factor <= 17 ? 'B' : 'C');
    $type = field($r, 'type', 20);
    insist(in_array($type, $group === 'A' ? ['number', 'choice'] : ['number', 'choice', 'difference', 'increase', 'decrease'], true), 'Kiểu dữ liệu không hợp lệ.');
    $bands = $r['bands'] ?? [];
    insist(is_array($bands) && array_keys($bands) === range(0, 5) && count(array_filter($bands, fn ($b) => is_string($b) && trim($b) !== '')), 'Cần thang sáu cột.');
    foreach ($bands as $b) {
        insist(is_string($b) && mb_strlen($b) <= 800, 'Sai định dạng thang điểm.');
        if ($type !== 'choice') {
            inBand($b, 0);
        }
    }
    $out = compact('code', 'factor', 'group', 'type', 'bands');
    foreach (['version', 'name', 'unit', 'legal', 'condition', 'method', 'weight', 'note'] as $k) {
        $out[$k] = field($r, $k, 500, ! in_array($k, ['weight', 'note']));
    }
    foreach (['min', 'max'] as $k) {
        $out[$k] = ($r[$k] ?? '') === '' ? null : numberOf($r[$k]);
    }
    insist(! isset($out['min'],$out['max']) || $out['min'] <= $out['max'], 'Miền dữ liệu bị đảo.');
    $out['evidence'] = field($r, 'evidence', 300, false);
    $options = $r['options'] ?? [];
    insist(is_array($options) && count($options) <= 40, 'Quá nhiều điều kiện lựa chọn.');
    foreach ($options as $v) {
        insist(is_string($v) && trim($v) !== '' && mb_strlen($v) <= 100, 'Điều kiện lựa chọn không hợp lệ.');
    }
    $out['options'] = array_values(array_unique($options));
    $out['short'] = in_array($factor, [2, 3, 5, 6, 7, 8, 9], true) || $code === '10.1';
    insist(! $out['weight'] || ($type === 'number' && $group === 'A' && ! in_array($factor, [1, 5, 6, 7, 8, 9], true)), 'Chỉ tổng hợp theo phút khi có phương pháp tuyến tính phù hợp.');

    return $out;
}
function readValue(array $r, $raw): float
{
    if ($r['type'] === 'choice') {
        $score = whole($raw, 1, 6);
        insist(trim($r['bands'][$score - 1]) !== '', 'Đáp án không có trong thang điểm.');

        return $score;
    }

    return numberOf($raw, $r['min'], $r['max']);
}
/**
 * Classify a value against a rule's six score bands:
 * - VALID: exactly one band matches.
 * - GAP: outside all bands or in a gap between bands.
 * - OVERLAP: belongs to multiple bands simultaneously.
 *
 * @return array{status: string, matches: list<int>, base: ?int, band: ?string}
 */
function matchBands(array $r, float $v): array
{
    $matches = [];
    if ($r['type'] === 'choice') {
        $score = (int) $v;
        if (floor($v) === $v && $score >= 1 && $score <= 6 && trim((string) ($r['bands'][$score - 1] ?? '')) !== '') {
            $matches[] = $score;
        }
    } else {
        $normalized = (float) sprintf('%.15g', $v);
        foreach ($r['bands'] as $i => $band) {
            if ($r['code'] === '1.1.1b' && $i === 4 && preg_replace('/\s+/u', '', $band) === '<0-10') {
                insist($normalized < -10 || $normalized >= 0, 'Vi khí hậu lạnh từ −10 °C đến dưới 0 °C cần đối chiếu khoảng điểm tại Phụ lục I trước khi chấm.');

                continue;
            } // ký hiệu dưới 0 chưa rõ, không sửa dấu
            if (inBand($band, $normalized)) {
                $matches[] = $i + 1;
            }
        }
    }

    $status = match (count($matches)) {
        1 => BandMatchStatus::VALID,
        0 => BandMatchStatus::GAP,
        default => BandMatchStatus::OVERLAP,
    };
    $base = $status === BandMatchStatus::VALID ? $matches[0] : null;
    $band = $base !== null ? $r['bands'][$base - 1] : null;

    return [
        'status' => $status->value,
        'matches' => $matches,
        'base' => $base,
        'band' => $band,
    ];
}
// Only a bounded gap or an actual overlap can be submitted for interpretation.
function expertChoices(array $r, float $value, array $match): array
{
    if ($r['type'] === 'choice' || $r['code'] === '1.1.1b') {
        return [];
    }
    if ($match['matches']) {
        return $match['matches'];
    }
    $value = (float) sprintf('%.15g', $value);
    $below = $above = [];
    foreach ($r['bands'] as $index => $text) {
        $parts = bandParts($text);
        if (! $parts) {
            continue;
        }
        [$m, $a, $b] = $parts;
        $min = $b !== null ? min($a, $b) : (in_array($m[1], ['<', '≤'], true) ? -INF : $a);
        $max = $b !== null ? max($a, $b) : (in_array($m[1], ['>', '≥'], true) ? INF : $a);
        if ($max <= $value) {
            $below[$index + 1] = $max;
        }
        if ($min >= $value) {
            $above[$index + 1] = $min;
        }
    }
    if (! $below || ! $above) {
        return [];
    }
    $choices = array_unique([...array_keys($below, max($below), true), ...array_keys($above, min($above), true)]);
    sort($choices);

    return count($choices) === 2 ? $choices : [];
}

function scoreAnswer(array $r, array $a, bool $collect = false): array
{
    if (! empty($r['options'])) {
        insist(in_array($a['scope'] ?? null, $r['options'], true), 'Chưa xác định điều kiện áp dụng.');
    }
    if (! empty($r['evidence'])) {
        insist(field($a, $r['group'] === 'A' ? 'basis' : 'note', 1000, false) !== '', $r['evidence']);
    }
    $type = $r['type'];
    $v = readValue($r, $a['value'] ?? null);
    $formula = 'Đối chiếu trực tiếp';
    $code = (string) $r['code'];
    if (in_array($code, ['1.1.1c', '1.3', '6.1', '6.2'], true)) {
        insist($v > 0, 'Chỉ đánh giá khi có chênh lệch dương hoặc vượt giới hạn.');
    }
    if ($code === '12.1') {
        insist($v > 0, 'Nhịp tim trung bình phải dương.');
    }
    if ($code === '16.1') {
        insist($v > 0, 'Chỉ đánh giá khi độ rọi thấp hơn giới hạn cho phép.');
        insist(field($a, 'note', 1000, false) !== '', 'Ghi căn cứ thiếu sáng do yêu cầu công nghệ hoặc điều kiện kỹ thuật không thể khắc phục.');
    }
    if (in_array($code, ['17.1', '19.2'], true)) {
        insist(floor($v) === $v, 'Số lượng phải là số nguyên.');
    }
    if (in_array($code, ['18', '19.1', '20.1', '20.2'], true) && (($a['events'] ?? '') !== '' || ($a['elapsed'] ?? '') !== '')) {
        $events = whole($a['events'] ?? null, $code === '19.1' ? 1 : 0);
        $elapsed = numberOf($a['elapsed'] ?? null, 0);
        insist($elapsed > 0, 'Thời lượng quan sát phải dương.');
        $result = $code === '19.1' ? $elapsed / $events : $events * 60 / $elapsed;
        insist(abs($result - $v) < 0.000001, 'Kết quả không khớp số lần và thời lượng quan sát.');
        $v = $result;
        $formula = $code === '19.1' ? "$elapsed giây / $events chu kỳ" : "$events × 60 / $elapsed phút";
    }
    if (in_array($code, ['14.3', '14.4'], true) && (($a['affected'] ?? '') !== '' || ($a['sample'] ?? '') !== '')) {
        $sample = whole($a['sample'] ?? null);
        $affected = whole($a['affected'] ?? null, 0, $sample);
        $percent = 100 * $affected / $sample;
        insist(abs($percent - $v) < 0.000001, 'Tỷ lệ không khớp số người trong mẫu.');
        $v = $percent;
        $formula = "$affected / $sample × 100";
    }
    if ($code === '16.1' && (($a['requiredLux'] ?? '') !== '' || ($a['measuredLux'] ?? '') !== '')) {
        $required = numberOf($a['requiredLux'] ?? null, 0);
        $measured = numberOf($a['measuredLux'] ?? null, 0);
        insist($required > $measured && abs($v - ($required - $measured)) < 0.000001, 'Kiểm tra mức thiếu sáng và hai giá trị lux.');
        $v = $required - $measured;
        $formula = "$required − $measured lux";
    }
    if (in_array($type, ['increase', 'decrease', 'difference'], true)) {
        $end = readValue($r, $a['end'] ?? null);
        if ($code === '15.2') {
            $max = ($a['shapeCount'] ?? '') !== '' ? whole($a['shapeCount']) : null;
            foreach (['value' => $v, 'end' => $end] as $key => $count) {
                insist(floor($count) === $count && ($max === null || $count <= $max), 'Số hình đúng phải nguyên và không vượt số hình của bài thử.');
                if (isset($a[$key.'Test'])) {
                    insist(($max === null || $max === 6) && $count === (float) whole($a[$key.'Test']['score'] ?? null, 0, 6), 'Kết quả không khớp bài thử trí nhớ 6 hình.');
                }
            }
        }
        insist($type === 'difference' || $v > 0, 'Giá trị đầu ca phải lớn hơn 0 để tính tỷ lệ.');
        $formula = match ($type) {
            'increase' => "($end − $v) × 100 / $v",
            'decrease' => "($v − $end) × 100 / $v",
            'difference' => "$end − $v"
        };
        $v = $type === 'difference' ? $end - $v : ($type === 'increase' ? 1 : -1) * ($end - $v) * 100 / $v;
        if (in_array($code, ['14.1', '14.2', '15.2', '17.3'], true) && $v < 0) {
            $rawChange = $v;
            $formula .= ' = '.round($v, 4).'% · Cải thiện, tính mức bất lợi 0%';
            $v = 0;
        }
    }
    $match = matchBands($r, $v);
    $choices = $collect && $match['base'] === null ? expertChoices($r, $v, $match) : [];
    if (! $choices && $match['status'] === BandMatchStatus::GAP->value) {
        throw new BandMatchException(
            BandMatchStatus::GAP,
            $match['matches'],
            'Giá trị nằm ngoài các khoảng điểm hoặc nằm giữa hai khoảng trong Phụ lục I (GAP). Kiểm tra số liệu và khoảng điểm.'
        );
    }
    if (! $choices && $match['status'] === BandMatchStatus::OVERLAP->value) {
        throw new BandMatchException(
            BandMatchStatus::OVERLAP,
            $match['matches'],
            'Giá trị thuộc đồng thời nhiều mức điểm ('.implode(', ', $match['matches']).') trong Phụ lục I (OVERLAP). Cần đối chiếu chuyên môn.'
        );
    }
    $base = $match['base'];
    $band = $match['band'];
    $bonus = 0;
    if (in_array($r['code'], ['1.1.1a', '1.1.1b', '1.1.1c', '1.1.2'], true)) {
        $isSummary = ($a['sourceMode'] ?? 'field') === 'summary';
        $hasHumidity = isset($a['humidity']) && $a['humidity'] !== '';
        $hasWind = isset($a['wind']) && $a['wind'] !== '';
        if ($isSummary && ! $hasHumidity && ! $hasWind) {
            $formula .= ' · Nguồn tổng hợp (chưa có số đo độ ẩm và vận tốc gió gốc)';
        } else {
            $h = numberOf($a['humidity'] ?? null, 0, 100);
            $w = numberOf($a['wind'] ?? null, 0);
            if ($h > 90 && $w === 0.0) {
                $bonus = 1;
                $formula .= ' + 1 theo mục 1.2';
                insist(($base ?? max($choices)) < 6, 'Điều chỉnh nhiệt độ vượt thang, cần soát xét.');
            }
        }
    }

    if ($choices) {
        return ['value' => $v, 'bandStatus' => $match['status'], 'choices' => $choices, 'bonus' => $bonus, 'formula' => $formula];
    }

    return [
        'value' => $v,
        'base' => $base + $bonus,
        'band' => $band,
        'bandStatus' => BandMatchStatus::VALID->value,
        'matches' => $match['matches'],
        'formula' => $formula,
    ] + (isset($rawChange) ? compact('rawChange') : []);
}
function answerStatus(array $r, array $a, bool $collect = false): array
{
    try {
        if (($a['status'] ?? '') === 'na') {
            field($a, 'note');

            return ['status' => 'na'];
        }
        if (($a['status'] ?? '') === 'pending') {
            return ['status' => 'pending'];
        }
        if (($a['value'] ?? '') === '') {
            return ['status' => 'empty'];
        }
        if ($r['code'] === '12.1' && ($a['individual'] ?? false) === true) {
            $pulse = readValue($r, $a['value']);
            insist($pulse > 0, 'Nhịp tim cá nhân phải dương.');
            field($a, 'note');

            return ['status' => 'sample', 'value' => $pulse];
        }
        $x = scoreAnswer($r, $a, $collect);
        if (isset($x['choices'])) {
            return ['status' => 'expert'] + $x;
        }

        return ['status' => $x['value'] == 0 ? 'zero' : 'ok'] + $x;
    } catch (BandMatchException $e) {
        return [
            'status' => 'invalid',
            'bandStatus' => $e->bandStatus->value,
            'matches' => $e->matches,
            'error' => $e->getMessage(),
        ];
    } catch (DomainException $e) {
        return ['status' => 'invalid', 'error' => $e->getMessage()];
    }
}
function grade(float $mean): string
{
    return match (true) {
        $mean <= 1.01 => 'I',$mean <= 2.22 => 'II',$mean <= 3.37 => 'III',
        $mean <= 4.56 => 'IV',$mean <= 5.32 => 'V',default => 'VI'
    };
}
function sampleSize(int $n, float $percent): int
{
    insist($n > 0 && $percent >= 0 && $percent <= ($n < 1000 ? 20 : 10), 'Sai số mẫu doanh nghiệp vượt giới hạn theo Điều 4.');

    return (int) ceil($n / (1 + $n * ($percent / 100) ** 2) - 1e-10);
}
function adjustment(array $r, int $duration, int $shift, array $row): array
{
    $permitted = ($row['limit'] ?? '') !== '' ? numberOf($row['limit'], 0.000001) : null;
    if ($permitted !== null) {
        field($row, 'reference');
    }
    $threshold = $permitted !== null ? $permitted * 0.5 : $shift * ($r['short'] ? 0.25 : 0.5);

    return ['minutes' => $duration, 'shift' => $shift, 'threshold' => $threshold, 'minus' => (int) ($duration < $threshold)];
}
