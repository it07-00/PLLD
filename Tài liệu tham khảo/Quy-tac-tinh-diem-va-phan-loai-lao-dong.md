# Quy tắc tính điểm và phân loại điều kiện lao động (PLLĐ-BC)

> Trích xuất trực tiếp từ bộ máy tính điểm pháp lý của dự án:
> - `app/Domain/Occupation/rules.php`
> - `app/Domain/Occupation/engine.php`
> - `app/Domain/Occupation/EnvironmentStandards.php`
> - Căn cứ pháp lý: **Thông tư 03/2025/TT-BLĐTBXH** (hiệu lực từ 01/04/2025).

---

## 1. Quy mô lấy mẫu doanh nghiệp (Điều 4)

Hàm `sampleSize(N, e)` tính số người tối thiểu cần khảo sát cho một nghề/công việc có tổng số lao động $N$ và sai số cho phép $e$ (%):

$$n = \left\lceil \frac{N}{1 + N \cdot (e / 100)^2} \right\rceil$$

- Khi $N < 1000$: sai số $e \le 20\%$.
- Khi $N \ge 1000$: sai số $e \le 10\%$.
- Số người thực tế trong mẫu phải nằm trong khoảng từ $n$ đến $N$.

---

## 2. Điều kiện hợp lệ của phương án đánh giá

- Phải chọn **ít nhất 06 yếu tố khác nhau** (từ yếu tố 1 đến 23) được tính điểm.
- Phải bảo đảm **đủ cả 03 nhóm**: Nhóm A (vệ sinh môi trường), Nhóm B (tâm sinh lý lao động), Nhóm C (ergonomics – tổ chức lao động).
- Mỗi yếu tố (1–23) chỉ được chọn **01 chỉ tiêu chính**.
- Các dòng có kết quả **KPH** (không phát hiện) hoặc **không vượt giới hạn** (`excluded = true`, 0 điểm) **không được tính vào mẫu số trung bình** và **không được tính vào điều kiện đủ 3 nhóm**.
- Với mỗi người lao động, tổng số phút phân bổ tại các vị trí làm việc phải bằng đúng thời lượng ca.

---

## 3. Cách tính giá trị đầu vào và điểm gốc (`base`)

### 3.1. Điều chỉnh giới hạn quy chuẩn Nhóm A (`EnvironmentStandards::apply`)

Trước khi so sánh với kết quả đo thực tế (`readingMode = raw`), giới hạn gốc $G$ của quy chuẩn có thể được điều chỉnh theo các công thức sau:

| Trường hợp | Điều kiện áp dụng | Công thức điều chỉnh |
|---|---|---|
| **Ca kéo dài theo ngày (TWA)** | Chỉ tiêu `3`, `4` có `adjustable = true`, $8 < h < 24$ (giờ/ngày) | $G_{\text{đc}} = G \times \dfrac{8}{h} \times \dfrac{24 - h}{16}$ |
| **Ca kéo dài theo tuần (TWA)** | Chỉ tiêu `3`, `4` có `adjustable = true`, $40 < H < 168$ (giờ/tuần) | $G_{\text{đc}} = G \times \dfrac{40}{H} \times \dfrac{168 - H}{128}$ |
| **Quy đổi mg/m³ sang ppm** | Chỉ tiêu `3` (hơi/khí `allowPpm = true`, ở 25 °C, 1 atm), phân tử lượng $M > 0$ | $G_{\text{ppm}} = G \times \dfrac{24{,}45}{M}$ |
| **Điện từ trường tần số radio (`7.1`, `7.2`)** | Công thức `frequency` (`mid`: $0{,}065 < f \le 1$ MHz; `high`: $1 < f \le 10$ MHz) | $G_{\text{đc}} = \dfrac{G}{f}$ |
| **Điện trường tần số công nghiệp (`8.1`)** | Công thức `hours`, thời gian $t \in [30, 480]$ phút | $G_{\text{đc}} = \dfrac{50}{t / 60 + 2}$ |

> Không nhân đồng thời hệ số ngày và hệ số tuần cho ca kéo dài; STEL không áp dụng điều chỉnh theo giờ.

### 3.2. Tính kết quả đại diện từ 3 lần đo Nhóm A (`measureResult`)

Mỗi bộ đo nhóm A gồm **03 thời điểm đo tăng dần**. Có thể chọn 1 lần đại diện (`pick = 1 | 2 | 3`) hoặc lấy trung bình 3 lần (`pick = avg`):

