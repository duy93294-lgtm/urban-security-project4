package com.urbansecurity.controller;

import com.urbansecurity.dto.ApiResponse;
import com.urbansecurity.dto.IncidentDto;
import com.urbansecurity.dto.SecondaryDtos;
import com.urbansecurity.entity.enums.IncidentStatus;
import com.urbansecurity.entity.enums.Severity;
import com.urbansecurity.service.IncidentService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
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
    public ResponseEntity<ApiResponse<IncidentDto.Response>> create(@Valid @RequestBody IncidentDto.CreateRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.created("Tạo sự cố thành công", incidentService.create(req)));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<IncidentDto.Response>> update(@PathVariable Long id, @Valid @RequestBody IncidentDto.UpdateRequest req) {
        return ResponseEntity.ok(ApiResponse.ok("Cập nhật sự cố thành công", incidentService.update(id, req)));
    }

    @PatchMapping("/{id}/verify")
    public ResponseEntity<ApiResponse<IncidentDto.Response>> verify(@PathVariable Long id, @Valid @RequestBody IncidentDto.ActionRequest req) {
        return ResponseEntity.ok(ApiResponse.ok("Đã xác minh sự cố", incidentService.verify(id, req)));
    }

    @PatchMapping("/{id}/reject")
    public ResponseEntity<ApiResponse<IncidentDto.Response>> reject(@PathVariable Long id, @Valid @RequestBody IncidentDto.ActionRequest req) {
        return ResponseEntity.ok(ApiResponse.ok("Đã từ chối sự cố", incidentService.reject(id, req)));
    }

    @PatchMapping("/{id}/resolve")
    public ResponseEntity<ApiResponse<IncidentDto.Response>> resolve(@PathVariable Long id, @Valid @RequestBody IncidentDto.ActionRequest req) {
        return ResponseEntity.ok(ApiResponse.ok("Đã đóng sự cố", incidentService.resolve(id, req)));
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
