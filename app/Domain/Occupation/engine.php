<?php

declare(strict_types=1);

namespace App\Domain\Occupation;

use DomainException;

function inspectSurvey(array $rules, array $form, int $minutes): array
{
    $errors = [];
    $answers = [];
    $counts = ['B' => 0, 'C' => 0];
    try {
        observations($form, $minutes);
    } catch (DomainException $e) {
        $errors[] = $e->getMessage();
    }
    foreach ($rules as $key => $r) {
        if ($r['group'] === 'A') {
            continue;
        }
        $a = $form['answers'][$key] ?? [];
        $x = answerStatus($r, $a);
        if ($key === '22.2' && isset($x['value']) && abs($x['value'] * 60 - $minutes) > 0.00001) {
            $x = ['status' => 'invalid', 'error' => 'Số giờ không khớp thời lượng ca trên danh sách.'];
        }
        if (isset($x['base']) && trim($a['observations'] ?? '') === '') {
            $errors[] = $key.' · Thiếu ghi nhận tại ba thời điểm hoặc tham chiếu biên bản.';
        }
        $answers[$key] = $x;
        if (in_array($x['status'], ['ok', 'zero', 'na'], true)) {
            $counts[$r['group']]++;
        } else {
            $errors[] = $key.' · '.($x['error'] ?? 'Chưa đánh giá');
        }
    }

    return compact('answers', 'counts', 'errors');
}
function measureResult(array $r, array $data): array
{
    observations($data);
    $pick = whole($data['pick'] ?? null, 1, 3);
    field($data, 'basis');
    $values = $data['values'] ?? [];
    insist(is_array($values) && array_keys($values) === [0, 1, 2], 'Cần ba kết quả đo.');
    foreach ($values as $raw) {
        readValue($r, $raw);
    }
    $value = $values[$pick - 1];

    return scoreAnswer($r, compact('value') + $data);
}
function linkedResult(array $rule, array $links, array $row): array
{
    $ids = [];
    $data = [];
    $used = [];
    $sum = 0;
    $total = 0;
    $parts = [];
    $x = [];
    foreach ($links as [$m,$ex]) {
        if (! empty($row['sources']) && ! in_array($m['id'], $row['sources'])) {
            continue;
        }
        insist(! isset($used[$m['position_id']]), 'Chọn đúng một bộ đo đại diện mỗi vị trí.');
        $used[$m['position_id']] = true;
        $x = measureResult($rule, $m['payload']);
        $ids[] = $m['id'];
        $total += $ex['minutes'];
        $sum += $x['value'] * $ex['minutes'];
        $parts[] = $x['value'].' × '.$ex['minutes'];
        $data[] = ['measure' => $m, 'exposure' => $ex];
    }
    insist($ids && (empty($row['sources']) || count($ids) === count($row['sources'])), 'Thiếu liên kết đo A hợp lệ.');
    if (count($ids) > 1) {
        insist(! empty($rule['weight']), 'Chưa có căn cứ tổng hợp tuyến tính. Chọn nguồn đại diện và ghi rõ lý do.');
        $scope = $data[0]['measure']['payload']['scope'] ?? null;
        foreach ($data as $source) {
            insist(($source['measure']['payload']['scope'] ?? null) === $scope, 'Khác điều kiện áp dụng giữa các vị trí.');
        }
        $x = scoreAnswer($rule, ['value' => $sum / $total, 'basis' => $rule['weight'], 'scope' => $scope]);
        $x['formula'] = '('.implode(' + ', $parts).') / '.$total.' · '.$rule['weight'];
    }

    return $x + ['sources' => $ids, 'input' => $data, 'duration' => $total];
}
function inspectJob(array $job, array $workers, array $measures, array $exposures, array $plan): array
{
    $rules = $job['rules'];
    $required = sampleSize($job['population'], (float) $job['margin']);
    $errors = [];
    $lines = [];
    $factors = [];
    $groups = [];
    $map = [];
    $positions = [];
    $links = [];
    $checked = [];
    if (count($workers) < $required || count($workers) > $job['population']) {
        $errors[] = "Cần từ $required đến ".$job['population'].' người trong mẫu.';
    }
    foreach ($exposures as $e) {
        $positions[$e['worker']][$e['position_id']] = $e;
    }
    foreach ($workers as $w) {
        $id = $w['id'];
        $map[$id] = $w;
        $allocations = $positions[$id] ?? [];
        if (isset($w['payload'])) {
            $checked[$id] = inspectSurvey($rules, $w['payload'], $w['minutes']);
        }
        $missing = $checked[$id]['errors'] ?? $w['missing'];
        if (! $w['done'] || $missing) {
            $errors[] = $w['code'].' · Chưa hoàn tất phiếu B, C. '.implode(', ', array_slice($missing, 0, 4));
        }
        if (array_sum(array_column($allocations, 'minutes')) !== $w['minutes']) {
            $errors[] = $w['code'].' · Tổng phút tại vị trí khác thời lượng ca.';
        }
        foreach ($allocations as $pos => $e) {
            $byPosition[$pos][$w['shift']][] = $e;
        }
    }
    foreach ($measures as $m) {
        $related = $byPosition[$m['position_id']][$m['shift']] ?? [];
        if (! $related) {
            $errors[] = 'Đo A #'.$m['id'].' chưa liên kết đúng vị trí và ca.';
        }
        foreach ($related as $e) {
            $links[$e['worker']][$m['code']][] = [$m, $e];
        }
    }
    foreach ($workers as $w) {
        if (empty($links[$w['id']])) {
            $errors[] = $w['code'].' · Thiếu liên kết đo A.';
        }
    }
    foreach ($plan as $row) {
        $code = field($row, 'code', 40);
        try {
            $r = $rules[$code] ?? null;
            insist($r, 'Không có trong danh mục.');
            $f = $r['factor'];
            insist(! isset($factors[$f]), 'Đã có chỉ tiêu chính của yếu tố '.$f.'.');
            $factors[$f] = true;
            $groups[$r['group']] = true;
            field($row, 'reason');
            $wid = whole($row['worker'] ?? null);
            $w = $map[$wid] ?? null;
            insist($w, 'Chưa chọn người đại diện trong mẫu.');
            $shift = $w['minutes'];
            if ($r['group'] === 'A') {
                $x = linkedResult($r, $links[$wid][$code] ?? [], $row);
                $duration = $x['duration'];
            } else {
                $x = $checked[$wid]['answers'][$code];
                insist(isset($x['base']), 'Nguồn đại diện chưa có kết quả hợp lệ.');
                $x['input'] = $w['payload']['answers'][$code];
                $duration = whole($row['minutes'] ?? null, 0, $shift);
            }
            $adj = adjustment($r, $duration, $shift, $row);
            $lines[] = $x + $adj + ['code' => $code, 'factor' => $f, 'group' => $r['group'], 'worker' => $wid, 'workerCode' => $w['code'],
                'revision' => $w['revision'], 'version' => $r['version'], 'selection' => $row, 'score' => $x['base'] - $adj['minus']];
        } catch (DomainException $e) {
            $errors[] = $code.' · '.$e->getMessage();
        }
    }
    if (count($factors) < 6 || count($groups) !== 3) {
        $errors[] = 'Chọn ít nhất 6 yếu tố khác nhau, có đủ A, B và C.';
    }
    $sum = array_sum(array_column($lines, 'score'));
    $mean = $errors ? null : $sum / count($lines);
    $level = $mean === null ? null : grade($mean);

    return compact('required', 'errors', 'lines', 'sum', 'mean', 'level', 'plan');
}

function packOcc($data): string
{
    return json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
}
function unpackOcc($value): array
{
    return $value === null ? [] : json_decode($value, true, 512, JSON_THROW_ON_ERROR);
}
