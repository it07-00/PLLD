# Tổng hợp các QCVN nhóm A về yếu tố vật lý và bụi

> Trích xuất từ `app/Domain/Occupation/EnvironmentDefaults.php`.
> Mốc áp dụng mặc định trong PLLĐ-BC: từ **01/04/2025**.

## QCVN 26:2016/BYT — Vi khí hậu (Bức xạ nhiệt — Chỉ tiêu 1.3)

| Mã chỉ tiêu | Mã điều kiện | Điều kiện áp dụng | Căn cứ | Giới hạn | Đơn vị | Công thức / Ghi chú |
|---|---|---|---|---:|---|---|
| `1.3` | `heat-35` | Trên 50% diện tích cơ thể tiếp xúc | QCVN 26:2016/BYT · Bảng 1 | 35 | W/m² | — |
| `1.3` | `heat-70` | Trên 25% đến 50% diện tích cơ thể tiếp xúc | QCVN 26:2016/BYT · Bảng 1 | 70 | W/m² | — |
| `1.3` | `heat-100` | Dưới 25% diện tích cơ thể tiếp xúc | QCVN 26:2016/BYT · Bảng 1 | 100 | W/m² | — |

## QCVN 02:2019/BYT — Bụi tại nơi làm việc (Chỉ tiêu 4)

| Mã chỉ tiêu | Mã điều kiện | Điều kiện áp dụng | Căn cứ | Giới hạn | Đơn vị | Công thức / Ghi chú |
|---|---|---|---|---:|---|---|
| `4` | `silica-0` | Silic tự do trong bụi toàn phần | QCVN 02:2019/BYT · TWA · Bảng 2 | 0.3 | mg/m³ | — |
| `4` | `dust-1-0` | Bụi không chứa silic · nhóm 1 (talc, nhôm…) · toàn phần | QCVN 02:2019/BYT · TWA · Bảng 3 | 2 | mg/m³ | — |
| `4` | `dust-2-0` | Bụi không chứa silic · nhóm 2 (xi măng Portland, đá vôi…) · toàn phần | QCVN 02:2019/BYT · TWA · Bảng 3 | 4 | mg/m³ | — |
| `4` | `dust-3-0` | Bụi không chứa silic · nhóm 3 (gỗ, thảo mộc, động vật…) · toàn phần | QCVN 02:2019/BYT · TWA · Bảng 3 | 6 | mg/m³ | — |
| `4` | `dust-4-0` | Bụi không chứa silic · nhóm 4 (hữu cơ, vô cơ khác) · toàn phần | QCVN 02:2019/BYT · TWA · Bảng 3 | 8 | mg/m³ | — |
| `4` | `coal-0` | Bụi than ≤ 5% silic tự do · toàn phần | QCVN 02:2019/BYT · TWA · Bảng 5 | 3 | mg/m³ | — |
| `4` | `silica-1` | Silic tự do trong bụi hô hấp | QCVN 02:2019/BYT · TWA · Bảng 2 | 0.1 | mg/m³ | — |
| `4` | `dust-1-1` | Bụi không chứa silic · nhóm 1 (talc, nhôm…) · hô hấp | QCVN 02:2019/BYT · TWA · Bảng 3 | 1 | mg/m³ | — |
| `4` | `dust-2-1` | Bụi không chứa silic · nhóm 2 (xi măng Portland, đá vôi…) · hô hấp | QCVN 02:2019/BYT · TWA · Bảng 3 | 2 | mg/m³ | — |
| `4` | `dust-3-1` | Bụi không chứa silic · nhóm 3 (gỗ, thảo mộc, động vật…) · hô hấp | QCVN 02:2019/BYT · TWA · Bảng 3 | 3 | mg/m³ | — |
| `4` | `dust-4-1` | Bụi không chứa silic · nhóm 4 (hữu cơ, vô cơ khác) · hô hấp | QCVN 02:2019/BYT · TWA · Bảng 3 | 4 | mg/m³ | — |
| `4` | `coal-1` | Bụi than ≤ 5% silic tự do · hô hấp | QCVN 02:2019/BYT · TWA · Bảng 5 | 2 | mg/m³ | — |
| `4` | `cotton` | Bụi bông | QCVN 02:2019/BYT · TWA · Bảng 4 | 1 | mg/m³ | — |
| `4` | `chrysotile` | Amiăng serpentine · chrysotile | QCVN 02:2019/BYT · TWA · Bảng 1 | 0.1 | sợi/mL | — |
| `4` | `amphibole` | Amiăng amphibole | QCVN 02:2019/BYT · TWA · Bảng 1 | 0 | sợi/mL | Giới hạn 0 sợi/mL. Không thể tính tỷ số. Chuyển người phụ trách chuyên môn đánh giá. |

