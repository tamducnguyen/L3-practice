# US-OPP-006.1 — Hiện trạng backend và API

Nguồn: [US-OPP-006.1-UW-Case-Detail-AI-Insights-with-clarifications.md](US-OPP-006.1-UW-Case-Detail-AI-Insights-with-clarifications.md), V0.1 và các xác nhận CQ-8/CQ-9/CQ-16 ngày 05/11/2026. Đánh giá ngày 2026-11-09 14:32 ICT (UTC+07:00); commit `aeb494e4700a350a779c3c9abf99454fdc935c7c`. Phạm vi gồm sáu component, BR-01–BR-05, AC-01–AC-05 và các thao tác phụ đang được nối từ thẻ AI.

Không có mã backend tại `D:/iSuite/backend/isu-operation-portal-api`; các thư mục trực tiếp trong Workspace cũng không có kho `isu-operation-portal-api`. Chưa kiểm chứng route/controller, validator, handler, repository, cơ sở dữ liệu, dịch vụ AI/tài liệu, phân quyền theo từng hồ sơ, giao dịch hoặc nhật ký. Các tên hàm và DTO dưới đây là bằng chứng FE hoặc đầu mối tìm kiếm, không phải symbol backend đã xác minh. Không gọi API thật, không chạy ứng dụng hoặc kiểm thử. Payload và ảnh do người dùng cung cấp chỉ hỗ trợ chẩn đoán, không chứng minh phiên chạy được tái hiện.

Mọi JSON dưới đây là ví dụ tổng hợp hoặc bản chiếu ghi rõ theo hợp đồng FE/mock, dùng dữ liệu giả; không thêm lớp bao ngoài. Trạng thái thành công của máy chủ thật chưa kiểm chứng; HTTP 200/201/202 chỉ được nêu khi thấy trong mock/hợp đồng. Đường dẫn dùng tiền tố mặc định `/api/v1`; [httpClient](../../../../src/shared/api/httpClient.ts) lấy baseURL từ cấu hình. Header `Authorization: Bearer <token>` được thêm khi có token; yêu cầu bắt buộc thực tế do máy chủ quyết định, chưa kiểm chứng. POST có thân JSON dùng `Content-Type: application/json`; không tự thêm header quyền hoặc token phiên bản.

Điểm vào [UwCaseDetailPage](../../../../src/pages/uwCase/UwCaseDetailPage.tsx) mặc định chọn AI; [UW detail ProtectedRoute](../../../../src/app/router/router.tsx) cho phép một trong các quyền đọc/quản lý UW, medical request, policy, requirement hoặc UW_CASE_DECIDE. Đây là kiểm tra FE theo nhóm quyền, không thay thế quyền truy cập từng case (BR-01). Các endpoint kích hoạt/vô hiệu hóa/sửa hồ sơ và quyết định cuối cùng thuộc thao tác chung ngoài phạm vi báo cáo; Process chỉ điều hướng. Không có lưu biểu mẫu AI, rowVersion hoặc ngữ nghĩa thay toàn bộ/lưu từng phần trong luồng thẻ này. Component 2 chọn thẻ tại FE; component 5 mở/đóng chi tiết và giải thích tại FE; component 6 đóng/hủy phản hồi tại FE.

## Endpoint 1: GET /api/v1/uw-cases/{id}

### Component sử dụng

1

### Trường dữ liệu hiển thị

`caseNumber` → 1 số hồ sơ; `stateCode/status` → nhãn trạng thái; `title` → phụ đề; `customerId/policyId` → điều kiện gọi hai lookup; `id` → điều hướng Process và tải AI. Không có ánh xạ KPI AI risk/Requirements/SLA hoặc giai đoạn quy trình ở header hiện tại.

### Mục đích

Mở hồ sơ gọi [useUwCase](../../../../src/features/uwCase/api/uwCaseApi.ts) qua [UwCaseDetailPage](../../../../src/pages/uwCase/UwCaseDetailPage.tsx); dữ liệu case thành công mới dựng AI tab (component 1–2, BR-01, AC-01). Không gọi /overview từ header này.

### Tham số

Path: `id` chuỗi bắt buộc, FE lấy từ URL. Query: không có. Header: `Authorization` theo quy ước chung; không có header phân quyền riêng. Kiểm tra định dạng/giới hạn và quyền máy chủ chưa xác minh.

### Request

Không có thân yêu cầu.

### Response

Bản chiếu các trường được header sử dụng; HTTP thành công thật chưa xác minh.

```json
{
  "id": "11111111-1111-4111-8111-111111111111",
  "caseNumber": "UW-MAU-001",
  "title": "Hồ sơ mẫu",
  "stateCode": 0,
  "status": 10,
  "customerId": "33333333-3333-4333-8333-333333333333",
  "policyId": "44444444-4444-4444-8444-444444444444"
}
```

