<?php

declare(strict_types=1);

namespace Database\Seeders;

use function App\Domain\Occupation\inspectJob;
use function App\Domain\Occupation\inspectSurvey;
use function App\Domain\Occupation\measureResult;

use App\Domain\Occupation\OccRepository;

use function App\Domain\Occupation\packOcc;

use App\Domain\Occupation\ReferenceSheet;
use App\Models\User;
use Database\Seeders\Concerns\RefreshesReferenceProject;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;

class ThermtrolProjectSeeder extends Seeder
{
    use RefreshesReferenceProject;

    private const DATA_FILE = __DIR__.'/data/thermtrol_2026.json';

    private const SHIFT_NAME = 'Ca 8 giờ';

    private const SHIFT_MINUTES = 480;

    public function run(): void
    {
        $raw = file_get_contents(self::DATA_FILE);
        if ($raw === false) {
            throw new RuntimeException('Không thể đọc file dữ liệu Thermtrol: '.self::DATA_FILE);
        }

        /** @var array{project: array<string, mixed>, sheets: list<array<string, mixed>>} $dataset */
        $dataset = json_decode($raw, true, 512, JSON_THROW_ON_ERROR);
        $dataset['sheets'] = $this->withSourceEvidence($dataset['sheets'], self::DATA_FILE);
        $proj = $dataset['project'];

        $existing = DB::table('occ_projects')
            ->where('company', $proj['company'])
            ->where('name', $proj['name'])
            ->value('id');

        if ($existing) {
            $this->refreshExistingReferenceProject(
                (int) $existing,
                $dataset,
                self::SHIFT_NAME,
                self::SHIFT_MINUTES,
                'Ca 8 giờ (480 phút) theo báo cáo Thermtrol (12/12/2026).',
                fn (array $rules, array $answers, string $dates): array => $this->buildSurveyForm($rules, $answers, $dates),
                fn (array $rules, array $sheet, int $workerId, array $measures): array => $this->buildPlan($rules, $sheet, $workerId, $measures)
            );

            return;
        }

        $admin = User::where('role', 'admin')->where('is_active', 1)->first();
        if (! $admin) {
            throw new RuntimeException('Chưa có tài khoản admin đang hoạt động để khởi tạo dữ liệu Thermtrol.');
        }

        DB::transaction(function () use ($admin, $proj, $dataset): void {
            $db = DB::connection();
            $repo = new OccRepository($db, (int) $admin->getKey());
            $rules = $repo->sharedRules();
            $nowUtc = now('UTC')->format('Y-m-d H:i:s');

            $staffSpecs = [
                ['username' => 'duc.tm', 'full_name' => 'Trần Minh Đức', 'role' => 'manager'],
                ['username' => 'huong.lt', 'full_name' => 'Lê Thị Hương', 'role' => 'surveyor'],
                ['username' => 'bao.pq', 'full_name' => 'Phạm Quốc Bảo', 'role' => 'technician'],
                ['username' => 'ha.nt', 'full_name' => 'Nguyễn Thu Hà', 'role' => 'reviewer'],
                ['username' => 'tuan.nm', 'full_name' => 'Nguyễn Minh Tuấn', 'role' => 'approver'],
            ];
            $configuredPassword = trim((string) config('app.bootstrap.seed_staff_password', ''));
            $staffIds = [];
            foreach ($staffSpecs as $spec) {
                $user = User::where('username', $spec['username'])->first();
                if (! $user) {
                    $user = User::create([
                        'username' => $spec['username'],
                        'full_name' => $spec['full_name'],
                        'role' => 'staff',
                        'is_active' => true,
                        'password_hash' => $configuredPassword !== '' ? $configuredPassword : Str::password(24),
                    ]);
                }
                $staffIds[$spec['role']] = (int) $user->getKey();
            }

            $projectId = $repo->insert(
                'INSERT INTO occ_projects(company,name,agency,rules,revision,report_number,company_rep,company_rep_title,company_address,survey_dates,agency_rep,agency_rep_title,agency_address,agency_phone) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
                [
                    $proj['company'],
                    $proj['name'],
                    $proj['agency'],
                    packOcc($rules),
                    1,
                    $proj['report_number'],
                    $proj['company_rep'],
                    $proj['company_rep_title'],
                    $proj['company_address'],
                    $proj['survey_dates'],
                    $proj['agency_rep'],
                    $proj['agency_rep_title'],
                    $proj['agency_address'],
                    $proj['agency_phone'],
                ]
            );

            $repo->saveSetting('occ_meta:'.$projectId, $proj['meta']);

            foreach ($staffIds as $role => $uid) {
                $repo->grant($projectId, $uid, $role);
            }

            $repo->log($projectId, null, 'create', [
                'company' => $proj['company'],
                'name' => $proj['name'],
                'agency' => $proj['agency'],
            ]);

            $bTotal = count(array_filter($rules, fn (array $r): bool => $r['group'] === 'B'));
            $cTotal = count(array_filter($rules, fn (array $r): bool => $r['group'] === 'C'));
            $calculatedCount = 0;
            $draftCount = 0;

            foreach ($dataset['sheets'] as $sheet) {
                $stt = (int) $sheet['stt'];
                $site = sprintf('Phiếu %03d – %s', $stt, $sheet['worker']);
                $basis = sprintf(
                    'Phiếu khảo sát số %03d theo báo cáo tham chiếu 12.12.2026-BC PLLD_THERMTROL.docx (ngày thực hiện %s). Không suy diễn tổng quy mô N ngoài số liệu phiếu.',
                    $stt,
                    $proj['survey_dates']
                );

                $jobId = $repo->insert(
                    'INSERT INTO occ_jobs(project,factory,department,name,site,population,margin,basis,description,characteristics,rules,revision,state,result) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
                    [
                        $projectId,
                        $proj['meta']['factory'],
                        $sheet['area'],
                        $sheet['job'],
                        $site,
                        1,
                        20.000,
                        $basis,
                        $sheet['description'],
                        $sheet['characteristics'],
                        packOcc($rules),
                        1,
                        'draft',
                        null,
                    ]
                );

                $repo->saveSetting('occ_reference:job:'.$jobId, ReferenceSheet::snapshot($sheet));
                $posId = $repo->position($jobId, $sheet['area']);

                /** @var array<string, list<int>> $measureIdsByCode */
                $measureIdsByCode = [];
                $baseDate = (string) ($proj['meta']['startDate'] ?? '2026-11-06');
                foreach ($sheet['measures'] as $mData) {
                    $code = (string) $mData['code'];
                    $seq = count($measureIdsByCode[$code] ?? []);
                    $measuredAt = sprintf('%s 00:00:%02d', $baseDate, $seq);
                    $val = $mData['value'];
                    $payload = [
                        'code' => $code,
                        'position' => $sheet['area'],
                        'shift' => self::SHIFT_NAME,
                        'sourceMode' => 'summary',
                        'surveyDates' => $proj['survey_dates'],
                        'times' => [],
                        'values' => [$val],
                        'pick' => 'summary',
                        'readingMode' => $mData['readingMode'],
                        'basis' => $mData['basis'],
                    ];
                    if (isset($mData['humidity'])) {
                        $payload['humidity'] = $mData['humidity'];
                    }
                    if (isset($mData['wind'])) {
                        $payload['wind'] = $mData['wind'];
                    }
                    if (isset($mData['readingUnit'])) {
                        $payload['readingUnit'] = $mData['readingUnit'];
                    }
                    if (isset($mData['standardLimit'])) {
                        $payload['standardLimit'] = $mData['standardLimit'];
                    }
                    if (isset($mData['standardRef'])) {
                        $payload['standardRef'] = $mData['standardRef'];
                    }

                    measureResult($rules[$code], $payload, true);

                    $mid = $repo->insert(
                        'INSERT INTO occ_measures(job,position_id,shift,code,measured,payload) VALUES(?,?,?,?,?,?)',
                        [$jobId, $posId, self::SHIFT_NAME, $code, $measuredAt, packOcc($payload)]
                    );
                    $measureIdsByCode[$code][] = $mid;
                }

                $workerId = $repo->insert(
                    'INSERT INTO occ_workers(project,job,code,name,shift,minutes) VALUES(?,?,?,?,?,?)',
                    [$projectId, $jobId, $sheet['workerCode'], $sheet['worker'], self::SHIFT_NAME, self::SHIFT_MINUTES]
                );

                $form = $this->buildSurveyForm($rules, $sheet['answers'], (string) $proj['survey_dates']);
                $insp = inspectSurvey($rules, $form, self::SHIFT_MINUTES);
                if (! empty($insp['errors'])) {
                    throw new RuntimeException("Lỗi kiểm tra phiếu #{$stt} ({$sheet['worker']}): ".implode(' | ', $insp['errors']));
                }

                $db->table('occ_surveys')->insert([
                    'worker' => $workerId,
                    'revision' => 1,
                    'done' => 1,
                    'b_count' => $bTotal,
                    'c_count' => $cTotal,
                    'missing' => '[]',
                    'payload' => packOcc($form),
                    'author' => $staffIds['surveyor'],
                    'modified' => $nowUtc,
                ]);

                $db->table('occ_exposures')->insert([
                    'job' => $jobId,
                    'worker' => $workerId,
                    'position_id' => $posId,
                    'minutes' => self::SHIFT_MINUTES,
                    'basis' => 'Ca 8 giờ (480 phút) theo báo cáo Thermtrol (12/12/2026).',
                ]);

                $plan = $this->buildPlan($rules, $sheet, $workerId, $measureIdsByCode);
                $jobRow = $repo->one('SELECT * FROM occ_jobs WHERE id=?', [$jobId]);
                $jobRow['rules'] = $rules;

                $content = $repo->content($jobId, $plan);
                $calc = inspectJob($jobRow, $content['workers'], $content['measures'], $content['exposures'], $plan);

                if (empty($calc['errors'])) {
                    $db->statement(
                        'UPDATE occ_jobs SET state=?, result=?, revision=2 WHERE id=?',
                        ['calculated', packOcc($calc), $jobId]
                    );
                    $calculatedCount++;
                } else {
                    $draftResult = ['plan' => $plan, 'ready' => false];
                    $db->statement(
                        'UPDATE occ_jobs SET state=?, result=?, revision=2 WHERE id=?',
                        ['draft', packOcc($draftResult), $jobId]
                    );
                    $draftCount++;
                }
            }

            $this->command?->info(sprintf(
                'Hoàn tất khởi tạo dự án Thermtrol (#%d): %d phiếu (%d đã tính điểm, %d bản nháp cần kiểm tra).',
                $projectId,
                count($dataset['sheets']),
                $calculatedCount,
                $draftCount
            ));
        });
    }

