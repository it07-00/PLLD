<?php

declare(strict_types=1);

namespace App\Domain\Occupation;

use DomainException;

// Check the selected description only. Several descriptions can cover the same observation.
function postureMatches(int $level, float $angle, float $percent): bool
{
    if ($level === 1) {
        return $angle === 0.0 && $percent === 0.0;
    }
    if ($angle <= 0 || $percent <= 0) {
        return false;
    }

    return match ($level) {
        2 => ($angle <= 30 && $percent < 50) || ($angle > 30 && $angle <= 60 && $percent < 25),
        3 => ($angle <= 30 && $percent <= 50) || ($angle > 30 && $angle <= 60 && $percent <= 25),
        4 => ($angle <= 30 && $percent > 50) || ($angle > 30 && $angle <= 60 && $percent <= 50) || ($angle === 90.0 && $percent <= 25),
        5 => ($angle > 30 && $angle <= 60 && $percent > 50) || ($angle === 90.0 && $percent <= 50),
        6 => $angle === 90.0 && $percent > 50,
        default => false,
    };
}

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
        $x = answerStatus($r, $a, true);
        if ($key === '21.6' && (isset($x['base']) || isset($x['choices'])) && ($a['observedMinutes'] ?? '') === '') {
            $x = ['status' => 'invalid', 'error' => 'Cần số phút thao tác để xác minh điều kiện trên 25% ca.'];
        }
        if ((isset($x['base']) || isset($x['choices'])) && in_array($key, ['17.2', '21.4', '21.6'], true) && ($a['observedMinutes'] ?? '') !== '') {
            try {
                $duration = numberOf($a['observedMinutes'], 0, $minutes);
                $percent = 100 * $duration / $minutes;
                if ($key === '17.2') {
                    insist(abs($percent - $x['value']) < 0.000001, 'Tỷ lệ tập trung chưa khớp số phút trong ca.');
                    $x = answerStatus($r, ['value' => $percent] + $a, isset($x['choices']));
                    insist(isset($x['base']) || isset($x['choices']), $x['error'] ?? 'Tỷ lệ tập trung chưa có mức điểm.');
                }
                if ($key === '21.6') {
                    insist($percent > 25, 'Chỉ tiêu 21.6 cần thời gian thao tác trên 25% ca.');
                }
                $angle = '';
                if ($key === '21.4') {
                    $degrees = numberOf($a['angle'] ?? null, 0, 180);
                    insist(postureMatches($x['base'], $degrees, $percent), 'Mức tư thế đã chọn không khớp góc cúi và thời gian duy trì.');
                    $angle = $degrees.'° · ';
                }
                $x['formula'] = $angle."$duration / $minutes phút · ".round($percent, 4).'% ca';
            } catch (DomainException $e) {
                $x = ['status' => 'invalid', 'error' => $e->getMessage()];
            }
        }
        if ($key === '21.4' && isset($x['base']) && ($a['angle'] ?? '') !== '' && ($a['observedMinutes'] ?? '') === '') {
            $x = ['status' => 'invalid', 'error' => 'Cần số phút duy trì góc cúi.'];
        }
        if ((isset($x['base']) || isset($x['choices'])) && in_array((string) $key, ['18', '19.1', '20.1', '20.2'], true)
            && (float) str_replace(',', '.', (string) ($a['elapsed'] ?? 0)) > $minutes * ($key === '19.1' ? 60 : 1)) {
            $x = ['status' => 'invalid', 'error' => 'Thời gian quan sát vượt thời lượng ca.'];
        }
        if (in_array($key, ['16.3.1', '16.3.2'], true) && isset($x['value']) && $minutes + 0.00001 < $x['value'] * 60) {
            $x = ['status' => 'invalid', 'error' => 'Thời gian xem màn hình vượt thời lượng ca.'];
        }
        if ($key === '22.2' && isset($x['value']) && abs($x['value'] * 60 - $minutes) > 0.00001) {
            $x = ['status' => 'invalid', 'error' => 'Số giờ không khớp thời lượng ca trên danh sách.'];
        }
        if ((isset($x['base']) || in_array($x['status'], ['sample', 'expert'], true)) && trim($a['observations'] ?? '') === '') {
            $errors[] = $key.' · Thiếu ghi nhận tại ba thời điểm hoặc tham chiếu biên bản.';
        }
        $answers[$key] = $x;
        if (in_array($x['status'], ['ok', 'zero', 'na', 'sample', 'expert'], true)) {
            $counts[$r['group']]++;
        } else {
            $errors[] = $key.' · '.($x['error'] ?? 'Chưa đánh giá');
        }
    }

    return compact('answers', 'counts', 'errors');
}
// The stored converted input is C/G. The score bands use only the excess above G.
function concentrationResult(array $rule, float $ratio, array $data, string $expression, bool $collect = false): array
{
    $ratio = (float) sprintf('%.15g', $ratio);
    if ($ratio <= 1) {
        return ['value' => 0, 'base' => 0, 'ratio' => $ratio, 'excluded' => true,
            'band' => 'Không vượt giới hạn', 'formula' => $expression." = $ratio ≤ 1 · Không tính vào trung bình"];
    }
    $excess = (float) sprintf('%.15g', $ratio - 1);
    $score = scoreAnswer($rule, ['value' => $excess] + $data, $collect);
    $score['ratio'] = $ratio;
    $score['formula'] = "$expression − 1 = $excess lần vượt";

    return $score;
}