### Logic nghiệp vụ

FE nhận data trực tiếp, dùng optionLabel cho trạng thái và LookupLink cho khách hàng/hợp đồng. Process cần UW_CASE_VIEW và chỉ chuyển trang. Không chứng minh được phép đọc theo người xử lý/đơn vị hoặc query truy xuất. Đầu mối tra cứu: phương thức/đường dẫn trên, UwCaseDto, useUwCase; chưa xác minh tên handler backend.

### Xử lý lỗi

[DetailQueryBoundary.tsx](../../../../src/shared/ui/entity/DetailQueryBoundary.tsx) hiển thị tải, 403 thành ForbiddenState, 404 thành không tìm thấy; lỗi khác có Retry. Đây là xử lý FE; điều kiện/mã lỗi máy chủ thật chưa xác minh.

## Endpoint 2: GET /api/v1/uw-cases/{id}/ai-insights

### Component sử dụng

2, 3, 4, 5, 6

### Trường dữ liệu hiển thị

- 2: `state` → đang tạo/kết thúc chờ; `latest` → điều kiện hiện kết quả.
- 3: `summary.policyOwner/lifeAssuredIsOwner/annualIncome/totalSumAssured/requestedCoverages/lifeAssured/dateOfBirth/smoking/occupation/address` → mười trường ngữ cảnh. false/null của lifeAssuredIsOwner đều thành không có thông tin.
- 4: `latest.ExecutedDate` → thời điểm; `CustomerCoverageHistories[].AIRiskExplanation` hoặc `coverages[].aiRiskExplain` → ba yếu tố; AIDecision/aiDecision → nhãn.
- 5: `coverages[].id/coverageName/productName/aiRiskScore/aiDecision/aiRiskExplain/aiExplanationSummary`; history tương ứng có `CustomerCoverageId/AIRiskScore/AIDecision/AIRiskExplanation/AIExplanationSummary/AIHealthRisk`. `policyNumber` là đầu vào tra cứu tương tự, không phải số case.
- 6: `latest.AIRecommendedAction` được phân tích thành `generatedAt/aiConfidence/recommended_action[].title/action`. `latest.Name` làm nhãn phiên bản và model của phản hồi. `versions` không dựng bộ chọn phiên bản.

### Mục đích

[AiInsightsTab](../../../../src/pages/uwCase/tabs/AiInsightsTab.tsx) gọi [useUwAiInsights / useRefreshUwAi](../../../../src/features/uwCase/api/uwAiInsightsApi.ts) khi mở thẻ và khi chờ tạo AI; AC-01–AC-05, BR-02–BR-05. Điều kiện latest và state quyết định có hiển thị dữ liệu dù GET thành công hay không.

### Tham số

Path: `id` chuỗi bắt buộc. Query: không có. Header: `Authorization` theo quy ước chung; không có header phân quyền riêng. Kiểm tra định dạng/giới hạn và quyền máy chủ chưa xác minh.

### Request

Không có thân yêu cầu.

### Response

Ví dụ đầy đủ theo [UwAiInsights / UwAiHistory](../../../../src/features/uwCase/model/uwAi.types.ts), HTTP 200 trong mock; dữ liệu máy chủ thật chưa xác minh. Các trường JSON lồng của AI vẫn là chuỗi, giữ PascalCase của history và camelCase của wrapper.

