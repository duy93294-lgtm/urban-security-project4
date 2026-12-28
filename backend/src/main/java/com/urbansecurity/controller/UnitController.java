package com.urbansecurity.controller;

import com.urbansecurity.dto.ApiResponse;
import com.urbansecurity.dto.UnitDto;
import com.urbansecurity.entity.Unit;
import com.urbansecurity.entity.enums.AgencyType;
import com.urbansecurity.service.UnitService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/units")
@RequiredArgsConstructor
@Tag(name = "Units", description = "Quản lý đơn vị trực thuộc (PCCC, Y tế 115, CSGT, Trung tâm chỉ huy)")
public class UnitController {
    private final UnitService unitService;

    @GetMapping
    public ResponseEntity<ApiResponse<List<Unit>>> findAll(@RequestParam(required = false) AgencyType agencyType) {
        return ResponseEntity.ok(ApiResponse.ok(unitService.findAll(agencyType)));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<Unit>> findById(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(unitService.findById(id)));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<Unit>> create(@Valid @RequestBody UnitDto.Request req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.created("Tạo đơn vị thành công", unitService.create(req)));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<Unit>> update(@PathVariable Long id, @Valid @RequestBody UnitDto.Request req) {
        return ResponseEntity.ok(ApiResponse.ok("Cập nhật đơn vị thành công", unitService.update(id, req)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable Long id) {
        unitService.delete(id);
        return ResponseEntity.ok(ApiResponse.ok("Xóa đơn vị thành công", null));
    }
}
