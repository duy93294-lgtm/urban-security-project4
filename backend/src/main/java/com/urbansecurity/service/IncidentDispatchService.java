package com.urbansecurity.service;

import com.urbansecurity.dto.DispatchDto;
import com.urbansecurity.entity.*;
import com.urbansecurity.entity.enums.DispatchStatus;
import com.urbansecurity.entity.enums.IncidentStatus;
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
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class IncidentDispatchService {
    private static final Map<DispatchStatus, Set<DispatchStatus>> ALLOWED_TRANSITIONS = Map.of(
            DispatchStatus.ASSIGNED, Set.of(DispatchStatus.ACCEPTED, DispatchStatus.CANCELLED),
            DispatchStatus.ACCEPTED, Set.of(DispatchStatus.EN_ROUTE, DispatchStatus.CANCELLED),
            DispatchStatus.EN_ROUTE, Set.of(DispatchStatus.ON_SCENE, DispatchStatus.CANCELLED),
            DispatchStatus.ON_SCENE, Set.of(DispatchStatus.COMPLETED, DispatchStatus.CANCELLED),
            DispatchStatus.COMPLETED, Set.of(),
            DispatchStatus.CANCELLED, Set.of()
    );

    private final IncidentDispatchRepository dispatchRepository;
    private final IncidentRepository incidentRepository;
    private final UnitRepository unitRepository;
    private final UserRepository userRepository;
    private final IncidentLogRepository incidentLogRepository;
    private final NotificationRepository notificationRepository;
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
        if (incident.getStatus() == IncidentStatus.RESOLVED || incident.getStatus() == IncidentStatus.REJECTED) {
            throw new BadRequestException("Không thể điều phối cho sự cố đã đóng hoặc bị từ chối");
        }
        User dispatcher = getUser(req.dispatchedById());

        if (incident.getStatus() == IncidentStatus.PENDING || incident.getStatus() == IncidentStatus.VERIFIED) {
            incident.setStatus(IncidentStatus.IN_PROGRESS);
            incidentRepository.save(incident);
        }

        List<DispatchDto.Response> created = new ArrayList<>();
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

            String logNote = "Điều phối lực lượng " + item.agencyType()
                    + (unit != null ? " - " + unit.getName() : "")
                    + (assignee != null ? " (" + assignee.getFullName() + ")" : "");
            saveLog(incident, dispatch, dispatcher, "DISPATCH_AGENCY", logNote);

            if (assignee != null) {
                saveNotification(assignee, incident,
                        "Lệnh điều phối khẩn cấp #" + incident.getCode(),
                        item.instruction() != null ? item.instruction() : "Bạn được điều phối xử lý sự cố: " + incident.getTitle());
            }
            created.add(DispatchDto.Response.from(dispatch));
        }
        realtimeEventService.broadcast("DISPATCH_CHANGED", Map.of("action", "CREATED", "incidentId", incident.getId()));
        return created;
    }

    @Transactional
    public DispatchDto.Response update(Long id, DispatchDto.UpdateRequest req) {
        IncidentDispatch dispatch = getEntity(id);
        if (req.unitId() != null) {
            Unit unit = unitRepository.findById(req.unitId())
                    .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn vị id=" + req.unitId()));
            dispatch.setUnit(unit);
        }
        if (req.assigneeId() != null) {
            dispatch.setAssignee(getUser(req.assigneeId()));
        }
        if (req.instruction() != null) dispatch.setInstruction(req.instruction());
        if (req.resultNote() != null) dispatch.setResultNote(req.resultNote());
        return DispatchDto.Response.from(dispatchRepository.save(dispatch));
    }

    @Transactional
    public DispatchDto.Response updateStatus(Long id, DispatchDto.UpdateStatusRequest req) {
        IncidentDispatch dispatch = getEntity(id);
        DispatchStatus current = dispatch.getStatus();
        DispatchStatus target = req.status();

        if (!ALLOWED_TRANSITIONS.getOrDefault(current, Set.of()).contains(target)) {
            throw new BadRequestException("Không thể chuyển trạng thái điều phối từ " + current + " sang " + target);
        }

        User actor = getUser(req.actorId());
        LocalDateTime now = LocalDateTime.now();
        dispatch.setStatus(target);

        switch (target) {
            case ACCEPTED -> dispatch.setAcceptedAt(now);
            case ON_SCENE -> dispatch.setArrivedAt(now);
            case COMPLETED -> {
                dispatch.setCompletedAt(now);
                if (req.resultNote() != null) dispatch.setResultNote(req.resultNote());
            }
            default -> { /* EN_ROUTE and CANCELLED have no dedicated timestamp column */ }
        }
        dispatch = dispatchRepository.save(dispatch);

        String note = req.note() != null ? req.note()
                : (req.resultNote() != null ? req.resultNote() : "Cập nhật trạng thái điều phối sang " + target);
        saveLog(dispatch.getIncident(), dispatch, actor, "UPDATE_STATUS_" + target.name(), note);

        Incident incident = dispatch.getIncident();
        if (incident.getReporter() != null) {
            saveNotification(incident.getReporter(), incident,
                    "Cập nhật ứng cứu #" + incident.getCode(),
                    "Lực lượng " + dispatch.getAgencyType() + " đã chuyển trạng thái: " + target);
        }
        if (!dispatch.getDispatchedBy().getId().equals(actor.getId())) {
            saveNotification(dispatch.getDispatchedBy(), incident,
                    "Điều phối #" + dispatch.getId() + " (" + incident.getCode() + "): " + target,
                    note);
        }
        realtimeEventService.broadcast("DISPATCH_CHANGED", Map.of("action", target.name(), "incidentId", incident.getId()));

        return DispatchDto.Response.from(dispatch);
    }

    public void assertAssigneeOrAdmin(Long id, UserPrincipal principal) {
        if (principal == null || principal.isAdmin()) return;
        IncidentDispatch dispatch = getEntity(id);
        if (dispatch.getAssignee() == null || !dispatch.getAssignee().getId().equals(principal.id())) {
            throw new ForbiddenException("Bạn chỉ có thể cập nhật lệnh điều phối được giao cho mình");
        }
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

    private void saveNotification(User user, Incident incident, String title, String body) {
        notificationRepository.save(Notification.builder()
                .user(user)
                .incident(incident)
                .title(title)
                .body(body)
                .isRead(false)
                .build());
    }
}
