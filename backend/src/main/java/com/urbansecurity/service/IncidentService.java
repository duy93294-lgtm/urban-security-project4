package com.urbansecurity.service;

import com.urbansecurity.dto.IncidentDto;
import com.urbansecurity.dto.SecondaryDtos;
import com.urbansecurity.entity.*;
import com.urbansecurity.entity.enums.IncidentSource;
import com.urbansecurity.entity.enums.IncidentStatus;
import com.urbansecurity.entity.enums.NotificationActionStatus;
import com.urbansecurity.entity.enums.NotificationType;
import com.urbansecurity.entity.enums.Severity;
import com.urbansecurity.exception.BadRequestException;
import com.urbansecurity.exception.ForbiddenException;
import com.urbansecurity.exception.ResourceNotFoundException;
import com.urbansecurity.repository.*;
import com.urbansecurity.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class IncidentService {
    private static final DateTimeFormatter CODE_DATE = DateTimeFormatter.BASIC_ISO_DATE;

    private final IncidentRepository incidentRepository;
    private final IncidentTypeRepository incidentTypeRepository;
    private final UserRepository userRepository;
    private final IncidentLogRepository incidentLogRepository;
    private final NotificationRepository notificationRepository;
    private final NotificationService notificationService;
    private final IncidentReviewRepository incidentReviewRepository;
    private final MediaFileRepository mediaFileRepository;
    private final MediaFileService mediaFileService;
    private final IncidentDispatchRepository incidentDispatchRepository;
    private final RealtimeEventService realtimeEventService;

    @Transactional(readOnly = true)
    public List<IncidentDto.Response> findAll(IncidentStatus status, Severity severity) {
        return incidentRepository.findByFilters(status, severity)
                .stream()
                .map(IncidentDto.Response::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public IncidentDto.Response findById(Long id) {
        return IncidentDto.Response.from(getEntity(id));
    }

    public Incident getEntity(Long id) {
        return incidentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sự cố id=" + id));
    }

    @Transactional
    public IncidentDto.Response create(IncidentDto.CreateRequest req) {
        IncidentType type = incidentTypeRepository.findById(req.incidentTypeId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy loại sự cố id=" + req.incidentTypeId()));
        User reporter = req.reporterId() != null ? getUser(req.reporterId()) : null;

        Incident incident = Incident.builder()
                .code(generateIncidentCode())
                .incidentType(type)
                .source(req.source() != null ? req.source() : IncidentSource.USER_REPORT)
                .reporter(reporter)
                .title(req.title())
                .description(req.description())
                .severity(req.severity() != null ? req.severity() : Severity.MEDIUM)
                .status(IncidentStatus.PENDING)
                .address(req.address())
                .lat(req.lat())
                .lng(req.lng())
                .build();

        incident = incidentRepository.save(incident);

        if (reporter != null) {
            saveLog(incident, null, reporter, "CREATE_INCIDENT", "Báo cáo sự cố mới: " + incident.getTitle());
        }
        notificationService.notifyAdmins(
                reporter,
                incident,
                "Báo cáo sự cố mới #" + incident.getCode() + ": " + incident.getTitle(),
                (incident.getAddress() != null ? "Địa chỉ: " + incident.getAddress() + ". " : "")
                        + (incident.getDescription() != null ? incident.getDescription() : "Cần Admin xác minh trước khi điều phối."),
                NotificationType.INCIDENT_REPORT,
                "INCIDENT",
                incident.getSeverity()
        );
        realtimeEventService.broadcast("INCIDENT_CHANGED", Map.of(
                "action", "CREATED",
                "incidentId", incident.getId(),
                "code", incident.getCode(),
                "severity", incident.getSeverity().name()
        ));
        return IncidentDto.Response.from(incident);
    }

    @Transactional
    public IncidentDto.Response update(Long id, IncidentDto.UpdateRequest req) {
        Incident incident = getEntity(id);
        IncidentType type = incidentTypeRepository.findById(req.incidentTypeId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy loại sự cố id=" + req.incidentTypeId()));

        incident.setIncidentType(type);
        incident.setTitle(req.title());
        incident.setDescription(req.description());
        if (req.severity() != null) incident.setSeverity(req.severity());
        incident.setAddress(req.address());
        incident.setLat(req.lat());
        incident.setLng(req.lng());
        return IncidentDto.Response.from(incidentRepository.save(incident));
    }

    @Transactional
    public IncidentDto.Response verify(Long id, IncidentDto.ActionRequest req) {
        Incident incident = getEntity(id);
        if (incident.getStatus() != IncidentStatus.PENDING && incident.getStatus() != IncidentStatus.NEEDS_INFO) {
            throw new BadRequestException("Chỉ có thể xác minh sự cố đang ở trạng thái Chờ xác minh hoặc Cần bổ sung");
        }
        User actor = getUser(req.actorId());
        if (req.severity() != null) incident.setSeverity(req.severity());
        incident.setStatus(IncidentStatus.VERIFIED);
        incident.setVerifiedBy(actor);
        incident.setVerifiedAt(LocalDateTime.now());
        incident = incidentRepository.save(incident);

        saveLog(incident, null, actor, "VERIFY_INCIDENT",
                req.note() != null ? req.note() : "Xác minh sự cố mức độ " + incident.getSeverity());
        notifyReporter(incident, actor,
                "Sự cố #" + incident.getCode() + " đã được xác minh",
                "Trung tâm điều hành (" + actor.getFullName() + ") đã xác minh báo cáo sự cố của bạn và sẵn sàng điều phối lực lượng.",
                NotificationType.VERIFICATION, "VERIFICATION", incident.getSeverity(), NotificationActionStatus.COMPLETED);
        realtimeEventService.broadcast("INCIDENT_CHANGED", Map.of("action", "VERIFIED", "incidentId", incident.getId()));

        return IncidentDto.Response.from(incident);
    }

    @Transactional
    public IncidentDto.Response requestInfo(Long id, IncidentDto.ActionRequest req) {
        Incident incident = getEntity(id);
        if (incident.getStatus() != IncidentStatus.PENDING && incident.getStatus() != IncidentStatus.NEEDS_INFO) {
            throw new BadRequestException("Chỉ có thể yêu cầu bổ sung cho sự cố đang chờ xác minh");
        }
        User actor = getUser(req.actorId());
        incident.setStatus(IncidentStatus.NEEDS_INFO);
        incident.setVerifiedBy(actor);
        incident.setVerifiedAt(LocalDateTime.now());
        incident = incidentRepository.save(incident);

        String note = (req.note() != null && !req.note().isBlank())
                ? req.note().trim()
                : "Vui lòng bổ sung thêm hình ảnh, mô tả chi tiết hoặc vị trí chính xác để Admin xác minh.";
        saveLog(incident, null, actor, "REQUEST_INFO", note);
        notifyReporter(incident, actor,
                "Yêu cầu bổ sung thông tin sự cố #" + incident.getCode(),
                note,
                NotificationType.VERIFICATION, "VERIFICATION", Severity.HIGH, NotificationActionStatus.PENDING);
        realtimeEventService.broadcast("INCIDENT_CHANGED", Map.of("action", "REQUEST_INFO", "incidentId", incident.getId()));

        return IncidentDto.Response.from(incident);
    }

    @Transactional
    public IncidentDto.Response reject(Long id, IncidentDto.ActionRequest req) {
        Incident incident = getEntity(id);
        if (incident.getStatus() != IncidentStatus.PENDING
                && incident.getStatus() != IncidentStatus.NEEDS_INFO
                && incident.getStatus() != IncidentStatus.VERIFIED) {
            throw new BadRequestException("Chỉ có thể từ chối sự cố ở trạng thái Chờ xác minh, Cần bổ sung hoặc Đã xác minh");
        }
        User actor = getUser(req.actorId());
        incident.setStatus(IncidentStatus.REJECTED);
        incident.setVerifiedBy(actor);
        incident.setVerifiedAt(LocalDateTime.now());
        incident = incidentRepository.save(incident);

        saveLog(incident, null, actor, "REJECT_INCIDENT",
                req.note() != null ? req.note() : "Từ chối báo cáo sự cố");
        notifyReporter(incident, actor,
                "Sự cố #" + incident.getCode() + " bị từ chối xác minh",
                req.note() != null ? req.note() : "Báo cáo sự cố không hợp lệ hoặc trùng lặp.",
                NotificationType.VERIFICATION, "VERIFICATION", Severity.MEDIUM, NotificationActionStatus.ARCHIVED);
        realtimeEventService.broadcast("INCIDENT_CHANGED", Map.of("action", "REJECTED", "incidentId", incident.getId()));

        return IncidentDto.Response.from(incident);
    }

    @Transactional
    public IncidentDto.Response resolve(Long id, IncidentDto.ActionRequest req) {
        Incident incident = getEntity(id);
        if (incident.getStatus() != IncidentStatus.VERIFIED && incident.getStatus() != IncidentStatus.IN_PROGRESS) {
            throw new BadRequestException("Chỉ có thể đóng sự cố đang ở trạng thái VERIFIED hoặc IN_PROGRESS");
        }
        User actor = getUser(req.actorId());
        incident.setStatus(IncidentStatus.RESOLVED);
        incident.setResolvedAt(LocalDateTime.now());
        incident = incidentRepository.save(incident);

        saveLog(incident, null, actor, "RESOLVE_INCIDENT",
                req.note() != null ? req.note() : "Đã hoàn tất xử lý và đóng hồ sơ sự cố.");
        notifyReporter(incident, actor,
                "Sự cố #" + incident.getCode() + " đã hoàn tất xử lý",
                "Các lực lượng đã xử lý xong. Bạn có thể để lại đánh giá chất lượng phục vụ.",
                NotificationType.VERIFICATION, "INCIDENT", Severity.LOW, NotificationActionStatus.COMPLETED);
        realtimeEventService.broadcast("INCIDENT_CHANGED", Map.of("action", "RESOLVED", "incidentId", incident.getId()));

        return IncidentDto.Response.from(incident);
    }

    public void assertReporterOrAdmin(Long id, UserPrincipal principal) {
        if (principal == null || principal.isAdmin()) return;
        Incident incident = getEntity(id);
        if (incident.getReporter() == null || !incident.getReporter().getId().equals(principal.id())) {
            throw new ForbiddenException("Bạn chỉ có thể chỉnh sửa sự cố do mình báo cáo");
        }
    }

    @Transactional
    public void delete(Long id) {
        Incident incident = getEntity(id);
        mediaFileService.deleteFilesForIncident(id);
        notificationRepository.deleteByIncidentId(id);
        incidentReviewRepository.deleteByIncidentId(id);
        mediaFileRepository.deleteByIncidentId(id);
        incidentLogRepository.deleteByIncidentId(id);
        incidentDispatchRepository.deleteByIncidentId(id);
        incidentRepository.delete(incident);
        realtimeEventService.broadcast("INCIDENT_CHANGED", Map.of("action", "DELETED", "incidentId", id));
    }

    @Transactional(readOnly = true)
    public List<SecondaryDtos.IncidentLogResponse> getLogs(Long incidentId) {
        getEntity(incidentId);
        return incidentLogRepository.findByIncidentIdOrderByCreatedAtAsc(incidentId)
                .stream()
                .map(SecondaryDtos.IncidentLogResponse::from)
                .toList();
    }

    // shortcut: prefix-max sequence works for single-instance; use a DB sequence table under high concurrency
    private String generateIncidentCode() {
        String prefix = "INC-" + LocalDate.now().format(CODE_DATE) + "-";
        int nextSeq = incidentRepository.findTopByCodeStartingWithOrderByCodeDesc(prefix)
                .map(last -> {
                    String suffix = last.getCode().substring(prefix.length());
                    return Integer.parseInt(suffix) + 1;
                })
                .orElse(1);
        return String.format("%s%04d", prefix, nextSeq);
    }

    private User getUser(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng id=" + id));
    }

    private void saveLog(Incident incident, IncidentDispatch dispatch, User actor, String action, String note) {
        incidentLogRepository.save(IncidentLog.builder()
                .incident(incident)
                .dispatch(dispatch)
                .actor(actor)
                .action(action)
                .note(note)
                .build());
    }

    private void notifyReporter(
            Incident incident,
            User sender,
            String title,
            String body,
            NotificationType type,
            String moduleGroup,
            Severity priority,
            NotificationActionStatus actionStatus
    ) {
        if (incident.getReporter() == null) return;
        notificationService.create(
                incident.getReporter(),
                sender,
                incident,
                title,
                body,
                type,
                moduleGroup,
                priority,
                actionStatus
        );
    }
}
