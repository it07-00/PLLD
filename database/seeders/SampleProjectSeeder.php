<?php

declare(strict_types=1);

namespace Database\Seeders;

use function App\Domain\Occupation\inspectJob;
use function App\Domain\Occupation\inspectSurvey;
use function App\Domain\Occupation\measureResult;

use App\Domain\Occupation\OccRepository;

use function App\Domain\Occupation\packOcc;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;

class SampleProjectSeeder extends Seeder
{
    private const COMPANY = 'Công ty TNHH Sản xuất Cơ khí & Điện tử An Phát';

    private const PROJECT_NAME = 'Phân loại lao động – Năm 2026';

    private const AGENCY = 'Môi Trường Bảo Châu';

    public function run(): void
    {
        mt_srand(20260302);

        $existing = DB::table('occ_projects')
            ->where('company', self::COMPANY)
            ->where('name', self::PROJECT_NAME)
            ->value('id');

        if ($existing) {
            $this->command?->info("Dự án mẫu đã tồn tại (#{$existing}). Bỏ qua để tránh trùng dữ liệu.");

            return;
        }

        $admin = User::where('role', 'admin')->where('is_active', 1)->first();
        if (! $admin) {
            throw new RuntimeException('Chưa có tài khoản admin đang hoạt động để khởi tạo dữ liệu mẫu.');
        }

        DB::transaction(function () use ($admin) {
            $db = DB::connection();
            $repo = new OccRepository($db, (int) $admin->getKey());
            $rules = $repo->sharedRules();
            $nowUtc = now('UTC')->format('Y-m-d H:i:s');

            // 1. Tạo đội ngũ nhân sự chuyên môn mẫu của Bảo Châu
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

            // 2. Tạo dự án mẫu
            $projectId = $repo->insert(
                'INSERT INTO occ_projects(company,name,agency,rules,revision) VALUES(?,?,?,?,?)',
                [self::COMPANY, self::PROJECT_NAME, self::AGENCY, packOcc($rules), 10]
            );

            $repo->saveSetting('occ_meta:'.$projectId, [
                'projectCode' => 'PLLD-2026-AP01',
                'factory' => 'Nhà máy 1 – KCN Amata',
                'startDate' => '2026-03-02',
                'endDate' => '2026-04-15',
                'scheduleStatus' => 'in_progress',
                'lead' => 'Nguyễn Minh Tuấn',
                'note' => 'Khảo sát toàn diện 2 nhà máy (1.500 NLĐ), 6 nghề / vị trí đặc trưng theo Thông tư 03/2025/TT-BLĐTBXH.',
            ]);

            foreach ($staffIds as $role => $uid) {
                $repo->grant($projectId, $uid, $role);
            }

            $repo->log($projectId, null, 'create', [
                'company' => self::COMPANY,
                'name' => self::PROJECT_NAME,
                'agency' => self::AGENCY,
            ]);

            // 3. Cấu hình 6 nghề với tổng quy mô chính xác 1.500 NLĐ thực tế
            $jobConfigs = $this->jobConfigs();
            $shifts = [
                'Ca 1' => ['2026-03-05T06:30', '2026-03-05T10:15', '2026-03-05T13:45'],
                'Ca 2' => ['2026-03-05T14:30', '2026-03-05T18:10', '2026-03-05T21:40'],
                'Ca 3' => ['2026-03-05T22:30', '2026-03-06T02:15', '2026-03-06T05:45'],
            ];

            $workerSeq = 1;
            $surveyActor = $staffIds['surveyor'];
            $techActor = $staffIds['technician'];
            $managerActor = $staffIds['manager'];
            $reviewerActor = $staffIds['reviewer'];
            $approverActor = $staffIds['approver'];
            $bTotal = count(array_filter($rules, fn ($r) => $r['group'] === 'B'));
            $cTotal = count(array_filter($rules, fn ($r) => $r['group'] === 'C'));

            foreach ($jobConfigs as $cfg) {
                $jobId = $repo->insert(
                    'INSERT INTO occ_jobs(project,factory,department,name,site,population,margin,basis,rules,revision,state,result) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',
                    [
                        $projectId,
                        $cfg['factory'],
                        $cfg['department'],
                        $cfg['name'],
                        $cfg['site'],
                        $cfg['population'],
                        10.000,
                        $cfg['basis'],
                        packOcc($rules),
                        1,
                        'draft',
                        null,
                    ]
                );

                $posId = $repo->position($jobId, $cfg['position']);

                // Thêm bộ đo Nhóm A cho cả 3 ca làm việc
                $measureByShiftCode = [];
                foreach ($shifts as $shiftName => $times) {
                    foreach ($cfg['measures'] as $code => $mData) {
                        $payload = [
                            'code' => $code,
                            'position' => $cfg['position'],
                            'shift' => $shiftName,
                            'times' => $times,
                            'values' => $mData['values'],
                            'pick' => $mData['pick'],
                            'basis' => $mData['basis'],
                        ];
                        if (isset($mData['humidity'])) {
                            $payload['humidity'] = $mData['humidity'];
                        }
                        if (isset($mData['wind'])) {
                            $payload['wind'] = $mData['wind'];
                        }
                        if (isset($mData['scope'])) {
                            $payload['scope'] = $mData['scope'];
                        }
                        // Kiểm tra hợp lệ bằng chính engine.php
                        measureResult($rules[$code], $payload);

                        $mid = $repo->insert(
                            'INSERT INTO occ_measures(job,position_id,shift,code,measured,payload) VALUES(?,?,?,?,?,?)',
                            [$jobId, $posId, $shiftName, $code, $times[0], packOcc($payload)]
                        );
                        $measureByShiftCode[$shiftName][$code] = $mid;
                    }
                }

                // Tạo toàn bộ danh sách NLĐ có tên tiếng Việt tự nhiên (tổng 1.500 người)
                $workerRows = [];
                $shiftNames = array_keys($shifts);
                $pop = $cfg['population'];
                $doneTarget = $cfg['targetState'] === 'draft' ? (int) round($pop * 0.78) : $pop;

                for ($i = 0; $i < $pop; $i++) {
                    $shift = $shiftNames[$i % 3];
                    $code = sprintf('AP-%04d', $workerSeq++);
                    $name = $this->vietnameseName($cfg['femaleRatio']);
                    $workerRows[] = [
                        'project' => $projectId,
                        'job' => $jobId,
                        'code' => $code,
                        'name' => $name,
                        'shift' => $shift,
                        'minutes' => 480,
                    ];
                }

                foreach (array_chunk($workerRows, 250) as $chunk) {
                    $db->table('occ_workers')->insert($chunk);
                }

                $insertedWorkers = $repo->rows(
                    'SELECT id, code, name, shift, minutes FROM occ_workers WHERE job=? ORDER BY id',
                    [$jobId]
                );

                // Cache payload hợp lệ mẫu theo từng ca (để kiểm tra 1 lần mỗi ca và sinh nhanh 1.500 phiếu)
                $surveyBatch = [];
                $exposureBatch = [];
                $repWorker = $insertedWorkers[0];

                foreach ($insertedWorkers as $idx => $w) {
                    $isDone = $idx < $doneTarget;
                    $shift = $w['shift'];
                    $times = $shifts[$shift];
                    $profile = $cfg['surveyProfile'];
                    $form = $this->buildSurveyForm($rules, $times, $profile, $idx, $shift === 'Ca 3');

                    if ($isDone) {
                        if ($idx < 3) {
                            $insp = inspectSurvey($rules, $form, 480);
                            if (! empty($insp['errors'])) {
                                throw new RuntimeException("Lỗi kiểm tra phiếu mẫu nghề {$cfg['name']} ({$w['code']}): ".implode(' | ', $insp['errors']));
                            }
                        }
                        $surveyBatch[] = [
                            'worker' => $w['id'],
                            'revision' => 2,
                            'done' => 1,
                            'b_count' => $bTotal,
                            'c_count' => $cTotal,
                            'missing' => '[]',
                            'payload' => packOcc($form),
                            'author' => $surveyActor,
                            'modified' => $nowUtc,
                        ];
                    } else {
                        // Hồ sơ nháp dở dang: giữ lại vài chỉ tiêu chưa đánh giá để có dữ liệu thực tế
                        $partialAnswers = array_slice($form['answers'], 0, 18, true);
                        $partialForm = ['times' => $times, 'answers' => $partialAnswers];
                        $partialInsp = inspectSurvey($rules, $partialForm, 480);
                        $surveyBatch[] = [
                            'worker' => $w['id'],
                            'revision' => 1,
                            'done' => 0,
                            'b_count' => $partialInsp['counts']['B'],
                            'c_count' => $partialInsp['counts']['C'],
                            'missing' => packOcc($partialInsp['errors']),
                            'payload' => packOcc($partialForm),
                            'author' => $surveyActor,
                            'modified' => $nowUtc,
                        ];
                    }

                    $exposureBatch[] = [
                        'job' => $jobId,
                        'worker' => $w['id'],
                        'position_id' => $posId,
                        'minutes' => 480,
                        'basis' => 'Theo bảng phân công ca và nhật ký chấm công tại '.$cfg['position'],
                    ];
                }

                foreach (array_chunk($surveyBatch, 200) as $chunk) {
                    $db->table('occ_surveys')->insert($chunk);
                }
                foreach (array_chunk($exposureBatch, 250) as $chunk) {
                    $db->table('occ_exposures')->insert($chunk);
                }

                // Lập phương án đánh giá (plan) gắn với phiếu đại diện
                $plan = [];
                foreach ($cfg['plan'] as $pRow) {
                    $entry = [
                        'code' => $pRow['code'],
                        'worker' => $repWorker['id'],
                        'reason' => $pRow['reason'],
                    ];
                    if ($rules[$pRow['code']]['group'] === 'A') {
                        $entry['sources'] = [$measureByShiftCode[$repWorker['shift']][$pRow['code']]];
                    } else {
                        $entry['minutes'] = $pRow['minutes'] ?? 450;
                    }
                    if (! empty($pRow['supplementaryCodes'])) {
                        $entry['supplementaryCodes'] = $pRow['supplementaryCodes'];
                    }
                    if (! empty($pRow['limit'])) {
                        $entry['limit'] = $pRow['limit'];
                        $entry['reference'] = $pRow['reference'];
                    }
                    $plan[] = $entry;
                }

                $jobRow = $repo->one('SELECT * FROM occ_jobs WHERE id=?', [$jobId]);
                $jobRow['rules'] = $rules;

                if ($cfg['targetState'] === 'draft') {
                    $result = ['plan' => $plan, 'ready' => false];
                    $db->statement('UPDATE occ_jobs SET state=?, result=?, revision=3 WHERE id=?', ['draft', packOcc($result), $jobId]);
                } else {
                    $content = $repo->content($jobId, $plan);
                    $calc = inspectJob($jobRow, $content['workers'], $content['measures'], $content['exposures'], $plan);
                    if (! empty($calc['errors'])) {
                        throw new RuntimeException("Lỗi tính điểm nghề {$cfg['name']}: ".implode(' | ', array_slice($calc['errors'], 0, 8)));
                    }

                    $signatures = [];
                    $rev = 4;
                    if (in_array($cfg['targetState'], ['confirmed', 'approved'], true)) {
                        $signatures['confirmed'] = [
                            'by' => 'ha.nt',
                            'verified' => true,
                            'at' => '2026-03-20T09:15:00+00:00',
                            'note' => 'Đã đối chiếu quy mô mẫu, ba thời điểm đo, thiết bị hiệu chuẩn và nguồn đại diện theo khoản 1 Điều 4 Thông tư 03/2025/TT-BLĐTBXH.',
                        ];
                        $rev = 5;
                    }
                    if ($cfg['targetState'] === 'approved') {
                        $signatures['approved'] = [
                            'by' => 'tuan.nm',
                            'verified' => true,
                            'at' => '2026-03-22T14:30:00+00:00',
                            'note' => 'Phê duyệt kết quả phân loại điều kiện lao động Loại '.$calc['level'].' cho hồ sơ nghề tại '.$cfg['site'].'.',
                        ];
                        $rev = 6;
                    }
                    if ($signatures) {
                        $calc['signatures'] = $signatures;
                    }
                    $db->statement(
                        'UPDATE occ_jobs SET state=?, result=?, revision=? WHERE id=?',
                        [$cfg['targetState'], packOcc($calc), $rev, $jobId]
                    );
                }

                // Ghi nhật ký truy vết mẫu
                $this->logAs($db, $projectId, $jobId, $managerActor, 'job', ['name' => $cfg['name'], 'population' => $pop]);
                $this->logAs($db, $projectId, $jobId, $managerActor, 'workers', ['count' => $pop]);
                $this->logAs($db, $projectId, $jobId, $techActor, 'measures', ['shifts' => 3, 'indicators' => count($cfg['measures'])]);
                if ($cfg['targetState'] !== 'draft') {
                    $this->logAs($db, $projectId, $jobId, $reviewerActor, 'calculate', ['factors' => count($plan)]);
                }
                if (in_array($cfg['targetState'], ['confirmed', 'approved'], true)) {
                    $this->logAs($db, $projectId, $jobId, $reviewerActor, 'confirm', ['note' => 'Đã soát xét đạt yêu cầu.']);
                }
                if ($cfg['targetState'] === 'approved') {
                    $this->logAs($db, $projectId, $jobId, $approverActor, 'approve', ['note' => 'Đã phê duyệt và khóa hồ sơ.']);
                }

                $this->command?->info(sprintf(
                    '  + %s (%s): %d NLĐ · trạng thái: %s%s',
                    $cfg['name'],
                    $cfg['site'],
                    $pop,
                    $cfg['targetState'],
                    isset($calc['level']) ? ' · Loại '.$calc['level'].' (X='.number_format((float) $calc['mean'], 2).')' : ''
                ));
                unset($calc);
            }

            $this->command?->info("Hoàn tất tạo dự án mẫu \"{$this->label()}\" (#{$projectId}) với tổng cộng ".($workerSeq - 1).' nhân viên.');
        });
    }