## QCVN 24:2016/BYT — Tiếng ồn tại nơi làm việc (Chỉ tiêu 5)

| Mã chỉ tiêu | Mã điều kiện | Điều kiện áp dụng | Căn cứ | Giới hạn | Đơn vị | Công thức / Ghi chú |
|---|---|---|---|---:|---|---|
| `5` | `noise-0` | LAeq · 8 giờ tiếp xúc | QCVN 24:2016/BYT · Bảng 1 | 85 | dBA | — |
| `5` | `noise-1` | LAeq · 4 giờ tiếp xúc | QCVN 24:2016/BYT · Bảng 1 | 88 | dBA | — |
| `5` | `noise-2` | LAeq · 2 giờ tiếp xúc | QCVN 24:2016/BYT · Bảng 1 | 91 | dBA | — |
| `5` | `noise-3` | LAeq · 1 giờ tiếp xúc | QCVN 24:2016/BYT · Bảng 1 | 94 | dBA | — |
| `5` | `noise-4` | LAeq · 30 phút tiếp xúc | QCVN 24:2016/BYT · Bảng 1 | 97 | dBA | — |
| `5` | `noise-5` | LAeq · 15 phút tiếp xúc | QCVN 24:2016/BYT · Bảng 1 | 100 | dBA | — |
| `5` | `noise-6` | LAeq · 7 phút tiếp xúc | QCVN 24:2016/BYT · Bảng 1 | 103 | dBA | — |
| `5` | `noise-7` | LAeq · 3 phút tiếp xúc | QCVN 24:2016/BYT · Bảng 1 | 106 | dBA | — |
| `5` | `noise-8` | LAeq · 2 phút tiếp xúc | QCVN 24:2016/BYT · Bảng 1 | 109 | dBA | — |
| `5` | `noise-9` | LAeq · 1 phút tiếp xúc | QCVN 24:2016/BYT · Bảng 1 | 112 | dBA | — |
| `5` | `noise-10` | LAeq · 30 giây tiếp xúc | QCVN 24:2016/BYT · Bảng 1 | 115 | dBA | — |
| `5` | `room-85` | Sản xuất trực tiếp | QCVN 24:2016/BYT · Bảng 2 | 85 | dBA | — |
| `5` | `room-80` | Điều khiển không dùng điện thoại, phòng máy | QCVN 24:2016/BYT · Bảng 2 | 80 | dBA | — |
| `5` | `room-70` | Điều phối, điều khiển có điện thoại | QCVN 24:2016/BYT · Bảng 2 | 70 | dBA | — |
| `5` | `room-65` | Hành chính, kế toán | QCVN 24:2016/BYT · Bảng 2 | 65 | dBA | — |
| `5` | `room-55` | Nghiên cứu, thiết kế, lập trình | QCVN 24:2016/BYT · Bảng 2 | 55 | dBA | — |

## QCVN 27:2016/BYT — Rung tại nơi làm việc (Chỉ tiêu 6.1, 6.2)

