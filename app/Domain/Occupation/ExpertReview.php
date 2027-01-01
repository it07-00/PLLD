<?php

declare(strict_types=1);

namespace App\Domain\Occupation;

use Illuminate\Database\Connection;

final class ExpertReview
{
    private const REGISTRY = 'occ_expert:rules';

    public function __construct(private OccRepository $db, private Connection $connection) {}

    private function registry(): array
    {
        // Serialize publication and job creation, including the first publication.
        $settings = $this->connection->table('plld_settings');
        $settings->insertOrIgnore(['id' => self::REGISTRY, 'payload' => '[]', 'updated_at' => gmdate('c'), 'server_updated_ms' => 0]);

        return unpackOcc($settings->where('id', self::REGISTRY)->lockForUpdate()->value('payload'));
    }

    private static function today(): string
    {
        return now('Asia/Ho_Chi_Minh')->toDateString();
    }

    public function pin(int $job): void
    {
        $pinned = [];
        foreach ($this->registry() as $decision) {
            if ($decision['effective'] <= self::today()) {
                $pinned[$decision['ruleKey']] = $decision;
            }
        }
        if ($pinned) {
            $this->db->saveSetting('occ_expert:job:'.$job, compact('pinned'));
        }
    }

    public function state(int $job): array
    {
        return $this->db->setting('occ_expert:job:'.$job) ?? [];
    }

    public function access(int $project, bool $admin): array
    {
        $grants = $this->db->setting('occ_expert:grants:'.$project) ?? [];

        return [
            'canPublish' => in_array($this->db->uid, $grants, true),
            'grants' => $admin ? $grants : [],
            'today' => self::today(),
            'rules' => $this->db->setting(self::REGISTRY) ?? [],
        ];
    }

    public function grant(int $project, int $userId, bool $enabled): void
    {
        $id = 'occ_expert:grants:'.$project;
        $grants = $this->db->setting($id) ?? [];
        if ($enabled) {
            insist($this->db->scalar("SELECT 1 FROM occ_members m JOIN plld_users u ON u.id=m.user_id WHERE m.project=? AND m.user_id=? AND m.role='approver' AND u.is_active=1", [$project, $userId]), 'Chọn người phê duyệt đang hoạt động trong dự án.');
            $grants[] = $userId;
        } else {
            $grants = array_diff($grants, [$userId]);
        }
        $this->db->saveSetting($id, array_values(array_unique($grants)));
    }

    public static function issue(array $r, array $x, array $w, array $adj, array $row, array $state): array
    {
        $code = (string) $r['code'];
        $value = $x['value'];
        $choices = $x['choices'];
        $source = $r['group'] === 'A' ? $x['input'][0]['measure']['payload'] : $x['input'];
        $conditions = array_filter(array_intersect_key($source, array_flip(['scope', 'readingMode', 'standardId', 'standardLimit', 'standardRef', 'readingUnit'])), 'is_scalar');
        ksort($conditions);
        $mode = isset($x['samples']) ? 'shift' : (count($x['sources'] ?? []) > 1 ? 'weighted' : 'direct');
        $ruleKey = hash('sha256', packOcc([$r, $value, $choices, $x['bonus'], $conditions, $mode]));
        $key = hash('sha256', packOcc([$ruleKey, $w['id'], $w['revision'], $w['shift'], $x['input'], $x['samples'] ?? [], $adj, $row['reason'], $row['reference'] ?? '']));
        $decision = $state['pinned'][$ruleKey] ?? null;
        $steps = [];
        foreach ($state['history'] ?? [] as $event) {
            if ($event['key'] === $key) {
                $steps[$event['scope']] = $event;
                if ($event['scope'] === 'case' && $event['status'] === 'approved') {
                    $decision = $event;
                }
            }
        }

        return compact('key', 'ruleKey', 'code', 'value', 'choices', 'mode', 'conditions', 'steps', 'decision') + [
            'workerCode' => $w['code'], 'bandStatus' => $x['bandStatus'], 'formula' => $x['formula'],
            'reason' => $row['reason'], 'sources' => $x['sources'] ?? [], 'minutes' => $adj['minutes'],
            'catalogVersion' => $r['version'], 'bonus' => $x['bonus'], 'unit' => $r['unit'],
        ];
    }

    private function participant(mixed $id): int
    {
        insist((is_int($id) || is_string($id)) && (int) $id > 0 && (string) (int) $id === (string) $id, 'Lịch sử duyệt thiếu định danh hợp lệ.', 403);

        return (int) $id;
    }

