package com.urbansecurity.controller;

import com.urbansecurity.dto.ApiResponse;
import com.urbansecurity.dto.FeedbackDto;
import com.urbansecurity.entity.enums.FeedbackCategory;
import com.urbansecurity.entity.enums.FeedbackStatus;
import com.urbansecurity.exception.UnauthorizedException;
import com.urbansecurity.security.UserPrincipal;
import com.urbansecurity.service.FeedbackService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/feedbacks")
@RequiredArgsConstructor
@Tag(name = "Feedbacks", description = "Góp ý, đề xuất, khiếu nại chung và phản hồi từ Trung tâm điều hành")
public class FeedbackController {
    private final FeedbackService feedbackService;

    @GetMapping
    public ResponseEntity<ApiResponse<List<FeedbackDto.Response>>> findAll(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) FeedbackCategory category,
            @RequestParam(required = false) FeedbackStatus status
    ) {
        return ResponseEntity.ok(ApiResponse.ok(feedbackService.findAll(principal, category, status)));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<FeedbackDto.Response>> create(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody FeedbackDto.CreateRequest req
    ) {
        if (principal == null) throw new UnauthorizedException("Vui lòng đăng nhập để gửi góp ý");
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.created("Đã gửi góp ý thành công", feedbackService.create(principal.id(), req)));
    }

    @PatchMapping("/{id}/reply")
    public ResponseEntity<ApiResponse<FeedbackDto.Response>> reply(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody FeedbackDto.ReplyRequest req
    ) {
        if (principal == null) throw new UnauthorizedException("Vui lòng đăng nhập");
        return ResponseEntity.ok(ApiResponse.ok("Đã phản hồi góp ý", feedbackService.reply(id, principal.id(), req)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> delete(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id
    ) {
        feedbackService.delete(id, principal);
        return ResponseEntity.ok(ApiResponse.ok("Đã xóa góp ý", null));
    }
}
