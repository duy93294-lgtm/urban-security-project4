package com.urbansecurity.controller;

import com.urbansecurity.dto.ApiResponse;
import com.urbansecurity.dto.SupportChatDto;
import com.urbansecurity.entity.enums.ConversationStatus;
import com.urbansecurity.exception.UnauthorizedException;
import com.urbansecurity.security.UserPrincipal;
import com.urbansecurity.service.SupportChatService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/support-chat")
@RequiredArgsConstructor
@Tag(name = "Support Chat", description = "Chat hỗ trợ trực tuyến giữa người dân/lực lượng và Trung tâm điều hành")
public class SupportChatController {
    private final SupportChatService supportChatService;

    @GetMapping("/conversations")
    public ResponseEntity<ApiResponse<List<SupportChatDto.ConversationResponse>>> listConversations(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) ConversationStatus status
    ) {
        if (principal == null) throw new UnauthorizedException("Vui lòng đăng nhập");
        return ResponseEntity.ok(ApiResponse.ok(supportChatService.listConversations(principal, status)));
    }

    @PostMapping("/conversations")
    public ResponseEntity<ApiResponse<SupportChatDto.ConversationResponse>> openConversation(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody(required = false) SupportChatDto.CreateConversationRequest req
    ) {
        if (principal == null) throw new UnauthorizedException("Vui lòng đăng nhập");
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.created("Đã mở phiên hỗ trợ", supportChatService.openOrGetConversation(principal, req)));
    }

    @GetMapping("/conversations/{id}/messages")
    public ResponseEntity<ApiResponse<List<SupportChatDto.MessageResponse>>> getMessages(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id
    ) {
        if (principal == null) throw new UnauthorizedException("Vui lòng đăng nhập");
        return ResponseEntity.ok(ApiResponse.ok(supportChatService.getMessages(id, principal)));
    }

    @PostMapping("/conversations/{id}/messages")
    public ResponseEntity<ApiResponse<SupportChatDto.MessageResponse>> sendMessage(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody SupportChatDto.SendMessageRequest req
    ) {
        if (principal == null) throw new UnauthorizedException("Vui lòng đăng nhập");
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.created("Đã gửi tin nhắn", supportChatService.sendMessage(id, principal, req)));
    }

    @PatchMapping("/conversations/{id}/status")
    public ResponseEntity<ApiResponse<SupportChatDto.ConversationResponse>> updateStatus(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody SupportChatDto.UpdateStatusRequest req
    ) {
        if (principal == null) throw new UnauthorizedException("Vui lòng đăng nhập");
        return ResponseEntity.ok(ApiResponse.ok("Đã cập nhật trạng thái phiên hỗ trợ",
                supportChatService.updateStatus(id, principal, req.status())));
    }
}