    /**
     * @param  array<string, array<string, mixed>>  $rules
     * @param  array<string, array<string, mixed>>  $sheetAnswers
     * @return array{sourceMode: string, surveyDates: string, times: list<string>, answers: array<string, array<string, mixed>>}
     */
    private function buildSurveyForm(array $rules, array $sheetAnswers, string $surveyDates): array
    {
        $obs = 'Số liệu tổng hợp từ báo cáo tham chiếu Thermtrol 12/12/2026 (ngày khảo sát: '.$surveyDates.').';
        $answers = [];

        foreach ($rules as $code => $rule) {
            if ($rule['group'] === 'A') {
                continue;
            }
            if (isset($sheetAnswers[$code])) {
                $answers[$code] = $sheetAnswers[$code] + ['observations' => $obs];
            } else {
                $answers[$code] = [
                    'status' => 'na',
                    'note' => 'Không thuộc chỉ tiêu khảo sát trong báo cáo Thermtrol (12/12/2026).',
                ];
            }
        }

        return [
            'sourceMode' => 'summary',
            'surveyDates' => $surveyDates,
            'times' => [],
            'answers' => $answers,
        ];
    }

    /**
     * @param  array<string, array<string, mixed>>  $rules
     * @param  array<string, mixed>  $sheet
     * @param  array<string, list<int>>  $measureIdsByCode
     * @return list<array<string, mixed>>
     */
    private function buildPlan(array $rules, array $sheet, int $workerId, array $measureIdsByCode): array
    {
        $mainByFactor = [];
        foreach ($sheet['plan'] as $item) {
            $code = (string) $item['code'];
            $mainByFactor[$rules[$code]['factor']][$code] = true;
        }

        $supplementsByFactor = [];
        foreach (array_keys($sheet['answers']) as $code) {
            $factor = $rules[$code]['factor'];
            if (isset($mainByFactor[$factor]) && ! isset($mainByFactor[$factor][$code])) {
                $supplementsByFactor[$factor][] = $code;
            }
        }

        $plan = [];
        foreach ($sheet['plan'] as $item) {
            $code = (string) $item['code'];
            $rule = $rules[$code];
            $entry = [
                'code' => $code,
                'worker' => $workerId,
                'reason' => (string) ($item['reason'] ?? 'Chỉ tiêu được đánh dấu (*) tính điểm theo báo cáo tham chiếu Thermtrol (12/12/2026).'),
            ];
            if ($rule['group'] === 'A') {
                $entry['sources'] = [$measureIdsByCode[$code][0]];
            } else {
                $entry['minutes'] = (int) ($item['minutes'] ?? self::SHIFT_MINUTES);
            }
            if (! empty($supplementsByFactor[$rule['factor']])) {
                $entry['supplementaryCodes'] = $supplementsByFactor[$rule['factor']];
            }
            $plan[] = $entry;
        }

        return $plan;
    }
}