    private function label(): string
    {
        return self::COMPANY.' – '.self::PROJECT_NAME;
    }

    private function logAs($db, int $projectId, int $jobId, int $actorId, string $op, array $payload): void
    {
        $db->statement(
            'INSERT INTO occ_audit(project,job,worker,actor,op,created,payload) VALUES(?,?,?,?,?,?,?)',
            [$projectId, $jobId, null, $actorId, $op, now('UTC')->format('Y-m-d H:i:s'), packOcc($payload)]
        );
    }

    private function vietnameseName(float $femaleRatio): string
    {
        static $surnames = [
            'Nguyễn', 'Nguyễn', 'Nguyễn', 'Nguyễn', 'Trần', 'Trần', 'Trần', 'Lê', 'Lê', 'Phạm', 'Phạm',
            'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Võ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương', 'Lý',
            'Đinh', 'Mai', 'Trương', 'Cao', 'Lâm', 'Trịnh', 'Đào', 'Đoàn', 'Lưu', 'Hà', 'Chu', 'Tô', 'Tạ',
        ];
        static $maleMid = [
            'Văn', 'Minh', 'Quốc', 'Đức', 'Hoàng', 'Quang', 'Hữu', 'Đình', 'Thành', 'Công',
            'Anh', 'Tuấn', 'Trung', 'Hải', 'Tiến', 'Xuân', 'Gia', 'Bảo', 'Trọng', 'Nhật', 'Hồng', 'Thanh',
        ];
        static $maleGiven = [
            'Anh', 'Bảo', 'Cường', 'Dũng', 'Đạt', 'Đức', 'Hải', 'Hiếu', 'Hoàng', 'Hùng', 'Huy', 'Khang',
            'Khoa', 'Khôi', 'Kiên', 'Lâm', 'Long', 'Minh', 'Nam', 'Nghĩa', 'Nguyên', 'Nhân', 'Nhật', 'Phong',
            'Phú', 'Phúc', 'Quân', 'Quang', 'Sơn', 'Tài', 'Tâm', 'Tân', 'Thắng', 'Thịnh', 'Toàn', 'Trí',
            'Trung', 'Trường', 'Tú', 'Tuấn', 'Tùng', 'Việt', 'Vinh', 'Vũ', 'Lộc', 'Phát', 'Kiệt', 'Hào', 'Hưng', 'Duy',
        ];
        static $femaleMid = [
            'Thị', 'Thị', 'Thu', 'Ngọc', 'Minh', 'Thanh', 'Hồng', 'Kim', 'Phương', 'Hải',
            'Lan', 'Thúy', 'Bảo', 'Mai', 'Quỳnh', 'Ánh', 'Mỹ', 'Hoài', 'Tuyết', 'Yến', 'Thảo',
        ];
        static $femaleGiven = [
            'An', 'Anh', 'Chi', 'Diệp', 'Dung', 'Duyên', 'Giang', 'Hà', 'Hân', 'Hạnh', 'Hiền', 'Hoa', 'Hồng',
            'Huệ', 'Hương', 'Huyền', 'Khanh', 'Lan', 'Linh', 'Loan', 'Ly', 'Mai', 'My', 'Nga', 'Ngân', 'Ngọc',
            'Nhi', 'Nhung', 'Oanh', 'Phương', 'Quyên', 'Quỳnh', 'Tâm', 'Thảo', 'Thắm', 'Thu', 'Thủy', 'Thư',
            'Tiên', 'Trang', 'Trinh', 'Trúc', 'Tuyền', 'Uyên', 'Vân', 'Vy', 'Yến', 'Hằng', 'Đào', 'Như',
        ];

        $ho = $surnames[mt_rand(0, count($surnames) - 1)];
        $isFemale = (mt_rand(1, 100) <= (int) round($femaleRatio * 100));
        if ($isFemale) {
            return $ho.' '.$femaleMid[mt_rand(0, count($femaleMid) - 1)].' '.$femaleGiven[mt_rand(0, count($femaleGiven) - 1)];
        }

        return $ho.' '.$maleMid[mt_rand(0, count($maleMid) - 1)].' '.$maleGiven[mt_rand(0, count($maleGiven) - 1)];
    }

