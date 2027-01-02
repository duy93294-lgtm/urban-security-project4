package com.urbansecurity.controller;

import com.urbansecurity.dto.ApiResponse;
import com.urbansecurity.dto.IncidentDto;
import com.urbansecurity.dto.SecondaryDtos;
import com.urbansecurity.entity.enums.IncidentSource;
import com.urbansecurity.entity.enums.IncidentStatus;
import com.urbansecurity.entity.enums.Severity;
import com.urbansecurity.security.UserPrincipal;
import com.urbansecurity.service.IncidentService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/incidents")
@RequiredArgsConstructor
@Tag(name = "Incidents", description = "Quản lý sự cố, xác minh, từ chối, đóng sự cố và nhật ký")
public class IncidentController {
    private static final Map<String, String> PUBLIC_ACTION_LABELS = Map.ofEntries(
            Map.entry("CREATE_INCIDENT", "Tiếp nhận báo cáo sự cố"),
            Map.entry("VERIFY_INCIDENT", "Trung tâm đã xác minh sự cố"),
            Map.entry("REQUEST_INFO", "Yêu cầu bổ sung thông tin"),
            Map.entry("REJECT_INCIDENT", "Từ chối xác minh sự cố"),
            Map.entry("DISPATCH_AGENCY", "Điều phối lực lượng ứng cứu"),
            Map.entry("UPDATE_STATUS_ACCEPTED", "Lực lượng đã tiếp nhận nhiệm vụ"),
            Map.entry("UPDATE_STATUS_EN_ROUTE", "Lực lượng đang di chuyển tới hiện trường"),
            Map.entry("UPDATE_STATUS_ON_SCENE", "Lực lượng đã có mặt tại hiện trường"),
            Map.entry("UPDATE_STATUS_IN_PROGRESS", "Lực lượng đang xử lý sự cố"),
            Map.entry("UPDATE_STATUS_COMPLETED", "Lực lượng đã hoàn thành nhiệm vụ"),
            Map.entry("UPDATE_STATUS_NEED_SUPPORT", "Đang tăng cường hỗ trợ hiện trường"),
            Map.entry("UPDATE_STATUS_CANCELLED", "Điều chỉnh lệnh điều phối"),
            Map.entry("RESOLVE_INCIDENT", "Hoàn tất xử lý & đóng hồ sơ")
    );

    private final IncidentService incidentService;

    @GetMapping
    public ResponseEntity<ApiResponse<List<IncidentDto.Response>>> findAll(
            @RequestParam(required = false) IncidentStatus status,
            @RequestParam(required = false) Severity severity
    ) {
        return ResponseEntity.ok(ApiResponse.ok(incidentService.findAll(status, severity)));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<IncidentDto.Response>> findById(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(incidentService.findById(id)));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<IncidentDto.Response>> create(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody IncidentDto.CreateRequest req
    ) {
        boolean canSetSource = principal == null || principal.isAdmin() || principal.hasPermission("DISPATCH_MANAGE");
        IncidentDto.CreateRequest effective = !canSetSource
                ? new IncidentDto.CreateRequest(req.incidentTypeId(), IncidentSource.USER_REPORT, principal.id(),
                        req.title(), req.description(), req.severity(), req.address(), req.lat(), req.lng())
                : req;
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.created("Tạo sự cố thành công", incidentService.create(effective)));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<IncidentDto.Response>> update(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody IncidentDto.UpdateRequest req
    ) {
        incidentService.assertReporterOrAdmin(id, principal);
        return ResponseEntity.ok(ApiResponse.ok("Cập nhật sự cố thành công", incidentService.update(id, req)));
    }

    @PatchMapping("/{id}/verify")
    public ResponseEntity<ApiResponse<IncidentDto.Response>> verify(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody IncidentDto.ActionRequest req
    ) {
        IncidentDto.ActionRequest effective = principal != null
                ? new IncidentDto.ActionRequest(principal.id(), req.severity(), req.note()) : req;
        return ResponseEntity.ok(ApiResponse.ok("Đã xác minh sự cố", incidentService.verify(id, effective)));
    }

    @PatchMapping("/{id}/request-info")
    public ResponseEntity<ApiResponse<IncidentDto.Response>> requestInfo(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody IncidentDto.ActionRequest req
    ) {
        IncidentDto.ActionRequest effective = principal != null
                ? new IncidentDto.ActionRequest(principal.id(), req.severity(), req.note()) : req;
        return ResponseEntity.ok(ApiResponse.ok("Đã gửi yêu cầu bổ sung thông tin", incidentService.requestInfo(id, effective)));
    }

    @PatchMapping("/{id}/reject")
    public ResponseEntity<ApiResponse<IncidentDto.Response>> reject(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody IncidentDto.ActionRequest req
    ) {
        IncidentDto.ActionRequest effective = principal != null
                ? new IncidentDto.ActionRequest(principal.id(), req.severity(), req.note()) : req;
        return ResponseEntity.ok(ApiResponse.ok("Đã từ chối sự cố", incidentService.reject(id, effective)));
    }

    @PatchMapping("/{id}/resolve")
    public ResponseEntity<ApiResponse<IncidentDto.Response>> resolve(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody IncidentDto.ActionRequest req
    ) {
        IncidentDto.ActionRequest effective = principal != null
                ? new IncidentDto.ActionRequest(principal.id(), req.severity(), req.note()) : req;
        return ResponseEntity.ok(ApiResponse.ok("Đã đóng sự cố", incidentService.resolve(id, effective)));
    }

    @GetMapping("/{id}/logs")
    public ResponseEntity<ApiResponse<List<SecondaryDtos.IncidentLogResponse>>> getLogs(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id
    ) {
        List<SecondaryDtos.IncidentLogResponse> logs = incidentService.getLogs(id);
        if (principal != null && principal.isCitizen()) {
            // Mask internal officer names, raw enum strings, and internal dispatch notes for Citizens
            logs = logs.stream().map(l -> {
                boolean isOwnReport = principal.id().equals(l.actorId());
                String safeActor = isOwnReport
                        ? l.actorName()
                        : (l.dispatchId() != null ? "Lực lượng ứng cứu" : "Trung tâm điều hành");
                String safeAction = PUBLIC_ACTION_LABELS.getOrDefault(l.action(), l.action());
                String safeNote = isOwnReport ? l.note() : safeAction;
                return new SecondaryDtos.IncidentLogResponse(
                        l.id(), l.incidentId(), l.dispatchId(),
                        isOwnReport ? l.actorId() : null,
                        safeActor, safeAction, safeNote, l.createdAt()
                );
            }).toList();
        }
        return ResponseEntity.ok(ApiResponse.ok(logs));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable Long id) {
        incidentService.delete(id);
        return ResponseEntity.ok(ApiResponse.ok("Xóa sự cố thành công", null));
    }
}
