<?php

declare(strict_types=1);

namespace App\Domain\Occupation;

final class ProjectQuality
{
    public static function check(array $job, array $content, array $expert): array
    {
        $result = $job['result'];
        if ($job['state'] !== 'approved') {
            return inspectJob($job, $content['workers'], $content['measures'], $content['exposures'], $result['plan'] ?? [], $expert);
        }

        // Only check the saved arithmetic. Never rescore a locked job using current rules.
        $result += ['lines' => [], 'plan' => [], 'targets' => [], 'mean' => null, 'level' => null, 'issues' => [],
            'errors' => ['Thiếu bản tính đã duyệt. Cần đối chiếu hồ sơ gốc.']];
        $included = array_filter($result['lines'], static fn ($line) => empty($line['excluded']));
        $n = count($included);
        $sum = array_sum(array_column($included, 'score'));
        if ($n < 6 || count(array_column($included, 'score')) !== $n || ($result['counted'] ?? $n) !== $n
            || ($result['sum'] ?? null) !== $sum || ! is_numeric($result['mean'])
            || abs($result['mean'] - $sum / $n) > 0.005 || ! in_array($result['level'], ['I', 'II', 'III', 'IV', 'V', 'VI'], true)) {
            $result['errors'][] = 'Bản tính đã duyệt thiếu dữ liệu hoặc không khớp tổng điểm. Cần đối chiếu hồ sơ gốc.';
        }

        return $result;
    }