function measureResult(array $r, array $data, bool $collect = false): array
{
    observations($data);
    $isSummary = ($data['sourceMode'] ?? 'field') === 'summary';
    field($data, 'basis');
    $values = $data['values'] ?? [];
    $mode = $data['readingMode'] ?? 'converted';
    $code = (string) $r['code'];
    $ratio = in_array($code, ['3', '4'], true);
    $temperature = str_starts_with($code, '1.1.');
    $prefix = '';
    if ($isSummary) {
        insist(($data['pick'] ?? null) === 'summary', 'Nguồn tổng hợp phải dùng chế độ chọn summary.');
        insist(is_array($values) && array_keys($values) === [0], 'Nguồn tổng hợp chỉ lưu một giá trị trung bình/tổng hợp.');
        $value = $values[0];
        $prefix = 'Số liệu tổng hợp báo cáo ('.$value.') · ';
    } else {
        $average = ($data['pick'] ?? '') === 'avg';
        $pick = $average ? 1 : whole($data['pick'] ?? null, 1, 3);
        insist(is_array($values) && array_keys($values) === [0, 1, 2], 'Cần ba kết quả đo.');
        $value = $values[$pick - 1];
        if ($average) {
            insist($r['type'] === 'number' && ($temperature || ($mode === 'raw' && ($ratio || $code === '5'))), 'Không hỗ trợ trung bình ba lần cho điều kiện này.');
            $numbers = array_map(fn ($v) => $temperature ? readValue($r, $v) : numberOf($v, 0), $values);
            if ($code === '5') {
                $max = max($numbers);
                $value = $max + 10 * log10(array_sum(array_map(fn ($v) => 10 ** (($v - $max) / 10), $numbers)) / 3);
                $prefix = 'LAeq ba khoảng bằng nhau';
            } else {
                $value = array_sum($numbers) / 3;
                $prefix = 'Trung bình ba lần';
            }
            $value = (float) sprintf('%.14g', $value);
            $prefix .= ' ('.implode(', ', $numbers).") = $value · ";
        }
    }
    $originMeta = $isSummary ? ['sourceMode' => 'summary'] : [];
    insist(in_array($mode, ['raw', 'converted'], true), 'Chọn số đo thực tế hoặc giá trị đã quy đổi.');
    if ($mode === 'converted') {
        foreach (['standardLimit', 'standardRef', 'readingUnit'] as $key) {
            insist(($data[$key] ?? '') === '', 'Chọn chế độ số đo thực tế khi nhập giới hạn hoặc đơn vị nồng độ.');
        }
        foreach ($values as $raw) {
            readValue($r, $raw);
        }

        if ($ratio) {
            return concentrationResult($r, numberOf($value, 0), $data, "C/G = $value", $collect) + $originMeta;
        }

        $score = scoreAnswer($r, compact('value') + $data, $collect);
        $score['formula'] = $prefix.$score['formula'];

        return $score + $originMeta;
    }

    insist($r['type'] === 'number' && ($ratio ? $r['unit'] === 'lần' :
        in_array($code, ['1.3', '2.1', '5', '6.1', '6.2', '7.1', '7.2', '8.1', '8.2'], true)),
        'Chỉ tiêu chưa hỗ trợ quy đổi từ số đo thực tế.');
    $unit = $ratio ? field($data, 'readingUnit', 32) : $r['unit'];
    $reference = field($data, 'standardRef', 500);
    $limit = numberOf($data['standardLimit'] ?? null);
    insist($limit > 0, 'Giới hạn áp dụng phải lớn hơn 0.');
    foreach ($values as $raw) {
        if (! $ratio || $raw !== 'KPH') {
            numberOf($raw, 0);
        }
    }
    if ($ratio && $value === 'KPH') {
        return ['value' => null, 'base' => 0, 'excluded' => true, 'band' => 'Không phát hiện',
            'formula' => "KPH · Không tính vào trung bình · $reference"] + $originMeta;
    }
    $measured = numberOf($value, 0);
    if ($ratio) {
        $score = concentrationResult($r, $measured / $limit, $data, "$measured $unit / $limit $unit", $collect);
        $score['formula'] = $prefix.$score['formula'].' · '.$reference;

        return $score + $originMeta;
    }
    $value = $measured - $limit;
    if ($code === '5' && $value <= 0) {
        return ['value' => 0, 'base' => 0, 'excluded' => true, 'band' => 'Không vượt giới hạn',
            'formula' => $prefix."$measured $unit ≤ $limit $unit · Không tính vào trung bình · $reference"] + $originMeta;
    }
    insist($value > 0, 'Số đo đại diện không vượt giới hạn. Không tự gán điểm khi chưa có mức tương ứng.');
    $score = scoreAnswer($r, compact('value') + $data, $collect);
    $score['formula'] = $prefix."$measured $unit − $limit $unit = ".$score['value'].' '.$r['unit'].' · '.$reference;

    return $score + $originMeta;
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
        $x = measureResult($rule, $m['payload'], true);
        $ids[] = $m['id'];
        $total += $ex['minutes'];
        $weightedValue = $x['ratio'] ?? $x['value'];
        $sum += $weightedValue * $ex['minutes'];
        $parts[] = $weightedValue.' × '.$ex['minutes'];
        $data[] = ['measure' => $m, 'exposure' => $ex];
    }
    insist($ids && (empty($row['sources']) || count($ids) === count($row['sources'])), 'Thiếu liên kết đo A hợp lệ.');
    if (count($ids) > 1) {
        foreach ($data as $source) {
            insist(! in_array('KPH', $source['measure']['payload']['values'], true), 'Không gộp KPH vào trung bình theo thời gian.');
        }
        insist(! empty($rule['weight']), 'Chưa có căn cứ tổng hợp tuyến tính. Chọn nguồn đại diện và ghi rõ lý do.');
        $scope = $data[0]['measure']['payload']['scope'] ?? null;
        foreach ($data as $source) {
            insist(($source['measure']['payload']['scope'] ?? null) === $scope, 'Khác điều kiện áp dụng giữa các vị trí.');
            foreach (['standardLimit', 'standardRef', 'readingUnit'] as $key) {
                insist(($source['measure']['payload'][$key] ?? '') === ($data[0]['measure']['payload'][$key] ?? ''), 'Khác giới hạn, căn cứ hoặc đơn vị giữa các vị trí.');
            }
        }
        $expression = '('.implode(' + ', $parts).') / '.$total;
        $answer = ['basis' => $rule['weight'], 'scope' => $scope];
        if (isset($x['ratio'])) {
            $x = concentrationResult($rule, $sum / $total, $answer, $expression, true);
        } else {
            $x = scoreAnswer($rule, ['value' => $sum / $total] + $answer, true);
            $x['formula'] = $expression;
        }
        $x['formula'] .= ' · '.$rule['weight'];
    }

    foreach ($data as $source) {
        if (($source['measure']['payload']['sourceMode'] ?? '') === 'summary') {
            $x['sourceMode'] = 'summary';
        }
    }

    return $x + ['sources' => $ids, 'input' => $data, 'duration' => $total];
}
function shiftPulse(array $rule, array $workers, array $worker, bool $collect = false): array
{
    $samples = [];
    $summary = false;
    foreach ($workers as $member) {
        if ($member['shift'] !== $worker['shift']) {
            continue;
        }
        $answer = $member['payload']['answers']['12.1'] ?? [];
        insist($member['minutes'] === $worker['minutes'] && $member['done'] && empty($answer['status']) && ($answer['individual'] ?? false) === true, 'Đánh dấu mẫu cá nhân 12.1 trên tất cả phiếu cùng ca, cùng thời lượng. Không trộn số liệu đã bình quân.');
        $pulse = readValue($rule, $answer['value'] ?? null);
        insist($pulse > 0, 'Nhịp tim mẫu phải dương.');
        $summary = $summary || ($member['payload']['sourceMode'] ?? '') === 'summary';
        $samples[] = ['worker' => $member['id'], 'revision' => $member['revision'], 'value' => $pulse];
    }
    $sum = array_sum(array_column($samples, 'value'));
    $n = count($samples);
    insist($n > 0, 'Thiếu mẫu nhịp tim.');
    $avg = $sum / $n;
    $result = answerStatus($rule, ['value' => $avg, 'note' => 'Bình quân nhóm cùng ca'], $collect);
    if (! isset($result['base']) && ! isset($result['choices'])) {
        $detail = match ($result['bandStatus'] ?? null) {
            BandMatchStatus::GAP->value => 'nằm ngoài hoặc giữa các khoảng điểm (GAP)',
            BandMatchStatus::OVERLAP->value => 'thuộc đồng thời nhiều mức điểm ('.implode(', ', $result['matches'] ?? []).' — OVERLAP)',
            default => 'chưa có mức điểm duy nhất',
        };
        insist(false, 'Bình quân '.round($avg, 5).' nhịp/phút '.$detail.'. Cần đối chiếu chuyên môn.');
    }
    unset($result['status']);
    $detail = (string) $avg;
    $result['formula'] = 'Bình quân nhịp tim ca '.$worker['shift']." · $sum / $n = ".$detail;
    $result['samples'] = $samples;
    if ($summary) {
        $result['sourceMode'] = 'summary';
    }

    return $result;
}
function inspectJob(array $job, array $workers, array $measures, array $exposures, array $plan, array $expert = []): array
{
    $issues = [];
    $rules = $job['rules'];
    $targets = [];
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
        $targets[] = ['tab' => 'workers'];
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
            $code = explode(' · ', (string) ($missing[0] ?? ''), 2)[0];
            $targets[] = ['tab' => ($rules[$code]['group'] ?? 'B') === 'C' ? 'group-c' : 'group-b',
                'worker' => $id, 'code' => isset($rules[$code]) ? $code : null];
            $errors[] = $w['code'].' · Chưa hoàn tất phiếu B, C. '.implode(', ', array_slice($missing, 0, 4));
        }
        if (array_sum(array_column($allocations, 'minutes')) !== $w['minutes']) {
            $targets[] = ['tab' => 'time', 'worker' => $id];
            $errors[] = $w['code'].' · Tổng phút tại vị trí khác thời lượng ca.';
        }
        foreach ($allocations as $pos => $e) {
            $byPosition[$pos][$w['shift']][] = $e;
        }
    }
    foreach ($measures as $m) {
        $related = $byPosition[$m['position_id']][$m['shift']] ?? [];
        if (! $related) {
            $targets[] = ['tab' => 'group-a', 'measure' => $m['id']];
            $errors[] = 'Đo A #'.$m['id'].' chưa liên kết đúng vị trí và ca.';
        }
        foreach ($related as $e) {
            $links[$e['worker']][$m['code']][] = [$m, $e];
        }
    }
    foreach ($workers as $w) {
        if (empty($links[$w['id']])) {
            $targets[] = ['tab' => 'group-a', 'worker' => $w['id']];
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
            field($row, 'reason');
            $wid = whole($row['worker'] ?? null);
            $w = $map[$wid] ?? null;
            insist($w, 'Chưa chọn người đại diện trong mẫu.');
            $shift = $w['minutes'];
            if ($r['group'] === 'A') {
                $x = linkedResult($r, $links[$wid][$code] ?? [], $row);
                $duration = $x['duration'];
            } else {
                $x = $code === '12.1' && ($row['pulseMode'] ?? '') === 'shift'
                    ? shiftPulse($r, $workers, $w, true)
                    : $checked[$wid]['answers'][$code];
                insist(($x['status'] ?? '') !== 'sample', 'Phiếu chứa nhịp tim cá nhân. Chọn tính bình quân cùng ca.');
                insist(isset($x['base']) || isset($x['choices']), 'Nguồn đại diện chưa có kết quả hợp lệ.');
                $x['input'] = $w['payload']['answers'][$code];
                if (($w['payload']['sourceMode'] ?? '') === 'summary') {
                    $x['sourceMode'] = 'summary';
                }
                $duration = whole($row['minutes'] ?? null, 0, $shift);
            }
            $adj = adjustment($r, $duration, $shift, $row);
            if (isset($x['choices'])) {
                insist($w['done'] && empty($checked[$wid]['errors']), 'Cần hoàn tất phiếu đại diện trước khi đề xuất.');
                $issue = ExpertReview::issue($r, $x, $w, $adj, $row, $expert);
                $issues[] = $issue;
                $decision = $issue['decision'];
                if (! $decision || in_array($issue['steps']['rule']['status'] ?? '', ['submitted', 'reviewed'], true)) {
                    $targets[] = ['tab' => 'review', 'code' => $code];
                    $errors[] = $code.' · '.$x['value'].' '.$r['unit'].' · Chờ phê duyệt chuyên môn.';

                    continue;
                }
                insist(in_array($decision['score'], $x['choices'], true), 'Quyết định không khớp khoảng điểm.');
                $x['decision'] = $decision;
                $x['base'] = $decision['score'] + $x['bonus'];
                $x['band'] = $r['bands'][$decision['score'] - 1];
                $scope = $decision['scope'] === 'case' ? 'từng hồ sơ' : 'quy tắc chung v'.$decision['version'];
                $x['formula'] .= ' · '.$x['value'].' '.$r['unit'].' · Duyệt nội bộ '.$scope.' · '.$decision['score'].' điểm · '.$decision['by'].' · '.$decision['at'].' · '.$decision['basis'].' · '.$decision['note'];
                unset($x['status']);
            }
            if (! empty($x['excluded'])) {
                $adj['minus'] = 0;
            } else {
                $groups[$r['group']] = true;
            }
            $lines[] = $x + $adj + ['code' => $code, 'factor' => $f, 'group' => $r['group'], 'worker' => $wid, 'workerCode' => $w['code'],
                'revision' => $w['revision'], 'version' => $r['version'], 'selection' => $row, 'score' => $x['base'] - $adj['minus']];
        } catch (DomainException $e) {
            $targets[] = ['tab' => 'score', 'code' => $code];
            $errors[] = $code.' · '.$e->getMessage();
        }
    }
    $counted = count(array_filter($lines, fn ($line) => empty($line['excluded'])));
    if ($counted < 6 || count($groups) !== 3) {
        $targets[] = ['tab' => 'plan'];
        $errors[] = 'Chọn ít nhất 6 yếu tố khác nhau, có đủ A, B và C. Các dòng KPH hoặc không vượt giới hạn bị loại khỏi trung bình.';
    }
    $sum = array_sum(array_column($lines, 'score'));
    $mean = $errors ? null : $sum / $counted;
    $level = $mean === null ? null : grade($mean);

    return compact('required', 'errors', 'targets', 'lines', 'sum', 'counted', 'mean', 'level', 'plan', 'issues');
}

function packOcc($data): string
{
    return json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
}
function unpackOcc($value): array
{
    return $value === null ? [] : json_decode($value, true, 512, JSON_THROW_ON_ERROR);
}
