> User-approved API report example, copied from US-OPP-023.1. This bundled snapshot illustrates report structure, endpoint mappings and requirement gaps. Evidence paths are illustrative text, not dependencies or instructions to inspect this example story. Reassess all facts for the requested story.

# US-OPP-023.1 — Hiện trạng backend và API

Nguồn yêu cầu: US-OPP-023.1-Edit-Original-Claim-Request-Data-and-Revalidate.md (`docs/requirement/user-stories/US-OPP-023.1/US-OPP-023.1-Edit-Original-Claim-Request-Data-and-Revalidate.md`); V0.1 và ghi chú BA ngày 05/11/2026. Ngày đánh giá 06/11/2026; nhánh `main`, commit `80c39193`, mã ứng dụng chưa có thay đổi cục bộ. draft API contract (`docs/requirement/user-stories/US-OPP-023.1/us-opp-023.1-edit-claim-request.md`) tự ghi là hợp đồng đích dạng nháp, không chứng minh đã triển khai trên máy chủ.

Không có mã backend tại vị trí mà hướng dẫn kho nêu (`D:/iSuite/backend/isu-operation-portal-api`). Chưa xác minh bộ định tuyến/controller, validator, service, repository, cơ sở dữ liệu, giao dịch, dịch vụ phụ thuộc hoặc phản hồi thực tế. Các hàm FE và đường dẫn dưới đây là điểm tìm kiếm để nhóm backend tra cứu, không phải tên handler backend đã kiểm chứng. Mọi JSON là ví dụ tổng hợp theo DTO/mã FE hoặc mock, không phải dữ liệu cá nhân hay phản hồi lấy từ máy chủ.

Quy ước tham số chung: mọi id trên đường dẫn là chuỗi định danh bắt buộc, FE không tự xác minh định dạng UUID. Header Authorization: Bearer được httpClient thêm khi có token; yêu cầu xác thực thật của máy chủ chưa kiểm chứng. PUT có thân JSON; không có tham số truy vấn trong ba lệnh lưu. Với danh sách, page/pageSize là số được toApiQuery chuyển thành chuỗi; q/sort/includeInactive là tùy chọn, bộ lọc dùng filter[tên]. LookupField gọi danh sách khi mở, tìm kiếm trễ 250 ms và đọc bản ghi đã chọn để hiển thị tên. Không suy ra giới hạn backend từ giới hạn FE.

## Endpoint 1: GET /api/v1/claim-requests/{id}/edit-context

### Component sử dụng

1.1, 1.2, 1.3, 1.4, 2.3, 3.1, 3.2, 3.4, 3.5, 4.1, 4.2, 4.3, 4.4, 4.6, 5.1, 5.2, 5.3, 5.4, 5.5, 6.1

### Trường dữ liệu hiển thị

- 1.1, 1.2, 1.4: `eventTreatment.canEdit`, `eventTreatment.lockReason` → ẩn/vô hiệu hóa Edit và thông báo khóa; 1.3: `payees[].payeeId`, `payees[].canEdit` → quyền sửa đúng payee.
- 2.3: `affectedCases[].name` → danh sách số hiệu Claim Case trong banner; `affectedCases[].id` dùng nhận diện.
- 3.1, 3.2, 3.4, 3.5, 4.1–4.4, 4.6: `eventTreatment.lockedFields[]` → khóa trường theo tên; giá trị hiện tại của các trường này được đọc từ endpoint 5/7/19, không từ context.
- 5.1: `payees[].payeeCustomer.id/name`, `payees[].payeeLocked`; 5.2: `payees[].bankId`; 5.3: `payees[].branchId`; 5.4: `payees[].accountNumberMasked`; 5.5: `payees[].accountHolder.id/name` → prefill/nhãn và khóa Cashless. Các giá trị này cũng là baseline cho 6.1.
- `rowVersion` và `payees[].rowVersion` được giữ làm token ghi, không hiển thị. `claimForm`/`payees[].holderMatch`/`verificationStatus` có trong hợp đồng nhưng không được coi là đầu vào hiển thị trực tiếp nếu UI đang dùng khóa context hoặc phép tính nháp khác.

### Mục đích

Nhóm 1, 2.3, 5; BR-01/03/04/08/13/16, AC1/2: tải ngữ cảnh trên trang yêu cầu và Overview; bật khi id không rỗng.

Điểm vào FE/mock đã đọc: claimRequestApi (`src/features/claimRequest/api/claimRequestApi.ts`); claimEditHandlers (`src/mocks/claimRequest/claimEdit.handlers.ts`). Đây là đầu mối tra cứu backend, không phải handler máy chủ đã xác minh.

### Tham số

Path id bắt buộc. Không có query. Header theo quy ước chung.

### Request

Không có thân yêu cầu.

### Response

```json
{
  "claimRequestId": "request-01",
  "rowVersion": 7,
  "claimForm": 100000001,
  "eventTreatment": {
    "canEdit": true,
    "lockReason": null,
    "lockedFields": []
  },
  "affectedCases": [
    {
      "id": "case-01",
      "name": "CLM261004003"
    }
  ],
  "payees": [
    {
      "payeeId": "payee-01",
      "rowVersion": 7,
      "canEdit": true,
      "payeeLocked": false,
      "payeeCustomer": {
        "id": "customer-01",
        "name": "Khách hàng mẫu"
      },
      "bankId": "bank-01",
      "branchId": "branch-01",
      "accountNumberMasked": "0071 •••• 2214",
      "accountHolder": {
        "id": "customer-01",
        "name": "Khách hàng mẫu"
      },
      "holderMatch": true,
      "verificationStatus": null
    }
  ]
}
```

Ví dụ tổng hợp theo hợp đồng FE/mock; bản chiếu được nêu trong logic khi lược bỏ trường không liên quan. Các PUT có HTTP 200 được FE kiểm tra và mock trả; status thành công thật của máy chủ chưa được xác minh. Không thêm envelope ngoài DTO.

### Logic nghiệp vụ

useClaimEditContext có staleTime Infinity, retry=false, không tự đọc lại khi đổi tiêu điểm. eventTreatment.canEdit/lockReason điều khiển event/treatment; payees[].canEdit/payeeLocked và rowVersion điều khiển payee; affectedCases cung cấp banner. Mock chỉ lấy case/payee hoạt động. rowVersion yêu cầu dùng cho event/treatment, phiên bản từng payee dùng cho lưu payee.

Chưa xác minh thực thi phía máy chủ, lớp lưu trữ, ranh giới giao dịch hoặc phụ thuộc bên ngoài.

### Xử lý lỗi

FE vô hiệu hóa Edit khi đang tải/lỗi/thiếu dòng, cung cấp đọc lại; NO_PERMISSION ẩn nút. Chưa xác minh trạng thái và mã lỗi của máy chủ.


## Endpoint 2: PUT /api/v1/claim-requests/{id}/event

### Component sử dụng

7.2, 7.3, 7.4

### Trường dữ liệu hiển thị

- 7.3: `outcome` → Changes saved / Saved with warnings.
- 7.4: `checks[].key/result/reference/isWarning` → từng kết quả và tham chiếu; `effects.assessmentClearedCases[]` → cảnh báo các case bị ảnh hưởng.
- 7.2: phản hồi lỗi `title`, `detail`, `errors` → ApiError và lỗi dưới trường.
- `rowVersion`, `changes[]` có trong kết quả nhưng không được dùng để prefill lại form ngay. 3.1/3.2/3.4/3.5 và 6.3/6.4 là nguồn request, không phải consumer trực tiếp của response PUT. Dữ liệu card chỉ đọc lại qua endpoint 5/19 sau Close (7.5).

### Mục đích

Nhóm 3, 6, 7; BR-02/05/06/08/09/11/12/16, AC3–6/9: chỉ gọi khi có thay đổi hợp lệ, quyền/ngữ cảnh cho phép và Reason/Note đầy đủ.

Điểm vào FE/mock đã đọc: OriginalClaimEditor (`src/pages/claimRequest/tabs/EditEventSheet.tsx`); claimRequestApi (`src/features/claimRequest/api/claimRequestApi.ts`); claimEditHandlers (`src/mocks/claimRequest/claimEdit.handlers.ts`). Đây là đầu mối tra cứu backend, không phải handler máy chủ đã xác minh.

### Tham số

Path id bắt buộc. Không query. rowVersion số bắt buộc; claimEventType số bắt buộc (100000000 Accident, 100000001 Illness); eventDate ngày ISO bắt buộc; claimantId chuỗi bắt buộc; claimCauseDetail chuỗi hoặc null; reasonCode chuỗi bắt buộc thuộc bốn mã trong ClaimEditConfirmation; note chuỗi không trắng bắt buộc. Header Authorization và thân JSON.

### Request

```json
{
  "rowVersion": 7,
  "claimEventType": 100000001,
  "eventDate": "2026-10-03",
  "claimantId": "customer-01",
  "claimCauseDetail": "Mô tả đã điều chỉnh",
  "reasonCode": "SOURCE_DATA_INCORRECT",
  "note": "Đối chiếu chứng từ mẫu"
}
```

### Response

```json
{
  "outcome": "SAVED",
  "rowVersion": 8,
  "changes": [
    {
      "field": "claimCauseDetail",
      "label": "Event description",
      "previousValue": "Mô tả trước",
      "updatedValue": "Mô tả đã điều chỉnh"
    }
  ],
  "checks": [],
  "effects": {
    "assessmentClearedCases": [],
    "payee": null
  }
}
```