```json
{
  "state": 1,
  "policyNumber": "POL-MAU-001",
  "summary": {
    "policyOwner": "Khách hàng mẫu",
    "lifeAssuredIsOwner": true,
    "annualIncome": 120000000,
    "totalSumAssured": 500000000,
    "requestedCoverages": [
      "SP-MAU"
    ],
    "lifeAssured": "Khách hàng mẫu",
    "dateOfBirth": "1990-01-01",
    "smoking": false,
    "occupation": "Nhân viên văn phòng",
    "address": "Địa chỉ mẫu"
  },
  "latest": {
    "Id": "55555555-5555-4555-8555-555555555555",
    "Name": "AI-MAU-001",
    "Guid": null,
    "ExecutedDate": "2026-11-09T06:00:00Z",
    "AIRecommendedAction": "{\"generatedAt\": \"2026-11-09T06:00:00Z\", \"aiConfidence\": 88.5, \"recommended_action\": [{\"title\": \"Rà soát hồ sơ\", \"action\": \"Kiểm tra thông tin trước khi quyết định.\"}]}",
    "CustomerCoverageHistories": [
      {
        "Id": "55555555-5555-4555-8555-555555555555",
        "AIDecision": 100000000,
        "AIExplanationSummary": "Tóm tắt đánh giá mẫu.",
        "AIRiskExplanation": "[{\"Feature\": \"Nghề nghiệp\", \"Key\": \"OCC_CODE\", \"PlainExplanation\": \"Yếu tố nghề nghiệp trong đánh giá mẫu.\", \"Value\": \"A01\", \"Score\": -0.4}]",
        "AIRiskScore": 0.12345,
        "CustomerCoverageId": "22222222-2222-4222-8222-222222222222",
        "AIDocumentRiskReason": null,
        "AIDocumentRiskSummary": null,
        "MedicalDocuments": null,
        "AIHealthRisk": "{\"FORM-MAU\": {\"documents\": [{\"documentUrl\": \"https://example.invalid/medical.pdf\", \"documentType\": \"Kết quả khám\", \"documentName\": \"medical.pdf\", \"status\": \"NO_ISSUE\", \"summary\": \"Chưa phát hiện vấn đề trong ví dụ.\", \"reason\": \"Đánh giá mẫu.\"}]}}"
      }
    ]
  },
  "versions": [
    "AI-MAU-001"
  ],
  "coverages": [
    {
      "id": "22222222-2222-4222-8222-222222222222",
      "coverageId": "66666666-6666-4666-8666-666666666666",
      "customerId": "33333333-3333-4333-8333-333333333333",
      "ridNo": 1,
      "coverageName": "SP-MAU",
      "productName": "Sản phẩm mẫu",
      "productCode": "SP-MAU",
      "aiRiskScore": 0.12345,
      "aiDecision": 100000000,
      "aiRiskExplain": "[{\"Feature\": \"Nghề nghiệp\", \"Key\": \"OCC_CODE\", \"PlainExplanation\": \"Yếu tố nghề nghiệp trong đánh giá mẫu.\", \"Value\": \"A01\", \"Score\": -0.4}]",
      "aiExplanationSummary": "Tóm tắt đánh giá mẫu."
    }
  ]
}
```

`state=1` là Ready, `state=2` là Generating. latest có thể null; versions/coverages là mảng. Các trường AI có thể null theo DTO; không tự biến missing thành null ở hook.

### Logic nghiệp vụ

FE: [useUwAiInsights / useRefreshUwAi](../../../../src/features/uwCase/api/uwAiInsightsApi.ts) nhận nguyên data, staleTime Infinity, không đọc lại khi focus; còn Generating thì thăm dò mỗi 3000 ms, tối đa 10 lần sau lần đọc đầu. Lần đọc thứ 11 vẫn Generating đặt gaveUp=true; lỗi dừng lịch thăm dò. Trước khi hết chờ, [AiInsightsTab](../../../../src/pages/uwCase/tabs/AiInsightsTab.tsx) chỉ hiện skeleton, kể cả có latest cũ; sau đó hiện cảnh báo và kết quả cũ nếu có. latest=null làm ẩn toàn bộ preliminary/coverage/recommendation.

[resolveScore / resolveLevel / parseRecommendation / topFactors](../../../../src/pages/uwCase/tabs/aiInsightsHelpers.ts): ghép history bằng CustomerCoverageId===coverage.id, ưu tiên history rồi fallback coverage; điểm dùng toFixed(3), nhãn dựa enum 100000000/100000001/100000002, không tự tính ngưỡng. Hai vị trí dùng cùng khóa dịch (CQ-9). Yếu tố sắp theo trị tuyệt đối Score và tối đa ba; bỏ Score=0 hoặc thiếu giải thích. Show all details chỉ bỏ giới hạn dòng, không tăng số yếu tố (CQ-16). Confidence bị làm tròn/chặn 0–100; BR-04 cần đối chiếu. AIHealthRisk được gom theo formId và dùng như kết quả cấp hợp đồng trong mỗi card, không chứng minh kết quả y tế riêng từng coverage.

Mock [uwAssignHandlers / aiInsights](../../../../src/mocks/uwCase/uwAssign.handlers.ts) có dữ liệu coverage ngay trong trạng thái Generating, dùng số lần đọc để chuyển sang Ready; đây không phải bằng chứng tiến trình AI thật. Chú thích FE nói GET đầu có thể xếp hàng OCR; chưa xác minh cơ chế xếp hàng/lưu history. Đầu mối backend: đường dẫn, UwAiInsights/latest/CustomerCoverageHistories và các khóa nêu trên; không khẳng định tên handler.

### Xử lý lỗi

