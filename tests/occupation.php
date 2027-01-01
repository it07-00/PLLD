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
foreach ($r as $code => $rule) {
    $short = in_array((string) $code, ['2.1', '2.2', '3', '5', '6.1', '6.2', '7.1', '7.2', '8.1', '8.2', '9', '10.1'], true);
    foreach ([[], ['limit' => 120, 'reference' => 'QA']] as $settings) {
        $boundary = $settings ? 60 : ($short ? 120 : 240);
        foreach ([-1 => 1, 0 => 0, 1 => 0] as $offset => $deduction) {
            $adjusted = adjustment($rule, $boundary + $offset, 480, $settings);
            expect($adjusted['minus'] === $deduction, "Exposure $code at $boundary + $offset");
        }
    }
}
expect(scoreAnswer($r['1.1.1a'], ['value' => 32, 'humidity' => 91, 'wind' => 0])['base'] === 4);
$times = ['2026-01-01T08:00', '2026-01-01T10:00', '2026-01-01T12:00'];
$cold = $r['1.1.1b'];
$cold['bands'][4] = '<0-10';
expect(answerStatus($cold, ['value' => -11, 'humidity' => 50, 'wind' => 1])['base'] === 6);
expect(answerStatus($cold, ['value' => -5, 'humidity' => 50, 'wind' => 1])['status'] === 'invalid');
foreach (['1.1.1c', '1.3', '6.1', '6.2', '12.1', '16.1'] as $code) {
    $input = ['value' => '0,0', 'humidity' => 80, 'wind' => 1, 'note' => 'QA'];
    expect(answerStatus($r[$code], $input)['status'] === 'invalid', "Zero not applicable: $code");
    if ($r[$code]['group'] === 'A') {
        try {
            measureResult($r[$code], $input + compact('times') + ['values' => [1, 0, 1], 'pick' => 2, 'basis' => 'QA']);
            throw new Exception("Accepted zero excess: $code");
        } catch (DomainException $e) {
        }
    }
}
expect(answerStatus($r['16.1'], ['value' => 30])['status'] === 'invalid');
expect(scoreAnswer($r['16.1'], ['value' => 30, 'note' => 'Yêu cầu công nghệ'])['base'] === 1);
expect(scoreAnswer($r['21.2'], ['value' => 0])['base'] === 1);
expect(scoreAnswer($r['1.3'], ['value' => 10])['base'] === 3);
expect(scoreAnswer($r['14.1'], ['value' => 100, 'end' => 110.000000000001])['base'] === 2);
$catalog = ['rows' => EnvironmentDefaults::rows()];
$profiles = [];
expect(count(ChemicalLimits::UNTIL_TT_09_2025) === 70 && count(ChemicalLimits::UNTIL_TT_38_2026) === 80);
$retired = array_merge(ChemicalLimits::UNTIL_TT_09_2025, ChemicalLimits::UNTIL_TT_38_2026);
expect(count(array_unique($retired)) === 150 && ! array_diff($retired, array_keys(ChemicalLimits::QD_3733)));
foreach ($catalog['rows'] as $entry) {
    if ($entry['code'] === '3') {
        $key = $entry['from'].'/'.$entry['id'];
        expect(! isset($profiles[$key]), 'Duplicate chemical period '.$key);
        $profiles[$key] = $entry;
    }
}
foreach ([
    [ChemicalLimits::QCVN_03, 50, '2025-04-01', 'chem'], [ChemicalLimits::QCVN_01, 70, '2025-10-01', 'q01'],
    [ChemicalLimits::QCVN_31, 80, '2027-04-09', 'q31'], [ChemicalLimits::QD_3733, 306, '2025-04-01', 'qd'],
] as [$table, $count, $from, $prefix]) {
    expect(count($table) === $count, 'Incomplete chemical table '.$prefix);
    foreach ($table as $i => [$name, $twa, $stel, $cas]) {
        expect($name !== '' && ($twa !== null || $stel !== null));
        foreach (['TWA' => $twa, 'STEL' => $stel] as $period => $limit) {
            $id = "$prefix-$i-$period";
            if (in_array("$prefix-$i", ['qd-188', 'q31-27'], true)) {
                $id = $period === 'TWA' ? 'naoh' : 'naoh-short';
            }
            $profile = $profiles[$from.'/'.$id] ?? null;
            expect($limit === null ? $profile === null : $limit > 0 && $profile['limit'] == $limit && $profile['period'] === $period, $id);
        }
    }
}
$chemical = static function ($id, $date, $options = []) use ($catalog, $r) {
    return EnvironmentStandards::apply($catalog, $options + ['standardId' => $id,
        'times' => [$date.'T08:00', $date.'T10:00', $date.'T12:00']], $r[3]);
};
expect($chemical('qd-1-STEL', '2025-09-30')['standardLimit'] === 0.5);
expect($chemical('q01-1-STEL', '2025-10-01')['standardLimit'] === 0.8);
expect($chemical('naoh-short', '2027-04-08')['standardLimit'] == 1);
expect($chemical('q31-37-STEL', '2027-04-09')['standardLimit'] === 0.4);
expect($chemical('chem-1-TWA', '2026-01-01', ['twaBasis' => 'week', 'standardParameter' => 48])['standardLimit'] == 156.25);
$ppm = $chemical('chem-1-TWA', '2026-01-01', ['twaBasis' => 'day', 'standardParameter' => 10, 'ppmWeight' => '58,08', 'standardLimit' => 999]);
expect(abs($ppm['standardLimit'] - 140 * 24.45 / 58.08) < 1e-10 && $ppm['readingUnit'] === 'ppm');
$dust = EnvironmentStandards::apply($catalog, compact('times') + ['standardId' => 'chrysotile'], $r[4]);
expect($dust['standardLimit'] === 0.1 && $dust['readingUnit'] === 'sợi/mL');
foreach ([
    ['qd-1-STEL', '2025-10-01', []], ['q01-1-TWA', '2025-09-30', []], ['qd-4-TWA', '2026-05-01', []],
    ['naoh-short', '2027-04-09', []], ['q31-37-TWA', '2027-04-09', []], ['qd-57-TWA', '2026-03-01', []],
    ['chem-1-TWA', '2026-05-01', ['twaBasis' => 'day', 'standardParameter' => 8]],
    ['chem-1-TWA', '2026-05-01', ['twaBasis' => 'week', 'standardParameter' => 168]],
    ['chem-1-STEL', '2026-05-01', ['twaBasis' => 'day', 'standardParameter' => 10]],
    ['chem-1-TWA', '2026-05-01', ['ppmWeight' => '0']],
    ['q01-35-TWA', '2026-05-01', ['ppmWeight' => '113.16']],
    ['q31-16-TWA', '2027-05-01', ['ppmWeight' => '62.07']],
    ['naoh', '2027-04-08', ['times' => ['2027-04-08T22:00', '2027-04-08T23:00', '2027-04-09T01:00']]],
] as [$id, $date, $options]) {
    try {
        $chemical($id, $date, $options);
        throw new Exception('Unsafe chemical condition accepted '.$id);
    } catch (DomainException $e) {
    }
}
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
foreach ([['7.1', 'high', 0.5], ['8.1', 'hours', 0], ['4', 'noise-0', ''], ['4', 'amphibole', '']] as [$code, $standardId, $standardParameter]) {
    try {
        EnvironmentStandards::apply($catalog, compact('times', 'standardId', 'standardParameter'), $r[$code]);
        throw new Exception('Invalid condition accepted');
    } catch (DomainException $e) {
    }
}
$rawInput = compact('times') + ['pick' => 2, 'basis' => 'QA', 'readingMode' => 'raw', 'standardRef' => 'QA'];
foreach ([['5', '99,3', 85, 14.3, 5], ['5', 100, 85, 15, 5], ['5', 100.01, 85, 15.01, 6],
    ['4', '0,454', 0.227, 1, 3], ['3', 0.75, 0.5, 0.5, 2], ['6.1', 3.4, 2, 1.4, 4]] as [$code, $reading, $limit, $value, $base]) {
    $payload = $rawInput + ['values' => [0, $reading, 1], 'standardLimit' => $limit, 'readingUnit' => in_array($code, ['3', '4']) ? 'mg/m³' : ''];
    $result = linkedResult($r[$code], [[['id' => 1, 'position_id' => 1, 'payload' => $payload], ['minutes' => 480]]], []);
    expect(abs($result['value'] - $value) < 1e-9 && $result['base'] === $base && $result['duration'] === 480, $code);
}
$noise = $rawInput + ['values' => [96, '99,3', 98], 'standardLimit' => 85];
expect(measureResult($r[5], ['standardLimit' => 100] + $noise)['excluded']);
expect(measureResult($r[5], ['pick' => 'avg', 'values' => [99.3, 99.3, 99.3]] + $noise)['base'] === 5);
expect(measureResult($r[5], ['pick' => 'avg', 'values' => [80, 80, 90]] + $noise)['base'] === 3);
$gas = ['values' => ['KPH', 'KPH', 'KPH'], 'standardLimit' => 0.5, 'readingUnit' => 'mg/m³'] + $rawInput;
expect(measureResult($r[3], $gas)['excluded']);
try {
    measureResult($r[3], ['pick' => 'avg'] + $gas);
    throw new Exception('KPH was averaged');
} catch (DomainException $e) {
}
foreach ([['standardLimit' => 0], ['standardRef' => ''], ['readingMode' => 'wrong'], ['readingMode' => 'converted']] as $invalid) {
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
expect(linkedResult($rule, $links, [])['value'] === 1.5);
foreach ([3, 4] as $code) {
    foreach ([0, 0.454, 8, 8.001, 12, 16] as $v) {
        $actual = measureResult($r[$code], $rawInput + ['values' => [0, $v, 0], 'standardLimit' => 8, 'readingUnit' => 'mg/m³']);
        $converted = measureResult($r[$code], compact('times') + ['pick' => 2, 'basis' => 'QA', 'values' => [0, $v / 8, 0]]);
        expect($actual['base'] === ($v <= 8 ? 0 : ($v < 16 ? 2 : 3)) && $actual['base'] === $converted['base']);
        expect(($actual['excluded'] ?? false) === ($v <= 8));
    }
}

// Kim Thành, first report table. Replay the seven starred factors plus measured dust.
$answers = [];
foreach ($r as $code => $entry) {
    $answers[$code] = ['status' => 'na', 'note' => 'QA'];
}
foreach (['12.1' => 93.5, '15.1' => 2, '21.4' => 2, '22.2' => 8, '23.1' => 2] as $code => $value) {
    $answers[$code] = compact('value') + ['note' => 'QA', 'observations' => 'Biên bản'];
}
$worker = ['id' => 1, 'code' => 'KT', 'minutes' => 480, 'shift' => 'A', 'revision' => 1, 'done' => true, 'payload' => compact('times', 'answers')];
$measures = [];
foreach (['1.1.1a' => 29.5, '5' => 99.3, '4' => 0.454] as $c => $value) {
    $code = (string) $c;
    $payload = compact('times') + ['basis' => 'QA', 'values' => array_fill(0, 3, $value), 'pick' => 1, 'humidity' => 75, 'wind' => 1];
    if ($code !== '1.1.1a') {
        $payload = EnvironmentStandards::apply($catalog, $payload + ['standardId' => $code === '4' ? 'dust-4-0' : 'noise-0'], $r[$code]);
    }
    $measures[] = compact('code', 'payload') + ['id' => count($measures) + 1, 'position_id' => 1, 'shift' => 'A'];
}
$plan = array_map(fn ($code) => compact('code') + ['worker' => 1, 'reason' => 'QA', 'minutes' => 480], ['1.1.1a', '5', '12.1', '15.1', '21.4', '22.2', '23.1', '4']);
$kt = inspectJob(['rules' => $r, 'population' => 1, 'margin' => 0], [$worker], $measures, [['position_id' => 1, 'worker' => 1, 'minutes' => 480]], $plan);
expect(! $kt['errors'], implode(', ', $kt['errors']));
expect(array_column($kt['lines'], 'score') === [3, 5, 5, 2, 2, 2, 2, 0]);
expect($kt['lines'][7]['excluded'] && $kt['sum'] === 21 && $kt['counted'] === 7 && $kt['mean'] == 3 && $kt['level'] === 'III');
expect(! $kt['issues']);
$pendingWorker = $worker;
$pendingWorker['payload']['answers']['12.1']['value'] = '85,5';
$pendingWorker['payload']['answers']['19.2'] = ['value' => 3, 'observations' => 'QA'];
$pendingMeasures = $measures;
$pendingMeasures[] = ['code' => '6.2', 'id' => 4, 'position_id' => 1, 'shift' => 'A',
    'payload' => compact('times') + ['basis' => 'QA', 'values' => ['1,0', '1,2', '1,4'], 'pick' => 1]];
$pendingPlan = [...$plan, ['code' => '6.2', 'worker' => 1, 'reason' => 'QA'],
    ['code' => '19.2', 'worker' => 1, 'reason' => 'QA', 'minutes' => 480]];
$inspect = fn ($history) => inspectJob(['rules' => $r, 'population' => 1, 'margin' => 0], [$pendingWorker], $pendingMeasures,
    [['position_id' => 1, 'worker' => 1, 'minutes' => 480]], $pendingPlan, compact('history'));
$blocked = $inspect([]);
expect(count($blocked['issues']) === 3 && $blocked['counted'] === 6 && $blocked['level'] === null && $blocked['mean'] === null);
$history = [];
foreach ($blocked['issues'] as $issue) {
    expect($issue['decision'] === null);
    $history[] = ['key' => $issue['key'], 'status' => 'approved', 'scope' => 'case', 'score' => $issue['choices'][1],
        'by' => 'QA', 'at' => '2026-12-31', 'basis' => 'QA', 'note' => 'QA'];
}
$resolved = $inspect($history);
expect(! $resolved['errors'] && $resolved['counted'] === 9 && $resolved['level'] !== null);
expect($resolved['lines'][2]['input']['value'] === '85,5' && $resolved['lines'][2]['base'] === 4);
expect($resolved['lines'][8]['input'][0]['measure']['payload']['values'][0] === '1,0' && $resolved['lines'][8]['base'] === 4);
expect($resolved['lines'][9]['bandStatus'] === 'OVERLAP');
expect(answerStatus($r['6.1'], ['value' => 2.81], true)['status'] === 'invalid');
$shortPlan = $plan;
$shortPlan[3]['minutes'] = 239;
$zeroWorker = $worker;
$zeroWorker['payload']['answers']['15.1']['value'] = 1;
$zero = inspectJob(['rules' => $r, 'population' => 1, 'margin' => 0], [$zeroWorker], $measures, [['position_id' => 1, 'worker' => 1, 'minutes' => 480]], $shortPlan);
expect($zero['lines'][3]['score'] === 0 && $zero['sum'] === 19 && $zero['counted'] === 7 && $zero['level'] === 'III');
echo "Kim Thanh: dust 0, 21/7 = 3.00, III\n";
$worker['payload']['answers']['12.1']['individual'] = true;
$second = ['id' => 2, 'payload' => ['answers' => ['12.1' => ['value' => 89, 'individual' => true]]]] + $worker;
expect(answerStatus($r['12.1'], ['value' => 85.5, 'individual' => true, 'note' => 'QA'])['status'] === 'sample');
$pulse = shiftPulse($r['12.1'], [$worker, $second, ['shift' => 'B'] + $worker], $worker);
expect($pulse['value'] === 91.25 && $pulse['base'] === 5 && count($pulse['samples']) === 2);
foreach ([[73.4, 1], [73.5, 1], [73.999, 1], [74, 2], [100, 5], [100.001, 6], [100.4, 6], [100.5, 6]] as [$bpm, $expected]) {
    $scored = scoreAnswer($r['12.1'], ['value' => $bpm, 'note' => 'QA']);
    expect($scored['value'] === (float) $bpm && $scored['base'] === $expected, "12.1: $bpm");
    expect(! str_contains($scored['formula'], 'làm tròn'));
}
expect(! str_contains($pulse['formula'], 'làm tròn'));
foreach ([[80.4, 2], [80.5, 2], [85.4, 3], [85.5, 3], [90.4, 4], [90.5, 4]] as [$bpm, $lower]) {
    $pending = answerStatus($r['12.1'], ['value' => $bpm, 'note' => 'QA'], true);
    expect($pending['status'] === 'expert' && $pending['value'] === $bpm && ! isset($pending['base']), 'No rounding before review');
    expect($pending['choices'] === [$lower, $lower + 1]);
}
$pending = shiftPulse($r['12.1'], [
    ['id' => 1, 'payload' => ['answers' => ['12.1' => ['value' => 85, 'individual' => true]]]] + $worker,
    ['id' => 2, 'payload' => ['answers' => ['12.1' => ['value' => 86, 'individual' => true]]]] + $worker,
], $worker, true);
expect($pending['value'] === 85.5 && ! isset($pending['base']) && count($pending['samples']) === 2);
expect(answerStatus($r['17.1'], ['value' => 30], true)['choices'] === [4, 5]);
expect(answerStatus($r['6.2'], ['value' => 1], true)['choices'] === [3, 4]);
expect(answerStatus($r[18], ['value' => 30], true)['status'] === 'invalid');
expect(answerStatus($cold, ['value' => -5, 'humidity' => 50, 'wind' => 1], true)['status'] === 'invalid');
expect(scoreAnswer($r['15.2'], ['value' => 4, 'end' => 2, 'shapeCount' => 6])['base'] === 6);
expect(scoreAnswer($r['15.2'], ['value' => 3, 'end' => 4])['value'] === 0);
expect(answerStatus($r['15.2'], ['value' => 3.5, 'end' => 2])['status'] === 'invalid');
expect(answerStatus($r['15.2'], ['value' => 7, 'end' => 2, 'shapeCount' => 6])['status'] === 'invalid');
expect(answerStatus($r['19.2'], ['value' => 2.5])['status'] === 'invalid');
expect(answerStatus($r['14.3'], ['value' => 50, 'affected' => 1, 'sample' => 3, 'note' => 'QA'])['status'] === 'invalid');
expect(scoreAnswer($r['16.1'], ['value' => 50, 'requiredLux' => 300, 'measuredLux' => 250, 'note' => 'QA'])['base'] === 2);
expect(scoreAnswer($r['20.1'], ['value' => 2000, 'events' => 500, 'elapsed' => 15])['base'] === 2);
expect(scoreAnswer($r['19.1'], ['value' => 30, 'events' => 10, 'elapsed' => 300])['base'] === 2);
// Thermtrol, first sheet. Noise and CO2 are unselected.
foreach (['12.1' => 74.5, '15.2' => 3, '16.3.1' => 8, '22.2' => 8, '23.1' => 3] as $code => $value) {
    $answers[$code] = compact('value') + ['end' => 2, 'observations' => 'QA', 'note' => 'QA'];
}
$worker['payload']['answers'] = $answers;
$measures[0]['payload']['values'] = [25.6, 25.7, 25.8];
$measures[0]['payload']['pick'] = 'avg';
$measures[1]['payload']['values'] = [54.7, 54.7, 54.7];
$plan = array_map(fn ($code) => compact('code') + ['worker' => 1, 'reason' => 'QA', 'minutes' => 480], ['1.1.1a', '12.1', '15.2', '16.3.1', '22.2', '23.1']);
$tt = inspectJob(['rules' => $r, 'population' => 1, 'margin' => 0], [$worker], $measures, [['position_id' => 1, 'worker' => 1, 'minutes' => 480]], $plan);
expect(! $tt['errors'], implode(', ', $tt['errors']));
expect(array_column($tt['lines'], 'score') === [2, 2, 4, 6, 2, 3]);
expect($tt['sum'] === 19 && $tt['counted'] === 6 && round($tt['mean'], 2) === 3.17 && $tt['level'] === 'III');
echo "Thermtrol: 19/6 = 3.17, III\n";
$answers['21.4'] = ['value' => 2, 'angle' => 30, 'observedMinutes' => 120, 'observations' => 'QA'];
$answers['21.6'] = ['value' => 5, 'observedMinutes' => 120, 'observations' => 'QA'];
$answers['16.3.1']['value'] = 9;
$checked = inspectSurvey($r, compact('times', 'answers'), 480);
expect(str_contains($checked['answers']['21.4']['formula'], '25%'));
expect($checked['answers']['21.6']['status'] === 'invalid');
foreach ([
    ['21.6', 5, null, null, 'invalid'], ['21.6', 5, null, 120, 'invalid'],
    ['21.6', 5, null, '120,001', 'ok'], ['21.6', 5, null, 481, 'invalid'],
    ['21.4', 6, 1, 1, 'invalid'], ['21.4', 6, 90, 240, 'invalid'],
    ['21.4', 6, 90, 241, 'ok'], ['21.4', 5, 90, 241, 'invalid'],
    ['21.4', 1, 0, 0, 'ok'], ['21.4', 1, 30, 120, 'invalid'],
    ['21.4', 2, 30, 240, 'invalid'], ['21.4', 3, 30, 240, 'ok'],
    ['21.4', 4, 90, 120, 'ok'], ['21.4', 4, 90, 121, 'invalid'],
    ['21.4', 4, 30, 120, 'invalid'], ['21.4', 5, 30, 241, 'invalid'],
    ['21.4', 2, 30.1, 119, 'ok'], ['21.4', 3, 60, 120, 'ok'],
    ['21.4', 4, 60, 121, 'ok'], ['21.4', 5, 60, 241, 'ok'],
    ['21.4', 5, 61, 121, 'invalid'], ['21.4', 5, 90, 240, 'ok'],
    ['17.2', 50, null, 240.000001, 'invalid'],
] as [$code, $value, $angle, $observedMinutes, $expected]) {
    $answer = compact('value', 'angle', 'observedMinutes') + ['observations' => 'QA'];
    $result = inspectSurvey([$code => $r[$code]], ['times' => $times, 'answers' => [$code => $answer]], 480);
    expect($result['answers'][$code]['status'] === $expected, "$code: $value, $angle, $observedMinutes");
}
expect($checked['answers']['16.3.1']['status'] === 'invalid');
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

// Three-state band matching: VALID, GAP, OVERLAP.
$validMatch = matchBands($r['12.1'], 85);
expect($validMatch['status'] === BandMatchStatus::VALID->value && $validMatch['matches'] === [3] && $validMatch['base'] === 3);
$gapBetween = matchBands($r['6.2'], 1);
expect($gapBetween['status'] === BandMatchStatus::GAP->value && $gapBetween['matches'] === [] && $gapBetween['base'] === null);
$gapOutside = matchBands($r['1.1.1a'], 19);
expect($gapOutside['status'] === BandMatchStatus::GAP->value && $gapOutside['matches'] === [] && $gapOutside['base'] === null);
$overlap171 = matchBands($r['17.1'], 30);
expect($overlap171['status'] === BandMatchStatus::OVERLAP->value && $overlap171['matches'] === [4, 5] && $overlap171['base'] === null);
$overlap192 = matchBands($r['19.2'], 3);
expect($overlap192['status'] === BandMatchStatus::OVERLAP->value && $overlap192['matches'] === [4, 5] && $overlap192['base'] === null);

$validAnswer = answerStatus($r['16.2'], ['value' => '0,3']);
expect($validAnswer['status'] === 'ok' && $validAnswer['bandStatus'] === 'VALID' && $validAnswer['matches'] === [4]);
$gapAnswer = answerStatus($r['6.2'], ['value' => 1]);
expect($gapAnswer['status'] === 'invalid' && $gapAnswer['bandStatus'] === 'GAP' && $gapAnswer['matches'] === []);
$overlapAnswer = answerStatus($r['17.1'], ['value' => 30]);
expect($overlapAnswer['status'] === 'invalid' && $overlapAnswer['bandStatus'] === 'OVERLAP' && $overlapAnswer['matches'] === [4, 5]);

try {
    scoreAnswer($r['6.2'], ['value' => 1]);
    throw new Exception('Expected GAP exception');
} catch (BandMatchException $e) {
    expect($e->bandStatus === BandMatchStatus::GAP && $e->matches === []);
}
try {
    scoreAnswer($r['17.1'], ['value' => 30]);
    throw new Exception('Expected OVERLAP exception');
} catch (BandMatchException $e) {
    expect($e->bandStatus === BandMatchStatus::OVERLAP && $e->matches === [4, 5]);
}

$pulseGapRule = ['bands' => ['< 74', '74 - 80', '82 - 85', '86 - 90', '91 - 100', '> 100']] + $r['12.1'];
try {
    shiftPulse($pulseGapRule, [['id' => 1, 'payload' => ['answers' => ['12.1' => ['value' => 81, 'individual' => true]]]] + $worker], $worker);
    throw new Exception('Expected shiftPulse GAP exception');
} catch (DomainException $e) {
    expect(str_contains($e->getMessage(), 'GAP'));
}
$pulseOverlapRule = ['bands' => ['< 74', '74 - 80', '80 - 85', '86 - 90', '91 - 100', '> 100']] + $r['12.1'];
try {
    shiftPulse($pulseOverlapRule, [['id' => 1, 'payload' => ['answers' => ['12.1' => ['value' => 80, 'individual' => true]]]] + $worker], $worker);
    throw new Exception('Expected shiftPulse OVERLAP exception');
} catch (DomainException $e) {
    expect(str_contains($e->getMessage(), 'OVERLAP') && str_contains($e->getMessage(), '2, 3'));
}

// Data provenance: summary mode accepts 1 summary value without fabricated times/humidity/wind, while field mode remains strict.
$summaryTemp = measureResult($r['1.1.1a'], [
    'sourceMode' => 'summary',
    'surveyDates' => '13/11/2026',
    'times' => [],
    'values' => [25.7],
    'pick' => 'summary',
    'readingMode' => 'converted',
    'basis' => 'Báo cáo tham chiếu',
]);
expect($summaryTemp['base'] === 2 && ($summaryTemp['sourceMode'] ?? null) === 'summary' && str_contains($summaryTemp['formula'], 'Nguồn tổng hợp'));

try {
    measureResult($r['1.1.1a'], [
        'times' => [],
        'values' => [25.7],
        'pick' => '1',
        'readingMode' => 'converted',
        'basis' => 'Field mode without 3 readings',
    ]);
    throw new Exception('Field mode must reject missing 3 times/readings');
} catch (DomainException $e) {
    expect(str_contains($e->getMessage(), 'Cần ba thời điểm'));
}

try {
    measureResult($r['1.1.1a'], [
        'times' => $times,
        'values' => [25.7, 25.8, 25.9],
        'pick' => 'avg',
        'readingMode' => 'converted',
        'basis' => 'Field mode without humidity/wind',
    ]);
    throw new Exception('Field mode 1.1.1a must still require humidity and wind');
} catch (DomainException $e) {
    expect(str_contains($e->getMessage(), 'Cần nhập số hợp lệ'));
}

echo 'All catalog codes and selectable levels checked'.PHP_EOL;

require __DIR__.'/occupation_boundaries.php';
