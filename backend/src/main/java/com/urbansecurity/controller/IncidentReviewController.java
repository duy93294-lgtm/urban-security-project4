package com.urbansecurity.controller;

import com.urbansecurity.dto.ApiResponse;
import com.urbansecurity.dto.SecondaryDtos;
import com.urbansecurity.dto.UnitRatingStat;
import com.urbansecurity.security.UserPrincipal;
import com.urbansecurity.service.IncidentReviewService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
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
    public ResponseEntity<ApiResponse<SecondaryDtos.ReviewResponse>> create(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody SecondaryDtos.ReviewRequest req
    ) {
        SecondaryDtos.ReviewRequest effective = (principal != null && !principal.isAdmin())
                ? new SecondaryDtos.ReviewRequest(req.incidentId(), req.dispatchId(), principal.id(),
                        req.rating(), req.responseSpeedRating(), req.professionalismRating(), req.comment())
                : req;
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.created("Gửi đánh giá thành công", reviewService.create(effective)));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<SecondaryDtos.ReviewResponse>> update(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody SecondaryDtos.ReviewUpdateRequest req
    ) {
        reviewService.assertOwnerOrAdmin(id, principal);
        return ResponseEntity.ok(ApiResponse.ok("Cập nhật đánh giá thành công", reviewService.update(id, req)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> delete(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id
    ) {
        reviewService.assertOwnerOrAdmin(id, principal);
        reviewService.delete(id);
        return ResponseEntity.ok(ApiResponse.ok("Xóa đánh giá thành công", null));
    }
}