- **Nhiệt độ (`1.1.*`) và nồng độ (`3`, `4` chế độ `raw`)**: trung bình cộng $\bar{v} = \dfrac{v_1 + v_2 + v_3}{3}$.
- **Tiếng ồn (`5` chế độ `raw`)**: trung bình năng lượng logarit (`LAeq` 3 khoảng bằng nhau):
  $$L_{\text{eq}} = L_{\max} + 10 \log_{10}\!\left(\frac{1}{3}\sum_{i=1}^{3} 10^{(L_i - L_{\max})/10}\right)$$

### 3.3. Quy đổi số đo thực tế sang mức vượt để tra thang điểm Nhóm A

| Chỉ tiêu | Công thức tính giá trị tra thang điểm | Trường hợp không vượt / KPH |
|---|---|---|
| **Hóa chất (`3`) & Bụi (`4`)** | Tính tỷ số $R = C / G$. Nếu $R > 1$, phần vượt là $E = R - 1 = \dfrac{C - G}{G}$ (lần), đem $E$ tra thang điểm 1–6. (Ở chế độ `converted`, nhập sẵn $R = C/G$ chưa trừ 1). | - `KPH`: 0 điểm, loại khỏi trung bình.<br>- $C \le G$ ($R \le 1$): 0 điểm, loại khỏi trung bình. |
| **Tiếng ồn (`5`)** | $V = C - G$ (dBA), đem $V$ tra thang điểm. | $C \le G$ ($V \le 0$): 0 điểm, loại khỏi trung bình. |
| **Bức xạ nhiệt (`1.3`), Áp suất (`2.1`), Rung (`6.1`, `6.2`), Điện từ trường (`7.1`, `7.2`, `8.1`, `8.2`)** | $V = C - G$, đem $V$ tra thang điểm. | Bắt buộc $V > 0$ (không tự gán điểm khi chưa vượt giới hạn). |
| **Vi khí hậu (`1.1.1a/b/c`, `1.1.2`)** | Tra trực tiếp thang điểm. Sau đó áp dụng **Mục 1.2**: nếu độ ẩm $> 90\%$ **và** tốc độ gió $= 0\text{ m/s}$ thì **cộng thêm 1 điểm** vào điểm gốc (tối đa 6 điểm). | Lưu ý `1.1.1b`: khoảng từ $-10\,^\circ\text{C}$ đến dưới $0\,^\circ\text{C}$ yêu cầu đối chiếu trực tiếp Phụ lục I do ký hiệu gốc `< 0 - 10`. |

### 3.4. Tổng hợp nhiều vị trí làm việc theo thời gian tiếp xúc (`linkedResult`)

Khi một người lao động tiếp xúc với cùng một yếu tố nhóm A tại nhiều vị trí (có cùng điều kiện áp dụng, cùng giới hạn, cùng đơn vị, không chứa `KPH` và chỉ tiêu có căn cứ tổng hợp tuyến tính `weight`):

$$V_{\text{tổng hợp}} = \frac{\sum (V_i \times t_i)}{\sum t_i}$$

- Với hóa chất (`3`) và bụi (`4`), $V_i$ là tỷ số $R_i = C_i / G$; sau khi tính bình quân theo phút mới trừ $1$ để tra thang điểm.
- Tổng thời gian tiếp xúc là $T = \sum t_i$ (phút).

### 3.5. Công thức tính chỉ tiêu Nhóm B & Nhóm C (`scoreAnswer`, `shiftPulse`)

