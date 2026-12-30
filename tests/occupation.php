<?php

namespace App\Domain\Occupation;

require __DIR__.'/../vendor/autoload.php';
use DomainException;
use Exception;

$r = occCatalog();
function expect($b, $m = 'test')
{
    if (! $b) {
        throw new Exception($m);
    }
}
expect(count($r) === 54);
$source = $target = $r;
$source['14.2']['version'] = '2026.1';
$target['14.2']['version'] = '2026.10';
$versionCheck = PlanCopy::preview([['code' => '14.1', 'supplementaryCodes' => ['14.2']]], $source, ['rules' => $target]);
expect($versionCheck[0]['status'] === 'changed', 'Distinct version strings must not match');
$older = $r;
unset($older['14.2'], $older['15.2']);
$older['5']['method'] = 'Phương pháp cũ cùng số phiên bản';
$preview = PlanCopy::preview([
    ['code' => '14.1', 'supplementaryCodes' => ['14.2']], ['code' => '15.2'], ['code' => '5'], ['code' => '4'],
], $r, ['rules' => $older]);
expect(array_column($preview, 'status') === ['missing', 'missing', 'changed', 'ready'], 'Copy with missing or changed rules');
expect($preview[0]['missingCodes'] === ['14.2'] && $preview[1]['missingCodes'] === ['15.2']);
$incomplete = PlanCopy::preview([
    ['code' => '14.1', 'supplementaryCodes' => ['14.2']], ['code' => '4', 'limit' => ['invalid']],
], $older, ['rules' => $r]);
expect($incomplete[0]['missingCodes'] === ['14.2'] && $incomplete[1]['status'] === 'ambiguous', 'Incomplete source rows need review');
$legacy = PlanCopy::preview([['code' => '14.1'], ['code' => '14.2'], ['code' => '4'], ['code' => 'old']], $r, ['rules' => $r]);
expect(array_column($legacy, 'status') === ['ambiguous', 'ambiguous', 'ready', 'missing'], 'Legacy plan must not silently pick a main code');
foreach ($r as $rule) {
    ruleInput($rule);
}
expect(sampleSize(100, 20) === 20);
try {
    sampleSize(1000, 20);
    throw new Exception('e');
} catch (DomainException $e) {
}
foreach ([1.01, 2.22, 3.37, 4.56, 5.32] as $i => $v) {
    $grades = ['I', 'II', 'III', 'IV', 'V', 'VI'];
    expect(grade($v) === $grades[$i] && grade($v + 0.000001) === $grades[$i + 1]);
}
foreach ([['14.1', 250, 300, 2], ['14.2', 100, 150, 5], ['15.2', 100, 55, 5], ['15.2', 100, 54, 6], ['12.2', 70, 81, 2]] as [$code,$value,$end,$score]) {
    expect(scoreAnswer($r[$code], compact('value', 'end'))['base'] === $score, $code);
}
foreach ([['21.2', '', 'empty'], ['21.2', '0', 'zero'], ['14.1', 0, 'invalid'], ['19.2', 3, 'invalid'], ['17.1', 30, 'invalid'], ['6.2', 1, 'invalid'], ['16.2', '0,3', 'ok']] as [$code,$value,$s]) {
    expect(answerStatus($r[$code], ['value' => $value, 'end' => 5])['status'] === $s, $code);
}
foreach ([['5', 119, 1], ['5', 120, 0], ['4', 239, 1], ['4', 240, 0]] as [$c,$t,$v]) {
    expect(adjustment($r[$c], $t, 480, [])['minus'] === $v);
}
expect(adjustment($r[5], 119, 480, ['limit' => 200, 'reference' => 'Q'])['minus'] === 0);
expect(scoreAnswer($r['1.1.1a'], ['value' => 32, 'humidity' => 91, 'wind' => 0])['base'] === 4);
$times = ['2026-01-01T08:00', '2026-01-01T10:00', '2026-01-01T12:00'];
$catalog = ['rows' => EnvironmentDefaults::rows()];
foreach ($r as $rule) {
    if ($rule['group'] === 'A') {
        expect(in_array($rule['code'], array_column($catalog['rows'], 'code'), true), 'Missing standard '.$rule['code']);
    }
}
foreach ([['5', 'noise-0', '', 85], ['5', 'noise-1', '', 88], ['3', 'naoh', '', 0.5], ['4', 'dust-3-1', '', 3],
    ['6.2', 'vertical-2', '', 2.5], ['7.1', 'high', 2, 307], ['7.2', 'mid', '0,5', 3.2], ['8.1', 'hours', 480, 5]] as [$code, $standardId, $standardParameter, $limit]) {
    $result = EnvironmentStandards::apply($catalog, compact('times', 'standardId', 'standardParameter'), $r[$code]);
    expect($result['standardLimit'] == $limit, 'Environmental limit '.$code);
}
$scheduled = EnvironmentStandards::apply($catalog, ['times' => ['2027-04-09T07:00', '2027-04-09T09:00', '2027-04-09T11:00'], 'standardId' => 'naoh'], $r[3]);
expect($scheduled['standardLimit'] == 2 && str_contains($scheduled['standardRef'], '31:2026'));
foreach ([['7.1', 'high', 0.5], ['8.1', 'hours', 0], ['4', 'noise-0', '']] as [$code, $standardId, $standardParameter]) {
    try {
        EnvironmentStandards::apply($catalog, compact('times', 'standardId', 'standardParameter'), $r[$code]);
        throw new Exception('Invalid condition accepted');
    } catch (DomainException $e) {
    }
}
$rawInput = compact('times') + ['pick' => 2, 'basis' => 'QA', 'readingMode' => 'raw', 'standardRef' => 'QA'];
foreach ([['5', '99,3', 85, 14.3, 5], ['5', 100, 85, 15, 5], ['5', 100.01, 85, 15.01, 6],
    ['4', '0,454', 0.227, 2, 3], ['3', 0.75, 0.5, 1.5, 3], ['6.1', 3.4, 2, 1.4, 4]] as [$code, $reading, $limit, $value, $base]) {
    $payload = $rawInput + ['values' => [0, $reading, 1], 'standardLimit' => $limit, 'readingUnit' => in_array($code, ['3', '4']) ? 'mg/m³' : ''];
    $result = linkedResult($r[$code], [[['id' => 1, 'position_id' => 1, 'payload' => $payload], ['minutes' => 480]]], []);
    expect(abs($result['value'] - $value) < 1e-9 && $result['base'] === $base && $result['duration'] === 480, $code);
}
$noise = $rawInput + ['values' => [96, '99,3', 98], 'standardLimit' => 85];
foreach ([['standardLimit' => 0], ['standardRef' => ''], ['readingMode' => 'wrong'], ['readingMode' => 'converted'], ['standardLimit' => 100]] as $invalid) {
    try {
        measureResult($r[5], $invalid + $noise);
        throw new Exception('Invalid conversion accepted');
    } catch (DomainException $e) {
    }
}
expect(measureResult($r[5], compact('times') + ['pick' => 1, 'basis' => 'QA', 'values' => ['14,3', 12, 11]])['base'] === 5);
$links = [];
foreach ([1, 3] as $i) {
    $links[] = [['position_id' => $i, 'id' => $i, 'payload' => compact('times') + ['pick' => 1, 'values' => [$i, $i, $i], 'basis' => 'QA']], ['minutes' => $i * 100]];
}
$rule = $r[4];
try {
    linkedResult($rule, $links, []);
    throw new Exception('weight');
} catch (DomainException $e) {
}
$rule['weight'] = 'phương pháp thử';
expect(linkedResult($rule, $links, [])['value'] === 2.5);
echo "54 rules · sampling, adjustments, weighted inputs, intervals, grades OK\n";