    /**
     * Evaluate pre-export readiness, occupation grouping, reconciliation rows,
     * and the project-wide expert score-adjustment audit log.
     *
     * @return array<string, mixed>
     */
    public static function evaluate(OccRepository $db, int $pid, array $project, ?callable $visit = null): array
    {
        $globalRules = $db->setting('occ_expert:rules') ?? [];

        $counts = [
            'total' => 0,
            'blocked' => 0,
            'referenceMismatch' => 0,
            'evidenceWarnings' => 0,
            'legacy' => 0,
            'approved' => 0,
            'confirmed' => 0,
            'calculated' => 0,
            'draft' => 0,
            'withErrors' => 0,
            'pendingExpertGap' => 0,
            'duplicateFactor' => 0,
            'summaryProvenanceJobs' => 0,
            'singleWorkerJobs' => 0,
        ];

        $blockers = [];
        $warnings = [];
        $reconciliation = [];
        $expertAuditLog = [];
        $groupMap = [];

        foreach ($db->reviewJobs($pid) as [$row, $content, $expertState, $reference, $identity]) {
            $counts['total']++;
            $jid = (int) $row['id'];
            $state = (string) $row['state'];
            if (isset($counts[$state])) {
                $counts[$state]++;
            }

            $rules = $row['rules'];
            $check = self::check($row, $content, $expertState);
            $findings = $state === 'approved' ? ($check['findings'] ?? []) : EvidenceReview::findings($rules, $check, $reference);
            if ($findings) {
                $counts['evidenceWarnings']++;
            }
            $differences = ReferenceSheet::differences($reference, $check);
            if ($differences) {
                $counts['referenceMismatch']++;
            }

            $errors = $check['errors'] ?? [];
            $issues = $check['issues'] ?? [];
            $lines = $check['lines'] ?? [];

            $summaryWorkers = [];
            foreach ($content['workers'] as $worker) {
                if (! empty($worker['isSummary']) || ($worker['payload']['sourceMode'] ?? '') === 'summary') {
                    $summaryWorkers[$worker['id']] = true;
                }
            }
            $hasSummaryMeasure = false;
            $missingHumidityWind = false;
            foreach ($content['measures'] as $m) {
                $payload = $m['payload'] ?? [];
                if (($payload['sourceMode'] ?? 'field') === 'summary') {
                    $hasSummaryMeasure = true;
                    if (in_array((string) $m['code'], ['1.1.1a', '1.1.1b', '1.1.1c', '1.1.2'], true)
                        && ! isset($payload['humidity']) && ! isset($payload['wind'])) {
                        $missingHumidityWind = true;
                    }
                }
            }
            $hasSummary = $hasSummaryMeasure || $summaryWorkers !== [];
            if ($hasSummary) {
                $counts['summaryProvenanceJobs']++;
            }

            $population = (int) $row['population'];
            $workerCount = count($content['workers']);
            if ($population === 1) {
                $counts['singleWorkerJobs']++;
            }

            $unresolvedIssues = [];
            foreach ($issues as $issue) {
                if (empty($issue['decision']) || in_array($issue['steps']['rule']['status'] ?? '', ['submitted', 'reviewed'], true)) {
                    $unresolvedIssues[] = [
                        'code' => (string) $issue['code'],
                        'value' => $issue['value'],
                        'unit' => (string) ($issue['unit'] ?? ''),
                        'bandStatus' => (string) ($issue['bandStatus'] ?? ''),
                        'choices' => $issue['choices'] ?? [],
                    ];
                }
            }

            $hasDuplicateFactor = false;
            foreach ($errors as $err) {
                if (str_contains((string) $err, 'Đã có chỉ tiêu chính của yếu tố')) {
                    $hasDuplicateFactor = true;
                }
            }

            if ($unresolvedIssues !== []) {
                $counts['pendingExpertGap']++;
            }
            if ($hasDuplicateFactor) {
                $counts['duplicateFactor']++;
            }
            if ($errors !== []) {
                $counts['withErrors']++;
            }

            $jobBlockers = [];
            if ($state !== 'approved') {
                $jobBlockers[] = 'Chưa phê duyệt (trạng thái: '.$state.').';
            }
            if ($unresolvedIssues !== []) {
                foreach ($unresolvedIssues as $ui) {
                    $jobBlockers[] = sprintf(
                        'Chỉ tiêu %s (%s %s) rơi vào %s, chờ phê duyệt chuyên môn (%s điểm).',
                        $ui['code'],
                        (string) $ui['value'],
                        $ui['unit'],
                        $ui['bandStatus'],
                        implode(' hoặc ', array_map('strval', $ui['choices']))
                    );
                }
            }
            if ($hasDuplicateFactor) {
                $jobBlockers[] = 'Chọn nhiều chỉ tiêu chính trong cùng một yếu tố.';
            }
            foreach ($errors as $err) {
                $msg = (string) $err;
                if (! str_contains($msg, 'Chờ phê duyệt chuyên môn') && ! str_contains($msg, 'Đã có chỉ tiêu chính của yếu tố')) {
                    $jobBlockers[] = $msg;
                }
            }

            $legacy = ! $reference && $workerCount > 0 && str_contains((string) $row['basis'], 'theo báo cáo tham chiếu ')
                && (str_contains($row['basis'], 'THERMTROL.docx') || str_contains($row['basis'], 'KIM THÀNH.docx'));
            if ($legacy) {
                $counts['legacy']++;
                $jobBlockers[] = 'Bản nhập tham chiếu cũ chưa xác minh nguồn. Cần cập nhật dự án tham chiếu.';
            }
            if ($jobBlockers !== []) {
                $counts['blocked']++;
                $blockers[] = [
                    'jobId' => $jid,
                    'jobName' => (string) $row['name'],
                    'site' => (string) $row['site'],
                    'state' => $state,
                    'reasons' => $jobBlockers,
                    'unresolvedIssues' => $unresolvedIssues,
                    'duplicateFactor' => $hasDuplicateFactor,
                ];
            }

            $jobWarnings = [];
            if (! empty($check['origin']['correction'])) {
                $origin = $check['origin'];
                $jobWarnings[] = 'Hiệu chỉnh từ hồ sơ #'.$origin['fromJob'].' v'.$origin['fromRevision'].' · '.$origin['basis'];
            }
            foreach ($findings as $finding) {
                $jobWarnings[] = $finding['code'].' · '.$finding['message'];
            }
            if ($differences) {
                $jobWarnings[] = 'Điểm khác báo cáo gốc ở chỉ tiêu '.implode(', ', array_column($differences, 'code')).'.';
            }
            if (! empty($reference['warning'])) {
                $jobWarnings[] = $reference['warning'];
            }
            if ($summaryWorkers) {
                $jobWarnings[] = 'Phiếu B/C dùng số liệu tổng hợp báo cáo.';
            }
            if ($hasSummaryMeasure) {
                $jobWarnings[] = $missingHumidityWind
                    ? 'Sử dụng số liệu tổng hợp báo cáo (không có 3 lần đo thực địa và thiếu độ ẩm/vận tốc gió gốc).'
                    : 'Sử dụng số liệu tổng hợp báo cáo (không có 3 lần đo thực địa).';
            }
            if ($population === 1) {
                $jobWarnings[] = 'Quy mô nghề N = 1 (tách riêng từng cá nhân); cần kiểm tra tính đại diện theo nhóm nghề.';
            }
            if ($jobWarnings !== []) {
                $warnings[] = [
                    'jobId' => $jid,
                    'jobName' => (string) $row['name'],
                    'site' => (string) $row['site'],
                    'reasons' => $jobWarnings,
                ];
            }

            // Occupation grouping summary
            $groupKey = $row['factory'].'|'.$row['department'].'|'.$row['name'];
            if (! isset($groupMap[$groupKey])) {
                $groupMap[$groupKey] = [
                    'factory' => (string) $row['factory'],
                    'department' => (string) $row['department'],
                    'name' => (string) $row['name'],
                    'jobCount' => 0,
                    'workerCount' => 0,
                    'populationTotal' => 0,
                    'singleWorkerJobCount' => 0,
                    'draftCount' => 0,
                    'calculatedCount' => 0,
                    'approvedCount' => 0,
                    'levels' => ['I' => 0, 'II' => 0, 'III' => 0, 'IV' => 0, 'V' => 0, 'VI' => 0],
                ];
            }
            $groupMap[$groupKey]['jobCount']++;
            $groupMap[$groupKey]['workerCount'] += $workerCount;
            $groupMap[$groupKey]['populationTotal'] += $population;
            if ($population === 1) {
                $groupMap[$groupKey]['singleWorkerJobCount']++;
            }
            if ($state === 'draft') {
                $groupMap[$groupKey]['draftCount']++;
            } elseif ($state === 'approved') {
                $groupMap[$groupKey]['approvedCount']++;
            } else {
                $groupMap[$groupKey]['calculatedCount']++;
            }
            $level = $check['level'] ?? null;
            if (is_string($level) && isset($groupMap[$groupKey]['levels'][$level])) {
                $groupMap[$groupKey]['levels'][$level]++;
            }

            // Reconciliation row
            $adjustedLines = 0;
            $lineDetails = [];
            foreach ($lines as $line) {
                $hasDecision = ! empty($line['decision']);
                if ($hasDecision) {
                    $adjustedLines++;
                }
                $code = (string) ($line['code'] ?? '');
                $ruleMeta = $rules[$code] ?? [];
                $lineDetails[] = [
                    'code' => $code,
                    'factor' => (int) ($line['factor'] ?? $ruleMeta['factor'] ?? 0),
                    'group' => (string) ($line['group'] ?? $ruleMeta['group'] ?? ''),
                    'value' => $line['value'] ?? null,
                    'base' => $line['base'] ?? null,
                    'minus' => (int) ($line['minus'] ?? 0),
                    'score' => (int) ($line['score'] ?? 0),
                    'excluded' => ! empty($line['excluded']),
                    'sourceMode' => $legacy ? 'unknown' : ($line['sourceMode'] ?? (isset($summaryWorkers[$line['worker'] ?? 0]) && ($ruleMeta['group'] ?? '') !== 'A' ? 'summary' : 'field')),
                    'expertAdjusted' => $hasDecision,
                    'formula' => (string) ($line['formula'] ?? ''),
                ];
            }

            $reconciliation[] = [
                'jobId' => $jid,
                'name' => (string) $row['name'],
                'department' => (string) $row['department'],
                'site' => (string) $row['site'],
                'state' => $state,
                'population' => $population,
                'workerCount' => $workerCount,
                'sum' => $check['sum'] ?? null,
                'counted' => $check['counted'] ?? 0,
                'mean' => $check['mean'] ?? null,
                'level' => $level,
                'provenance' => $legacy ? 'unknown' : ($hasSummary ? 'summary' : ($workerCount || $content['measures'] ? 'field' : 'empty')),
                'reference' => $reference,
                'differences' => $differences,
                'findings' => $findings,
                'blockers' => $jobBlockers,
                'warnings' => $jobWarnings,
                'adjustedLines' => $adjustedLines,
                'unresolvedIssues' => $unresolvedIssues,
                'duplicateFactor' => $hasDuplicateFactor,
                'errorCount' => count($errors),
                'errors' => array_slice($errors, 0, 5),
                'lines' => $lineDetails,
            ];

            if ($visit) {
                $visit($row, $check, $content['workers'], $identity, $jobBlockers, $jobWarnings);
            }

            // Expert score adjustment audit log
            foreach ($expertState['history'] ?? [] as $event) {
                $expertAuditLog[] = [
                    'jobId' => $jid,
                    'jobName' => (string) $row['name'],
                    'site' => (string) $row['site'],
                    'code' => (string) ($event['code'] ?? ''),
                    'value' => $event['value'] ?? null,
                    'unit' => (string) ($event['unit'] ?? ''),
                    'bandStatus' => (string) ($event['bandStatus'] ?? ''),
                    'scope' => (string) ($event['scope'] ?? ''),
                    'status' => (string) ($event['status'] ?? ''),
                    'score' => $event['score'] ?? null,
                    'by' => (string) ($event['by'] ?? ''),
                    'at' => (string) ($event['at'] ?? ''),
                    'basis' => (string) ($event['basis'] ?? ''),
                    'note' => (string) ($event['note'] ?? ''),
                    'version' => $event['version'] ?? null,
                    'effective' => $event['effective'] ?? null,
                ];
            }
        }

        usort($expertAuditLog, static fn (array $a, array $b): int => strcmp($b['at'], $a['at']));

        $occupationGroups = array_values($groupMap);
        usort($occupationGroups, static fn (array $a, array $b): int => $b['jobCount'] <=> $a['jobCount']);

        $readyForRelease = $counts['total'] > 0 && $counts['blocked'] === 0
            && $counts['approved'] === $counts['total']
            && $counts['withErrors'] === 0
            && $counts['pendingExpertGap'] === 0
            && $counts['duplicateFactor'] === 0;

        return [
            'projectId' => $pid,
            'company' => (string) ($project['company'] ?? ''),
            'readyForRelease' => $readyForRelease,
            'blockerCount' => count($blockers),
            'warningCount' => count($warnings),
            'counts' => $counts,
            'blockers' => $blockers,
            'warnings' => $warnings,
            'occupationGroups' => $occupationGroups,
            'reconciliation' => $reconciliation,
            'expertAuditLog' => $expertAuditLog,
            'globalExpertRules' => array_values(array_reverse($globalRules)),
        ];
    }
}
