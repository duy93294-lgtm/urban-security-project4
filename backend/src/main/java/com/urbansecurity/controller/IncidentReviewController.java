package com.urbansecurity.controller;

import com.urbansecurity.dto.ApiResponse;
import com.urbansecurity.dto.SecondaryDtos;
import com.urbansecurity.dto.UnitRatingStat;
import com.urbansecurity.service.IncidentReviewService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/reviews")
@RequiredArgsConstructor
@Tag(name = "Incident Reviews", description = "Đánh giá chất lượng ứng cứu và thống kê điểm trung bình theo đơn vị")
public class IncidentReviewController {
    private final IncidentReviewService reviewService;

    @GetMapping
    public ResponseEntity<ApiResponse<List<SecondaryDtos.ReviewResponse>>> findAll(@RequestParam(required = false) Long incidentId) {
        return ResponseEntity.ok(ApiResponse.ok(reviewService.findAll(incidentId)));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<SecondaryDtos.ReviewResponse>> findById(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(reviewService.findById(id)));
    }

    @GetMapping("/stats/units")
    public ResponseEntity<ApiResponse<List<UnitRatingStat>>> getUnitStats() {
        return ResponseEntity.ok(ApiResponse.ok(reviewService.getUnitRatingStats()));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<SecondaryDtos.ReviewResponse>> create(@Valid @RequestBody SecondaryDtos.ReviewRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.created("Gửi đánh giá thành công", reviewService.create(req)));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<SecondaryDtos.ReviewResponse>> update(
            @PathVariable Long id,
            @Valid @RequestBody SecondaryDtos.ReviewUpdateRequest req
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Cập nhật đánh giá thành công", reviewService.update(id, req)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable Long id) {
        reviewService.delete(id);
        return ResponseEntity.ok(ApiResponse.ok("Xóa đánh giá thành công", null));
    }
}