// Một phép đo có căn cứ cho mỗi chỉ tiêu định lượng, kể cả các khoảng giảm dần.
$values = [
    '1.1.1a' => [27, 2], '1.1.1b' => [18, 2], '1.1.1c' => [8, 4], '1.3' => [20, 4], '2.1' => [1.8, 4], '2.2' => [1000, 3],
    3 => [1.5, 3], 4 => [2, 3], 5 => [10, 4], '6.1' => [1.4, 4], '6.2' => [2, 4], '7.1' => [20, 5], '7.2' => [21, 6], '8.1' => [5, 3], '8.2' => [11, 5],
    11 => [1270, 2], '12.1' => [91, 5], '12.2' => [60, 2, 80], '12.3' => [60, 3, 110], 13 => [100, 2, 70],
    '14.1' => [250, 2, 300], '14.2' => [1.2, 1, 1.32], '14.3' => [70, 4], '14.4' => [50, 3], '15.2' => [100, 3, 75],
    '16.1' => [150, 4], '16.2' => [0.5, 3], '16.3.1' => [4, 5], '16.3.2' => [5, 4],
    '17.1' => [26, 4], '17.2' => [25, 2], '17.3' => [100, 5, 150], '17.5' => [20, 4], 18 => [301, 5],
    '19.1' => [30, 2], '19.2' => [4, 4], '20.1' => [2000, 2], '20.2' => [1000, 4], '21.2' => [0, 1], '21.6' => [25, 5], '22.2' => [12, 4],
];
foreach ($r as $code => $rule) {
    $extra = ['humidity' => 75, 'wind' => 1, 'scope' => 'Tin học', 'note' => 'QA'];
    if ($rule['type'] === 'choice') {
        foreach ($rule['bands'] as $i => $b) {
            $answer = answerStatus($rule, ['value' => $i + 1] + $extra);
            expect($b === '' ? $answer['status'] === 'invalid' : $answer['base'] === $i + 1, (string) $code);
        }
    } else {
        $row = $values[$code];
        expect(scoreAnswer($rule, ['value' => $row[0], 'end' => $row[2] ?? null] + $extra)['base'] === $row[1], (string) $code);
    }
}
expect(answerStatus($r[18], ['value' => 30])['status'] === 'invalid');
echo 'All catalog codes and selectable levels checked'.PHP_EOL;