    public function act(array $job, array $user, array $input, array $issues): array
    {
        $scope = field($input, 'scope', 8);
        insist(in_array($scope, ['case', 'rule'], true), 'Chọn phạm vi duyệt.');
        $issue = array_column($issues, null, 'key')[field($input, 'key', 64)] ?? null;
        insist($issue && ($scope === 'rule' || ! $issue['decision']), 'Nguồn đã thay đổi hoặc đã được xử lý. Hãy tải lại.', 409);
        $last = $issue['steps'][$scope] ?? [];
        $state = $this->state($job['id']);
        $status = $last['status'] ?? null;
        $event = array_intersect_key($issue, array_flip(['key', 'ruleKey', 'code', 'value', 'choices', 'mode', 'conditions', 'bandStatus', 'catalogVersion', 'unit']));
        $event += ['scope' => $scope, 'actor' => $this->db->uid, 'by' => $user['username'], 'at' => now('UTC')->toIso8601String(), 'note' => field($input, 'note')];
        $op = field($input, 'op', 25);
        if ($op === 'expertPropose') {
            insist(! in_array($status, ['submitted', 'reviewed'], true), 'Đề xuất đang chờ xử lý.', 409);
            $event['status'] = 'submitted';
            $event['proposer'] = $this->db->uid;
            if ($scope === 'rule') {
                $date = field($input, 'effective', 10);
                insist(preg_match('/^\d{4}-\d{2}-\d{2}$/D', $date) && ($parsed = date_create_immutable($date)) && $parsed->format('Y-m-d') === $date && $date >= self::today(), 'Ngày hiệu lực phải hợp lệ và không được hồi tố.');
                $event['effective'] = $date;
                $event['version'] = $this->nextVersion($this->registry(), $issue['ruleKey'], $date);
            }
        } else {
            $action = field($input, 'action', 10);
            $event += array_intersect_key($last, array_flip(['proposer', 'score', 'basis', 'effective', 'version']));
            if ($op === 'expertReview') {
                insist($status === 'submitted', 'Chưa có đề xuất cần soát xét.', 409);
                $proposer = $this->participant($last['actor'] ?? null);
                insist($proposer === $this->participant($last['proposer'] ?? null) && $proposer !== $this->db->uid, 'Người đề xuất không tự soát xét.', 403);
                $event['proposer'] = $proposer;
                insist(in_array($action, ['pass', 'return'], true), 'Chọn kết quả soát xét.');
                $event['status'] = $action === 'pass' ? 'reviewed' : 'returned';
            } else {
                insist($status === 'reviewed', 'Phải hoàn tất soát xét trước khi duyệt.', 409);
                $reviewer = $this->participant($last['actor'] ?? null);
                $proposer = $this->participant($last['proposer'] ?? null);
                // Other scopes and criteria may have interleaved events.
                $proposal = null;
                foreach ($state['history'] ?? [] as $entry) {
                    if ($entry['key'] === $issue['key'] && $entry['scope'] === $scope && $entry['status'] === 'submitted') {
                        $proposal = $entry;
                    }
                }
                insist($this->participant($proposal['actor'] ?? null) === $proposer
                    && $this->participant($proposal['proposer'] ?? null) === $proposer, 'Người đề xuất không khớp lịch sử soát xét.', 403);
                $participants = [$proposer, $reviewer, $this->db->uid];
                insist(min($participants) > 0 && count(array_unique($participants)) === 3, 'Người duyệt phải độc lập với người đề xuất và soát xét.', 403);
                $event['reviewer'] = $reviewer;
                if ($scope === 'rule') {
                    insist($this->access($job['project'], false)['canPublish'], 'Chưa được cấp quyền duyệt quy tắc chung.', 403);
                }
                insist(in_array($action, ['approve', 'reject'], true), 'Chọn kết quả duyệt.');
                $event['status'] = $action === 'approve' ? 'approved' : 'rejected';
            }
        }
        if (in_array($event['status'], ['submitted', 'approved'], true)) {
            $event['basis'] = field($input, 'basis');
            $event['score'] = whole($input['score'] ?? null, 1, 6);
            insist(in_array($event['score'], $issue['choices'], true), 'Chỉ chọn mức điểm liên quan đến khoảng cần xử lý.');
        }
        if ($scope === 'rule' && $event['status'] === 'approved') {
            $registry = $this->registry();
            insist($event['effective'] >= self::today(), 'Ngày hiệu lực đã qua. Từ chối để đề xuất lại.');
            insist($event['version'] === $this->nextVersion($registry, $issue['ruleKey'], $event['effective']), 'Quy tắc đã thay đổi. Từ chối để đề xuất lại.', 409);
            // Keep local workflow identifiers and the original proposal in the source project.
            $registry[] = array_diff_key($event, array_flip(['key', 'proposer', 'reviewer', 'actor']));
            $this->db->saveSetting(self::REGISTRY, $registry);
        }
        $state['history'][] = $event;
        $this->db->saveSetting('occ_expert:job:'.$job['id'], $state);

        return $event;
    }

    private function nextVersion(array $registry, string $key, string $date): int
    {
        $version = 1;
        foreach ($registry as $event) {
            if ($event['ruleKey'] === $key) {
                insist($date >= $event['effective'], 'Ngày hiệu lực không được trước phiên bản đã ban hành.');
                $version = $event['version'] + 1;
            }
        }

        return $version;
    }
}