| Mã chỉ tiêu | Mã điều kiện | Điều kiện áp dụng | Căn cứ | Giới hạn | Đơn vị | Công thức / Ghi chú |
|---|---|---|---|---:|---|---|
| `6.1` | `z-0` | Rung toàn thân hiệu chỉnh · Vận chuyển · đứng | QCVN 27:2016/BYT · II.2.3 | 0.54 | m/s² | — |
| `6.1` | `xy-0` | Rung toàn thân hiệu chỉnh · Vận chuyển · ngang | QCVN 27:2016/BYT · II.2.3 | 0.38 | m/s² | — |
| `6.1` | `z-1` | Rung toàn thân hiệu chỉnh · Vận chuyển công nghệ · đứng | QCVN 27:2016/BYT · II.2.3 | 0.27 | m/s² | — |
| `6.1` | `xy-1` | Rung toàn thân hiệu chỉnh · Vận chuyển công nghệ · ngang | QCVN 27:2016/BYT · II.2.3 | 0.19 | m/s² | — |
| `6.1` | `z-2` | Rung toàn thân hiệu chỉnh · Công nghệ sản xuất · đứng | QCVN 27:2016/BYT · II.2.3 | 0.086 | m/s² | — |
| `6.1` | `xy-2` | Rung toàn thân hiệu chỉnh · Công nghệ sản xuất · ngang | QCVN 27:2016/BYT · II.2.3 | 0.06 | m/s² | — |
| `6.1` | `other` | Rung cục bộ hiệu chỉnh · tần số khác · 480 phút | QCVN 27:2016/BYT · II.1.3 | 4 | m/s² | — |
| `6.1` | `local-480` | Rung cục bộ hiệu chỉnh · 480 phút | QCVN 27:2016/BYT · Bảng 2 | 1.4 | m/s² | — |
| `6.1` | `local-240` | Rung cục bộ hiệu chỉnh · 240 phút | QCVN 27:2016/BYT · Bảng 2 | 2 | m/s² | — |
| `6.1` | `local-120` | Rung cục bộ hiệu chỉnh · 120 phút | QCVN 27:2016/BYT · Bảng 2 | 2.8 | m/s² | — |
| `6.1` | `local-60` | Rung cục bộ hiệu chỉnh · 60 phút | QCVN 27:2016/BYT · Bảng 2 | 3.9 | m/s² | — |
| `6.1` | `local-30` | Rung cục bộ hiệu chỉnh · 30 phút | QCVN 27:2016/BYT · Bảng 2 | 5.6 | m/s² | — |
| `6.1` | `octave-0` | Rung cục bộ · dải 8 Hz | QCVN 27:2016/BYT · Bảng 1 | 1.4 | m/s² | — |
| `6.1` | `octave-1` | Rung cục bộ · dải 16 Hz | QCVN 27:2016/BYT · Bảng 1 | 1.4 | m/s² | — |
| `6.1` | `octave-2` | Rung cục bộ · dải 31.5 Hz | QCVN 27:2016/BYT · Bảng 1 | 2.7 | m/s² | — |
| `6.1` | `octave-3` | Rung cục bộ · dải 63 Hz | QCVN 27:2016/BYT · Bảng 1 | 5.4 | m/s² | — |
| `6.1` | `octave-4` | Rung cục bộ · dải 125 Hz | QCVN 27:2016/BYT · Bảng 1 | 10.7 | m/s² | — |
| `6.1` | `octave-5` | Rung cục bộ · dải 250 Hz | QCVN 27:2016/BYT · Bảng 1 | 21.3 | m/s² | — |
| `6.1` | `octave-6` | Rung cục bộ · dải 500 Hz | QCVN 27:2016/BYT · Bảng 1 | 42.5 | m/s² | — |
| `6.1` | `octave-7` | Rung cục bộ · dải 1000 Hz | QCVN 27:2016/BYT · Bảng 1 | 85 | m/s² | — |
| `6.1` | `vertical-0` | Rung toàn thân đứng · 1 Hz | QCVN 27:2016/BYT · Bảng 3 | 1.1 | m/s² | — |
| `6.1` | `horizontal-0` | Rung toàn thân ngang · 1 Hz | QCVN 27:2016/BYT · Bảng 3 | 0.39 | m/s² | — |
| `6.1` | `vertical-1` | Rung toàn thân đứng · 2 Hz | QCVN 27:2016/BYT · Bảng 3 | 0.79 | m/s² | — |
| `6.1` | `horizontal-1` | Rung toàn thân ngang · 2 Hz | QCVN 27:2016/BYT · Bảng 3 | 0.42 | m/s² | — |
| `6.1` | `vertical-2` | Rung toàn thân đứng · 4 Hz | QCVN 27:2016/BYT · Bảng 3 | 0.57 | m/s² | — |
| `6.1` | `horizontal-2` | Rung toàn thân ngang · 4 Hz | QCVN 27:2016/BYT · Bảng 3 | 0.8 | m/s² | — |
| `6.1` | `vertical-3` | Rung toàn thân đứng · 8 Hz | QCVN 27:2016/BYT · Bảng 3 | 0.6 | m/s² | — |
| `6.1` | `horizontal-3` | Rung toàn thân ngang · 8 Hz | QCVN 27:2016/BYT · Bảng 3 | 1.62 | m/s² | — |
| `6.1` | `vertical-4` | Rung toàn thân đứng · 16 Hz | QCVN 27:2016/BYT · Bảng 3 | 1.14 | m/s² | — |
| `6.1` | `horizontal-4` | Rung toàn thân ngang · 16 Hz | QCVN 27:2016/BYT · Bảng 3 | 3.2 | m/s² | — |
| `6.1` | `vertical-5` | Rung toàn thân đứng · 31.5 Hz | QCVN 27:2016/BYT · Bảng 3 | 2.26 | m/s² | — |
| `6.1` | `horizontal-5` | Rung toàn thân ngang · 31.5 Hz | QCVN 27:2016/BYT · Bảng 3 | 6.38 | m/s² | — |
| `6.1` | `vertical-6` | Rung toàn thân đứng · 63 Hz | QCVN 27:2016/BYT · Bảng 3 | 4.49 | m/s² | — |
| `6.1` | `horizontal-6` | Rung toàn thân ngang · 63 Hz | QCVN 27:2016/BYT · Bảng 3 | 12.76 | m/s² | — |
| `6.2` | `other` | Rung cục bộ hiệu chỉnh · tần số khác · 480 phút | QCVN 27:2016/BYT · II.1.3 | 4 | cm/s | — |
| `6.2` | `local-480` | Rung cục bộ hiệu chỉnh · 480 phút | QCVN 27:2016/BYT · Bảng 2 | 1.4 | cm/s | — |
| `6.2` | `local-240` | Rung cục bộ hiệu chỉnh · 240 phút | QCVN 27:2016/BYT · Bảng 2 | 2 | cm/s | — |
| `6.2` | `local-120` | Rung cục bộ hiệu chỉnh · 120 phút | QCVN 27:2016/BYT · Bảng 2 | 2.8 | cm/s | — |
| `6.2` | `local-60` | Rung cục bộ hiệu chỉnh · 60 phút | QCVN 27:2016/BYT · Bảng 2 | 3.9 | cm/s | — |
| `6.2` | `local-30` | Rung cục bộ hiệu chỉnh · 30 phút | QCVN 27:2016/BYT · Bảng 2 | 5.6 | cm/s | — |
| `6.2` | `octave-0` | Rung cục bộ · dải 8 Hz | QCVN 27:2016/BYT · Bảng 1 | 2.8 | cm/s | — |
| `6.2` | `octave-1` | Rung cục bộ · dải 16 Hz | QCVN 27:2016/BYT · Bảng 1 | 1.4 | cm/s | — |
| `6.2` | `octave-2` | Rung cục bộ · dải 31.5 Hz | QCVN 27:2016/BYT · Bảng 1 | 1.4 | cm/s | — |
| `6.2` | `octave-3` | Rung cục bộ · dải 63 Hz | QCVN 27:2016/BYT · Bảng 1 | 1.4 | cm/s | — |
| `6.2` | `octave-4` | Rung cục bộ · dải 125 Hz | QCVN 27:2016/BYT · Bảng 1 | 1.4 | cm/s | — |
| `6.2` | `octave-5` | Rung cục bộ · dải 250 Hz | QCVN 27:2016/BYT · Bảng 1 | 1.4 | cm/s | — |
| `6.2` | `octave-6` | Rung cục bộ · dải 500 Hz | QCVN 27:2016/BYT · Bảng 1 | 1.4 | cm/s | — |
| `6.2` | `octave-7` | Rung cục bộ · dải 1000 Hz | QCVN 27:2016/BYT · Bảng 1 | 1.4 | cm/s | — |
| `6.2` | `vertical-0` | Rung toàn thân đứng · 1 Hz | QCVN 27:2016/BYT · Bảng 3 | 20 | cm/s | — |
| `6.2` | `horizontal-0` | Rung toàn thân ngang · 1 Hz | QCVN 27:2016/BYT · Bảng 3 | 6.3 | cm/s | — |
| `6.2` | `vertical-1` | Rung toàn thân đứng · 2 Hz | QCVN 27:2016/BYT · Bảng 3 | 7.1 | cm/s | — |
| `6.2` | `horizontal-1` | Rung toàn thân ngang · 2 Hz | QCVN 27:2016/BYT · Bảng 3 | 3.6 | cm/s | — |
| `6.2` | `vertical-2` | Rung toàn thân đứng · 4 Hz | QCVN 27:2016/BYT · Bảng 3 | 2.5 | cm/s | — |
| `6.2` | `horizontal-2` | Rung toàn thân ngang · 4 Hz | QCVN 27:2016/BYT · Bảng 3 | 3.2 | cm/s | — |
| `6.2` | `vertical-3` | Rung toàn thân đứng · 8 Hz | QCVN 27:2016/BYT · Bảng 3 | 1.3 | cm/s | — |
| `6.2` | `horizontal-3` | Rung toàn thân ngang · 8 Hz | QCVN 27:2016/BYT · Bảng 3 | 3.2 | cm/s | — |
| `6.2` | `vertical-4` | Rung toàn thân đứng · 16 Hz | QCVN 27:2016/BYT · Bảng 3 | 1.1 | cm/s | — |
| `6.2` | `horizontal-4` | Rung toàn thân ngang · 16 Hz | QCVN 27:2016/BYT · Bảng 3 | 3.2 | cm/s | — |
| `6.2` | `vertical-5` | Rung toàn thân đứng · 31.5 Hz | QCVN 27:2016/BYT · Bảng 3 | 1.1 | cm/s | — |
| `6.2` | `horizontal-5` | Rung toàn thân ngang · 31.5 Hz | QCVN 27:2016/BYT · Bảng 3 | 3.2 | cm/s | — |
| `6.2` | `vertical-6` | Rung toàn thân đứng · 63 Hz | QCVN 27:2016/BYT · Bảng 3 | 1.1 | cm/s | — |
| `6.2` | `horizontal-6` | Rung toàn thân ngang · 63 Hz | QCVN 27:2016/BYT · Bảng 3 | 3.2 | cm/s | — |