| Kiểu / Chỉ tiêu | Công thức tính giá trị tra thang điểm | Ghi chú |
|---|---|---|
| **Chọn mức (`choice`)** | Chọn trực tiếp mức điểm từ 1 đến 6 theo mô tả định tính. | Ví dụ: `10.1`, `10.2`, `15.1`, `17.4`, `21.1`, `21.3`–`21.5`, `22.1`, `23.1`, `23.2`. |
| **Tăng tỷ lệ (`increase`)**: `14.1`, `14.2`, `17.3` | $\Delta\% = \dfrac{\text{cuối ca} - \text{đầu ca}}{\text{đầu ca}} \times 100$ | Nếu $\Delta\% < 0$ (cải thiện cuối ca) → tính mức bất lợi bằng **0%**. |
| **Giảm tỷ lệ (`decrease`)**: `13`, `15.2` | $\Delta\% = \dfrac{\text{đầu ca} - \text{cuối ca}}{\text{đầu ca}} \times 100$ | Riêng `15.2`: nếu $\Delta\% < 0$ → tính mức bất lợi **0%**. |
| **Hiệu số (`difference`)**: `12.2`, `12.3` | $\Delta = \text{cuối ca} - \text{đầu ca}$ (mmHg) | — |
| **Nhịp tim nhóm (`12.1`)** | Bình quân cộng nhịp tim của toàn bộ người lao động trong mẫu thuộc cùng ca, cùng thời lượng: $\bar{P} = \dfrac{\sum P_i}{n}$. | Không trộn số liệu cá nhân với số liệu đã bình quân. Nếu là số thập phân, giữ nguyên số gốc để truy vết và làm tròn số nguyên gần nhất (`PHP_ROUND_HALF_UP`, ví dụ `85,4 → 85` điểm 3, `85,5 → 86` điểm 4) khi tra thang điểm. |
| **Tỷ lệ người bị ảnh hưởng (`14.3`, `14.4`)** | $\% = \dfrac{\text{số người ảnh hưởng}}{\text{tổng số mẫu}} \times 100$ | — |
| **Cường độ chiếu sáng thiếu (`16.1`)** | $\Delta\text{lux} = \text{lux quy định} - \text{lux đo được}$ | Bắt buộc $\text{lux quy định} > \text{lux đo được}$. |
| **Tần suất thao tác (`18`, `20.1`, `20.2`)** | $V = \dfrac{\text{số lần} \times 60}{\text{thời lượng quan sát (phút)}}$ | Thời lượng quan sát không vượt thời lượng ca. |
| **Thời gian lặp lại thao tác (`19.1`)** | $V = \dfrac{\text{thời lượng quan sát (giây)}}{\text{số chu kỳ}}$ | — |
| **Tỷ lệ thời gian (`17.2`, `21.4`, `21.6`)** | $\% = \dfrac{\text{số phút quan sát}}{\text{thời lượng ca}} \times 100$ | Riêng `21.6` yêu cầu thời gian thao tác **trên 25% ca**. |

---

## 4. Quy tắc hạ điểm theo thời gian tiếp xúc (`adjustment`)

Gọi $t$ là thời gian tiếp xúc thực tế (phút) và $T_{\text{ca}}$ là thời lượng ca làm việc (phút):

1. **Nếu yếu tố có quy định thời gian tiếp xúc cho phép** $T_{\text{cp}}$:
   - Ngưỡng hạ điểm $= 0{,}5 \times T_{\text{cp}}$.
2. **Nếu không có quy định thời gian tiếp xúc cho phép**:
   - **Yếu tố đặc thù** (`short = true`: yếu tố `2`, `3`, `5`, `6`, `7`, `8`, `9` và `10.1`): ngưỡng hạ điểm $= 0{,}25 \times T_{\text{ca}}$ (**25% ca**).
   - **Các yếu tố còn lại** (`short = false`): ngưỡng hạ điểm $= 0{,}50 \times T_{\text{ca}}$ (**50% ca**).

- Nếu $t < \text{ngưỡng hạ điểm}$ → **hạ 01 điểm**: $\text{score} = \text{base} - 1$.
- Nếu $t \ge \text{ngưỡng hạ điểm}$ → giữ nguyên: $\text{score} = \text{base}$.
- Các dòng bị loại (`excluded = true`, 0 điểm) không hạ điểm.

---

## 5. Tính điểm trung bình và xếp loại điều kiện lao động (`grade`)

Tổng điểm của các yếu tố được chọn:

$$S = \sum \text{score}_i$$

Điểm trung bình các yếu tố (chia cho số yếu tố được tính điểm `counted`, không tính các dòng `excluded`):

$$\bar{X} = \frac{S}{\text{counted}}$$

### Bảng phân loại điều kiện lao động (Thông tư 03/2025/TT-BLĐTBXH)

| Điểm trung bình ($\bar{X}$) | Loại điều kiện lao động | Phân loại nghề, công việc |
|---|:---:|---|
| $\bar{X} \le 1{,}01$ | **Loại I** | Không nặng nhọc, không độc hại, không nguy hiểm |
| $1{,}01 < \bar{X} \le 2{,}22$ | **Loại II** | Không nặng nhọc, không độc hại, không nguy hiểm |
| $2{,}22 < \bar{X} \le 3{,}37$ | **Loại III** | Không nặng nhọc, không độc hại, không nguy hiểm |
| $3{,}37 < \bar{X} \le 4{,}56$ | **Loại IV** | **Nặng nhọc, độc hại, nguy hiểm** |
| $4{,}56 < \bar{X} \le 5{,}32$ | **Loại V** | **Đặc biệt nặng nhọc, độc hại, nguy hiểm** |
| $\bar{X} > 5{,}32$ | **Loại VI** | **Đặc biệt nặng nhọc, độc hại, nguy hiểm** |