FE: lỗi query hiển thị thông báo tải lỗi và Retry; hết ngân sách với HTTP thành công hiển thị cảnh báo khác. Mẫu người dùng có state=2, latest=null, versions rỗng nhưng coverage đã có kết quả nên chính điều kiện này tạo ảnh cảnh báo; không chứng minh HTTP thất bại. Mẫu còn thiếu policyNumber, trong khi [CoverageRiskCard](../../../../src/pages/uwCase/tabs/CoverageRiskCard.tsx) gọi policyNumber.trim(); khi có latest, payload thiếu trường đó có thể gây lỗi render. Cần kiểm chứng hợp đồng triển khai. Mã lỗi máy chủ thật chưa xác minh.

## Endpoint 3: POST /api/v1/uw-cases/{id}/ai-insights:refresh

### Component sử dụng

Không có.

### Trường dữ liệu hiển thị

Không đọc response body. Component 2/6 dùng trạng thái mutation để hiển thị đang gửi/thông báo; dữ liệu các component 3–6 được đọc lại bằng endpoint AI GET, không lấy từ response refresh.

### Mục đích

Nút Refresh AI Analysis của [AiInsightsTab](../../../../src/pages/uwCase/tabs/AiInsightsTab.tsx) gọi [useUwAiInsights / useRefreshUwAi](../../../../src/features/uwCase/api/uwAiInsightsApi.ts); bị vô hiệu khi Generating và chưa hết chờ. Sau hết chờ có thể gọi lại. Thao tác phụ của component 2/6, BR-02/05 và AC-01/02/05.

### Tham số

Path: `id` chuỗi bắt buộc. Query: không có. Header Authorization theo quy ước chung; không có rowVersion.

### Request

Không gửi thân yêu cầu.

### Response

Mock trả HTTP 202, không có thân phản hồi. Hook bỏ qua body; trạng thái máy chủ thật chưa xác minh.

### Logic nghiệp vụ

FE đọc policyNumber trong cache trước khi reset, xóa các query similar-cases của hợp đồng đó rồi resetQueries để khởi động ngân sách thăm dò mới. onSuccess xóa verdict và hiện thông báo. Mock [uwAssignHandlers / aiInsights](../../../../src/mocks/uwCase/uwAssign.handlers.ts) kiểm tra cooldown dựa lastRefreshAt dùng chung, đặt lại aiReads của case và trả 202; không sinh hoặc lưu kết quả AI thật. Không suy ra cooldown theo từng case, giao dịch hoặc đảm bảo chống refresh đồng thời từ mock. Chưa xác minh dịch vụ AI/OCR và cập nhật history (BR-02/05).

### Xử lý lỗi

Mock có 429 `UwAi.Cooldown`; chú thích hook đề cập 409 khi refresh đồng thời nhưng không phải server đã kiểm chứng. FE dùng toApiError.message trong toast, không có rollback dữ liệu AI tự tạo. Điều kiện lỗi backend khác chưa xác minh.

## Endpoint 4: POST /api/v1/uw-ai/similar-cases

### Component sử dụng

5

### Trường dữ liệu hiển thị

`similar_cases[].case_id.POLNUM` → liên kết; `similarity_score` → phần trăm; `label.risk_name` → mức rủi ro. `total_similar_found` và `historical_decision_distribution[].risk_label/risk_name/count/ratio` → Explain AI Decision. Không dùng response làm quyết định underwriting.

### Mục đích

Detail mở trong card ([CoverageRiskCard](../../../../src/pages/uwCase/tabs/CoverageRiskCard.tsx), CQ-8, AC-04) mới dựng [HistoricalSimilaritySection](../../../../src/pages/uwCase/tabs/HistoricalSimilaritySection.tsx); [useUwSimilarCases](../../../../src/features/uwCase/api/uwSimilarCasesApi.ts) chỉ gọi khi enabled và policyNumber.length>0. Explain đọc query dùng chung, không tạo kết quả quyết định mới.

### Tham số

Path/query: không có. Header Authorization và Content-Type theo quy ước chung. Body: `policyNumber` chuỗi bắt buộc trong luồng FE; `language` chuỗi En hoặc Vi do FE ánh xạ vi→Vi, còn lại→En. Kiểm tra máy chủ thật chưa xác minh.

### Request

```json
{
  "policyNumber": "POL-MAU-001",
  "language": "Vi"
}
```

### Response

Ví dụ theo DTO; HTTP 200 trong mock.

```json
{
  "total_similar_found": 1,
  "similar_cases": [
    {
      "rank": 1,
      "similarity_score": 0.91,
      "case_id": {
        "POLNUM": "POL-MAU-002"
      },
      "label": {
        "risk_name": "Low"
      }
    }
  ],
  "historical_decision_distribution": [
    {
      "risk_label": 100000000,
      "risk_name": "Low",
      "count": 1,
      "ratio": 1
    }
  ]
}
```

### Logic nghiệp vụ