Ví dụ tổng hợp theo hợp đồng FE/mock; bản chiếu được nêu trong logic khi lược bỏ trường không liên quan. Các PUT có HTTP 200 được FE kiểm tra và mock trả; status thành công thật của máy chủ chưa được xác minh. Không thêm envelope ngoài DTO.

### Logic nghiệp vụ

3.1→event.claimEventType→claimEventType; 3.2→event.eventDate→eventDate; 3.4→event.claimantId→claimantId; 3.5→eventDescription→claimCauseDetail (rỗng thành null); 6.3/6.4→reasonCode/note.trim(). Không gửi requester, nguồn, claim form hoặc life assured. FE kiểm tra ngày ≤ hôm nay/receiveDate/inHospital, claimant nằm trong tập tùy chọn; giới hạn mô tả 5000, note 2000. Mock kiểm tra trước khi cập nhật; hai trường type/date chọn danh sách kiểm tra dựng sẵn, các trường còn lại không. Ví dụ đổi riêng mô tả nên checks rỗng.

Chưa xác minh thực thi phía máy chủ, lớp lưu trữ, ranh giới giao dịch hoặc phụ thuộc bên ngoài.

### Xử lý lỗi

Mock trả 400 title="One or more validation errors occurred." kèm errors khi dữ liệu sai; 400 CLM-ED-005 claimant sai, CLM-ED-007 không đổi, CLM-ED-006 lỗi cấu hình kiểm tra; 403 Forbidden; 409 CLM-ED-003 đã resolved, Concurrency.Conflict, CLM-ED-004 trường khóa. Đây là nhánh mock, không phải cam kết máy chủ. FE yêu cầu HTTP 200 và cấu trúc kết quả hợp lệ; 204 không tương thích. Sau xung đột đọc lại dữ liệu nhất quán trước khi thử lại rõ ràng.

Ví dụ hình dạng lỗi trường của mock (không phải phản hồi máy chủ đã thu thập):

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1",
  "title": "One or more validation errors occurred.",
  "status": 400,
  "errors": {
    "note": [
      "Enter a note explaining the change."
    ]
  }
}
```

Ở đây chuỗi lỗi được giữ nguyên theo wire mock. toApiError (`src/shared/api/apiError.ts`) lấy code từ title khi không có code/errorCode/error, đưa errors dạng đối tượng mảng chuỗi vào details. Editor chuẩn hóa tên khóa trường rồi đặt thông báo dưới trường; ApiError là đối tượng FE, không phải envelope JSON của máy chủ. Lỗi problem() khác có type/title/status/detail và với 400 còn có errors dạng mảng code/description; không được coi mảng đó là details lỗi trường.


## Endpoint 3: PUT /api/v1/claim-requests/{id}/treatment

### Component sử dụng

7.2, 7.3, 7.4

### Trường dữ liệu hiển thị

- 7.3: `outcome` → trạng thái lưu; 7.4: `checks[].key/result/reference/isWarning`, `effects.assessmentClearedCases[]` → kết quả/cảnh báo.
- 7.2: `title`, `detail`, `errors` → lỗi banner và lỗi trường, gồm `icdIds`.
- 4.1–4.4/4.6 và 6.3/6.4 chỉ cấp dữ liệu request. Giá trị điều trị/ICD của card được đọc lại qua endpoint 5/7/19 sau Close; `changes[]` không được render thành một Changes block mới từ response PUT.

### Mục đích

Nhóm 4, 6, 7; BR-05–09/11/12/16, AC3–6/9: lưu cả điều trị và tập ICD trong một lần; không gọi khi ICD chưa tải xong, lỗi hoặc rỗng.

Điểm vào FE/mock đã đọc: OriginalClaimEditor (`src/pages/claimRequest/tabs/EditEventSheet.tsx`); TreatmentDiagnosisFields (`src/pages/claimRequest/tabs/TreatmentDiagnosisFields.tsx`); claimEditHandlers (`src/mocks/claimRequest/claimEdit.handlers.ts`); claimRequestApi (`src/features/claimRequest/api/claimRequestApi.ts`). Đây là đầu mối tra cứu backend, không phải handler máy chủ đã xác minh.

### Tham số

Path id bắt buộc. rowVersion số; healthcareBenefit số (100000000/1/2 cho Inpatient/Outpatient/Dental; giữ Maternity 100000003 nếu đang có); hospitalNameId chuỗi bắt buộc; inHospital/outHospital ngày ISO hoặc null, bắt buộc khi inpatient; icdIds mảng chuỗi không rỗng; reasonCode/note bắt buộc. Không query; header chung.

### Request

```json
{
  "rowVersion": 7,
  "healthcareBenefit": 100000000,
  "hospitalNameId": "provider-01",
  "inHospital": "2026-10-03",
  "outHospital": "2026-10-05",
  "icdIds": [
    "icd-01"
  ],
  "reasonCode": "PER_ORIGINAL_DOCUMENTS",
  "note": "Đối chiếu giấy ra viện mẫu"
}
```

### Response

```json
{
  "outcome": "SAVED",
  "rowVersion": 8,
  "changes": [
    {
      "field": "outHospital",
      "label": "Discharge date",
      "previousValue": "2026-10-04",
      "updatedValue": "2026-10-05"
    }
  ],
  "checks": [
    {
      "key": "BENEFIT_MAPPING",
      "result": "NO_CHANGE",
      "reference": null,
      "isWarning": false
    }
  ],
  "effects": {
    "assessmentClearedCases": [],
    "payee": null
  }
}
```

Ví dụ tổng hợp theo hợp đồng FE/mock; bản chiếu được nêu trong logic khi lược bỏ trường không liên quan. Các PUT có HTTP 200 được FE kiểm tra và mock trả; status thành công thật của máy chủ chưa được xác minh. Không thêm envelope ngoài DTO.

### Logic nghiệp vụ

4.1→healthcareBenefit; 4.2→hospitalNameId; 4.3/4.4→inHospital/outHospital, rỗng thành null; 4.6–4.8→toàn bộ treatment.icdIds, không chỉ ICD mới. Mock thay toàn bộ liên kết ICD của yêu cầu, giữ liên kết các yêu cầu khác. 4.5 chỉ tính nháp Discharge−Admission+1. Mock kiểm tra provider tồn tại, ICD tồn tại/không trùng và điều kiện ngày trước khi ghi. Ngày/ICD đổi kích hoạt checks dựng sẵn; chỉ care/provider đổi không kích hoạt. Response là bản chiếu minh họa một check, không khẳng định máy chủ đã thực thi đủ sáu check.

Chưa xác minh thực thi phía máy chủ, lớp lưu trữ, ranh giới giao dịch hoặc phụ thuộc bên ngoài.

### Xử lý lỗi

Các nhánh quyền/resolved/phiên bản/trường khóa/không đổi tương tự endpoint event; lỗi trường có errors healthcareBenefit, hospitalNameId, inHospital, outHospital, icdIds. FE giữ ICD nháp, gắn lỗi dưới bảng và chặn thử lại nếu đọc lại xung đột thất bại. Mã/lỗi thật và tính nguyên tử chưa xác minh.

Ví dụ hình dạng lỗi trường của mock (không phải phản hồi máy chủ đã thu thập):

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1",
  "title": "One or more validation errors occurred.",
  "status": 400,
  "errors": {
    "note": [
      "Enter a note explaining the change."
    ]
  }
}
```

Ở đây chuỗi lỗi được giữ nguyên theo wire mock. toApiError (`src/shared/api/apiError.ts`) lấy code từ title khi không có code/errorCode/error, đưa errors dạng đối tượng mảng chuỗi vào details. Editor chuẩn hóa tên khóa trường rồi đặt thông báo dưới trường; ApiError là đối tượng FE, không phải envelope JSON của máy chủ. Lỗi problem() khác có type/title/status/detail và với 400 còn có errors dạng mảng code/description; không được coi mảng đó là details lỗi trường.


## Endpoint 4: PUT /api/v1/claim-requests/{id}/payees/{payeeId}

### Component sử dụng

7.2, 7.3, 7.4

### Trường dữ liệu hiển thị

- 7.3: `outcome` → trạng thái lưu.
- 7.4: `effects.payee.holderMatch`, `verificationStatus`, `paymentOrdersUpdated`, `bankAccountCreated` → khớp người nhận, xác thực lại, số lệnh chi và thông báo tạo tài khoản. Nhánh Cashless có thể ẩn holder-match.
- 7.2: `title`, `detail`, `errors` → lỗi banner/trường.
- 5.1–5.5 và 6.3/6.4 là nguồn request; không dùng response để prefill lại các trường ngay. Số tài khoản ở `changes[].previousValue/updatedValue` đã che trong mock nhưng danh sách changes này không được render trực tiếp ở màn kết quả. Sau Close, context và payee được đọc lại.

### Mục đích

Nhóm 5–7; BR-05/08/09/13–16, AC4/7/9: lưu đúng dòng payee mở panel; trạng thái Resolved của yêu cầu không tự cấm payee.

Điểm vào FE/mock đã đọc: PaymentEditor (`src/pages/claimRequest/tabs/EditPaymentSheet.tsx`); payeeEditHandlers (`src/mocks/claimRequest/payeeEdit.handlers.ts`); claimRequestApi (`src/features/claimRequest/api/claimRequestApi.ts`). Đây là đầu mối tra cứu backend, không phải handler máy chủ đã xác minh.

### Tham số

Path id/payeeId chuỗi bắt buộc. rowVersion là phiên bản payee; payeeCustomerId bắt buộc; bankId/branchId/accountHolderId chuỗi hoặc null, bắt buộc theo phương thức; accountNumber chuỗi hoặc null; reasonCode/note bắt buộc. Account nhập mới chỉ 1–100 chữ số; null giữ số hiện tại. Không query; header chung.