## QCVN 21:2016/BYT — Điện từ trường tần số cao (Chỉ tiêu 7.1, 7.2)

| Mã chỉ tiêu | Mã điều kiện | Điều kiện áp dụng | Căn cứ | Giới hạn | Đơn vị | Công thức / Ghi chú |
|---|---|---|---|---:|---|---|
| `7.1` | `low` | 3–65 kHz | QCVN 21:2016/BYT · Bảng 1 · trung bình 6 phút | 614 | V/m | — |
| `7.1` | `mid` | Trên 65 kHz đến 1 MHz | QCVN 21:2016/BYT · Bảng 1 · trung bình 6 phút | 614 | V/m | — |
| `7.1` | `high` | Trên 1 đến 10 MHz | QCVN 21:2016/BYT · Bảng 1 · trung bình 6 phút | 614 | V/m | Công thức: `frequency` |
| `7.1` | `upper` | Trên 10 MHz đến 300 GHz | QCVN 21:2016/BYT · Bảng 1 · trung bình 6 phút | 61 | V/m | — |
| `7.2` | `low` | 3–65 kHz | QCVN 21:2016/BYT · Bảng 1 · trung bình 6 phút | 24.6 | A/m | — |
| `7.2` | `mid` | Trên 65 kHz đến 1 MHz | QCVN 21:2016/BYT · Bảng 1 · trung bình 6 phút | 1.6 | A/m | Công thức: `frequency` |
| `7.2` | `high` | Trên 1 đến 10 MHz | QCVN 21:2016/BYT · Bảng 1 · trung bình 6 phút | 1.6 | A/m | Công thức: `frequency` |
| `7.2` | `upper` | Trên 10 MHz đến 300 GHz | QCVN 21:2016/BYT · Bảng 1 · trung bình 6 phút | 0.16 | A/m | — |

## QCVN 25:2016/BYT — Điện từ trường tần số công nghiệp (Chỉ tiêu 8.1, 8.2)

| Mã chỉ tiêu | Mã điều kiện | Điều kiện áp dụng | Căn cứ | Giới hạn | Đơn vị | Công thức / Ghi chú |
|---|---|---|---|---:|---|---|
| `8.1` | `hours` | Điện trường · tiếp xúc từ 30 đến 480 phút | QCVN 25:2016/BYT · Bảng 1 | 50 | kV/m | Công thức: `hours` |
| `8.2` | `8h` | Từ trường · 8 giờ | QCVN 25:2016/BYT · Bảng 2 | 400 | A/m | — |
| `8.2` | `under2` | Từ trường · dưới 2 giờ | QCVN 25:2016/BYT · Bảng 2 | 4000 | A/m | — |