[useUwSimilarCases](../../../../src/features/uwCase/api/uwSimilarCasesApi.ts) dùng timeout 300 giây, retry=false, staleTime 300 giây, khóa theo policyNumber và ngôn ngữ. [resolveScore / resolveLevel / parseRecommendation / topFactors](../../../../src/pages/uwCase/tabs/aiInsightsHelpers.ts) lọc >=0.8, xếp giảm dần, lấy ba, làm tròn phần trăm; risk_name giữ nguyên. Explain hiện nếu response có ít nhất một similar_case, kể cả không có dòng vượt ngưỡng; bảng phân bố dùng count/ratio và làm tròn ratio×100. Mock [uwAssignHandlers / aiInsights](../../../../src/mocks/uwCase/uwAssign.handlers.ts) chỉ yêu cầu policyNumber không rỗng rồi trả dữ liệu mẫu cố định; không chứng minh thuật toán, phạm vi truy cập hoặc phép tính tương tự trên máy chủ. Đầu mối tìm kiếm: POST path và UwSimilarCasesResponse.

### Xử lý lỗi

FE hiển thị skeleton, không có hồ sơ tương tự, hoặc Not Available khi query lỗi; 403 cũng là Not Available ở phần này. Explain bị ẩn khi lỗi/mảng rỗng. Mock có 400 `Validation` khi thiếu policyNumber. Mã/status máy chủ thật chưa xác minh.

## Endpoint 5: GET /api/v1/uw-cases/{id}/documents

### Component sử dụng

5

### Trường dữ liệu hiển thị

`results[].storageUrl/fileName` → ghép documentUrl trong AIHealthRisk, bỏ query URL rồi fallback tên tệp; `sasUrl` → điều kiện và nguồn preview; `key` → khóa dòng; `name/contentType` → nhãn và cách xem. `totalRecords` có trong response nhưng thẻ AI không dùng để lấy thêm trang.

### Mục đích

[AiInsightsTab](../../../../src/pages/uwCase/tabs/AiInsightsTab.tsx) gọi [useUwCaseDocuments](../../../../src/features/uwCase/api/uwCaseReadApi.ts) khi Detail lần đầu được toggle, với similarCasesRequested được giữ true đến khi unmount. Component 5/CQ-8/AC-04: [MedicalAssessmentSection](../../../../src/pages/uwCase/tabs/MedicalAssessmentSection.tsx) dùng danh sách đó cho View Source; không sửa tài liệu.

### Tham số

Path: `id` chuỗi bắt buộc. Query: `page` số, FE gửi 1; `pageSize` số, FE gửi 100. Hook mặc định 1/50; mock giới hạn page>=1, pageSize từ 1 đến 100. Không suy ra validator máy chủ. Header: `Authorization` theo quy ước chung; không có header phân quyền riêng. Kiểm tra định dạng/giới hạn và quyền máy chủ chưa xác minh.

### Request

Không có thân yêu cầu.

### Response

Bản chiếu response `results/totalRecords` theo DTO, chỉ giữ các trường dùng cho preview; HTTP 200 trong mock.

```json
{
  "results": [
    {
      "key": "DOC-MAU-001",
      "fileName": "medical.pdf",
      "name": "Kết quả khám mẫu",
      "contentType": "application/pdf",
      "sasUrl": "https://example.invalid/medical.pdf?sig=synthetic",
      "storageUrl": "https://example.invalid/medical.pdf"
    }
  ],
  "totalRecords": 1
}
```

### Logic nghiệp vụ

FE chỉ đọc một trang 100 dòng. Tệp khớp phải có sasUrl và query không lỗi; lúc đó hiện View Source. [MedicalAssessmentSection](../../../../src/pages/uwCase/tabs/MedicalAssessmentSection.tsx) mở Dialog chỉ đọc: ảnh dùng img, PDF dùng PdfViewer với fetch ArrayBuffer; định dạng khác dùng liên kết tab mới. Việc tải bytes từ sasUrl là truy cập URL do dịch vụ trả, không phải endpoint cố định tự đặt. Mock [uwAssignHandlers / aiInsights](../../../../src/mocks/uwCase/uwAssign.handlers.ts) chỉ phân trang dữ liệu mẫu sau khi kiểm tra case tồn tại; quyền/ký URL/dịch vụ tài liệu thật chưa xác minh. Chú thích Documents.NotConfigured là đầu mối tra cứu, không phải bảo đảm cấu hình máy chủ.

### Xử lý lỗi

