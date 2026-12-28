package com.urbansecurity.controller;

import com.urbansecurity.dto.ApiResponse;
import com.urbansecurity.dto.DispatchDto;
import com.urbansecurity.entity.enums.DispatchStatus;
import com.urbansecurity.security.UserPrincipal;
import com.urbansecurity.service.IncidentDispatchService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/dispatches")
@RequiredArgsConstructor
@Tag(name = "Incident Dispatches", description = "Điều phối đa lực lượng và cập nhật tiến độ xử lý")
public class IncidentDispatchController {
    private final IncidentDispatchService dispatchService;

    @GetMapping
    public ResponseEntity<ApiResponse<List<DispatchDto.Response>>> findAll(
            @RequestParam(required = false) Long incidentId,
            @RequestParam(required = false) Long assigneeId,
            @RequestParam(required = false) DispatchStatus status
    ) {
        return ResponseEntity.ok(ApiResponse.ok(dispatchService.findAll(incidentId, assigneeId, status)));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<DispatchDto.Response>> findById(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(dispatchService.findById(id)));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<List<DispatchDto.Response>>> dispatchBatch(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody DispatchDto.CreateBatchRequest req
    ) {
        DispatchDto.CreateBatchRequest effective = principal != null
                ? new DispatchDto.CreateBatchRequest(req.incidentId(), principal.id(), req.agencies()) : req;
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.created("Điều phối lực lượng thành công", dispatchService.dispatchBatch(effective)));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<DispatchDto.Response>> update(@PathVariable Long id, @Valid @RequestBody DispatchDto.UpdateRequest req) {
        return ResponseEntity.ok(ApiResponse.ok("Cập nhật lệnh điều phối thành công", dispatchService.update(id, req)));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<ApiResponse<DispatchDto.Response>> updateStatus(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody DispatchDto.UpdateStatusRequest req
    ) {
        dispatchService.assertAssigneeOrAdmin(id, principal);
        DispatchDto.UpdateStatusRequest effective = principal != null
                ? new DispatchDto.UpdateStatusRequest(req.status(), principal.id(), req.resultNote(), req.note()) : req;
        return ResponseEntity.ok(ApiResponse.ok("Cập nhật trạng thái điều phối thành công", dispatchService.updateStatus(id, effective)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable Long id) {
        dispatchService.delete(id);
        return ResponseEntity.ok(ApiResponse.ok("Xóa lệnh điều phối thành công", null));
    }
}