    private function buildSurveyForm(array $rules, array $times, array $p, int $idx, bool $nightShift): array
    {
        $j = ($idx % 7) - 3; // biến thiên nhẹ hợp lệ giữa từng cá nhân (-3 .. +3)
        $obs = 'Ghi nhận 3 thời điểm trong ca ('.$times[0].', '.$times[1].', '.$times[2].'). Biên bản KS-2026-AP.';
        $answers = [
            '11' => ['value' => $p['kcal'] + $j * 25, 'note' => 'Phương pháp đo trao đổi khí / tính định mức lao động', 'observations' => $obs],
            '12.1' => ['value' => $p['hr'] + ($j > 0 ? 1 : ($j < 0 ? -1 : 0)), 'note' => 'Tổng hợp từ đồng hồ đo nhịp tim đeo tay Polar H10 của nhóm khảo sát (trung bình cả ca)', 'observations' => $obs],
            '12.2' => ['value' => 112 + $j, 'end' => 112 + $j + $p['bpInc'], 'note' => 'Máy đo huyết áp & nhịp tim điện tử Omron HEM-7156 [TB-B01]', 'observations' => $obs],
            '12.3' => ['value' => 40, 'end' => 40 + $p['pulseInc'], 'note' => 'Tính chênh lệch áp lực mạch cuối ca so với đầu ca [TB-B01]', 'observations' => $obs],
            '13' => ['value' => 400, 'end' => max(80, 400 - $p['muscleDrop']), 'note' => 'Lực kế cơ bắp tay Takei T.K.K.5401 đầu/cuối ca [TB-B02]', 'observations' => $obs],
            '14.1' => [
                'value' => $p['visStart'],
                'end' => $p['visEnd'],
                'note' => 'Đo bằng công cụ phản xạ thị – vận động tích hợp [TB-B03]',
                'observations' => $obs,
            ],
            '14.2' => [
                'value' => $p['audStart'],
                'end' => $p['audEnd'],
                'note' => 'Đo bằng công cụ phản xạ thính – vận động tích hợp [TB-B03]',
                'observations' => $obs,
            ],
            '14.3' => ['value' => $p['cff'], 'note' => 'Đo bằng thiết bị CFF chuyên dụng; tỷ lệ % người giảm so với đầu ca', 'observations' => $obs],
            '14.4' => ['value' => $p['hrv'], 'note' => 'Theo dõi điện tâm đồ di động; tỷ lệ trội giao cảm cuối ca', 'observations' => $obs],
            '15.1' => ['value' => $p['mental'], 'note' => 'Phỏng vấn & mô tả quy trình tác nghiệp thực tế', 'observations' => $obs],
            '15.2' => ['value' => 5, 'end' => (int) round((float) $p['memEnd']), 'note' => 'Đo bằng bài kiểm tra trí nhớ hình ảnh 6 thẻ [TB-B03]', 'observations' => $obs],
            '16.1' => ['value' => $p['luxDeficit'], 'note' => 'Máy đo cường độ ánh sáng Hioki FT3424 [TB-A05]', 'observations' => $obs],
            '16.2' => ['value' => $p['detailMm'], 'note' => 'Kiểm tra kích thước chi tiết theo bản vẽ kỹ thuật', 'observations' => $obs],
            '16.3.1' => ['value' => $p['screenText'], 'note' => 'Quan sát thời lượng làm việc với màn hình chữ/số', 'observations' => $obs],
            '16.3.2' => ['value' => $p['screenGraph'], 'note' => 'Quan sát thời lượng theo dõi màn hình đồ thị/HMI', 'observations' => $obs],
            '17.1' => ['value' => $p['watchCount'], 'note' => 'Đếm số điểm/đồng hồ cần giám sát đồng thời', 'observations' => $obs],
            '17.2' => ['value' => $p['watchPct'], 'note' => 'Bấm giờ tỷ lệ thời gian tập trung chú ý trong ca', 'observations' => $obs],
            '17.3' => ['value' => 45, 'end' => $p['attEnd'], 'note' => 'Đo bằng bảng Schulte 5×5 đầu ca / cuối ca [TB-B03]', 'observations' => $obs],
            '17.4' => ['value' => $p['hearing'], 'note' => 'Đánh giá mức độ tiếp nhận tín hiệu âm thanh tại xưởng', 'observations' => $obs],
            '17.5' => ['value' => $p['speaking'], 'note' => 'Ước tính số giờ trao đổi nghiệp vụ mỗi tuần', 'observations' => $obs],

            '18' => ['status' => 'na', 'note' => 'Không thuộc ngành cơ yếu, bưu điện viễn thông hoặc tin học.'],
            '19.1' => ['value' => $p['cycleSec'], 'note' => 'Bấm giờ chu kỳ thao tác trung bình', 'observations' => $obs],
            '19.2' => ['value' => $p['cycleOps'], 'note' => 'Đếm số bước thao tác cho một nhiệm vụ', 'observations' => $obs],
            '20.1' => ['value' => $p['smallMoves'], 'note' => 'Ghi hình và đếm tần suất chuyển động cổ tay/ngón tay', 'observations' => $obs],
            '20.2' => ['value' => $p['largeMoves'], 'note' => 'Ghi hình và đếm tần suất chuyển động vai/cánh tay', 'observations' => $obs],
            '21.1' => ['status' => 'na', 'note' => 'Làm việc trên mặt sàn nhà xưởng bằng phẳng, không làm trên giá cao/dây treo.'],
            '21.2' => ['status' => 'na', 'note' => 'Nền nhà xưởng phẳng, độ dốc 0 độ.'],
            '21.3' => ['value' => $p['posture'], 'note' => 'Quan sát tư thế làm việc thực tế tại vị trí', 'observations' => $obs],
            '21.4' => ['value' => $p['bend'], 'note' => 'Đánh giá tỷ lệ thời gian cúi khom trong ca', 'observations' => $obs],
            '21.5' => ['value' => $p['bendFreq'], 'note' => 'Đếm tần suất cúi gập thân mình mỗi ca', 'observations' => $obs],
            '21.6' => ['value' => $p['walkKm'], 'observedMinutes' => 180, 'note' => 'Đo quãng đường di chuyển trong ca có thao tác', 'observations' => $obs],
            '22.1' => ['value' => $nightShift ? 4 : 4, 'note' => 'Xưởng vận hành 3 ca luân phiên có ca đêm', 'observations' => $obs],
            '22.2' => ['value' => 8, 'note' => 'Ca làm việc tiêu chuẩn 8 giờ (480 phút)', 'observations' => $obs],
            '23.1' => ['value' => $p['decision'], 'note' => 'Đánh giá tính chất công việc và mức độ tự chủ', 'observations' => $obs],
            '23.2' => ['value' => $p['resp'], 'note' => 'Căn cứ bản mô tả trách nhiệm vị trí', 'observations' => $obs],
        ];

        // Đảm bảo chỉ giữ các mã hợp lệ có trong $rules
        return [
            'times' => $times,
            'answers' => array_intersect_key($answers, $rules),
        ];
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function jobConfigs(): array
    {
        return [
            // 1. 420 NLĐ — Loại II (Approved)
            [
                'factory' => 'Nhà máy 1 – KCN Amata',
                'department' => 'Phân xưởng Lắp ráp điện tử',
                'name' => 'Công nhân lắp ráp linh kiện điện tử',
                'site' => 'Dây chuyền Lắp ráp A',
                'position' => 'Bàn lắp ráp SMD – Dây chuyền A',
                'population' => 420,
                'femaleRatio' => 0.68,
                'targetState' => 'approved',
                'basis' => 'Tổng hợp từ bảng chấm công tháng 02/2026 (N = 420, e = 10%, n ≥ 81). Đã lấy toàn bộ 420 NLĐ thuộc 3 ca sản xuất trong phòng sạch có điều hòa nhiệt độ.',
                'measures' => [
                    '1.1.1a' => ['values' => ['24.2', '25.0', '24.8'], 'pick' => '2', 'humidity' => '62', 'wind' => '0.4', 'basis' => 'Máy đo vi khí hậu Testo 400 [TB-A01], hiệu chuẩn 12/2026. Biên bản QT-01/AP.'],
                    '5' => ['values' => ['2.0', '2.5', '2.2'], 'pick' => '2', 'basis' => 'Máy đo độ ồn Rion NL-42 [TB-A02], vượt QCVN 24 ở mức thấp (2,5 dBA).'],
                    '4' => ['values' => ['0.3', '0.4', '0.3'], 'pick' => '2', 'basis' => 'Lấy mẫu bụi toàn phần tại phòng lắp ráp [TB-A04], đạt giới hạn (<1 lần).'],
                ],
                'surveyProfile' => [
                    'kcal' => 1120, 'hr' => 77, 'bpInc' => 8, 'pulseInc' => 3, 'muscleDrop' => 60,
                    'visStart' => 235, 'visEnd' => 260, 'audStart' => 210, 'audEnd' => 230,
                    'cff' => 8, 'hrv' => 8, 'mental' => 2, 'memEnd' => 5,
                    'luxDeficit' => 15, 'detailMm' => 1.5, 'screenText' => 0.5, 'screenGraph' => 0.5,
                    'watchCount' => 4, 'watchPct' => 20, 'attEnd' => 48, 'hearing' => 1, 'speaking' => 4,
                    'cycleSec' => 35, 'cycleOps' => 12, 'smallMoves' => 1600, 'largeMoves' => 180,
                    'posture' => 1, 'bend' => 1, 'bendFreq' => 1, 'walkKm' => 4,
                    'decision' => 2, 'resp' => 2,
                ],
                'plan' => [
                    ['code' => '1.1.1a', 'reason' => 'Yếu tố vi khí hậu phòng lắp ráp phản ánh trực tiếp cả 3 ca.'],
                    ['code' => '4', 'reason' => 'Kiểm soát bụi vi mạch trong khu vực phòng sạch.'],
                    ['code' => '5', 'reason' => 'Độ ồn từ băng tải và máy bắn vít khí nén.'],
                    ['code' => '11', 'reason' => 'Tiêu hao năng lượng ca ngồi lắp ráp nhẹ nhàng.'],
                    ['code' => '14.1', 'reason' => 'Đánh giá mệt mỏi thị – vận động qua công cụ đo tích hợp.'],
                    ['code' => '15.2', 'reason' => 'Biến đổi trí nhớ ngắn hạn khi thao tác mã linh kiện.'],
                    ['code' => '21.3', 'reason' => 'Tư thế ngồi lắp ráp có ghế tựa chuẩn ecgônômi.'],
                    ['code' => '23.1', 'reason' => 'Làm theo quy trình hướng dẫn công việc tiêu chuẩn (SOP).'],
                ],
            ],

            // 2. 260 NLĐ — Loại III (Confirmed)
            [
                'factory' => 'Nhà máy 1 – KCN Amata',
                'department' => 'Phân xưởng Đóng gói & Kho vận',
                'name' => 'Công nhân đóng gói thành phẩm',
                'site' => 'Khu đóng gói số 2',
                'position' => 'Băng chuyền đóng thùng – Khu số 2',
                'population' => 260,
                'femaleRatio' => 0.55,
                'targetState' => 'confirmed',
                'basis' => 'Danh sách 260 công nhân đóng gói & xếp kiện thuộc 3 ca (e = 10%, n ≥ 73). Khảo sát đầy đủ và đã được soát xét nội bộ xác nhận.',
                'measures' => [
                    '1.1.1a' => ['values' => ['29.5', '31.2', '30.1'], 'pick' => '2', 'humidity' => '68', 'wind' => '0.6', 'basis' => 'Máy đo vi khí hậu Testo 400 [TB-A01], khu vực cửa xuất hàng thông gió tự nhiên.'],
                    '4' => ['values' => ['1.1', '1.3', '1.2'], 'pick' => '2', 'basis' => 'Bụi giấy carton và màng co tại băng chuyền [TB-A04].'],
                    '5' => ['values' => ['3.0', '4.2', '3.5'], 'pick' => '2', 'basis' => 'Tiếng ồn máy dán thùng và xe nâng chạy qua [TB-A02].'],
                ],
                'surveyProfile' => [
                    'kcal' => 1560, 'hr' => 83, 'bpInc' => 14, 'pulseInc' => 5, 'muscleDrop' => 100,
                    'visStart' => 240, 'visEnd' => 278, 'audStart' => 215, 'audEnd' => 248,
                    'cff' => 14, 'hrv' => 15, 'mental' => 2, 'memEnd' => 4,
                    'luxDeficit' => 40, 'detailMm' => 3.5, 'screenText' => 1.5, 'screenGraph' => 0.5,
                    'watchCount' => 6, 'watchPct' => 40, 'attEnd' => 52, 'hearing' => 2, 'speaking' => 6,
                    'cycleSec' => 25, 'cycleOps' => 8, 'smallMoves' => 2400, 'largeMoves' => 600,
                    'posture' => 3, 'bend' => 2, 'bendFreq' => 3, 'walkKm' => 6,
                    'decision' => 2, 'resp' => 2,
                ],
                'plan' => [
                    ['code' => '1.1.1a', 'reason' => 'Nhiệt độ khu đóng gói gần cửa xuất hàng cả 3 ca.'],
                    ['code' => '4', 'reason' => 'Bụi giấy carton phát sinh liên tục khi đóng kiện.'],
                    ['code' => '5', 'reason' => 'Tiếng ồn máy dán băng keo và xe nâng hàng.'],
                    ['code' => '11', 'reason' => 'Đóng gói, bê thùng hàng nhẹ đến trung bình suốt ca.'],
                    ['code' => '12.1', 'reason' => 'Nhịp tim nhóm đo qua vòng đeo trong suốt ca 8 giờ.'],
                    ['code' => '19.1', 'reason' => 'Chu kỳ đóng hộp lặp lại đều đặn khoảng 25 giây.'],
                    ['code' => '21.3', 'reason' => 'Tư thế đứng thao tác cạnh băng chuyền đóng gói.'],
                    ['code' => '22.1', 'reason' => 'Làm việc 3 ca luân phiên có ca đêm.'],
                ],
            ],

            // 3. 240 NLĐ — Loại IV (Calculated — NN, ĐH, NH)
            [
                'factory' => 'Nhà máy 1 – KCN Amata',
                'department' => 'Phân xưởng Cơ khí chính xác',
                'name' => 'Thợ vận hành máy CNC',
                'site' => 'Xưởng Phay – Tiện CNC',
                'position' => 'Cụm máy phay tiện CNC số 1–8',
                'population' => 240,
                'femaleRatio' => 0.12,
                'targetState' => 'calculated',
                'basis' => 'Toàn bộ 240 kỹ thuật viên & thợ vận hành CNC thuộc 3 ca (e = 10%, n ≥ 71). Hồ sơ đã tính điểm, đang chờ soát xét nội bộ.',
                'measures' => [
                    '1.1.1a' => ['values' => ['32.8', '34.5', '33.6'], 'pick' => '2', 'humidity' => '70', 'wind' => '0.3', 'basis' => 'Nhiệt tỏa ra từ 8 máy CNC vận hành liên tục [TB-A01].'],
                    '3' => ['values' => ['1.4', '1.7', '1.6'], 'pick' => '2', 'basis' => 'Hơi dầu tưới nguội cắt gọt kim loại [TB-A04].'],
                    '5' => ['values' => ['6.5', '8.2', '7.4'], 'pick' => '2', 'basis' => 'Tiếng ồn cắt gọt kim loại và máy nén khí [TB-A02].'],
                    '6.1' => ['values' => ['1.1', '1.3', '1.2'], 'pick' => '2', 'basis' => 'Độ rung sàn quanh bệ máy CNC khi gia công thô [TB-A03].'],
                ],
                'surveyProfile' => [
                    'kcal' => 1950, 'hr' => 88, 'bpInc' => 22, 'pulseInc' => 8, 'muscleDrop' => 145,
                    'visStart' => 245, 'visEnd' => 330, 'audStart' => 220, 'audEnd' => 295,
                    'cff' => 24, 'hrv' => 26, 'mental' => 4, 'memEnd' => 4,
                    'luxDeficit' => 90, 'detailMm' => 0.8, 'screenText' => 3.5, 'screenGraph' => 2.5,
                    'watchCount' => 18, 'watchPct' => 68, 'attEnd' => 61, 'hearing' => 3, 'speaking' => 10,
                    'cycleSec' => 16, 'cycleOps' => 4, 'smallMoves' => 3300, 'largeMoves' => 850,
                    'posture' => 4, 'bend' => 3, 'bendFreq' => 4, 'walkKm' => 9,
                    'decision' => 4, 'resp' => 4,
                ],
                'plan' => [
                    ['code' => '1.1.1a', 'reason' => 'Vi khí hậu nóng do mật độ máy CNC cao.'],
                    ['code' => '3', 'reason' => 'Tiếp xúc hơi dung dịch tưới nguội khi mở cửa máy.'],
                    ['code' => '5', 'reason' => 'Tiếng ồn gia công kim loại vượt ngưỡng 8,2 dBA.'],
                    ['code' => '6.1', 'reason' => 'Rung cục bộ truyền qua sàn thao tác máy.'],
                    ['code' => '11', 'reason' => 'Gá phôi thép và kiểm tra chi tiết liên tục cả ca.'],
                    ['code' => '14.1', 'reason' => 'Căng thẳng thị – vận động khi theo dõi dao cắt.'],
                    ['code' => '17.2', 'reason' => 'Tập trung chú ý cao vào thông số CNC suốt 68% ca.'],
                    ['code' => '21.3', 'reason' => 'Đứng thao tác lâu trước bảng điều khiển máy CNC.'],
                    ['code' => '23.2', 'reason' => 'Trách nhiệm cao về độ chính xác phôi và an toàn thiết bị.'],
                ],
            ],

            // 4. 210 NLĐ — Loại V (Approved — Đặc biệt NN, ĐH, NH)
            [
                'factory' => 'Nhà máy 2 – KCN Biên Hòa',
                'department' => 'Phân xưởng Hàn – Kết cấu thép',
                'name' => 'Thợ hàn hồ quang điện',
                'site' => 'Khu hàn khung thép số 1',
                'position' => 'Buồng hàn hồ quang – Khung số 1',
                'population' => 210,
                'femaleRatio' => 0.04,
                'targetState' => 'approved',
                'basis' => 'Toàn bộ 210 thợ hàn kết cấu thép làm việc 3 ca (e = 10%, n ≥ 68). Đã được phê duyệt và khóa hồ sơ phân loại Loại V.',
                'measures' => [
                    '1.1.1a' => ['values' => ['38.5', '42.4', '40.8'], 'pick' => '2', 'humidity' => '65', 'wind' => '0.2', 'basis' => 'Bức xạ nhiệt hồ quang điện tại buồng hàn kín [TB-A01].'],
                    '3' => ['values' => ['2.3', '2.8', '2.5'], 'pick' => '2', 'basis' => 'Khói hàn, khí CO và oxit nitơ đo vùng thở thợ hàn [TB-A04].'],
                    '4' => ['values' => ['5.8', '7.2', '6.4'], 'pick' => '2', 'basis' => 'Bụi oxit kim loại phát sinh trong quá trình hàn [TB-A04].'],
                    '5' => ['values' => ['11.2', '13.5', '12.0'], 'pick' => '2', 'basis' => 'Tiếng ồn gõ xỉ, mài mối hàn bằng máy cầm tay [TB-A02].'],
                ],
                'surveyProfile' => [
                    'kcal' => 2280, 'hr' => 96, 'bpInc' => 36, 'pulseInc' => 14, 'muscleDrop' => 210,
                    'visStart' => 250, 'visEnd' => 375, 'audStart' => 225, 'audEnd' => 330,
                    'cff' => 35, 'hrv' => 38, 'mental' => 4, 'memEnd' => 3,
                    'luxDeficit' => 160, 'detailMm' => 0.6, 'screenText' => 1.0, 'screenGraph' => 0.5,
                    'watchCount' => 15, 'watchPct' => 82, 'attEnd' => 67, 'hearing' => 4, 'speaking' => 6,
                    'cycleSec' => 14, 'cycleOps' => 4, 'smallMoves' => 3800, 'largeMoves' => 1250,
                    'posture' => 5, 'bend' => 5, 'bendFreq' => 5, 'walkKm' => 12,
                    'decision' => 5, 'resp' => 5,
                ],
                'plan' => [
                    ['code' => '1.1.1a', 'reason' => 'Nhiệt độ khu vực buồng hàn rất cao (42,4°C).'],
                    ['code' => '3', 'reason' => 'Khói hàn và khí độc vượt 2,8 lần giới hạn cho phép.'],
                    ['code' => '4', 'reason' => 'Bụi kim loại phát sinh liên tục khi hàn và mài.'],
                    ['code' => '5', 'reason' => 'Tiếng ồn mài bavia và gõ xỉ vượt 13,5 dBA.'],
                    ['code' => '11', 'reason' => 'Công việc thể lực nặng trong đồ bảo hộ hàn dày.'],
                    ['code' => '12.1', 'reason' => 'Nhịp tim trung bình cao do gánh nặng nhiệt và cơ bắp.'],
                    ['code' => '14.1', 'reason' => 'Mệt mỏi thị giác mạnh do ánh sáng hồ quang điện.'],
                    ['code' => '21.3', 'reason' => 'Tư thế gò bó, quỳ gối và cúi khom tới 50% ca hàn.'],
                    ['code' => '23.2', 'reason' => 'Trách nhiệm trực tiếp về độ bền mối hàn và an toàn cháy nổ.'],
                ],
            ],

            // 5. 170 NLĐ — Draft (Đang thu thập — cho phép user trải nghiệm Thêm/Sửa/Xóa/Tính điểm!)
            [
                'factory' => 'Nhà máy 2 – KCN Biên Hòa',
                'department' => 'Phân xưởng Đúc – Nhiệt luyện',
                'name' => 'Công nhân vận hành lò đúc & nhiệt luyện',
                'site' => 'Khu lò cao tần',
                'position' => 'Sàn rót kim loại – Lò cao tần số 1',
                'population' => 170,
                'femaleRatio' => 0.08,
                'targetState' => 'draft',
                'basis' => 'Danh sách 170 công nhân khu lò cao tần thuộc 3 ca (e = 10%, n ≥ 63). Đang hoàn tất khảo sát đợt cuối (đã xong 78% phiếu).',
                'measures' => [
                    '1.1.1a' => ['values' => ['36.2', '39.4', '37.8'], 'pick' => '2', 'humidity' => '58', 'wind' => '0.5', 'basis' => 'Đo sát hành lang rót phôi lò cao tần [TB-A01].'],
                    '1.3' => ['values' => ['18.5', '24.2', '21.0'], 'pick' => '2', 'basis' => 'Thiết bị đo bức xạ nhiệt chuẩn tại vị trí mở cửa lò.'],
                    '5' => ['values' => ['7.5', '9.0', '8.2'], 'pick' => '2', 'basis' => 'Quạt hút nhiệt công suất lớn và lò cảm ứng [TB-A02].'],
                ],
                'surveyProfile' => [
                    'kcal' => 2120, 'hr' => 92, 'bpInc' => 28, 'pulseInc' => 10, 'muscleDrop' => 175,
                    'visStart' => 242, 'visEnd' => 338, 'audStart' => 218, 'audEnd' => 300,
                    'cff' => 28, 'hrv' => 29, 'mental' => 3, 'memEnd' => 4,
                    'luxDeficit' => 110, 'detailMm' => 1.2, 'screenText' => 1.5, 'screenGraph' => 1.5,
                    'watchCount' => 14, 'watchPct' => 70, 'attEnd' => 62, 'hearing' => 3, 'speaking' => 8,
                    'cycleSec' => 20, 'cycleOps' => 6, 'smallMoves' => 2800, 'largeMoves' => 950,
                    'posture' => 4, 'bend' => 4, 'bendFreq' => 4, 'walkKm' => 11,
                    'decision' => 4, 'resp' => 5,
                ],
                'plan' => [
                    ['code' => '1.1.1a', 'supplementaryCodes' => ['1.3'], 'reason' => 'Nhiệt độ khu vực quanh lò nung luôn cao; bức xạ nhiệt (1.3) ghi nhận tham khảo cùng yếu tố vi khí hậu.'],
                    ['code' => '5', 'reason' => 'Tiếng ồn hệ thống quạt làm mát và lò cao tần.'],
                    ['code' => '11', 'reason' => 'Vận chuyển khuôn và thao tác nặng nhọc gần lò.'],
                    ['code' => '13', 'reason' => 'Chịu tải cơ bắp khi thao tác dụng cụ gắp phôi.'],
                    ['code' => '21.3', 'reason' => 'Đứng thao tác trong khu vực nóng, mặc đồ cách nhiệt.'],
                    ['code' => '23.2', 'reason' => 'An toàn cháy nổ và nhiệt luyện đạt chuẩn cơ tính.'],
                ],
            ],

            // 6. 200 NLĐ — Loại II (Approved)
            [
                'factory' => 'Nhà máy 2 – KCN Biên Hòa',
                'department' => 'Phòng Kiểm tra Chất lượng (QC)',
                'name' => 'Nhân viên kiểm tra chất lượng sản phẩm',
                'site' => 'Phòng QC & Đo lường',
                'position' => 'Bàn đo quang học & kiểm ngoại quan QC',
                'population' => 200,
                'femaleRatio' => 0.64,
                'targetState' => 'approved',
                'basis' => 'Toàn bộ 200 nhân viên QC làm việc 3 ca tại phòng đo tiêu chuẩn (e = 10%, n ≥ 67). Đã hoàn tất phê duyệt và khóa hồ sơ Loại II.',
                'measures' => [
                    '1.1.1a' => ['values' => ['23.5', '24.1', '23.8'], 'pick' => '2', 'humidity' => '55', 'wind' => '0.4', 'basis' => 'Phòng đo kiểm soát nhiệt độ chuẩn bằng điều hòa [TB-A01].'],
                    '5' => ['values' => ['1.0', '1.5', '1.2'], 'pick' => '2', 'basis' => 'Khu vực yên tĩnh, chỉ phát sinh ồn nhẹ từ thiết bị đo [TB-A02].'],
                    '4' => ['values' => ['0.2', '0.2', '0.2'], 'pick' => '2', 'basis' => 'Phòng kiểm tra sạch, nồng độ bụi rất thấp [TB-A04].'],
                ],
                'surveyProfile' => [
                    'kcal' => 980, 'hr' => 74, 'bpInc' => 7, 'pulseInc' => 2, 'muscleDrop' => 45,
                    'visStart' => 228, 'visEnd' => 255, 'audStart' => 205, 'audEnd' => 222,
                    'cff' => 9, 'hrv' => 9, 'mental' => 3, 'memEnd' => 5,
                    'luxDeficit' => 10, 'detailMm' => 1.0, 'screenText' => 4.0, 'screenGraph' => 2.0,
                    'watchCount' => 7, 'watchPct' => 45, 'attEnd' => 49, 'hearing' => 1, 'speaking' => 6,
                    'cycleSec' => 42, 'cycleOps' => 14, 'smallMoves' => 1350, 'largeMoves' => 160,
                    'posture' => 1, 'bend' => 1, 'bendFreq' => 1, 'walkKm' => 4,
                    'decision' => 3, 'resp' => 3,
                ],
                'plan' => [
                    ['code' => '1.1.1a', 'reason' => 'Nhiệt độ phòng đo kiểm tiêu chuẩn cả 3 ca.'],
                    ['code' => '4', 'reason' => 'Độ sạch môi trường đo quang học.'],
                    ['code' => '5', 'reason' => 'Tiếng ồn nền phòng kiểm tra.'],
                    ['code' => '11', 'reason' => 'Công việc kiểm tra mẫu nhẹ nhàng.'],
                    ['code' => '14.1', 'reason' => 'Kiểm tra ngoại quan đòi hỏi phản xạ thị giác ổn định.'],
                    ['code' => '16.2', 'reason' => 'Phân biệt chi tiết linh kiện nhỏ trên bàn kiểm tra.'],
                    ['code' => '21.3', 'reason' => 'Tư thế ngồi thoải mái tại bàn đo có đệm tay.'],
                    ['code' => '23.1', 'reason' => 'Phân loại lỗi sản phẩm theo quy trình kiểm soát chất lượng.'],
                ],
            ],
        ];
    }
}