Thiếu dữ liệu/không khớp/không có sasUrl hoặc lỗi query thì ẩn View Source; phần nhận định y tế vẫn dùng AIHealthRisk. Hook chú thích 503 `Documents.NotConfigured`; điều kiện thực tế chưa xác minh. Preview PDF không có nhánh kiểm tra HTTP ok trước arrayBuffer tại call-site; lỗi tải do viewer xử lý cần kiểm chứng runtime.

## Endpoint 6: GET /api/v1/policies

### Component sử dụng

5

### Trường dữ liệu hiển thị

`items[].policyNumber` → so khớp chính xác số được chọn; `items[].id` → chuyển đến chi tiết policy. Các trường phân trang không được dùng để lấy thêm trang.

### Mục đích

Bấm liên kết hồ sơ tương tự gọi [fetchPolicyIdByNumber](../../../../src/features/policy/api/policyApi.ts) qua queryClient.fetchQuery trong [HistoricalSimilaritySection](../../../../src/pages/uwCase/tabs/HistoricalSimilaritySection.tsx); có id thì navigate đến policy, không mở UW case theo số được hiển thị. CQ-8/AC-04.

### Tham số

Path: không có. Query: `q` chuỗi số policy được bấm, `pageSize=100`, `includeInactive=true`; không gửi page nên dùng mặc định của dịch vụ. Header Authorization theo quy ước chung. FE không kiểm tra độ dài; tìm kiếm/phân quyền BE chưa xác minh.

### Request

Không có thân yêu cầu.

### Response

Bản chiếu items, giữ envelope PagedResult; status máy chủ thật chưa xác minh.

```json
{
  "items": [
    {
      "id": "44444444-4444-4444-8444-444444444444",
      "policyNumber": "POL-MAU-002"
    }
  ],
  "page": 1,
  "pageSize": 100,
  "totalCount": 1,
  "totalPages": 1
}
```

### Logic nghiệp vụ

FE tìm items.find(policyNumber===polnum), không chọn dòng gần đúng; trả id hoặc null. Query được cache theo policy/by-number/polnum. Chỉ đọc một trang, không chứng minh tìm kiếm BE trả đúng bản ghi nếu có nhiều kết quả. Đầu mối tra cứu: GET path, PolicyDto.policyNumber/id; không xác minh query/repository BE.

### Xử lý lỗi

Không có id hoặc request lỗi: giữ nguyên trang và hiện Policy not found cho dòng đó. Không suy ra mã 404 vì nhánh này cũng có thể là danh sách rỗng hoặc lỗi quyền. Điều kiện lỗi backend chưa xác minh.

## Endpoint 7: POST /api/v1/ai-feedback

### Component sử dụng

Không có.

### Trường dữ liệu hiển thị

Response `id` không được hiển thị; component 6 cập nhật verdict Accept/Disagree từ lựa chọn đã gửi sau onSuccess, không từ id. model lấy latest.Name, không phải dữ liệu kết quả ghi đè vào case.

### Mục đích

Các nút Accept/Disagree hiện khi có latest trong [AiInsightsTab](../../../../src/pages/uwCase/tabs/AiInsightsTab.tsx); [useRecordAiFeedback](../../../../src/features/aiFeedback/api/aiFeedbackApi.ts) nhận input và không invalidation case. Đây là thao tác phụ của panel advisory v13, không phải Final Decision (BR-05, AC-05). Disagree mở [AiDisagreeDialog](../../../../src/pages/uwCase/tabs/AiDisagreeDialog.tsx).

### Tham số

Path/query: không có. Header Authorization/Content-Type theo quy ước chung. Body: `objectType` enum chuỗi UW_CASE ở thẻ này; `objectId` chuỗi case id; `model` chuỗi hoặc null; `decision` Accept hoặc Disagree; `reasonCode` chuỗi hoặc null, FE bắt buộc chọn khi Disagree; `note` chuỗi hoặc null. FE giới hạn note 2000 ký tự và trim; giới hạn BE chưa xác minh.

### Request

```json
{
  "objectType": "UW_CASE",
  "objectId": "11111111-1111-4111-8111-111111111111",
  "model": "AI-MAU-001",
  "decision": "Disagree",
  "reasonCode": "NEW_EVIDENCE",
  "note": "Cần xem thêm bằng chứng mẫu."
}
```

### Response

HTTP 201 theo DTO/mock; chưa xác minh ghi thật.

```json
{
  "id": "77777777-7777-4777-8777-777777777777"
}
```

### Logic nghiệp vụ

