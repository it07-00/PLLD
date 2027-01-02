<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Domain\Occupation\EvidenceReview;

use function App\Domain\Occupation\occCatalog;

use App\Domain\Occupation\ReferenceSheet;
use PHPUnit\Framework\TestCase;

final class EvidenceReviewTest extends TestCase
{
    public function test_survey_reviews_the_original_percent_and_label_without_adjusting_the_score(): void
    {
        $rules = occCatalog();
        $form = ['answers' => [
            '14.1' => ['value' => '349,2', 'end' => '463,8', 'reportedPercent' => '9,79'],
            '15.1' => ['value' => 2, 'note' => 'Giải quyết công việc phức tạp.'],
            '15.2' => ['value' => 3, 'end' => 2, 'reportedPercent' => '33,33'],
            '22.1' => ['value' => 4, 'sourceCode' => '22.2'],
            '22.2' => ['value' => 8, 'note' => '3 ca, có ca đêm'],
        ]];
        $answers = EvidenceReview::survey($rules, $form, 480)['answers'];
        $this->assertSame(4, $answers['14.1']['base']);
        $this->assertStringContainsString('32.82%', $answers['14.1']['warnings']['percent']);
        $this->assertSame(2, $answers['15.1']['base']);
        $this->assertArrayHasKey('description', $answers['15.1']['warnings']);
        $this->assertSame([], $answers['15.2']['warnings']);
        $this->assertArrayHasKey('shift', $answers['22.1']['warnings']);
        $this->assertArrayHasKey('shift', $answers['22.2']['warnings']);
    }

    public function test_partial_checks_compare_available_lines_and_final_checks_detect_omissions(): void
    {
        $old = ['base' => 4, 'minus' => 1, 'score' => 3];
        $reference = ['rows' => ['14.1' => $old, '15.1' => $old]];
        $check = ['lines' => [['code' => '14.1', 'base' => 3, 'minus' => 0, 'score' => 3]]];
        $this->assertSame(['14.1'], array_column(ReferenceSheet::differences($reference, $check), 'code'));
        $check['level'] = 'III';
        $this->assertSame(['14.1', '15.1'], array_column(ReferenceSheet::differences($reference, $check), 'code'));
    }
}
