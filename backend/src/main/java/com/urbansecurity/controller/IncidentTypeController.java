package com.urbansecurity.controller;

import com.urbansecurity.dto.ApiResponse;
import com.urbansecurity.dto.IncidentTypeDto;
import com.urbansecurity.entity.IncidentType;
import com.urbansecurity.service.IncidentTypeService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/incident-types")
@RequiredArgsConstructor
@Tag(name = "Incident Types", description = "Quản lý loại sự cố")
public class IncidentTypeController {
    private final IncidentTypeService incidentTypeService;

    @GetMapping
    public ResponseEntity<ApiResponse<List<IncidentType>>> findAll() {
        return ResponseEntity.ok(ApiResponse.ok(incidentTypeService.findAll()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<IncidentType>> findById(@PathVariable Integer id) {
        return ResponseEntity.ok(ApiResponse.ok(incidentTypeService.findById(id)));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<IncidentType>> create(@Valid @RequestBody IncidentTypeDto.Request req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.created("Tạo loại sự cố thành công", incidentTypeService.create(req)));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<IncidentType>> update(@PathVariable Integer id, @Valid @RequestBody IncidentTypeDto.Request req) {
        return ResponseEntity.ok(ApiResponse.ok("Cập nhật loại sự cố thành công", incidentTypeService.update(id, req)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable Integer id) {
        incidentTypeService.delete(id);
        return ResponseEntity.ok(ApiResponse.ok("Xóa loại sự cố thành công", null));
    }
}