FE: bốn mã lý do LACKS_CLINICAL_CONTEXT, NEW_EVIDENCE, LOADING_TOO_HIGH, LOADING_TOO_LOW; thiếu lý do giữ dialog và hiện lỗi, không gọi API. Note trắng thành null; Accept gửi reasonCode/note null. Cancel/Close không gửi, draft bị bỏ khi dialog unmount; không có chống đóng toàn bộ dialog khi mutation còn chờ tại call-site. Thành công đổi verdict cục bộ, đóng dialog và toast; mở lại tab không nạp phản hồi đã lưu. Mock [uwAssignHandlers / aiInsights](../../../../src/mocks/uwCase/uwAssign.handlers.ts) kiểm tra objectType/decision/reasonCode rồi sinh UUID, không ghi dữ liệu hay finalise case. Chưa xác minh lưu phản hồi, audit hoặc tác động máy chủ. Đầu mối tìm kiếm: POST path, AiFeedbackInput/AiFeedbackResult; tên backend chưa xác minh.

### Xử lý lỗi

Mock có 400 `AiFeedback.UnknownObjectType`, `AiFeedback.UnknownDecision`, `AiFeedback.ReasonRequired`. FE hiện toApiError.message khi lỗi và giữ lựa chọn nếu dialog còn mở. Quyền truy cập, enum reason hợp lệ trên BE, id tồn tại và mã lỗi thật chưa xác minh.

## Endpoint 8: GET /api/v1/parties/{id}

### Component sử dụng

1

### Trường dữ liệu hiển thị

`name` → nhãn khách hàng trong header 1; id đầu vào lấy từ case.customerId.

### Mục đích

[UwCaseDetailPage](../../../../src/pages/uwCase/UwCaseDetailPage.tsx) dựng LookupLink khi có id tương ứng; [useParty](../../../../src/features/party/api/partyApi.ts) đọc nhãn. Đây là hỗ trợ header, không phải lời gọi AI hay tra cứu hợp đồng tương tự (component 1, AC-01, BR-01).

### Tham số

Path: `id` chuỗi bắt buộc, chỉ gọi khi liên kết có id. Query: không có. Header: `Authorization` theo quy ước chung; không có header phân quyền riêng. Kiểm tra định dạng/giới hạn và quyền máy chủ chưa xác minh.

### Request

Không có thân yêu cầu.

### Response

Bản chiếu trường header dùng theo DTO/hook; status máy chủ thật chưa xác minh.

```json
{
  "name": "Khách hàng mẫu"
}
```

### Logic nghiệp vụ

[LookupLink / ResolvedLink](../../../../src/shared/ui/entity/LookupLink.tsx) hiện dấu chờ, lấy nhãn khi có dữ liệu, nhãn rỗng thành record.noName; id null không dựng query và hiện dấu gạch. Bấm liên kết chuyển chi tiết khách hàng/hợp đồng. Không đưa các trường DTO không được header dùng vào phạm vi. Phân quyền/truy xuất BE chưa xác minh; phương thức/đường dẫn và hook là đầu mối tìm kiếm.

### Xử lý lỗi

Lookup lỗi hiển thị id thay nhãn và vẫn giữ liên kết; không thay lỗi đọc case cha. Mã/status và điều kiện lỗi máy chủ thật chưa xác minh.

## Endpoint 9: GET /api/v1/policies/{id}

### Component sử dụng

1

### Trường dữ liệu hiển thị

`policyNumber` → nhãn hợp đồng trong header 1; id đầu vào lấy từ case.policyId.

### Mục đích

[UwCaseDetailPage](../../../../src/pages/uwCase/UwCaseDetailPage.tsx) dựng LookupLink khi có id tương ứng; [usePolicy](../../../../src/features/policy/api/policyApi.ts) đọc nhãn. Đây là hỗ trợ header, không phải lời gọi AI hay tra cứu hợp đồng tương tự (component 1, AC-01, BR-01).

### Tham số

Path: `id` chuỗi bắt buộc, chỉ gọi khi liên kết có id. Query: không có. Header: `Authorization` theo quy ước chung; không có header phân quyền riêng. Kiểm tra định dạng/giới hạn và quyền máy chủ chưa xác minh.

### Request

Không có thân yêu cầu.

### Response

Bản chiếu trường header dùng theo DTO/hook; status máy chủ thật chưa xác minh.

```json
{
  "policyNumber": "POL-MAU-001"
}
```

### Logic nghiệp vụ

[LookupLink / ResolvedLink](../../../../src/shared/ui/entity/LookupLink.tsx) hiện dấu chờ, lấy nhãn khi có dữ liệu, nhãn rỗng thành record.noName; id null không dựng query và hiện dấu gạch. Bấm liên kết chuyển chi tiết khách hàng/hợp đồng. Không đưa các trường DTO không được header dùng vào phạm vi. Phân quyền/truy xuất BE chưa xác minh; phương thức/đường dẫn và hook là đầu mối tìm kiếm.

### Xử lý lỗi

