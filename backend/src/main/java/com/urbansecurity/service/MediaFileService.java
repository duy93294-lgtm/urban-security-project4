package com.urbansecurity.service;

import com.urbansecurity.dto.SecondaryDtos;
import com.urbansecurity.entity.Incident;
import com.urbansecurity.entity.IncidentDispatch;
import com.urbansecurity.entity.MediaFile;
import com.urbansecurity.entity.User;
import com.urbansecurity.entity.enums.MediaStage;
import com.urbansecurity.entity.enums.MediaType;
import com.urbansecurity.exception.BadRequestException;
import com.urbansecurity.exception.ForbiddenException;
import com.urbansecurity.exception.ResourceNotFoundException;
import com.urbansecurity.repository.IncidentDispatchRepository;
import com.urbansecurity.repository.IncidentRepository;
import com.urbansecurity.repository.MediaFileRepository;
import com.urbansecurity.repository.UserRepository;
import com.urbansecurity.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class MediaFileService {
    private static final Set<String> IMAGE_EXTS = Set.of(".jpg", ".jpeg", ".png", ".webp", ".gif");
    private static final Set<String> VIDEO_EXTS = Set.of(".mp4", ".mov", ".webm", ".mkv");

    private final MediaFileRepository mediaFileRepository;
    private final IncidentRepository incidentRepository;
    private final IncidentDispatchRepository dispatchRepository;
    private final UserRepository userRepository;

    @Value("${app.upload.dir:uploads}")
    private String uploadDir;

    @Transactional(readOnly = true)
    public List<SecondaryDtos.MediaFileResponse> findByIncident(Long incidentId, MediaStage stage) {
        List<MediaFile> files = stage != null
                ? mediaFileRepository.findByIncidentIdAndStageOrderByCreatedAtAsc(incidentId, stage)
                : mediaFileRepository.findByIncidentIdOrderByCreatedAtAsc(incidentId);
        return files.stream().map(SecondaryDtos.MediaFileResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public SecondaryDtos.MediaFileResponse findById(Long id) {
        return SecondaryDtos.MediaFileResponse.from(getEntity(id));
    }

    @Transactional
    public SecondaryDtos.MediaFileResponse upload(
            Long incidentId,
            Long dispatchId,
            Long uploadedById,
            MediaStage stage,
            MediaType mediaType,
            String caption,
            MultipartFile file
    ) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("File tải lên không được để trống");
        }
        String ext = extractAllowedExtension(file.getOriginalFilename());
        MediaType resolvedType = mediaType != null ? mediaType
                : (VIDEO_EXTS.contains(ext) ? MediaType.VIDEO : MediaType.IMAGE);

        Incident incident = incidentRepository.findById(incidentId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sự cố id=" + incidentId));
        IncidentDispatch dispatch = dispatchId != null
                ? dispatchRepository.findById(dispatchId)
                    .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy lệnh điều phối id=" + dispatchId))
                : null;
        User uploader = userRepository.findById(uploadedById)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng id=" + uploadedById));

        String storedName = UUID.randomUUID() + ext;
        Path dirPath = Paths.get(uploadDir).toAbsolutePath().normalize();
        Path targetPath = dirPath.resolve(storedName).normalize();
        if (!targetPath.startsWith(dirPath)) {
            throw new BadRequestException("Đường dẫn file không hợp lệ");
        }

        try {
            Files.createDirectories(dirPath);
            Files.copy(file.getInputStream(), targetPath, StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException e) {
            throw new BadRequestException("Không thể lưu file tải lên: " + e.getMessage());
        }

        int sizeKb = Math.max(1, (int) Math.ceil(file.getSize() / 1024.0));
        String publicUrl = "/uploads/" + storedName;

        MediaFile saved = mediaFileRepository.save(MediaFile.builder()
                .incident(incident)
                .dispatch(dispatch)
                .uploadedBy(uploader)
                .fileUrl(publicUrl)
                .thumbnailUrl(resolvedType == MediaType.IMAGE ? publicUrl : null)
                .mediaType(resolvedType)
                .stage(stage)
                .caption(caption)
                .fileSizeKb(sizeKb)
                .build());

        return SecondaryDtos.MediaFileResponse.from(saved);
    }

    @Transactional
    public void delete(Long id, UserPrincipal principal) {
        MediaFile media = getEntity(id);
        if (principal != null && !principal.isAdmin() && !media.getUploadedBy().getId().equals(principal.id())) {
            throw new ForbiddenException("Bạn không có quyền xóa tệp media của người khác");
        }
        mediaFileRepository.delete(media);
        deletePhysicalFile(media.getFileUrl());
    }

    @Transactional
    public void delete(Long id) {
        delete(id, null);
    }

    public void deleteFilesForIncident(Long incidentId) {
        for (MediaFile media : mediaFileRepository.findByIncidentIdOrderByCreatedAtAsc(incidentId)) {
            deletePhysicalFile(media.getFileUrl());
        }
    }

    private void deletePhysicalFile(String fileUrl) {
        if (fileUrl != null && fileUrl.startsWith("/uploads/")) {
            String filename = fileUrl.substring("/uploads/".length());
            Path dirPath = Paths.get(uploadDir).toAbsolutePath().normalize();
            Path filePath = dirPath.resolve(filename).normalize();
            if (filePath.startsWith(dirPath)) {
                try {
                    Files.deleteIfExists(filePath);
                } catch (IOException ignored) {
                    // File cleanup failure should not roll back DB deletion
                }
            }
        }
    }

    private MediaFile getEntity(Long id) {
        return mediaFileRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tệp media id=" + id));
    }

    private String extractAllowedExtension(String originalName) {
        if (originalName == null || !originalName.contains(".")) {
            throw new BadRequestException("Tên file phải có phần mở rộng hợp lệ (ảnh/video)");
        }
        String ext = originalName.substring(originalName.lastIndexOf('.')).toLowerCase(Locale.ROOT);
        if (!IMAGE_EXTS.contains(ext) && !VIDEO_EXTS.contains(ext)) {
            throw new BadRequestException("Định dạng file không được hỗ trợ: " + ext);
        }
        return ext;
    }
}
