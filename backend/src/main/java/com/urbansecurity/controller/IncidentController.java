package com.urbansecurity.controller;

import com.urbansecurity.dto.ApiResponse;
import com.urbansecurity.dto.IncidentDto;
import com.urbansecurity.dto.SecondaryDtos;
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

@RestController
@RequestMapping("/api/incidents")
@RequiredArgsConstructor
@Tag(name = "Incidents", description = "Quản lý sự cố, xác minh, từ chối, đóng sự cố và nhật ký")
public class IncidentController {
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
        IncidentDto.CreateRequest effective = (principal != null && !principal.isAdmin())
                ? new IncidentDto.CreateRequest(req.incidentTypeId(), req.source(), principal.id(),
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
    public ResponseEntity<ApiResponse<List<SecondaryDtos.IncidentLogResponse>>> getLogs(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(incidentService.getLogs(id)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable Long id) {
        incidentService.delete(id);
        return ResponseEntity.ok(ApiResponse.ok("Xóa sự cố thành công", null));
    }
}
