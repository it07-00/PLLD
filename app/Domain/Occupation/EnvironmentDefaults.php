<?php

declare(strict_types=1);

namespace App\Domain\Occupation;

/** Conditions are alternatives. Limits use the rule's unit, except concentrations in mg/m³. */
final class EnvironmentDefaults
{
    public static function rows(): array
    {
        $rows = [];
        $add = static function (string $code, string $id, string $label, string $ref, ?float $limit = null, string $from = '2025-04-01', bool $disabled = false, string $formula = '') use (&$rows) {
            $unit = in_array($code, ['3', '4'], true) ? 'mg/m³' : '';
            $rows[] = compact('code', 'id', 'label', 'ref', 'limit', 'unit', 'from', 'disabled', 'formula');
        };
        $tt = 'Thông tư 03/2025/TT-BLĐTBXH · Phụ lục I';
        foreach (['1.1.1a', '1.1.1b', '1.1.1c', '1.1.2', '2.2', '9', '10.1', '10.2'] as $code) {
            $add($code, 'direct', 'Đối chiếu trực tiếp thang điểm', $tt.' · '.$code.(str_starts_with($code, '1.1.') ? ' và 1.2' : ''));
        }
        foreach (['Trên 50%' => 35, 'Trên 25% đến 50%' => 70, 'Dưới 25%' => 100] as $label => $limit) {
            $add('1.3', 'heat-'.$limit, $label.' diện tích cơ thể tiếp xúc', 'QCVN 26:2016/BYT · Bảng 1', $limit);
        }
        $add('2.1', 'atm', 'Áp suất tuyệt đối so với khí quyển chuẩn', $tt.' · 2.1', 1);
        // QCVN 03:2019/BYT, Table 1. A missing STEL is not a zero or a TWA fallback.
        $chemicals = [
            ['Aceton', 200, 1000],
            ['Acid acetic', 25, 35],
            ['Acid hydrochloric', 5, 7.5],
            ['Acid sulfuric', 1, 2],
            ['Amonia', 17, 25],
            ['Anilin', 4, null],
            ['Arsenic và hợp chất', 0.01, null],
            ['Arsin', 0.05, null],
            ['Benzen', 5, 15],
            ['n-Butanol', 150, null],
            ['Cadmi và hợp chất', 0.005, null],
            ['Carbon dioxide', 9000, 18000],
            ['Carbon disulfide', 15, 25],
            ['Carbon monoxide', 20, 40],
            ['Carbon tetrachloride', 10, 20],
            ['Chlor', 1.5, 3],
            ['Chloroform', 10, 20],
            ['Chromi (III) (dạng hợp chất)', 0.5, null],
            ['Chromi (VI) (dạng hòa tan trong nước)', 0.01, null],
            ['Chromi (VI) oxide', 0.05, null],
            ['Cobalt và hợp chất', 0.05, null],
            ['Dichloromethan', 50, null],
            ['Đồng và hợp chất (dạng bụi)', 0.5, null],
            ['Đồng và hợp chất (dạng hơi, khói)', 0.1, null],
            ['Ethanol', 1000, 3000],
            ['Fluor', 0.2, 0.4],
            ['Fluoride', 1, null],
            ['Formaldehyde', 0.5, 1],
            ['n-Hexan', 90, null],
            ['Hydro cyanide', 0.3, 0.6],
            ['Hydro sulfide', 10, 15],
            ['Kẽm oxide (dạng khói, bụi)', 5, null],
            ['Mangan và các hợp chất', 0.3, null],
            ['Methanol', 50, 100],
            ['Methyl acetat', 100, 250],
            ['Nhôm và các hợp chất', 2, null],
            ['Nicotin', 0.5, null],
            ['Nitơ dioxide', 5, 10],
            ['Nitơ monoxide', 10, null],
            ['Nitro benzen', 3, null],
            ['Nitro toluen', 11, null],
            ['Phenol', 4, null],
            ['Selen dioxide', 0.1, null],
            ['Selen và các hợp chất', 0.1, null],
            ['Sulfur dioxide', 5, 10],
            ['Toluen', 100, 300],
            ['2,4,6 - Trinitrotoluen (TNT)', 0.1, null],
            ['Vinyl chloride', 1, null],
            ['Xăng', 300, null],
            ['Xylen', 100, 300],
        ];
        foreach ($chemicals as $i => [$name, $twa, $stel]) {
            foreach (['TWA' => $twa, 'STEL' => $stel] as $period => $limit) {
                if ($limit !== null) {
                    $add('3', 'chem-'.($i + 1).'-'.$period, $name.' · '.$period, 'QCVN 03:2019/BYT · STT '.($i + 1), $limit);
                }
            }
        }
        $alkali = 'QĐ 3733/2002/QĐ-BYT · STT 188';
        $add('3', 'naoh', 'NaOH · Hydroxyt kiềm · TWA 8 giờ', $alkali, 0.5);
        $add('3', 'naoh-short', 'NaOH · Hydroxyt kiềm · STEL', $alkali, 1);
        $add('3', 'naoh', 'NaOH · TWA', 'QCVN 31:2026/BYT · STT 27', 2, '2027-04-09');
        $add('3', 'naoh-short', 'NaOH · ngừng áp dụng mức từng lần', 'TT 38/2026/TT-BYT · Điều 2', 1, '2027-04-09', true);
        $dust = 'QCVN 02:2019/BYT · TWA · Bảng ';
        foreach (['toàn phần', 'hô hấp'] as $i => $kind) {
            $add('4', 'silica-'.$i, 'Silic tự do trong bụi '.$kind, $dust.'2', [0.3, 0.1][$i]);
            foreach ([1 => 'talc, nhôm…', 2 => 'xi măng Portland, đá vôi…', 3 => 'gỗ, thảo mộc, động vật…', 4 => 'hữu cơ, vô cơ khác'] as $group => $example) {
                $add('4', "dust-$group-$i", "Bụi không chứa silic · nhóm $group ($example) · $kind", $dust.'3', $group * (2 - $i));
            }
            $add('4', 'coal-'.$i, 'Bụi than ≤ 5% silic tự do · '.$kind, $dust.'5', [3, 2][$i]);
        }
        $add('4', 'cotton', 'Bụi bông', $dust.'4', 1);
        foreach (['8 giờ', '4 giờ', '2 giờ', '1 giờ', '30 phút', '15 phút', '7 phút', '3 phút', '2 phút', '1 phút', '30 giây'] as $i => $duration) {
            $add('5', 'noise-'.$i, 'LAeq · '.$duration.' tiếp xúc', 'QCVN 24:2016/BYT · Bảng 1', 85 + 3 * $i);
        }
        foreach (['Sản xuất trực tiếp' => 85, 'Điều khiển không dùng điện thoại, phòng máy' => 80, 'Điều phối, điều khiển có điện thoại' => 70, 'Hành chính, kế toán' => 65, 'Nghiên cứu, thiết kế, lập trình' => 55] as $place => $limit) {
            $add('5', 'room-'.$limit, $place, 'QCVN 24:2016/BYT · Bảng 2', $limit);
        }
        $vibration = 'QCVN 27:2016/BYT · Bảng ';
        foreach (['Vận chuyển', 'Vận chuyển công nghệ', 'Công nghệ sản xuất'] as $i => $type) {
            $add('6.1', 'z-'.$i, "Rung toàn thân hiệu chỉnh · $type · đứng", 'QCVN 27:2016/BYT · II.2.3', [0.54, 0.27, 0.086][$i]);
            $add('6.1', 'xy-'.$i, "Rung toàn thân hiệu chỉnh · $type · ngang", 'QCVN 27:2016/BYT · II.2.3', [0.38, 0.19, 0.06][$i]);
        }
        foreach (['6.1', '6.2'] as $k => $code) {
            $add($code, 'other', 'Rung cục bộ hiệu chỉnh · tần số khác · 480 phút', 'QCVN 27:2016/BYT · II.1.3', 4);
            foreach ([480 => 1.4, 240 => 2, 120 => 2.8, 60 => 3.9, 30 => 5.6] as $time => $limit) {
                $add($code, 'local-'.$time, "Rung cục bộ hiệu chỉnh · $time phút", $vibration.'2', $limit);
            }
            foreach ([8, 16, 31.5, 63, 125, 250, 500, 1000] as $i => $hz) {
                $add($code, 'octave-'.$i, "Rung cục bộ · dải $hz Hz", $vibration.'1', $k ? ($i ? 1.4 : 2.8) : [1.4, 1.4, 2.7, 5.4, 10.7, 21.3, 42.5, 85][$i]);
            }
            // Table 3 velocities converted from m/s to cm/s.
            foreach ([1, 2, 4, 8, 16, 31.5, 63] as $i => $hz) {
                $add($code, 'vertical-'.$i, "Rung toàn thân đứng · $hz Hz", $vibration.'3', $k ? [20, 7.1, 2.5, 1.3, 1.1, 1.1, 1.1][$i] : [1.1, 0.79, 0.57, 0.6, 1.14, 2.26, 4.49][$i]);
                $add($code, 'horizontal-'.$i, "Rung toàn thân ngang · $hz Hz", $vibration.'3', $k ? [6.3, 3.6, 3.2, 3.2, 3.2, 3.2, 3.2][$i] : [0.39, 0.42, 0.80, 1.62, 3.20, 6.38, 12.76][$i]);
            }
        }
        $radio = 'QCVN 21:2016/BYT · Bảng 1 · trung bình 6 phút';
        foreach (['7.1', '7.2'] as $k => $code) {
            $add($code, 'low', '3–65 kHz', $radio, $k ? 24.6 : 614);
            $add($code, 'mid', 'Trên 65 kHz đến 1 MHz', $radio, $k ? 1.6 : 614, formula: $k ? 'frequency' : '');
            $add($code, 'high', 'Trên 1 đến 10 MHz', $radio, $k ? 1.6 : 614, formula: 'frequency');
            $add($code, 'upper', 'Trên 10 MHz đến 300 GHz', $radio, $k ? 0.16 : 61);
        }
        $power = 'QCVN 25:2016/BYT · Bảng ';
        $add('8.1', 'hours', 'Điện trường · tiếp xúc từ 30 đến 480 phút', $power.'1', 50, formula: 'hours');
        $add('8.2', '8h', 'Từ trường · 8 giờ', $power.'2', 400);
        $add('8.2', 'under2', 'Từ trường · dưới 2 giờ', $power.'2', 4000);

        return $rows;
    }
}
