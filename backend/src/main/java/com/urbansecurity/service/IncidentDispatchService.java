package com.urbansecurity.service;

import com.urbansecurity.dto.DispatchDto;
import com.urbansecurity.entity.*;
import com.urbansecurity.entity.enums.DispatchAgencyType;
import com.urbansecurity.entity.enums.DispatchStatus;
import com.urbansecurity.entity.enums.IncidentStatus;
import com.urbansecurity.entity.enums.NotificationActionStatus;
import com.urbansecurity.entity.enums.NotificationCategory;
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

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class IncidentDispatchService {
    private static final Map<DispatchAgencyType, String> AGENCY_LABELS = Map.of(
            DispatchAgencyType.FIREFIGHTER, "PCCC & CNCH",
            DispatchAgencyType.MEDICAL, "Y tế 115",
            DispatchAgencyType.TRAFFIC_POLICE, "CSGT"
    );

    private static final Map<DispatchStatus, Set<DispatchStatus>> ALLOWED_TRANSITIONS = Map.of(
            DispatchStatus.ASSIGNED, Set.of(DispatchStatus.ACCEPTED, DispatchStatus.CANCELLED),
            DispatchStatus.ACCEPTED, Set.of(DispatchStatus.EN_ROUTE, DispatchStatus.NEED_SUPPORT, DispatchStatus.CANCELLED),
            DispatchStatus.EN_ROUTE, Set.of(DispatchStatus.ON_SCENE, DispatchStatus.NEED_SUPPORT, DispatchStatus.CANCELLED),
            DispatchStatus.ON_SCENE, Set.of(DispatchStatus.IN_PROGRESS, DispatchStatus.NEED_SUPPORT, DispatchStatus.CANCELLED),
            DispatchStatus.IN_PROGRESS, Set.of(DispatchStatus.COMPLETED, DispatchStatus.NEED_SUPPORT, DispatchStatus.CANCELLED),
            DispatchStatus.NEED_SUPPORT, Set.of(DispatchStatus.IN_PROGRESS, DispatchStatus.COMPLETED, DispatchStatus.CANCELLED),
            DispatchStatus.COMPLETED, Set.of(),
            DispatchStatus.CANCELLED, Set.of()
    );

    private static final Map<DispatchStatus, String> STATUS_LABELS = Map.of(
            DispatchStatus.ASSIGNED, "Chờ tiếp nhận",
            DispatchStatus.ACCEPTED, "Đã tiếp nhận",
            DispatchStatus.EN_ROUTE, "Đang di chuyển",
            DispatchStatus.ON_SCENE, "Đã đến địa điểm",
            DispatchStatus.IN_PROGRESS, "Đang xử lý",
            DispatchStatus.COMPLETED, "Đã hoàn thành",
            DispatchStatus.NEED_SUPPORT, "Không thể xử lý / Cần hỗ trợ",
            DispatchStatus.CANCELLED, "Đã hủy"
    );

    private final IncidentDispatchRepository dispatchRepository;
    private final IncidentRepository incidentRepository;
    private final UnitRepository unitRepository;
    private final UserRepository userRepository;
    private final IncidentLogRepository incidentLogRepository;
    private final NotificationService notificationService;
    private final RealtimeEventService realtimeEventService;

    @Transactional(readOnly = true)
    public List<DispatchDto.Response> findAll(Long incidentId, Long assigneeId, DispatchStatus status) {
        List<IncidentDispatch> list;
        if (incidentId != null) {
            list = dispatchRepository.findByIncidentIdOrderByAssignedAtAsc(incidentId);
        } else if (assigneeId != null) {
            list = dispatchRepository.findByAssigneeIdOrderByAssignedAtDesc(assigneeId);
        } else if (status != null) {
            list = dispatchRepository.findByStatusOrderByAssignedAtDesc(status);
        } else {
            list = dispatchRepository.findAll();
        }
        return list.stream().map(DispatchDto.Response::from).toList();
    }

    @Transactional(readOnly = true)
    public List<DispatchDto.Response> findForResponder(Long userId, DispatchStatus status) {
        Long unitId = userRepository.findByIdWithRoleAndUnit(userId)
                .map(u -> u.getUnit() != null ? u.getUnit().getId() : null)
                .orElse(null);
        List<IncidentDispatch> list = dispatchRepository.findForResponder(userId, unitId);
        if (status != null) {
            list = list.stream().filter(d -> d.getStatus() == status).toList();
        }
        return list.stream().map(DispatchDto.Response::from).toList();
    }

    @Transactional(readOnly = true)
    public boolean canResponderView(DispatchDto.Response dispatch, Long userId) {
        if (dispatch == null || userId == null) return false;
        if (userId.equals(dispatch.assigneeId())) return true;
        if (dispatch.assigneeId() != null || dispatch.unitId() == null) return false;
        Long userUnitId = userRepository.findByIdWithRoleAndUnit(userId)
                .map(u -> u.getUnit() != null ? u.getUnit().getId() : null)
                .orElse(null);
        return dispatch.unitId().equals(userUnitId);
    }

    @Transactional(readOnly = true)
    public DispatchDto.Response findById(Long id) {
        return DispatchDto.Response.from(getEntity(id));
    }

    public IncidentDispatch getEntity(Long id) {
        return dispatchRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy lệnh điều phối id=" + id));
    }

    @Transactional
    public List<DispatchDto.Response> dispatchBatch(DispatchDto.CreateBatchRequest req) {
        Incident incident = incidentRepository.findById(req.incidentId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sự cố id=" + req.incidentId()));
        if (incident.getStatus() == IncidentStatus.PENDING || incident.getStatus() == IncidentStatus.NEEDS_INFO) {
            throw new BadRequestException("Báo cáo sự cố chưa được Admin xác minh. Vui lòng xác minh trước khi điều phối lực lượng.");
        }
        if (incident.getStatus() == IncidentStatus.RESOLVED || incident.getStatus() == IncidentStatus.REJECTED) {
            throw new BadRequestException("Không thể điều phối cho sự cố đã đóng hoặc bị từ chối");
        }
        User dispatcher = getUser(req.dispatchedById());

        if (incident.getStatus() == IncidentStatus.VERIFIED) {
            incident.setStatus(IncidentStatus.IN_PROGRESS);
            incidentRepository.save(incident);
        }

        List<DispatchDto.Response> created = new ArrayList<>();
        Set<String> dispatchedAgencyLabels = new LinkedHashSet<>();
        for (DispatchDto.DispatchItem item : req.agencies()) {
            Unit unit = item.unitId() != null
                    ? unitRepository.findById(item.unitId())
                        .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn vị id=" + item.unitId()))
                    : null;
            User assignee = item.assigneeId() != null ? getUser(item.assigneeId()) : null;

            IncidentDispatch dispatch = dispatchRepository.save(IncidentDispatch.builder()
                    .incident(incident)
                    .agencyType(item.agencyType())
                    .unit(unit)
                    .assignee(assignee)
                    .dispatchedBy(dispatcher)
                    .status(DispatchStatus.ASSIGNED)
                    .instruction(item.instruction())
                    .build());

            String agencyLabel = AGENCY_LABELS.getOrDefault(item.agencyType(), item.agencyType().name());
            dispatchedAgencyLabels.add(agencyLabel);
            String logNote = "Điều phối lực lượng " + agencyLabel
                    + (unit != null ? " - " + unit.getName() : "")
                    + (assignee != null ? " (" + assignee.getFullName() + ")" : "");
            saveLog(incident, dispatch, dispatcher, "DISPATCH_AGENCY", logNote);

            String notifBody = item.instruction() != null && !item.instruction().isBlank()
                    ? item.instruction()
                    : "Bạn được điều phối xử lý sự cố: " + incident.getTitle();

            if (assignee != null) {
                notificationService.create(
                        assignee,
                        dispatcher,
                        incident,
                        "Yêu cầu điều phối khẩn cấp #" + incident.getCode(),
                        notifBody,
                        NotificationType.DISPATCH_REQUEST,
                        NotificationCategory.WORK,
                        "DISPATCH",
                        incident.getSeverity(),
                        NotificationActionStatus.PENDING
                );
            } else if (unit != null) {
                // Unit-level dispatch with no named officer yet: notify active responders in that unit so nobody misses it
                for (User unitMember : userRepository.findActiveByUnitIdWithRole(unit.getId())) {
                    if (unitMember.getId().equals(dispatcher.getId())) continue;
                    notificationService.create(
                            unitMember,
                            dispatcher,
                            incident,
                            "Lệnh điều phối đơn vị (" + unit.getName() + ") #" + incident.getCode(),
                            notifBody + " — Vào mục Công việc được giao để tiếp nhận nhiệm vụ.",
                            NotificationType.DISPATCH_REQUEST,
                            NotificationCategory.WORK,
                            "DISPATCH",
                            incident.getSeverity(),
                            NotificationActionStatus.PENDING
                    );
                }
            }
            created.add(DispatchDto.Response.from(dispatch));
        }

        // Notify the citizen/reporter that forces have been dispatched (without exposing officer PII)
        if (incident.getReporter() != null && !incident.getReporter().getId().equals(dispatcher.getId()) && !dispatchedAgencyLabels.isEmpty()) {
            notificationService.create(
                    incident.getReporter(),
                    null,
                    incident,
                    "Đã điều phối lực lượng xử lý #" + incident.getCode(),
                    "Trung tâm điều hành đã điều phối lực lượng (" + String.join(", ", dispatchedAgencyLabels) + ") tới hiện trường sự cố của bạn.",
                    NotificationType.DISPATCH_REQUEST,
                    NotificationCategory.PERSONAL,
                    "DISPATCH",
                    incident.getSeverity(),
                    NotificationActionStatus.IN_PROGRESS
            );
        }

        realtimeEventService.broadcast("DISPATCH_CHANGED", Map.of("action", "CREATED", "incidentId", incident.getId()));
        return created;
    }

    @Transactional
    public DispatchDto.Response update(Long id, DispatchDto.UpdateRequest req) {
        IncidentDispatch dispatch = getEntity(id);
        Long previousAssigneeId = dispatch.getAssignee() != null ? dispatch.getAssignee().getId() : null;
        if (req.unitId() != null) {
            Unit unit = unitRepository.findById(req.unitId())
                    .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn vị id=" + req.unitId()));
            dispatch.setUnit(unit);
        }
        User newAssignee = null;
        if (req.assigneeId() != null) {
            newAssignee = getUser(req.assigneeId());
            dispatch.setAssignee(newAssignee);
        }
        if (req.instruction() != null) dispatch.setInstruction(req.instruction());
        if (req.resultNote() != null) dispatch.setResultNote(req.resultNote());
        IncidentDispatch saved = dispatchRepository.save(dispatch);

        if (newAssignee != null && !newAssignee.getId().equals(previousAssigneeId)) {
            Incident incident = saved.getIncident();
            notificationService.create(
                    newAssignee,
                    saved.getDispatchedBy(),
                    incident,
                    "Phân công điều phối khẩn cấp #" + incident.getCode(),
                    saved.getInstruction() != null && !saved.getInstruction().isBlank()
                            ? saved.getInstruction()
                            : "Bạn được phân công xử lý sự cố: " + incident.getTitle(),
                    NotificationType.DISPATCH_REQUEST,
                    NotificationCategory.WORK,
                    "DISPATCH",
                    incident.getSeverity(),
                    NotificationActionStatus.PENDING
            );
        }
        realtimeEventService.broadcast("DISPATCH_CHANGED", Map.of("action", "UPDATED", "dispatchId", saved.getId()));
        return DispatchDto.Response.from(saved);
    }

    @Transactional
    public DispatchDto.Response updateStatus(Long id, DispatchDto.UpdateStatusRequest req) {
        IncidentDispatch dispatch = getEntity(id);
        Incident incident = dispatch.getIncident();
        if (incident.getStatus() == IncidentStatus.PENDING || incident.getStatus() == IncidentStatus.NEEDS_INFO) {
            throw new BadRequestException("Không thể nhận hoặc cập nhật điều phối cho báo cáo sự cố chưa được Admin xác minh");
        }

        DispatchStatus current = dispatch.getStatus();
        DispatchStatus target = req.status();

        if (!ALLOWED_TRANSITIONS.getOrDefault(current, Set.of()).contains(target)) {
            throw new BadRequestException("Không thể chuyển trạng thái điều phối từ "
                    + STATUS_LABELS.getOrDefault(current, current.name())
                    + " sang " + STATUS_LABELS.getOrDefault(target, target.name()));
        }

        User actor = getUser(req.actorId());
        LocalDateTime now = LocalDateTime.now();
        dispatch.setStatus(target);

        switch (target) {
            case ACCEPTED -> {
                dispatch.setAcceptedAt(now);
                // When a responder claims an unassigned unit dispatch, bind it to them
                if (dispatch.getAssignee() == null && !actor.getRole().getCode().equalsIgnoreCase("admin")
                        && !actor.getRole().getCode().equalsIgnoreCase("dispatcher")) {
                    dispatch.setAssignee(actor);
                }
            }
            case ON_SCENE -> dispatch.setArrivedAt(now);
            case COMPLETED -> {
                dispatch.setCompletedAt(now);
                if (req.resultNote() != null && !req.resultNote().isBlank()) dispatch.setResultNote(req.resultNote());
            }
            case NEED_SUPPORT -> {
                String supportNote = req.resultNote() != null && !req.resultNote().isBlank() ? req.resultNote() : req.note();
                if (supportNote != null && !supportNote.isBlank()) dispatch.setResultNote(supportNote);
            }
            default -> { /* EN_ROUTE, IN_PROGRESS, CANCELLED */ }
        }
        dispatch = dispatchRepository.save(dispatch);

        String targetLabel = STATUS_LABELS.getOrDefault(target, target.name());
        String agencyLabel = AGENCY_LABELS.getOrDefault(dispatch.getAgencyType(), dispatch.getAgencyType().name());
        String note = (req.note() != null && !req.note().isBlank()) ? req.note()
                : ((req.resultNote() != null && !req.resultNote().isBlank()) ? req.resultNote() : "Cập nhật trạng thái: " + targetLabel);
        saveLog(incident, dispatch, actor, "UPDATE_STATUS_" + target.name(), note);

        Severity notifPriority = target == DispatchStatus.NEED_SUPPORT ? Severity.CRITICAL : incident.getSeverity();
        NotificationActionStatus notifAction = target == DispatchStatus.COMPLETED
                ? NotificationActionStatus.COMPLETED
                : (target == DispatchStatus.NEED_SUPPORT ? NotificationActionStatus.PENDING : NotificationActionStatus.IN_PROGRESS);

        // Notify citizen/reporter WITHOUT leaking officer PII or raw internal enum/notes
        if (incident.getReporter() != null && !incident.getReporter().getId().equals(actor.getId())) {
            notificationService.create(
                    incident.getReporter(),
                    null,
                    incident,
                    "Cập nhật ứng cứu #" + incident.getCode() + ": " + targetLabel,
                    "Lực lượng " + agencyLabel + " đã cập nhật trạng thái xử lý sự cố: " + targetLabel + ".",
                    NotificationType.DISPATCH_STATUS,
                    NotificationCategory.PERSONAL,
                    "DISPATCH",
                    notifPriority,
                    notifAction
            );
        }

        if (target == DispatchStatus.NEED_SUPPORT) {
            notificationService.notifyByPermission(
                    "DISPATCH_MANAGE",
                    actor,
                    incident,
                    "CẦN HỖ TRỢ KHẨN #" + incident.getCode() + " (" + actor.getFullName() + ")",
                    "Nhân viên báo không thể xử lý / cần chi viện: " + note,
                    NotificationType.DISPATCH_STATUS,
                    NotificationCategory.ADMIN,
                    "DISPATCH",
                    Severity.CRITICAL
            );
        } else if (!dispatch.getDispatchedBy().getId().equals(actor.getId())) {
            notificationService.create(
                    dispatch.getDispatchedBy(),
                    actor,
                    incident,
                    "Tiến độ điều phối #" + dispatch.getId() + " (" + incident.getCode() + "): " + targetLabel,
                    actor.getFullName() + " (" + agencyLabel + "): " + note,
                    NotificationType.DISPATCH_STATUS,
                    NotificationCategory.WORK,
                    "DISPATCH",
                    notifPriority,
                    notifAction
            );
        }

        // If Admin/Dispatcher updated or cancelled a task assigned to an officer, notify that officer
        if (dispatch.getAssignee() != null && !dispatch.getAssignee().getId().equals(actor.getId())) {
            notificationService.create(
                    dispatch.getAssignee(),
                    actor,
                    incident,
                    "Cập nhật nhiệm vụ #" + dispatch.getId() + " (" + incident.getCode() + "): " + targetLabel,
                    actor.getFullName() + " đã chuyển trạng thái nhiệm vụ sang \"" + targetLabel + "\" — " + note,
                    NotificationType.DISPATCH_STATUS,
                    NotificationCategory.WORK,
                    "DISPATCH",
                    notifPriority,
                    notifAction
            );
        }

        realtimeEventService.broadcast("DISPATCH_CHANGED", Map.of("action", target.name(), "incidentId", incident.getId()));

        return DispatchDto.Response.from(dispatch);
    }

    public void assertAssigneeOrAdmin(Long id, UserPrincipal principal) {
        if (principal == null || principal.isAdmin() || principal.hasPermission("DISPATCH_MANAGE")) return;
        IncidentDispatch dispatch = getEntity(id);
        if (dispatch.getAssignee() != null) {
            if (!dispatch.getAssignee().getId().equals(principal.id())) {
                throw new ForbiddenException("Bạn chỉ có thể cập nhật lệnh điều phối được giao cho mình");
            }
            return;
        }
        // Unassigned unit dispatch: allow active members of that same unit to accept/claim it
        if (dispatch.getUnit() != null) {
            Long userUnitId = userRepository.findByIdWithRoleAndUnit(principal.id())
                    .map(u -> u.getUnit() != null ? u.getUnit().getId() : null)
                    .orElse(null);
            if (dispatch.getUnit().getId().equals(userUnitId)) {
                return;
            }
        }
        throw new ForbiddenException("Bạn chỉ có thể cập nhật lệnh điều phối được giao cho mình hoặc đơn vị của mình");
    }

    @Transactional
    public void delete(Long id) {
        dispatchRepository.delete(getEntity(id));
        realtimeEventService.broadcast("DISPATCH_CHANGED", Map.of("action", "DELETED", "dispatchId", id));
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
}