Lookup lỗi hiển thị id thay nhãn và vẫn giữ liên kết; không thay lỗi đọc case cha. Mã/status và điều kiện lỗi máy chủ thật chưa xác minh.

## Khoảng thiếu API so với yêu cầu frontend

- **Hợp đồng ngữ cảnh chưa đủ:** component 3, AC-01: endpoint AI GET chỉ có summary.lifeAssuredIsOwner. FE hiển thị Self hoặc không có thông tin; không thể hiện quan hệ người mua khác người được bảo hiểm. Cần xác nhận nguồn và hợp đồng quan hệ cụ thể; không tự đặt tên trường mới như thể đã triển khai.
- **Lệch payload thực tế được cung cấp:** component 2/4/5/6, BR-02/03, AC-01–03: payload state=2/latest=null/versions=[] nhưng có coverage score/explanation. [useUwAiInsights / useRefreshUwAi](../../../../src/features/uwCase/api/uwAiInsightsApi.ts) dừng sau 11 lần đọc vẫn Generating; [AiInsightsTab](../../../../src/pages/uwCase/tabs/AiInsightsTab.tsx) hiện cảnh báo và ẩn kết quả coverage vì latest null. Cần BE kiểm tra trạng thái job, việc tạo/đọc history và phân biệt kết quả cũ với lần chạy mới. Chưa chứng minh job bị lỗi hay coverage là kết quả mới; không đổi HTTP 200 thành kết luận AI hoàn tất. Payload thiếu policyNumber so với DTO; cần đối chiếu phiên bản API triển khai và bảo đảm điều kiện hợp đồng mà Detail đang dùng. Phần chống lỗi payload và quyết định hiển thị kết quả chưa đủ history là công việc FE/hợp đồng chung.
- **Khoảng thiếu FE, không tự coi là thiếu API:** component 1 thiếu KPI AI risk/Requirements/SLA và flow bốn bước; cần nối đúng dữ liệu và xây UI trước khi kết luận BE thiếu trường. Component 4/6, BR-02: FE ẩn latest cũ khi Generating và giữ cache Infinity; phải thống nhất cách hiển thị/đọc lại. Component 5/6, BR-04, AC-03/05: FE dùng toFixed(3) và làm tròn/chặn confidence; API đã có giá trị đầu vào, việc giữ giá trị/độ chính xác là sửa FE hoặc xác nhận quy tắc định dạng. Component 5/AC-04: View Source chỉ xét trang đầu 100 tài liệu; phân trang phía FE cần được đánh giá trước khi yêu cầu endpoint mới.
- **Máy chủ chưa kiểm chứng:** BR-01 và AC-01 cần quyền theo case cho AI GET, refresh, similarity, document, lookup và feedback. BR-02 cần latest đúng thời điểm, tính nhất quán history/coverage/version; BR-03 cần chỉ coverages đã áp dụng. BR-05/AC-05 cần bảo đảm GET/refresh/feedback không tự finalise; cần xem handler, dependency, persistence/audit thật. Mock chuyển trạng thái bằng số lần đọc hoặc trả UUID không chứng minh cơ chế đó. Không gán thiếu triển khai khi chưa có mã BE.
- **Làm rõ nghiệp vụ còn mở:** CQ-8/9/16 đã xác nhận ngày 05/11: Detail trong card, nhãn thống nhất, tối đa ba yếu tố và Show all details chỉ mở giải thích. FE đã có các nhánh đó; đối chiếu chính xác hành vi phụ D365 chưa thực hiện. Đoạn tài liệu liên quan ghi Positive và Negative đều có positive score, trong khi FE dùng hai dấu đối nhau; cần BA sửa/xác nhận thay vì suy diễn. BR-04 cấm portal tính/nghĩa lại điểm/mức/confidence; cần thống nhất nhãn enum và định dạng được phép. Ngưỡng 0.4/0.8 thuộc hệ AI theo tài liệu nguồn, chưa kiểm chứng cấu hình BE/AI. Không đưa các đề xuất cũ về side panel thành yêu cầu còn thiếu.

Đối chiếu đủ component: 1 dùng endpoint đọc case và hai lookup, nhưng KPI/flow chưa nối; 2 chọn thẻ tại FE và tải AI; 3 dùng summary; 4 dùng latest/history; 5 dùng AI GET, similarity, tài liệu và policy lookup cùng thao tác cục bộ; 6 dùng recommendation, feedback và refresh. Mười bảy trường Data Table được chiếu vào những khóa tương ứng ở endpoint AI GET, không mở rộng thành API độc lập. Bản đánh giá FE ở [US-OPP-006.1-current-fe.md](US-OPP-006.1-current-fe.md). Chưa kiểm chứng giao diện chạy thực tế hoặc dịch vụ bên ngoài.