### Request

```json
{
  "rowVersion": 7,
  "payeeCustomerId": "customer-01",
  "bankId": "bank-01",
  "branchId": "branch-01",
  "accountNumber": "007100998877",
  "accountHolderId": "customer-01",
  "reasonCode": "OTHER",
  "note": "Điều chỉnh tài khoản mẫu"
}
```

### Response

```json
{
  "outcome": "SAVED_WITH_WARNINGS",
  "rowVersion": 8,
  "changes": [
    {
      "field": "accountNumber",
      "label": "Account no.",
      "previousValue": "0071 •••• 2214",
      "updatedValue": "0071 •••• 8877"
    }
  ],
  "checks": [],
  "effects": {
    "assessmentClearedCases": [],
    "payee": {
      "verificationStatus": "PENDING_REVERIFICATION",
      "holderMatch": true,
      "paymentOrdersUpdated": 0,
      "bankAccountCreated": false
    }
  }
}
```

Ví dụ tổng hợp theo hợp đồng FE/mock; bản chiếu được nêu trong logic khi lược bỏ trường không liên quan. Các PUT có HTTP 200 được FE kiểm tra và mock trả; status thành công thật của máy chủ chưa được xác minh. Không thêm envelope ngoài DTO.

### Logic nghiệp vụ

5.1→payeeCustomerId, 5.2→bankId, 5.3→branchId, 5.4→accountNumber, 5.5→accountHolderId. Cash giữ các id hiện tại; số chưa nhập gửi null. Không gửi bankAccountId hoặc số đang che. Cashless lấy payeeLocked từ ngữ cảnh; đổi Bank xóa Branch. Holder-match so sánh id, không phải xác thực tài khoản. Mock chỉ cập nhật recipient/bank/branch và bản chiếu số che/chủ tài khoản; đặt pending khi chi tiết ngân hàng đổi, không thực sự cập nhật lệnh chi hoặc tạo tài khoản. FE hiển thị effects.payee và bắt buộc nó có trong kết quả.

Chưa xác minh thực thi phía máy chủ, lớp lưu trữ, ranh giới giao dịch hoặc phụ thuộc bên ngoài.

### Xử lý lỗi

Mock: 404 Payee.NotFound nếu khác yêu cầu/không hoạt động, 403 Forbidden, 400 title="One or more validation errors occurred.", 409 Concurrency.Conflict, 400 CLM-ED-008 nếu đổi payee Cashless, CLM-ED-007 nếu không đổi. CLM-ED-009/010 có nhánh trình bày FE và dữ liệu kịch bản, không chứng minh lỗi backend hoặc quyết định P2. FE giữ draft, tải lại payee/context khi xung đột và chặn lưu khi đọc lại lỗi.

