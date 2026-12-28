package com.urbansecurity.controller;

import com.urbansecurity.dto.ApiResponse;
import com.urbansecurity.dto.DispatchDto;
import com.urbansecurity.entity.enums.DispatchStatus;
import com.urbansecurity.service.IncidentDispatchService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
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
    public ResponseEntity<ApiResponse<List<DispatchDto.Response>>> dispatchBatch(@Valid @RequestBody DispatchDto.CreateBatchRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.created("Điều phối lực lượng thành công", dispatchService.dispatchBatch(req)));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<DispatchDto.Response>> update(@PathVariable Long id, @Valid @RequestBody DispatchDto.UpdateRequest req) {
        return ResponseEntity.ok(ApiResponse.ok("Cập nhật lệnh điều phối thành công", dispatchService.update(id, req)));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<ApiResponse<DispatchDto.Response>> updateStatus(
            @PathVariable Long id,
            @Valid @RequestBody DispatchDto.UpdateStatusRequest req
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Cập nhật trạng thái điều phối thành công", dispatchService.updateStatus(id, req)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable Long id) {
        dispatchService.delete(id);
        return ResponseEntity.ok(ApiResponse.ok("Xóa lệnh điều phối thành công", null));
    }
}
