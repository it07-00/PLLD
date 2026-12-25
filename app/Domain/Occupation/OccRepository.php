<?php

declare(strict_types=1);

namespace App\Domain\Occupation;

use Illuminate\Database\Connection;

final class OccRepository
{
    public function __construct(private Connection $db, public int $uid) {}

    public function sql(string $sql, array $args = []): bool
    {
        return $this->db->statement($sql, $args);
    }

    public function scalar(string $sql, array $args = [])
    {
        return $this->db->scalar($sql, $args);
    }

    public function one(string $sql, array $args = []): array
    {
        if ($this->db->getDriverName() === 'sqlite') {
            $sql = str_replace(' FOR UPDATE', '', $sql);
        }
        $row = $this->db->selectOne($sql, $args);
        insist($row, 'Không tìm thấy dữ liệu trong phạm vi được cấp.', 404);

        return (array) $row;
    }

    public function rows(string $sql, array $args = []): array
    {
        return array_map(fn ($row) => (array) $row, $this->db->select($sql, $args));
    }

    public function insert(string $sql, array $args): int
    {
        $this->db->insert($sql, $args);

        return (int) $this->db->getPdo()->lastInsertId();
    }

    public function log(int $project, ?int $job, string $op, array $data, ?int $worker = null): int
    {
        return $this->db->table('occ_audit')->insertGetId(compact('project', 'job', 'worker', 'op') + [
            'actor' => $this->uid, 'created' => now('UTC'), 'payload' => packOcc($data),
        ]);
    }

    public function position(int $job, string $name): int
    {
        $positions = $this->db->table('occ_positions');
        $match = compact('job', 'name');

        return $positions->where($match)->value('id') ?? $positions->insertGetId($match);
    }

    public function grant(int $project, int $userId, string $role): void
    {
        $this->db->table('occ_members')->updateOrInsert(['project' => $project, 'user_id' => $userId], compact('role'));
    }

    public function surveys(int $job, ?int $worker = null): array
    {
        $rows = $this->rows('SELECT w.*,s.revision,s.done,s.modified,s.author,u.username,s.payload FROM occ_workers w JOIN occ_surveys s ON s.worker=w.id LEFT JOIN plld_users u ON u.id=s.author WHERE w.job=?'.($worker ? ' AND w.id=?' : '').' ORDER BY w.id', $worker ? [$job, $worker] : [$job]);
        foreach ($rows as &$row) {
            $row['payload'] = unpackOcc($row['payload']);
        }

        return $rows;
    }

    // Keep full answers off roster pages. Only the selected sources are needed for scoring.
    public function content(int $job, array $plan): array
    {
        $workers = $this->rows('SELECT w.*,s.revision,s.done,s.modified,s.author,u.username,s.missing FROM occ_workers w JOIN occ_surveys s ON s.worker=w.id LEFT JOIN plld_users u ON u.id=s.author WHERE w.job=? ORDER BY w.id', [$job]);
        $needed = array_fill_keys(array_column($plan, 'worker'), true);
        foreach ($workers as &$worker) {
            $worker['missing'] = unpackOcc($worker['missing']);
            if (isset($needed[$worker['id']])) {
                $worker['payload'] = $this->surveys($job, $worker['id'])[0]['payload'];
            }
        }
        $measures = $this->rows('SELECT m.*,p.name positionName FROM occ_measures m JOIN occ_positions p ON p.id=m.position_id WHERE m.job=? ORDER BY m.id', [$job]);
        foreach ($measures as &$m) {
            $m['payload'] = unpackOcc($m['payload']);
        }
        $exposures = $this->rows('SELECT e.*,p.name positionName FROM occ_exposures e JOIN occ_positions p ON p.id=e.position_id WHERE e.job=? ORDER BY e.worker,p.name', [$job]);

        return compact('workers', 'measures', 'exposures');
    }

    public function home(int $project, bool $manager): array
    {
        $jobs = $this->rows('SELECT id,factory,department,name,site,population,margin,basis,state,revision,result FROM occ_jobs WHERE project=? ORDER BY id', [$project]);
        foreach ($jobs as &$j) {
            $x = unpackOcc($j['result']);
            $j['level'] = $x['level'] ?? null;
            $j['ready'] = isset($x['level']) || ! empty($x['ready']);
            $j['required'] = sampleSize($j['population'], (float) $j['margin']);
            unset($j['result']);
        }
        $workers = $this->rows('SELECT w.*,s.revision,s.done,s.modified,u.username,s.author,s.b_count,s.c_count FROM occ_workers w JOIN occ_surveys s ON s.worker=w.id LEFT JOIN plld_users u ON u.id=s.author WHERE w.project=? ORDER BY w.id', [$project]);
        $coverage = $this->rows('SELECT DISTINCT e.worker FROM occ_exposures e JOIN occ_workers w ON w.id=e.worker JOIN occ_measures m ON m.position_id=e.position_id AND m.shift=w.shift WHERE w.project=?'.($this->db->getDriverName() === 'mysql' ? ' AND BINARY m.shift=BINARY w.shift' : ''), [$project]);
        $linked = array_fill_keys(array_column($coverage, 'worker'), true);
        foreach ($workers as &$w) {
            $w['linked'] = isset($linked[$w['id']]);
        }
        $members = $manager ? $this->rows('SELECT m.user_id,m.role,u.username,u.full_name FROM occ_members m JOIN plld_users u ON u.id=m.user_id WHERE m.project=?',[$project]) : [];

        return compact('jobs','workers','members');
    }
}