Ví dụ hình dạng lỗi trường của mock (không phải phản hồi máy chủ đã thu thập):

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1",
  "title": "One or more validation errors occurred.",
  "status": 400,
  "errors": {
    "note": [
      "Enter a note explaining the change."
    ]
  }
}
```

Ở đây chuỗi lỗi được giữ nguyên theo wire mock. toApiError (`src/shared/api/apiError.ts`) lấy code từ title khi không có code/errorCode/error, đưa errors dạng đối tượng mảng chuỗi vào details. Editor chuẩn hóa tên khóa trường rồi đặt thông báo dưới trường; ApiError là đối tượng FE, không phải envelope JSON của máy chủ. Lỗi problem() khác có type/title/status/detail và với 400 còn có errors dạng mảng code/description; không được coi mảng đó là details lỗi trường.


## Endpoint 5: GET /api/v1/claim-requests/{id}

### Component sử dụng

1.4, 2.1, 3.1, 3.2, 3.4, 3.5, 3.6, 4.1, 4.2, 4.3, 4.4, 4.5, 6.1

### Trường dữ liệu hiển thị

- 1.4: dữ liệu request sẵn sàng mới cho mở panel; 2.1: `name`, `claimSource` → ngữ cảnh.
- 3.1: `claimEventType`; 3.2: `eventDate`, `receiveDate`, `inHospital`; 3.4: `claimantId`; 3.5: `claimCauseDetail` → giá trị hiện tại và điều kiện kiểm tra.
- 3.6: `claimCaseType`, `claimSource` → nhãn read-only; thông tin life assured đọc từ endpoint 19.
- 4.1: `healthcareBenefit`; 4.2: `hospitalNameId`; 4.3/4.4: `inHospital`, `outHospital`; 4.5: tính cục bộ Discharge−Admission+1. Tên provider lấy từ endpoint 14.
- 6.1: các trường hiện tại trên làm baseline so với nháp. Ngày ISO hiển thị dd/MM/yyyy, option-set được ánh xạ nhãn; `rowVersion` chỉ phục vụ kiểm tra nhất quán khi rebase.

### Mục đích

Nhóm 3/4, AC1/9: useClaimRequest cấp dữ liệu gốc từ Overview; readClaimEditCurrent dùng khi xử lý xung đột.

Điểm vào FE/mock đã đọc: claimRequestApi (`src/features/claimRequest/api/claimRequestApi.ts`); OverviewTab (`src/pages/claimCase/workspace/OverviewTab.tsx`). Đây là đầu mối tra cứu backend, không phải handler máy chủ đã xác minh.

### Tham số

Path id chuỗi bắt buộc; không query; header chung.

### Request

Không có thân yêu cầu.

### Response

```json
{
  "id": "request-01",
  "name": "CRQ261004002",
  "rowVersion": 7,
  "claimEventType": 100000001,
  "eventDate": "2026-10-03",
  "receiveDate": "2026-10-04",
  "claimantId": "customer-01",
  "claimCauseDetail": "Mô tả mẫu",
  "healthcareBenefit": 100000000,
  "hospitalNameId": "provider-01",
  "inHospital": "2026-10-03",
  "outHospital": "2026-10-05",
  "claimCaseType": 100000001,
  "claimSource": 100000000,
  "lifeAssuredCustomerId": "customer-01"
}
```

Ví dụ tổng hợp theo hợp đồng FE/mock; bản chiếu được nêu trong logic khi lược bỏ trường không liên quan. Các PUT có HTTP 200 được FE kiểm tra và mock trả; status thành công thật của máy chủ chưa được xác minh. Không thêm envelope ngoài DTO.

### Logic nghiệp vụ

Bản chiếu các trường liên quan, không phải toàn DTO. Thuộc tính dữ liệu ánh xạ cùng tên vào nháp event/treatment; claimCaseType/claimSource chỉ hiển thị. readClaimEditCurrent đọc context trước, đọc request và ICD song song nếu treatment, rồi context sau; chỉ chấp nhận khi ba rowVersion trùng nhau. Chỉ trường không sửa được thay bằng giá trị mới, trường nháp đã sửa được giữ.

Chưa xác minh thực thi phía máy chủ, lớp lưu trữ, ranh giới giao dịch hoặc phụ thuộc bên ngoài.

### Xử lý lỗi

FE tự tạo ApiError 409 Concurrency.Conflict nếu các phiên bản không trùng; đó không phải phản hồi HTTP 409 từ máy chủ. Lỗi đọc chặn thử lại; lỗi HTTP backend chưa xác minh.


## Endpoint 6: GET /api/v1/claim-requests/{id}/claimant-options

### Component sử dụng

3.4, 6.1

### Trường dữ liệu hiển thị

- 3.4: `[].id`, `[].name` → giá trị chọn và tên claimant; tìm theo tên bằng query `q`.
- 6.1: đối chiếu id với danh sách để hiển thị tên cũ/mới thay vì id kỹ thuật.

### Mục đích

3.4, BR-02, AC1/3: danh sách tên claimant hợp lệ cho yêu cầu.

Điểm vào FE/mock đã đọc: OriginalClaimEditor (`src/pages/claimRequest/tabs/EditEventSheet.tsx`); claimRequestApi (`src/features/claimRequest/api/claimRequestApi.ts`). Đây là đầu mối tra cứu backend, không phải handler máy chủ đã xác minh.

### Tham số

Path id bắt buộc; query q chuỗi tùy chọn, trim và bỏ khi rỗng; header chung.

### Request

Không có thân yêu cầu.

### Response

```json
[
  {
    "id": "customer-01",
    "name": "Khách hàng mẫu"
  }
]
```

Ví dụ tổng hợp theo hợp đồng FE/mock; bản chiếu được nêu trong logic khi lược bỏ trường không liên quan. Các PUT có HTTP 200 được FE kiểm tra và mock trả; status thành công thật của máy chủ chưa được xác minh. Không thêm envelope ngoài DTO.

### Logic nghiệp vụ

useClaimantOptions đọc tập cơ sở khi section=event; tìm kiếm chỉ chạy khi hộp mở và q sau debounce không rỗng. Chọn id, hiển thị name; không gửi ID/phone để tìm kiếm. BA ngày 05/11 yêu cầu tìm theo tên; phạm vi đủ điều kiện vẫn cần server xác nhận.

Chưa xác minh thực thi phía máy chủ, lớp lưu trữ, ranh giới giao dịch hoặc phụ thuộc bên ngoài.

### Xử lý lỗi

Lỗi tập cơ sở chặn Save, lỗi tìm kiếm hiển thị thông báo và nút thử lại; không tự xóa claimant đang chọn. HTTP/status thật chưa xác minh.


## Endpoint 7: GET /api/v1/claim-requests/{id}/icds

### Component sử dụng

4.6, 4.7, 4.8, 6.1

### Trường dữ liệu hiển thị

- 4.6: `items[].id/icdCode/name` → bảng ICD với tên master read-only.
- 4.7/4.8: id/code hiện tại xác định dòng xóa và chống thêm trùng; không có lệnh ghi riêng ở đây.
- 6.1: `items[].icdCode` → danh sách mã cũ so với nháp. `totalPages` điều khiển tải đủ trang; không hiển thị trực tiếp.

### Mục đích

4.6, BR-07, AC1/3/9: tải toàn bộ ICD hiện tại để giữ đủ quan hệ khi lưu.

Điểm vào FE/mock đã đọc: claimRequestApi (`src/features/claimRequest/api/claimRequestApi.ts`); TreatmentDiagnosisFields (`src/pages/claimRequest/tabs/TreatmentDiagnosisFields.tsx`). Đây là đầu mối tra cứu backend, không phải handler máy chủ đã xác minh.

### Tham số

Path id bắt buộc; query page số bắt buộc từng lượt, pageSize=100; header chung.

### Request

Không có thân yêu cầu.

### Response

```json
{
  "items": [
    {
      "id": "icd-01",
      "icdCode": "J06.9",
      "name": "Chẩn đoán mẫu"
    }
  ],
  "page": 1,
  "pageSize": 100,
  "totalCount": 1,
  "totalPages": 1
}
```

Ví dụ tổng hợp theo hợp đồng FE/mock; bản chiếu được nêu trong logic khi lược bỏ trường không liên quan. Các PUT có HTTP 200 được FE kiểm tra và mock trả; status thành công thật của máy chủ chưa được xác minh. Không thêm envelope ngoài DTO.

### Logic nghiệp vụ

useClaimRequestEditIcds/readAllClaimEditIcds đọc trang 1 rồi các trang đến totalPages song song, gộp items. Mỗi dòng cấp id cho icdIds và icdCode/name để hiển thị. Tải lỗi/rỗng chặn Save; thêm/xóa chỉ sửa danh sách nháp, không POST/DELETE liên kết riêng.

Chưa xác minh thực thi phía máy chủ, lớp lưu trữ, ranh giới giao dịch hoặc phụ thuộc bên ngoài.

### Xử lý lỗi

Lỗi đọc có thông báo và retry; không được coi danh sách chưa tải là tập trống có thể ghi đè. Chưa xác minh lỗi backend.


## Endpoint 8: GET /api/v1/accounts

### Component sử dụng

4.2

### Trường dữ liệu hiển thị

- `items[].id` → hospitalNameId được chọn; `items[].accountName` → tên provider trong lookup; `page`, `totalPages` phục vụ phân trang, không phải trường bệnh viện.

### Mục đích

4.2, BR-02/07, AC1/5: tìm provider khi mở lookup.

Điểm vào FE/mock đã đọc: accountApi.ts (`src/features/account/api/accountApi.ts`); OriginalClaimEditor (`src/pages/claimRequest/tabs/EditEventSheet.tsx`). Đây là đầu mối tra cứu backend, không phải handler máy chủ đã xác minh.

### Tham số

Query page/pageSize số; q/sort/includeInactive tùy chọn; header chung.

### Request

Không có thân yêu cầu.

### Response

```json
{
  "items": [
    {
      "id": "provider-01",
      "accountName": "Cơ sở y tế mẫu"
    }
  ],
  "page": 1,
  "pageSize": 20,
  "totalCount": 1,
  "totalPages": 1
}
```

Ví dụ tổng hợp theo hợp đồng FE/mock; bản chiếu được nêu trong logic khi lược bỏ trường không liên quan. Các PUT có HTTP 200 được FE kiểm tra và mock trả; status thành công thật của máy chủ chưa được xác minh. Không thêm envelope ngoài DTO.

### Logic nghiệp vụ

Bản chiếu AccountDto. Chọn id→hospitalNameId, accountName→nhãn; không kiểm tra quyền lợi hoặc lưu ở API này.

Chưa xác minh thực thi phía máy chủ, lớp lưu trữ, ranh giới giao dịch hoặc phụ thuộc bên ngoài.

### Xử lý lỗi

Lookup có trạng thái đang tải, rỗng, lỗi và thử lại; không suy ra lỗi chuẩn máy chủ từ DTO. Đây là hợp đồng FE, status thành công thực tế chưa xác minh.


## Endpoint 9: GET /api/v1/icds

### Component sử dụng

4.8

### Trường dữ liệu hiển thị

- `items[].id`, `items[].icdCode`, `items[].name` → lựa chọn trong dialog Add ICD; chi tiết bản ghi được xác nhận qua endpoint 15 trước khi thêm nháp.

### Mục đích

4.8, BR-07, AC3: tìm ICD master trong dialog Add.

Điểm vào FE/mock đã đọc: icdApi.ts (`src/features/icd/api/icdApi.ts`); TreatmentDiagnosisFields (`src/pages/claimRequest/tabs/TreatmentDiagnosisFields.tsx`). Đây là đầu mối tra cứu backend, không phải handler máy chủ đã xác minh.

### Tham số

Query page/pageSize số; q tùy chọn; header chung.

### Request

Không có thân yêu cầu.

### Response

```json
{
  "items": [
    {
      "id": "icd-01",
      "icdCode": "J06.9",
      "name": "Chẩn đoán mẫu"
    }
  ],
  "page": 1,
  "pageSize": 20,
  "totalCount": 1,
  "totalPages": 1
}
```

Ví dụ tổng hợp theo hợp đồng FE/mock; bản chiếu được nêu trong logic khi lược bỏ trường không liên quan. Các PUT có HTTP 200 được FE kiểm tra và mock trả; status thành công thật của máy chủ chưa được xác minh. Không thêm envelope ngoài DTO.

### Logic nghiệp vụ

Bản chiếu IcdDto. id→icdIds; icdCode/name chỉ hiển thị. Tên chẩn đoán không phải văn bản tùy ý.

Chưa xác minh thực thi phía máy chủ, lớp lưu trữ, ranh giới giao dịch hoặc phụ thuộc bên ngoài.

### Xử lý lỗi

Lookup có trạng thái đang tải, rỗng, lỗi và thử lại; không suy ra lỗi chuẩn máy chủ từ DTO. Đây là hợp đồng FE, status thành công thực tế chưa xác minh.


## Endpoint 10: GET /api/v1/contacts

### Component sử dụng

5.1, 5.5

### Trường dữ liệu hiển thị

- `items[].id`, `items[].fullName` → lựa chọn người nhận/chủ tài khoản; id được gán vào draft payeeCustomerId/accountHolderId. Không suy từ tên thành holder-match.

### Mục đích

5.1/5.5, BR-13, AC7: tìm customer làm người nhận hoặc chủ tài khoản.

Điểm vào FE/mock đã đọc: contactApi.ts (`src/features/contact/api/contactApi.ts`); PaymentEditor (`src/pages/claimRequest/tabs/EditPaymentSheet.tsx`). Đây là đầu mối tra cứu backend, không phải handler máy chủ đã xác minh.

### Tham số

Query page/pageSize số; q tùy chọn; header chung.

### Request

Không có thân yêu cầu.

### Response

```json
{
  "items": [
    {
      "id": "customer-01",
      "fullName": "Khách hàng mẫu"
    }
  ],
  "page": 1,
  "pageSize": 20,
  "totalCount": 1,
  "totalPages": 1
}
```

Ví dụ tổng hợp theo hợp đồng FE/mock; bản chiếu được nêu trong logic khi lược bỏ trường không liên quan. Các PUT có HTTP 200 được FE kiểm tra và mock trả; status thành công thật của máy chủ chưa được xác minh. Không thêm envelope ngoài DTO.

### Logic nghiệp vụ

Bản chiếu ContactDto; fullName hiển thị, id→payeeCustomerId hoặc accountHolderId. Mismatch không chặn lưu. Cashless không cho đổi người nhận.

Chưa xác minh thực thi phía máy chủ, lớp lưu trữ, ranh giới giao dịch hoặc phụ thuộc bên ngoài.

### Xử lý lỗi

Lookup có trạng thái đang tải, rỗng, lỗi và thử lại; không suy ra lỗi chuẩn máy chủ từ DTO. Đây là hợp đồng FE, status thành công thực tế chưa xác minh.


## Endpoint 11: GET /api/v1/banks

### Component sử dụng

5.2, 5.3

### Trường dữ liệu hiển thị

- `items[].id`, `items[].name` → danh sách Bank/Branch. Query `filter[isBranch]=false` chọn ngân hàng gốc; `filter[parentBankId]` lọc chi nhánh theo ngân hàng. `parentBankId` được kiểm tra qua bản ghi chi tiết endpoint 12.

### Mục đích

5.2/5.3, BR-13, AC7: tìm ngân hàng gốc và chi nhánh.

Điểm vào FE/mock đã đọc: bankApi.ts (`src/features/bank/api/bankApi.ts`); PaymentEditor (`src/pages/claimRequest/tabs/EditPaymentSheet.tsx`). Đây là đầu mối tra cứu backend, không phải handler máy chủ đã xác minh.

### Tham số

Query page/pageSize số; q tùy chọn; filter[isBranch]=false cho Bank; filter[parentBankId] là id ngân hàng cho Branch; header chung.

### Request

Không có thân yêu cầu.

### Response

```json
{
  "items": [
    {
      "id": "branch-01",
      "name": "Chi nhánh mẫu",
      "parentBankId": "bank-01"
    }
  ],
  "page": 1,
  "pageSize": 20,
  "totalCount": 1,
  "totalPages": 1
}
```

Ví dụ tổng hợp theo hợp đồng FE/mock; bản chiếu được nêu trong logic khi lược bỏ trường không liên quan. Các PUT có HTTP 200 được FE kiểm tra và mock trả; status thành công thật của máy chủ chưa được xác minh. Không thêm envelope ngoài DTO.

### Logic nghiệp vụ

Bản chiếu BankDto. Bank chọn id→bankId và xóa branchId; Branch chỉ gọi lookup khi được mở và có bank, id→branchId. Kiểm tra parentBankId của bản ghi được chọn trước Save.

Chưa xác minh thực thi phía máy chủ, lớp lưu trữ, ranh giới giao dịch hoặc phụ thuộc bên ngoài.

### Xử lý lỗi

Lookup có trạng thái đang tải, rỗng, lỗi và thử lại; không suy ra lỗi chuẩn máy chủ từ DTO. Đây là hợp đồng FE, status thành công thực tế chưa xác minh.


## Endpoint 12: GET /api/v1/banks/{id}

### Component sử dụng

5.2, 5.3, 6.1

### Trường dữ liệu hiển thị

- `id`, `name` → nhãn ngân hàng/chi nhánh đang chọn và nhãn cũ/mới trong Changes.
- 5.3: `parentBankId` → kiểm tra chi nhánh đúng ngân hàng; giá trị không được hiển thị như một ô riêng.

### Mục đích

5.2/5.3 và Changes: đọc nhãn ngân hàng/chi nhánh đang chọn.

Điểm vào FE/mock đã đọc: bankApi.ts (`src/features/bank/api/bankApi.ts`); PaymentEditor (`src/pages/claimRequest/tabs/EditPaymentSheet.tsx`). Đây là đầu mối tra cứu backend, không phải handler máy chủ đã xác minh.

### Tham số

Path id chuỗi bắt buộc; không query; header chung.

### Request

Không có thân yêu cầu.

### Response

```json
{
  "id": "branch-01",
  "name": "Chi nhánh mẫu",
  "parentBankId": "bank-01"
}
```

Ví dụ tổng hợp theo hợp đồng FE/mock; bản chiếu được nêu trong logic khi lược bỏ trường không liên quan. Các PUT có HTTP 200 được FE kiểm tra và mock trả; status thành công thật của máy chủ chưa được xác minh. Không thêm envelope ngoài DTO.

### Logic nghiệp vụ

Bản chiếu trường liên quan của DTO. useBank chỉ bật khi id không rỗng; parentBankId kiểm tra nhánh thuộc ngân hàng. id lấy từ bankId hoặc branchId.

Chưa xác minh thực thi phía máy chủ, lớp lưu trữ, ranh giới giao dịch hoặc phụ thuộc bên ngoài.

### Xử lý lỗi

Lỗi đọc có thông báo/retry; response máy chủ chưa được kiểm chứng. Với đọc lại payee, FE tự tạo Payee.NotFound 404 hoặc Concurrency.Conflict 409 khi quan hệ/phiên bản không khớp; không nhầm với status nhận trên wire.


## Endpoint 13: GET /api/v1/contacts/{id}

### Component sử dụng

5.1, 5.5, 6.1

### Trường dữ liệu hiển thị

- `id`, `fullName` → nhãn người nhận/chủ tài khoản đã chọn hoặc tên cũ/mới trong Changes khi context không đủ nhãn; không hiển thị raw account data.

### Mục đích

5.1/5.5 và Changes: đọc tên người nhận/chủ tài khoản đã chọn.

Điểm vào FE/mock đã đọc: contactApi.ts (`src/features/contact/api/contactApi.ts`); PaymentEditor (`src/pages/claimRequest/tabs/EditPaymentSheet.tsx`). Đây là đầu mối tra cứu backend, không phải handler máy chủ đã xác minh.

### Tham số

Path id chuỗi bắt buộc; không query; header chung.

### Request

Không có thân yêu cầu.

### Response

```json
{
  "id": "customer-01",
  "fullName": "Khách hàng mẫu"
}
```

Ví dụ tổng hợp theo hợp đồng FE/mock; bản chiếu được nêu trong logic khi lược bỏ trường không liên quan. Các PUT có HTTP 200 được FE kiểm tra và mock trả; status thành công thật của máy chủ chưa được xác minh. Không thêm envelope ngoài DTO.

### Logic nghiệp vụ

Bản chiếu trường liên quan của DTO. LookupField/PaymentReference dùng fullName để không hiện id kỹ thuật; id ánh xạ vào payeeCustomerId/accountHolderId.

Chưa xác minh thực thi phía máy chủ, lớp lưu trữ, ranh giới giao dịch hoặc phụ thuộc bên ngoài.

### Xử lý lỗi

Lỗi đọc có thông báo/retry; response máy chủ chưa được kiểm chứng. Với đọc lại payee, FE tự tạo Payee.NotFound 404 hoặc Concurrency.Conflict 409 khi quan hệ/phiên bản không khớp; không nhầm với status nhận trên wire.


## Endpoint 14: GET /api/v1/accounts/{id}

### Component sử dụng

4.2, 6.1

### Trường dữ liệu hiển thị

- `id`, `accountName` → provider đang chọn và tên trước/sau trong Changes; hospitalNameId được lưu trong draft.

### Mục đích

4.2 và Changes: đọc tên provider đã chọn.

Điểm vào FE/mock đã đọc: accountApi.ts (`src/features/account/api/accountApi.ts`); OriginalClaimEditor (`src/pages/claimRequest/tabs/EditEventSheet.tsx`). Đây là đầu mối tra cứu backend, không phải handler máy chủ đã xác minh.

### Tham số

Path id chuỗi bắt buộc; không query; header chung.

### Request

Không có thân yêu cầu.

### Response

```json
{
  "id": "provider-01",
  "accountName": "Cơ sở y tế mẫu"
}
```

Ví dụ tổng hợp theo hợp đồng FE/mock; bản chiếu được nêu trong logic khi lược bỏ trường không liên quan. Các PUT có HTTP 200 được FE kiểm tra và mock trả; status thành công thật của máy chủ chưa được xác minh. Không thêm envelope ngoài DTO.

### Logic nghiệp vụ

Bản chiếu trường liên quan của DTO. useAccount chỉ bật khi id không rỗng; accountName hiển thị, id tương ứng hospitalNameId.

Chưa xác minh thực thi phía máy chủ, lớp lưu trữ, ranh giới giao dịch hoặc phụ thuộc bên ngoài.

### Xử lý lỗi

Lỗi đọc có thông báo/retry; response máy chủ chưa được kiểm chứng. Với đọc lại payee, FE tự tạo Payee.NotFound 404 hoặc Concurrency.Conflict 409 khi quan hệ/phiên bản không khớp; không nhầm với status nhận trên wire.


## Endpoint 15: GET /api/v1/icds/{id}

### Component sử dụng

4.8

### Trường dữ liệu hiển thị

- `id`, `icdCode`, `name` → ConfirmIcd xác nhận lựa chọn, phát hiện trùng id/code và thêm dòng master vào draft; sau thêm các trường này hiển thị ở 4.6/6.1 từ state cục bộ.

### Mục đích

4.8: đọc ICD được chọn trước khi thêm vào nháp.

Điểm vào FE/mock đã đọc: icdApi.ts (`src/features/icd/api/icdApi.ts`); TreatmentDiagnosisFields (`src/pages/claimRequest/tabs/TreatmentDiagnosisFields.tsx`). Đây là đầu mối tra cứu backend, không phải handler máy chủ đã xác minh.

### Tham số

Path id chuỗi bắt buộc; không query; header chung.

### Request

Không có thân yêu cầu.

### Response

```json
{
  "id": "icd-01",
  "icdCode": "J06.9",
  "name": "Chẩn đoán mẫu"
}
```

Ví dụ tổng hợp theo hợp đồng FE/mock; bản chiếu được nêu trong logic khi lược bỏ trường không liên quan. Các PUT có HTTP 200 được FE kiểm tra và mock trả; status thành công thật của máy chủ chưa được xác minh. Không thêm envelope ngoài DTO.

### Logic nghiệp vụ

Bản chiếu trường liên quan của DTO. ConfirmIcd chờ kết quả, chặn lỗi hoặc trùng id/code; chỉ thêm dòng master đã đọc.

Chưa xác minh thực thi phía máy chủ, lớp lưu trữ, ranh giới giao dịch hoặc phụ thuộc bên ngoài.

### Xử lý lỗi

Lỗi đọc có thông báo/retry; response máy chủ chưa được kiểm chứng. Với đọc lại payee, FE tự tạo Payee.NotFound 404 hoặc Concurrency.Conflict 409 khi quan hệ/phiên bản không khớp; không nhầm với status nhận trên wire.


## Endpoint 16: GET /api/v1/payment-methods/{id}

### Component sử dụng

5.2, 5.3, 5.4, 5.5

### Trường dữ liệu hiển thị

- `code`, `cashType` → paymentKind quyết định ẩn banking fields cho Cash, bắt buộc dữ liệu ngân hàng và chặn Save nếu phương thức không xác định. Không hiển thị tên phương thức như một trường chỉnh sửa thuộc US này.

### Mục đích

5.2–5.5: xác định banking fields có bắt buộc/hiển thị không.

Điểm vào FE/mock đã đọc: paymentMethodApi.ts (`src/features/paymentMethod/api/paymentMethodApi.ts`); PaymentEditor (`src/pages/claimRequest/tabs/EditPaymentSheet.tsx`). Đây là đầu mối tra cứu backend, không phải handler máy chủ đã xác minh.

### Tham số

Path id chuỗi bắt buộc; không query; header chung.

### Request

Không có thân yêu cầu.

### Response

```json
{
  "id": "method-01",
  "code": "100000001",
  "cashType": null,
  "name": "Phương thức mẫu"
}
```

Ví dụ tổng hợp theo hợp đồng FE/mock; bản chiếu được nêu trong logic khi lược bỏ trường không liên quan. Các PUT có HTTP 200 được FE kiểm tra và mock trả; status thành công thật của máy chủ chưa được xác minh. Không thêm envelope ngoài DTO.

### Logic nghiệp vụ

Bản chiếu trường liên quan của DTO. paymentKind dùng code/cashType, không dùng tên dịch: cash code 100000000 hoặc cashType 100000000; account 100000001; identity 100000002; khác là unknown. unknown/lỗi chặn Save; phương thức không được sửa trong US này.

Chưa xác minh thực thi phía máy chủ, lớp lưu trữ, ranh giới giao dịch hoặc phụ thuộc bên ngoài.

### Xử lý lỗi

Lỗi đọc có thông báo/retry; response máy chủ chưa được kiểm chứng. Với đọc lại payee, FE tự tạo Payee.NotFound 404 hoặc Concurrency.Conflict 409 khi quan hệ/phiên bản không khớp; không nhầm với status nhận trên wire.


## Endpoint 17: GET /api/v1/payees/{id}

### Component sử dụng

5.1, 5.2, 5.3, 5.4, 5.5, 6.1

### Trường dữ liệu hiển thị

- Đây là đọc phục hồi xung đột: `id`, `claimRequestId`, `rowVersion` kiểm tra quan hệ và phiên bản; `paymentMethodId` chọn endpoint 16 để kiểm tra banking fields.
- Prefill/rebase thực tế cho 5.1–5.5/6.1 lấy từ context đọc cùng lượt (endpoint 1), không từ số tài khoản đầy đủ trong response payee. Dirty fields, số nhập mới và Reason/Note được giữ.

### Mục đích

5, BR-08/16, AC9: đọc lại payee khi xung đột để giữ đúng phương thức và phiên bản.

Điểm vào FE/mock đã đọc: claimRequestApi (`src/features/claimRequest/api/claimRequestApi.ts`); PaymentEditor (`src/pages/claimRequest/tabs/EditPaymentSheet.tsx`). Đây là đầu mối tra cứu backend, không phải handler máy chủ đã xác minh.

### Tham số

Path id chuỗi bắt buộc; không query; header chung.

### Request

Không có thân yêu cầu.

### Response

```json
{
  "id": "payee-01",
  "claimRequestId": "request-01",
  "rowVersion": 7,
  "paymentMethodId": "method-01"
}
```

Ví dụ tổng hợp theo hợp đồng FE/mock; bản chiếu được nêu trong logic khi lược bỏ trường không liên quan. Các PUT có HTTP 200 được FE kiểm tra và mock trả; status thành công thật của máy chủ chưa được xác minh. Không thêm envelope ngoài DTO.

### Logic nghiệp vụ

Bản chiếu trường liên quan của DTO. readClaimPayeeCurrent đọc context trước/sau payee; kiểm tra payee thuộc yêu cầu và phiên bản trùng dòng context. Chỉ rebase trường chưa sửa, giữ số mới và audit draft.

Chưa xác minh thực thi phía máy chủ, lớp lưu trữ, ranh giới giao dịch hoặc phụ thuộc bên ngoài.

### Xử lý lỗi

Lỗi đọc có thông báo/retry; response máy chủ chưa được kiểm chứng. Với đọc lại payee, FE tự tạo Payee.NotFound 404 hoặc Concurrency.Conflict 409 khi quan hệ/phiên bản không khớp; không nhầm với status nhận trên wire.


## Endpoint 18: GET /api/v1/claim-requests/{id}/history

### Component sử dụng

Không có.

### Trường dữ liệu hiển thị

- Không có component trong bảng US-OPP-023.1 trực tiếp render response lịch sử; 6.6 chỉ là thông báo tĩnh. Consumer là HistoryTab thuộc US-OPP-022.6.
- Hiện render `items[].description`, `items[].occurredAt`, `items[].performedBy`; `items[].changes`, `reasonCode`, `note` có trong DTO nhưng chưa được render. Đây là phụ thuộc BR-09, không phải thiếu dữ liệu hợp đồng.

### Mục đích

6.6/7.5, BR-09/15, AC5/9: US-OPP-022.6 đọc lịch sử đã ghi; sau đóng kết quả thành công các khóa request bị invalidate.

Điểm vào FE/mock đã đọc: claimRequestApi (`src/features/claimRequest/api/claimRequestApi.ts`); HistoryTab.tsx (`src/pages/claimRequest/tabs/HistoryTab.tsx`). Đây là đầu mối tra cứu backend, không phải handler máy chủ đã xác minh.

### Tham số

Path id bắt buộc; query page số từ 1, pageSize=20; header chung.

### Request

Không có thân yêu cầu.

### Response

```json
{
  "items": [
    {
      "id": "audit-01",
      "eventType": "UPDATE",
      "description": "Điều chỉnh sự kiện",
      "occurredAt": "2026-11-06T02:00:00Z",
      "performedBy": "Người dùng mẫu",
      "reasonCode": "OTHER",
      "note": "Đối chiếu mẫu",
      "changes": [
        {
          "fieldLabel": "Event description",
          "hasPreviousValue": true,
          "previousValue": "Mô tả trước",
          "hasUpdatedValue": true,
          "updatedValue": "Mô tả sau"
        }
      ]
    }
  ],
  "page": 1,
  "pageSize": 20,
  "totalCount": 1,
  "totalPages": 1
}
```

Ví dụ tổng hợp theo hợp đồng FE/mock; bản chiếu được nêu trong logic khi lược bỏ trường không liên quan. Các PUT có HTTP 200 được FE kiểm tra và mock trả; status thành công thật của máy chủ chưa được xác minh. Không thêm envelope ngoài DTO.

### Logic nghiệp vụ

useClaimRequestHistory dùng infinite query, đọc trang kế tiếp khi page<totalPages và còn items. DTO chứa reasonCode/note và changes với cờ có giá trị trước/sau. HistoryTab hiển thị nội dung; một đối tượng audit nhiều changes không chứng minh lưu từng trường thành bản ghi bất biến. Không có API tạo audit trực tiếp từ panel. HistoryTab hiện chỉ render description, occurredAt và performedBy; changes/reasonCode/note có trong DTO nhưng không được render. Đây là khoảng thiếu hiển thị lịch sử chi tiết, khác với phần lưu audit phía backend chưa xác minh.

Chưa xác minh thực thi phía máy chủ, lớp lưu trữ, ranh giới giao dịch hoặc phụ thuộc bên ngoài.

### Xử lý lỗi

Chưa xác minh tính bất biến, dữ liệu/actor thật, mặt nạ trên wire hay lỗi backend. Lỗi đọc lịch sử không phải chứng cứ save bị rollback.


## Endpoint 19: GET /api/v1/claim-requests/{id}/detail

### Component sử dụng

2.1, 3.1, 3.2, 3.4, 3.5, 3.6, 4.1, 4.2, 4.3, 4.4, 4.5, 6.1

### Trường dữ liệu hiển thị

- 2.1: `name`, `claimSource`; 3.1: `claimEventType`; 3.2: `eventDate`, `receiveDate`, `inHospital`; 3.4: `claimantId`; 3.5: `claimCauseDetail`.
- 3.6: `claimCaseType`, `claimSource`, `lifeAssured.idCardNo` hiện được render; `lifeAssured.name` có trong DTO nhưng FE chưa hiển thị theo yêu cầu tên.
- 4.1–4.4: `healthcareBenefit`, `hospitalNameId`, `inHospital`, `outHospital`; 4.5 tính từ hai ngày; 6.1 dùng các giá trị hiện tại làm baseline. Giá trị id được giải tên qua lookup khi cần.

### Mục đích

Nhóm 1–3, AC1: tải dữ liệu trang yêu cầu và thông tin life assured của chip read-only.

Điểm vào FE/mock đã đọc: claimRequestApi (`src/features/claimRequest/api/claimRequestApi.ts`); ClaimRequestDetailPage.tsx (`src/pages/claimRequest/ClaimRequestDetailPage.tsx`); LifeAssuredIdentity.tsx (`src/pages/claimRequest/tabs/LifeAssuredIdentity.tsx`). Đây là đầu mối tra cứu backend, không phải handler máy chủ đã xác minh.

### Tham số

Path id bắt buộc; không query; header chung.

### Request

Không có thân yêu cầu.

### Response

```json
{
  "id": "request-01",
  "name": "CRQ261004002",
  "rowVersion": 7,
  "claimEventType": 100000001,
  "eventDate": "2026-10-03",
  "receiveDate": "2026-10-04",
  "claimantId": "customer-01",
  "claimCauseDetail": "Mô tả mẫu",
  "healthcareBenefit": 100000000,
  "hospitalNameId": "provider-01",
  "inHospital": "2026-10-03",
  "outHospital": "2026-10-05",
  "claimCaseType": 100000001,
  "claimSource": 100000000,
  "lifeAssuredCustomerId": "customer-01",
  "lifeAssured": {
    "id": "customer-01",
    "name": "Khách hàng mẫu",
    "idCardNo": "000000000001"
  }
}
```

Ví dụ tổng hợp theo hợp đồng FE/mock; bản chiếu được nêu trong logic khi lược bỏ trường không liên quan. Các PUT có HTTP 200 được FE kiểm tra và mock trả; status thành công thật của máy chủ chưa được xác minh. Không thêm envelope ngoài DTO.

### Logic nghiệp vụ

Bản chiếu ClaimRequestDetailDto; các trường hiện tại cấp bản nháp. LifeAssuredIdentity dùng lifeAssured.idCardNo thay vì tên mà 3.6 yêu cầu; đây là khoảng thiếu FE. Request detail và context có truy vấn riêng, không chứng minh snapshot giao dịch chung. Overview dùng parent request qua endpoint 5.

Chưa xác minh thực thi phía máy chủ, lớp lưu trữ, ranh giới giao dịch hoặc phụ thuộc bên ngoài.

### Xử lý lỗi

DetailQueryBoundary của màn chủ xử lý loading/not-found/lỗi; LifeAssuredIdentity có retry riêng. Status/lỗi thật chưa xác minh.


## Endpoint 20: GET /api/v1/payees

### Component sử dụng

1.3

### Trường dữ liệu hiển thị

- `items[].id`, `claimRequestId`, `claimCaseId` và dữ liệu nhóm card → xác định đúng dòng payee cho Edit; `paymentMethodId` được truyền cho panel để đọc phương thức.
- Prefill ngân hàng, số che và chủ tài khoản của panel lấy từ endpoint 1, không coi mọi trường PayeeDto là dữ liệu được panel trực tiếp render. `totalCount`, `totalPages`, `page` kiểm tra tính đầy đủ danh sách.

### Mục đích

1.3/5, AC1/2/7: tải đủ người nhận trên Payment information để chọn đúng dòng mở panel.

Điểm vào FE/mock đã đọc: payeeApi.ts (`src/features/payee/api/payeeApi.ts`); PaymentTab.tsx (`src/pages/claimRequest/tabs/PaymentTab.tsx`). Đây là đầu mối tra cứu backend, không phải handler máy chủ đã xác minh.

### Tham số

Query filter[claimRequestId] bắt buộc trong luồng này; page tăng từ 1, pageSize=100, sort=payeeRole. Header chung.

### Request

Không có thân yêu cầu.

### Response

```json
{
  "items": [
    {
      "id": "payee-01",
      "claimRequestId": "request-01",
      "claimCaseId": null,
      "payeeRole": 100000000,
      "payeeCustomerId": "customer-01",
      "paymentMethodId": "method-01",
      "bankId": "bank-01",
      "branchId": "branch-01",
      "rowVersion": 7
    }
  ],
  "page": 1,
  "pageSize": 100,
  "totalCount": 1,
  "totalPages": 1
}
```

Ví dụ tổng hợp theo hợp đồng FE/mock; bản chiếu được nêu trong logic khi lược bỏ trường không liên quan. Các PUT có HTTP 200 được FE kiểm tra và mock trả; status thành công thật của máy chủ chưa được xác minh. Không thêm envelope ngoài DTO.

### Logic nghiệp vụ

Bản chiếu PayeeDto. readRequestPayees đọc hết trang, xác minh đúng request, không trùng id và tổng/trang ổn định; groupPaymentPayees dựng card. Khi nhiều dòng cùng nhóm, Edit mở group.rows[0]; cập nhật lan sang các dòng tương đương chưa được chứng minh, cần xác nhận định danh Payee dùng chung. Host-card display thuộc 022.5; ở đây chỉ giữ trường cần nhận diện/edit.

Chưa xác minh thực thi phía máy chủ, lớp lưu trữ, ranh giới giao dịch hoặc phụ thuộc bên ngoài.

### Xử lý lỗi

FE tự tạo 502 PAYEE_SCOPE_MISMATCH/PAYEE_LIST_INCOMPLETE khi phản hồi sai phạm vi hoặc thiếu trang; PaymentTab cung cấp retry. Không xem đây là lỗi wire backend đã quan sát.


## Endpoint 21: GET /api/v1/claim-requests/{id}/cases

### Component sử dụng

1.3

### Trường dữ liệu hiển thị

- `items[].id`, `items[].name` → nhóm card theo số hiệu Claim Case, xác định phạm vi của nút Edit. `totals` không phục vụ trực tiếp panel chỉnh sửa.
- Banner 2.3 đọc `affectedCases` từ endpoint 1; không dùng endpoint này để thay thế danh sách affectedCases.

### Mục đích

1.3/2.3 và làm mới sau 7.5: PaymentTab lấy case để xác định phạm vi card. Banner chỉnh sửa vẫn dùng affectedCases của context, không thay thế bằng dữ liệu này.

Điểm vào FE/mock đã đọc: claimRequestApi (`src/features/claimRequest/api/claimRequestApi.ts`); PaymentTab.tsx (`src/pages/claimRequest/tabs/PaymentTab.tsx`). Đây là đầu mối tra cứu backend, không phải handler máy chủ đã xác minh.

### Tham số

Path id bắt buộc; không có query riêng trong useClaimRequestCases; header chung.

### Request

Không có thân yêu cầu.

### Response

```json
{
  "items": [
    {
      "id": "case-01",
      "name": "CLM261004003"
    }
  ],
  "totals": {
    "claimed": 1000000,
    "eligible": 1000000,
    "approved": null
  }
}
```

Ví dụ tổng hợp theo hợp đồng FE/mock; bản chiếu được nêu trong logic khi lược bỏ trường không liên quan. Các PUT có HTTP 200 được FE kiểm tra và mock trả; status thành công thật của máy chủ chưa được xác minh. Không thêm envelope ngoài DTO.

### Logic nghiệp vụ

Bản chiếu items liên quan nhận diện Claim Case. useClaimRequestCases cấp dữ liệu nhóm card; không tự cập nhật hoặc tính benefit mapping. Query được invalidate sau đóng thành công. Đây là envelope items/totals của ClaimRequestCases, không phải PagedResult; claimed/eligible/approved là tổng hợp hiện có, không phải kết quả tính lại do FE.

Chưa xác minh thực thi phía máy chủ, lớp lưu trữ, ranh giới giao dịch hoặc phụ thuộc bên ngoài.

### Xử lý lỗi

PaymentTab chặn hiển thị card khi truy vấn lỗi/đang tải và cung cấp retry; lỗi backend thật chưa xác minh.


## Endpoint 22: GET /api/v1/claim-cases/{id}/overview

### Component sử dụng

1.4, 2.3

### Trường dữ liệu hiển thị

- `claimRequest.id` → chọn request/context cần tải; `case.name` → caseName xác định entry point mở panel từ Claim Case.
- 2.3 chỉ dùng caseName để bật banner; nội dung tên các case lấy từ endpoint 1, không suy ra từ riêng `case.name`.

### Mục đích

1.4, AC1: màn Claim Case cung cấp parent request id/name để mở cùng panel trên toàn yêu cầu.

Điểm vào FE/mock đã đọc: claimCaseApi.ts (`src/features/claimCase/api/claimCaseApi.ts`); OverviewTab (`src/pages/claimCase/workspace/OverviewTab.tsx`). Đây là đầu mối tra cứu backend, không phải handler máy chủ đã xác minh.

### Tham số

Path id là case id bắt buộc; không query; header chung.

### Request

Không có thân yêu cầu.

### Response

```json
{
  "case": {
    "id": "case-01",
    "name": "CLM261004003"
  },
  "claimRequest": {
    "id": "request-01",
    "name": "CRQ261004002",
    "rowVersion": 7
  }
}
```

Ví dụ tổng hợp theo hợp đồng FE/mock; bản chiếu được nêu trong logic khi lược bỏ trường không liên quan. Các PUT có HTTP 200 được FE kiểm tra và mock trả; status thành công thật của máy chủ chưa được xác minh. Không thêm envelope ngoài DTO.

### Logic nghiệp vụ

Bản chiếu ClaimCaseOverviewDto; case.name→caseName, claimRequest.id→GET request/context và PUT của yêu cầu. Không gửi case id vào PUT event/treatment. useWorkspaceRead không retry 404, các lỗi khác cho tối đa ba lần theo bộ đếm. Các phần reserve/payment/assessment không liên quan trong DTO không được liệt kê.

Chưa xác minh thực thi phía máy chủ, lớp lưu trữ, ranh giới giao dịch hoặc phụ thuộc bên ngoài.

### Xử lý lỗi

Lỗi/not-found thuộc boundary màn chủ; không mở editor khi request chưa sẵn sàng. Chưa xác minh handler hoặc status máy chủ.


## Khoảng thiếu API so với yêu cầu frontend

### 1. Kết quả re-validation và tác động Claim Case chưa được kiểm chứng

- Endpoint 2/3; component 6.2, 6.5, 7.3, 7.4; BR-11/12; AC5/6.
- Đã xác nhận ở mock: `checks` lấy từ `defaultChecks` hoặc `claimEditScenarios`, không có bộ máy policy-in-force/waiting-period/contestability/duplicate/late-filing/benefit-mapping. Không chứng minh thêm/đóng Claim Case hoặc cập nhật chỉ báo của yêu cầu.
- Tác động FE: màn kết quả chỉ hiển thị những gì server trả; mock trả pass không chứng minh nghiệp vụ đã chạy. Cần xác minh backend thực thi đủ quy tắc khi đúng năm trường thay đổi, không chạy lại do các trường khác, trả kết quả/tham chiếu đủ để đáp ứng AC6 và cập nhật dữ liệu mà các màn chủ đọc lại. `checks[].reference/result` chưa có dữ liệu thực tế chứng minh ví dụ thêm một case được thể hiện đúng; không khẳng định phải thêm một trường JSON mới khi chưa chốt hợp đồng.
- Quyết định còn mở: P1 cho phép trả `effects.assessmentClearedCases` khi đổi event type; cần BA giải quyết với BR-11 yêu cầu không tự đổi assessed amounts. Không mặc định đây là hành vi đã triển khai.
- Evidence: claimEditHandlers (`src/mocks/claimRequest/claimEdit.handlers.ts`), ClaimEditSaveView (`src/pages/claimRequest/tabs/ClaimEditSaveView.tsx`), hợp đồng nháp (`docs/requirement/user-stories/US-OPP-023.1/us-opp-023.1-edit-claim-request.md`).

### 2. Chưa chứng minh lưu nguyên tử, kiểm tra lại quyền/trạng thái và rollback

- Endpoint 1–4/5/7/17; component 1.1–1.4, 6.9, 7.1, 7.2; BR-01/03/08/16; AC2/5/7/9.
- Client gửi đúng token request hoặc payee, giữ draft và xử lý xung đột; mock kiểm tra dữ liệu trước khi ghi trong bộ nhớ. Chưa có bằng chứng về transaction của server bao trùm thay đổi, audit và re-validation trigger, hoặc recheck quyền/trạng thái tại thời điểm commit.
- Cần xác minh backend xử lý stale version, mất quyền và request vừa Resolved; trả lỗi nhất quán đủ cho FE gắn lỗi mà không ghi một phần. Với timeout/lỗi mạng, FE không thể tự chứng minh không có dữ liệu đã commit. Đây là giới hạn xác minh server, không phải kết luận API đang thiếu endpoint hay chắc chắn không có transaction.
- Evidence: saveClaimEdit/readClaimEditCurrent/readClaimPayeeCurrent (`src/features/claimRequest/api/claimRequestApi.ts`), claimEditHandlers (`src/mocks/claimRequest/claimEdit.handlers.ts`), payeeEditHandlers (`src/mocks/claimRequest/payeeEdit.handlers.ts`).

### 3. Lịch sử bất biến theo từng trường chưa được chứng minh; dữ liệu có nhưng FE chưa render

- Endpoint 2/3/4/18; component 6.6; BR-09/15; AC5/9; màn lịch sử liên quan thuộc US-OPP-022.6.
- Mock ghi một audit event cho mỗi lần lưu, chứa nhiều `changes`; không chứng minh một bản ghi bất biến cho từng trường với actor, timestamp, reason, note hoặc bảo đảm số tài khoản được che trên server.
- Backend cần xác nhận mô hình audit đáp ứng BR-09, dữ liệu cũ/mới đúng mỗi trường, actor lấy từ phiên đăng nhập và toàn bộ audit cùng transaction lưu. CQ-03 về hợp đồng audit không được tự suy diễn thành snapshot nguồn.
- Khoảng thiếu FE đã xác nhận: endpoint 18/DTO có `changes`, `reasonCode`, `note`, nhưng HistoryTab chỉ render description, actor và thời gian. Cần FE sử dụng dữ liệu đã có; không yêu cầu API thêm các trường này lần nữa.
- Evidence: kiểu dữ liệu lịch sử (`src/features/claimRequest/model/claimRequest.types.ts`), HistoryTab (`src/pages/claimRequest/tabs/HistoryTab.tsx`), claimEditHandlers (`src/mocks/claimRequest/claimEdit.handlers.ts`).

### 4. Tác động xác thực lại tài khoản và lệnh chi chưa có xử lý trong mock

- Endpoint 4/1/17; component 5.1–5.6, 6.5, 7.3, 7.4; BR-13/14/15; AC7.
- Đã xác nhận mock: cập nhật payee và bản chiếu trong bộ nhớ; không cập nhật BankAccount hoặc payment order thật, `paymentOrdersUpdated` mặc định 0 và `bankAccountCreated` mặc định false. Các effect tùy chỉnh là fixture.
- Cần xác minh backend kiểm tra Cashless/khách hàng/branch-parent, bảo toàn account khi `accountNumber=null`, xử lý tài khoản mới theo quyết định P2, đặt trạng thái pending khi bank/branch/number/holder đổi và cập nhật đúng các lệnh chi chưa gửi. Trả `effects.payee` phản ánh tác động thật để FE trình bày.
- Quyết định còn mở P2: tạo BankAccount mới hay từ chối số không tìm thấy. OTP/phương thức xác thực CQ-07 ngoài phạm vi; không coi thiếu OTP là gap của đợt này.
- Evidence: payeeEditHandlers (`src/mocks/claimRequest/payeeEdit.handlers.ts`), PaymentEditor (`src/pages/claimRequest/tabs/EditPaymentSheet.tsx`), hợp đồng nháp (`docs/requirement/user-stories/US-OPP-023.1/us-opp-023.1-edit-claim-request.md`).

### 5. Phạm vi danh sách và tính đầy đủ dữ liệu dùng chung còn cần xác nhận

- Endpoint 1/6/20/21/22; component 1.3/1.4, 2.3, 3.4, 5.1; BR-04/13; AC1/7.
- `claimEditContextOf` mock chỉ lấy case/payee hoạt động, trong khi banner yêu cầu liệt kê các case của request. Chưa đủ bằng chứng xác định case đã đóng có thuộc phạm vi banner hay không; cần chốt phạm vi và xác minh `affectedCases` thực tế.
- PayeeCard nhóm nhiều dòng tương đương nhưng Edit mở `group.rows[0]`, PUT chỉ ghi payeeId được chọn. Cần backend/BA xác nhận định danh Payee dùng chung và các bản ghi/lệnh chi nào phải nhận cập nhật; không tự khẳng định ghi một dòng đã cập nhật toàn nhóm.
- Claimant đã được BA chốt tìm theo tên; endpoint có `q`. Phạm vi khách hàng đủ điều kiện CQ-06 và rule lookup/provider/ICD trên server vẫn cần xác minh. Không yêu cầu bổ sung tìm theo ID/điện thoại đã được loại khỏi phạm vi.
- Evidence: claimEditContextOf (`src/mocks/claimRequest/claimEdit.handlers.ts`), PaymentTab (`src/pages/claimRequest/tabs/PaymentTab.tsx`), PayeeCard (`src/pages/claimRequest/tabs/payment/PayeeCard.tsx`), groupPaymentPayees (`src/features/payee/model/paymentInformation.ts`).

### 6. Các khác biệt hiện tại không nên quy thành thiếu API

- Component 3.6: endpoint 19 đã có `lifeAssured.name`; FE đọc `idCardNo`. Cần sửa hiển thị FE, không bổ sung field tên vào API.
- Component 5.4: context chỉ cung cấp số che và panel để trống số thay thế; gửi null để giữ tài khoản. Cần thống nhất Default Value của source với hợp đồng nháp, không kết luận phải trả full account number cho FE.
- Component 7.2, BR-16, AC9: FE có nhánh 403 nhưng hiển thị cảnh báo trong sheet thay vì standard forbidden state. Đây là gap trình bày FE; enforcement thật phía server vẫn chưa xác minh.
- Component 7.1: một PUT không có dữ liệu tiến độ từng bước; UI đang hiển thị các bước mô tả. Chưa có yêu cầu/hợp đồng xác nhận cần API tiến độ mới, nên không tạo endpoint giả.
- Component 1.5/1.6/3.3 và BR-10 được BA hoãn; thiếu originalSnapshot, Edited badge, tooltip nguồn hoặc bộ đếm không phải gap cần hoàn thành trong đợt này.
- Evidence: LifeAssuredIdentity (`src/pages/claimRequest/tabs/LifeAssuredIdentity.tsx`), PaymentEditor (`src/pages/claimRequest/tabs/EditPaymentSheet.tsx`), OriginalClaimEditor (`src/pages/claimRequest/tabs/EditEventSheet.tsx`), ClaimEditSaveView (`src/pages/claimRequest/tabs/ClaimEditSaveView.tsx`), yêu cầu và ghi chú BA (`docs/requirement/user-stories/US-OPP-023.1/US-OPP-023.1-Edit-Original-Claim-Request-Data-and-Revalidate.md`).

## Giới hạn xác minh và quyết định còn mở

Không gọi backend sống, không chạy thao tác ghi dữ liệu thật. Kiểm tra Vitest cho tám tệp được thử trên baseline `80c39193` nhưng toàn bộ worker dừng trước khi chạy test vì lỗi undici `Cannot read properties of undefined (reading bind)` tại decompress.js:78, Node v22.12.0. Không có test nào được xác nhận đạt. Kiểm tra cấu trúc báo cáo/JSON/liên kết được thực hiện riêng.

Theo BA 05/11/2026, giữ snapshot nguồn, Edited badge, gợi ý giá trị nguồn, bộ đếm và bỏ marker khi khôi phục là phạm vi hoãn; không suy từ audit old/new thành snapshot nguồn. CQ-01 có chuỗi quyền được FE dùng nhưng quyền cấp thật chưa kiểm chứng. CQ-02/03/04/05/06/09/10/11/12/13 và P1/P2/P3 cần giải quyết đúng phạm vi; CQ-07 về phương pháp xác thực nằm ngoài đợt này. Tên/đường dẫn/symbol trong claimRequestApi (`src/features/claimRequest/api/claimRequestApi.ts`), claimEditHandlers (`src/mocks/claimRequest/claimEdit.handlers.ts`) và payeeEditHandlers (`src/mocks/claimRequest/payeeEdit.handlers.ts`) là từ khóa tra cứu cho backend. Không có chứng cứ để kết luận API không tồn tại hoặc đã hoàn thành lưu/giao dịch/phân quyền/audit/bộ máy quy tắc.

