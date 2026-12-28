package com.urbansecurity.controller;

import com.urbansecurity.dto.ApiResponse;
import com.urbansecurity.dto.SecondaryDtos;
import com.urbansecurity.entity.enums.MediaStage;
import com.urbansecurity.entity.enums.MediaType;
import com.urbansecurity.security.UserPrincipal;
import com.urbansecurity.service.MediaFileService;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/media")
@RequiredArgsConstructor
@Tag(name = "Media Files", description = "Upload và quản lý ảnh/video hiện trường theo từng giai đoạn")
public class MediaFileController {
    private final MediaFileService mediaFileService;

    @GetMapping
    public ResponseEntity<ApiResponse<List<SecondaryDtos.MediaFileResponse>>> findByIncident(
            @RequestParam Long incidentId,
            @RequestParam(required = false) MediaStage stage
    ) {
        return ResponseEntity.ok(ApiResponse.ok(mediaFileService.findByIncident(incidentId, stage)));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<SecondaryDtos.MediaFileResponse>> findById(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(mediaFileService.findById(id)));
    }

    @PostMapping(value = "/upload", consumes = org.springframework.http.MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<SecondaryDtos.MediaFileResponse>> upload(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam Long incidentId,
            @RequestParam(required = false) Long dispatchId,
            @RequestParam(required = false) Long uploadedById,
            @RequestParam MediaStage stage,
            @RequestParam(required = false) MediaType mediaType,
            @RequestParam(required = false) String caption,
            @RequestPart("file") MultipartFile file
    ) {
        Long effectiveUploader = (principal != null && principal.isAdmin() && uploadedById != null)
                ? uploadedById : (principal != null ? principal.id() : uploadedById);
        SecondaryDtos.MediaFileResponse saved = mediaFileService.upload(
                incidentId, dispatchId, effectiveUploader, stage, mediaType, caption, file
        );
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.created("Tải lên tệp media thành công", saved));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> delete(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id
    ) {
        mediaFileService.delete(id, principal);
        return ResponseEntity.ok(ApiResponse.ok("Xóa tệp media thành công", null));
    }
}
