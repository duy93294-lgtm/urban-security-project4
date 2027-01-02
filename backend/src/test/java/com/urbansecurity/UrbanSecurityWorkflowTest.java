package com.urbansecurity;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.urbansecurity.dto.AuthDto;
import com.urbansecurity.dto.DispatchDto;
import com.urbansecurity.dto.IncidentDto;
import com.urbansecurity.dto.SecondaryDtos;
import com.urbansecurity.dto.UnitRatingStat;
import com.urbansecurity.entity.*;
import com.urbansecurity.entity.enums.*;
import com.urbansecurity.exception.BadRequestException;
import com.urbansecurity.exception.ConflictException;
import com.urbansecurity.exception.UnauthorizedException;
import com.urbansecurity.repository.*;
import com.urbansecurity.service.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class UrbanSecurityWorkflowTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private AuthService authService;
    @Autowired private RoleRepository roleRepository;
    @Autowired private UnitRepository unitRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private IncidentTypeRepository incidentTypeRepository;
    @Autowired private IncidentService incidentService;
    @Autowired private IncidentDispatchService dispatchService;
    @Autowired private MediaFileService mediaFileService;
    @Autowired private IncidentReviewService reviewService;
    @Autowired private NotificationService notificationService;

    @Autowired private RoleService roleService;

    private User admin;
    private User citizen;
    private User firefighter;
    private User medic;
    private User dispatcher;
    private Role dispatcherRole;
    private Unit fireUnit;
    private Unit medUnit;
    private IncidentType fireType;

    @BeforeEach
    void setUp() {
        Role userRole = roleRepository.save(Role.builder().code("user").name("Người dân")
                .permissions(PermissionCode.defaultForRole("user")).build());
        Role adminRole = roleRepository.save(Role.builder().code("admin").name("Admin")
                .permissions(PermissionCode.defaultForRole("admin")).build());
        Role fireRole = roleRepository.save(Role.builder().code("firefighter").name("PCCC")
                .permissions(PermissionCode.defaultForRole("firefighter")).build());
        Role medRole = roleRepository.save(Role.builder().code("medical").name("Y tế")
                .permissions(PermissionCode.defaultForRole("medical")).build());
        dispatcherRole = roleRepository.save(Role.builder().code("dispatcher").name("Điều phối viên")
                .permissions(PermissionCode.defaultForRole("dispatcher")).build());

        fireUnit = unitRepository.save(Unit.builder().name("Đội PCCC Q1").agencyType(AgencyType.FIREFIGHTER).build());
        medUnit = unitRepository.save(Unit.builder().name("Cấp cứu 115").agencyType(AgencyType.MEDICAL).build());

        admin = userRepository.save(User.builder().role(adminRole).fullName("Admin").phone("0900000001").passwordHash("hash").build());
        citizen = userRepository.save(User.builder().role(userRole).fullName("Citizen").phone("0900000002").passwordHash("hash").build());
        firefighter = userRepository.save(User.builder().role(fireRole).unit(fireUnit).fullName("Firefighter").phone("0900000003").passwordHash("hash").dutyStatus(DutyStatus.AVAILABLE).build());
        medic = userRepository.save(User.builder().role(medRole).unit(medUnit).fullName("Medic").phone("0900000004").passwordHash("hash").dutyStatus(DutyStatus.AVAILABLE).build());
        dispatcher = userRepository.save(User.builder().role(dispatcherRole).fullName("Dispatcher").phone("0900000005").passwordHash("hash").build());

        fireType = incidentTypeRepository.save(IncidentType.builder()
                .code("FIRE").name("Cháy nổ").defaultAgencies("[\"FIREFIGHTER\",\"MEDICAL\"]").build());
    }

    @Test
    void endToEndEmergencyDispatchReviewAndMediaFlow() {
        // 1. Create incident -> auto INC-YYYYMMDD-0001 and notify Admin
        IncidentDto.Response inc = incidentService.create(new IncidentDto.CreateRequest(
                fireType.getId(), IncidentSource.USER_REPORT, citizen.getId(),
                "Cháy lớn tại Q1", "Khói đen", Severity.HIGH, "112 Nguyễn Huệ",
                new BigDecimal("10.7749200"), new BigDecimal("106.7034100")
        ));
        assertThat(inc.code()).matches("INC-\\d{8}-0001");
        assertThat(inc.status()).isEqualTo(IncidentStatus.PENDING);
        assertThat(notificationService.findFiltered(admin.getId(), "Cháy lớn", NotificationType.INCIDENT_REPORT, "INCIDENT", false, Severity.HIGH, NotificationActionStatus.PENDING, 7))
                .hasSize(1);

        // Dispatch before Admin verification MUST be blocked
        assertThatThrownBy(() -> dispatchService.dispatchBatch(new DispatchDto.CreateBatchRequest(
                inc.id(), admin.getId(), List.of(
                        new DispatchDto.DispatchItem(DispatchAgencyType.FIREFIGHTER, fireUnit.getId(), firefighter.getId(), "Chưa duyệt")
                )
        ))).isInstanceOf(BadRequestException.class);

        // Review before RESOLVED must fail
        assertThatThrownBy(() -> reviewService.create(new SecondaryDtos.ReviewRequest(
                inc.id(), null, citizen.getId(), 5, 5, 5, "Quá sớm"
        ))).isInstanceOf(BadRequestException.class);

        // 2a. Admin requests additional info -> NEEDS_INFO (still blocked from dispatch)
        IncidentDto.Response needsInfo = incidentService.requestInfo(inc.id(),
                new IncidentDto.ActionRequest(admin.getId(), null, "Vui lòng cung cấp thêm ảnh hiện trường"));
        assertThat(needsInfo.status()).isEqualTo(IncidentStatus.NEEDS_INFO);
        assertThatThrownBy(() -> dispatchService.dispatchBatch(new DispatchDto.CreateBatchRequest(
                inc.id(), admin.getId(), List.of(
                        new DispatchDto.DispatchItem(DispatchAgencyType.FIREFIGHTER, fireUnit.getId(), firefighter.getId(), "Chưa duyệt")
                )
        ))).isInstanceOf(BadRequestException.class);

        // 2b. Verify incident
        IncidentDto.Response verified = incidentService.verify(inc.id(),
                new IncidentDto.ActionRequest(admin.getId(), Severity.CRITICAL, "Xác minh khẩn cấp"));
        assertThat(verified.status()).isEqualTo(IncidentStatus.VERIFIED);
        assertThat(verified.verifiedAt()).isNotNull();

        // 3. Multi-agency dispatch (FIREFIGHTER + MEDICAL)
        List<DispatchDto.Response> dispatches = dispatchService.dispatchBatch(new DispatchDto.CreateBatchRequest(
                inc.id(), admin.getId(), List.of(
                        new DispatchDto.DispatchItem(DispatchAgencyType.FIREFIGHTER, fireUnit.getId(), firefighter.getId(), "Dập lửa"),
                        new DispatchDto.DispatchItem(DispatchAgencyType.MEDICAL, medUnit.getId(), medic.getId(), "Ứng trực cấp cứu")
                )
        ));
        assertThat(dispatches).hasSize(2);
        assertThat(incidentService.findById(inc.id()).status()).isEqualTo(IncidentStatus.IN_PROGRESS);
        assertThat(notificationService.findByUser(firefighter.getId(), false)).hasSize(1);

        // 4. Status transitions (7-status workflow): ASSIGNED -> ACCEPTED -> EN_ROUTE -> ON_SCENE -> IN_PROGRESS -> NEED_SUPPORT -> COMPLETED
        Long fireDispatchId = dispatches.get(0).id();
        // Skipping ACCEPTED -> ON_SCENE directly must fail
        assertThatThrownBy(() -> dispatchService.updateStatus(fireDispatchId,
                new DispatchDto.UpdateStatusRequest(DispatchStatus.ON_SCENE, firefighter.getId(), null, null)))
                .isInstanceOf(BadRequestException.class);

        DispatchDto.Response accepted = dispatchService.updateStatus(fireDispatchId,
                new DispatchDto.UpdateStatusRequest(DispatchStatus.ACCEPTED, firefighter.getId(), null, "Đã nhận lệnh"));
        assertThat(accepted.acceptedAt()).isNotNull();

        dispatchService.updateStatus(fireDispatchId,
                new DispatchDto.UpdateStatusRequest(DispatchStatus.EN_ROUTE, firefighter.getId(), null, "Đang di chuyển"));

        DispatchDto.Response onScene = dispatchService.updateStatus(fireDispatchId,
                new DispatchDto.UpdateStatusRequest(DispatchStatus.ON_SCENE, firefighter.getId(), null, "Đã tới hiện trường"));
        assertThat(onScene.arrivedAt()).isNotNull();

        // Skipping IN_PROGRESS -> COMPLETED directly from ON_SCENE must fail
        assertThatThrownBy(() -> dispatchService.updateStatus(fireDispatchId,
                new DispatchDto.UpdateStatusRequest(DispatchStatus.COMPLETED, firefighter.getId(), "Bỏ qua bước xử lý", null)))
                .isInstanceOf(BadRequestException.class);

        dispatchService.updateStatus(fireDispatchId,
                new DispatchDto.UpdateStatusRequest(DispatchStatus.IN_PROGRESS, firefighter.getId(), null, "Đang dập lửa"));

        DispatchDto.Response needSupport = dispatchService.updateStatus(fireDispatchId,
                new DispatchDto.UpdateStatusRequest(DispatchStatus.NEED_SUPPORT, firefighter.getId(), "Cần thêm xe tiếp nước", "Cần hỗ trợ khẩn"));
        assertThat(needSupport.status()).isEqualTo(DispatchStatus.NEED_SUPPORT);

        DispatchDto.Response completed = dispatchService.updateStatus(fireDispatchId,
                new DispatchDto.UpdateStatusRequest(DispatchStatus.COMPLETED, firefighter.getId(), "Đã dập tắt hoàn toàn", null));
        assertThat(completed.completedAt()).isNotNull();
        assertThat(completed.resultNote()).isEqualTo("Đã dập tắt hoàn toàn");

        // Verify logs were recorded automatically
        assertThat(incidentService.getLogs(inc.id()).size()).isGreaterThanOrEqualTo(9);

        // 5. Upload media file
        MockMultipartFile photo = new MockMultipartFile("file", "scene.jpg", "image/jpeg", "fake-jpeg-bytes".getBytes());
        SecondaryDtos.MediaFileResponse media = mediaFileService.upload(
                inc.id(), fireDispatchId, firefighter.getId(), MediaStage.ON_SCENE, null, "Ảnh hiện trường", photo);
        assertThat(media.fileUrl()).startsWith("/uploads/").endsWith(".jpg");
        assertThat(media.mediaType()).isEqualTo(MediaType.IMAGE);

        // 6. Resolve incident -> allow review, block duplicate, compute unit stats
        IncidentDto.Response resolved = incidentService.resolve(inc.id(),
                new IncidentDto.ActionRequest(admin.getId(), null, "Đóng sự cố"));
        assertThat(resolved.status()).isEqualTo(IncidentStatus.RESOLVED);
        assertThat(resolved.resolvedAt()).isNotNull();

        SecondaryDtos.ReviewResponse review = reviewService.create(new SecondaryDtos.ReviewRequest(
                inc.id(), fireDispatchId, citizen.getId(), 5, 5, 4, "Rất nhanh"
        ));
        assertThat(review.rating()).isEqualTo(5);

        // Duplicate review for same (incident, dispatch, reviewer) must fail with 409
        assertThatThrownBy(() -> reviewService.create(new SecondaryDtos.ReviewRequest(
                inc.id(), fireDispatchId, citizen.getId(), 4, 4, 4, "Đánh giá lần 2"
        ))).isInstanceOf(ConflictException.class);

        List<UnitRatingStat> stats = reviewService.getUnitRatingStats();
        assertThat(stats).hasSize(1);
        assertThat(stats.get(0).unitId()).isEqualTo(fireUnit.getId());
        assertThat(stats.get(0).avgRating()).isEqualTo(5.0);

        // 7. Mark notifications as read & delete one
        List<SecondaryDtos.NotificationResponse> unreadBefore = notificationService.findByUser(citizen.getId(), false);
        assertThat(unreadBefore).isNotEmpty();
        notificationService.markAllAsRead(citizen.getId());
        assertThat(notificationService.findByUser(citizen.getId(), false)).isEmpty();
        notificationService.delete(unreadBefore.get(0).id());
        assertThat(notificationService.findByUser(citizen.getId(), null)).hasSize(unreadBefore.size() - 1);

        // 8. Deleting an incident removes its remaining notifications (no orphans)
        incidentService.delete(inc.id());
        assertThat(notificationService.findByUser(citizen.getId(), null)).isEmpty();
        assertThat(notificationService.findByUser(firefighter.getId(), null)).isEmpty();
    }

    @Test
    void authRegisterLoginAndRbacGuardWork() throws Exception {
        // Unauthenticated protected endpoint -> 401
        mockMvc.perform(get("/api/incidents")).andExpect(status().isUnauthorized());

        // Register new citizen
        AuthDto.AuthResponse registered = authService.register(new AuthDto.RegisterRequest(
                "Nguyễn Văn Mới", "0988777666", "moi@example.com", "123456"
        ));
        assertThat(registered.token()).isNotBlank();
        assertThat(registered.user().roleCode()).isEqualTo("user");

        // Login by phone & by email
        assertThat(authService.login(new AuthDto.LoginRequest("0988777666", "123456")).token()).isNotBlank();
        assertThat(authService.login(new AuthDto.LoginRequest("moi@example.com", "123456")).token()).isNotBlank();

        // Wrong password -> 401
        assertThatThrownBy(() -> authService.login(new AuthDto.LoginRequest("0988777666", "wrongpass")))
                .isInstanceOf(UnauthorizedException.class);

        // Citizen JWT can read /api/auth/me & /api/incidents -> 200, but cannot verify incident -> 403
        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + registered.token()))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/incidents").header("Authorization", "Bearer " + registered.token()))
                .andExpect(status().isOk());
        mockMvc.perform(patch("/api/incidents/1/verify")
                        .header("Authorization", "Bearer " + registered.token())
                        .contentType("application/json")
                        .content("{\"actorId\":1}"))
                .andExpect(status().isForbidden());

        // Self-service duty status & GPS update works for any authenticated user
        // Citizens cannot spoof staff duty status -> 403 Forbidden
        mockMvc.perform(patch("/api/users/me/duty")
                        .header("Authorization", "Bearer " + registered.token())
                        .contentType("application/json")
                        .content("{\"dutyStatus\":\"AVAILABLE\",\"currentLat\":10.7755,\"currentLng\":106.7011}"))
                .andExpect(status().isForbidden());

        // IDOR guard: citizen cannot edit another user's incident or delete another user's notification -> 403
        IncidentDto.Response otherInc = incidentService.create(new IncidentDto.CreateRequest(
                fireType.getId(), IncidentSource.USER_REPORT, citizen.getId(),
                "Other user incident", null, Severity.LOW, "Q1",
                new BigDecimal("10.77"), new BigDecimal("106.70")
        ));
        incidentService.verify(otherInc.id(), new IncidentDto.ActionRequest(admin.getId(), null, "ok"));
        Long citizenNotifId = notificationService.findByUser(citizen.getId(), null).get(0).id();

        mockMvc.perform(put("/api/incidents/" + otherInc.id())
                        .header("Authorization", "Bearer " + registered.token())
                        .contentType("application/json")
                        .content("{\"incidentTypeId\":" + fireType.getId() + ",\"title\":\"Hijacked\",\"lat\":10.77,\"lng\":106.70}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/notifications/" + citizenNotifId)
                        .header("Authorization", "Bearer " + registered.token()))
                .andExpect(status().isForbidden());

        // Feedbacks: citizen can create & view own, cannot reply (403)
        mockMvc.perform(post("/api/feedbacks")
                        .header("Authorization", "Bearer " + registered.token())
                        .contentType("application/json")
                        .content("{\"category\":\"SUGGESTION\",\"title\":\"Thêm đèn đường\",\"content\":\"Đoạn hẻm tối\",\"rating\":5}"))
                .andExpect(status().isCreated());
        mockMvc.perform(get("/api/feedbacks")
                        .header("Authorization", "Bearer " + registered.token()))
                .andExpect(status().isOk());
        mockMvc.perform(patch("/api/feedbacks/1/reply")
                        .header("Authorization", "Bearer " + registered.token())
                        .contentType("application/json")
                        .content("{\"status\":\"RESOLVED\",\"adminReply\":\"Fake reply\"}"))
                .andExpect(status().isForbidden());

        // Broadcast announcements: active is public (200), citizen cannot publish (403)
        mockMvc.perform(get("/api/announcements/active")).andExpect(status().isOk());
        mockMvc.perform(get("/api/events/stream")).andExpect(status().isOk());
        mockMvc.perform(post("/api/announcements")
                        .header("Authorization", "Bearer " + registered.token())
                        .contentType("application/json")
                        .content("{\"message\":\"Unauthorized broadcast\",\"level\":\"CRITICAL\"}"))
                .andExpect(status().isForbidden());

        // Support chat: citizen can open conversation, send message, read messages, cannot close status (403)
        String convJson = mockMvc.perform(post("/api/support-chat/conversations")
                        .header("Authorization", "Bearer " + registered.token())
                        .contentType("application/json")
                        .content("{\"subject\":\"Cần hỗ trợ khẩn\"}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        long convId = objectMapper.readTree(convJson).path("data").path("id").asLong();
        mockMvc.perform(post("/api/support-chat/conversations/" + convId + "/messages")
                        .header("Authorization", "Bearer " + registered.token())
                        .contentType("application/json")
                        .content("{\"content\":\"Xin chào tổng đài\"}"))
                .andExpect(status().isCreated());
        mockMvc.perform(get("/api/support-chat/conversations/" + convId + "/messages")
                        .header("Authorization", "Bearer " + registered.token()))
                .andExpect(status().isOk());
        mockMvc.perform(patch("/api/support-chat/conversations/" + convId + "/status")
                        .header("Authorization", "Bearer " + registered.token())
                        .contentType("application/json")
                        .content("{\"status\":\"CLOSED\"}"))
                .andExpect(status().isForbidden());

        // Tightened RBAC: citizen cannot list users (PII) or all dispatches -> 403, can view sanitized incident dispatches -> 200
        mockMvc.perform(get("/api/users")
                        .header("Authorization", "Bearer " + registered.token()))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/dispatches")
                        .header("Authorization", "Bearer " + registered.token()))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/dispatches").param("incidentId", String.valueOf(otherInc.id()))
                        .header("Authorization", "Bearer " + registered.token()))
                .andExpect(status().isOk());

        // Self-profile update & password change
        mockMvc.perform(patch("/api/users/me/profile")
                        .header("Authorization", "Bearer " + registered.token())
                        .contentType("application/json")
                        .content("{\"fullName\":\"Nguyễn Văn Đã Sửa\",\"phone\":\"0988777666\",\"email\":\"moi@example.com\",\"avatarUrl\":\"\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(patch("/api/users/me/password")
                        .header("Authorization", "Bearer " + registered.token())
                        .contentType("application/json")
                        .content("{\"currentPassword\":\"wrong123\",\"newPassword\":\"newpass123\"}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(patch("/api/users/me/password")
                        .header("Authorization", "Bearer " + registered.token())
                        .contentType("application/json")
                        .content("{\"currentPassword\":\"123456\",\"newPassword\":\"newpass123\"}"))
                .andExpect(status().isOk());
        assertThat(authService.login(new AuthDto.LoginRequest("0988777666", "newpass123")).token()).isNotBlank();
    }

    @Test
    void granularRolePermissionsAndNotificationActionStatusWork() throws Exception {
        // Set real BCrypt passwords for admin & dispatcher so we can obtain JWTs
        admin.setPasswordHash(new org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder().encode("123456"));
        dispatcher.setPasswordHash(new org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder().encode("123456"));
        userRepository.saveAll(List.of(admin, dispatcher));

        String adminToken = authService.login(new AuthDto.LoginRequest("0900000001", "123456")).token();
        String dispatcherToken = authService.login(new AuthDto.LoginRequest("0900000005", "123456")).token();

        // 1. Permission catalog returns all 12 permissions
        String permJson = mockMvc.perform(get("/api/roles/permissions")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertThat(objectMapper.readTree(permJson).path("data").size()).isEqualTo(12);

        // 2. Create incident -> Admin gets notification -> update actionStatus
        IncidentDto.Response inc = incidentService.create(new IncidentDto.CreateRequest(
                fireType.getId(), IncidentSource.USER_REPORT, citizen.getId(),
                "Sự cố kiểm tra quyền", "Chi tiết", Severity.MEDIUM, "Q1",
                new BigDecimal("10.77"), new BigDecimal("106.70")
        ));
        Long adminNotifId = notificationService.findByUser(admin.getId(), null).get(0).id();
        mockMvc.perform(patch("/api/notifications/" + adminNotifId + "/action-status")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType("application/json")
                        .content("{\"actionStatus\":\"IN_PROGRESS\"}"))
                .andExpect(status().isOk());

        // 3. Dispatcher cannot self-edit roles -> 403
        mockMvc.perform(put("/api/roles/" + dispatcherRole.getId() + "/permissions")
                        .header("Authorization", "Bearer " + dispatcherToken)
                        .contentType("application/json")
                        .content("{\"permissions\":[\"SYSTEM_CONFIG\"]}"))
                .andExpect(status().isForbidden());

        // 4. Admin revokes VERIFY_APPROVE from dispatcher -> dispatcher immediately gets 403 on verify
        mockMvc.perform(put("/api/roles/" + dispatcherRole.getId() + "/permissions")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType("application/json")
                        .content("{\"permissions\":[\"DATA_VIEW\",\"DISPATCH_MANAGE\"]}"))
                .andExpect(status().isOk());
        mockMvc.perform(patch("/api/incidents/" + inc.id() + "/verify")
                        .header("Authorization", "Bearer " + dispatcherToken)
                        .contentType("application/json")
                        .content("{\"actorId\":" + dispatcher.getId() + "}"))
                .andExpect(status().isForbidden());

        // 5. Admin cannot strip SYSTEM_CONFIG from admin role (anti-lockout -> 400)
        mockMvc.perform(put("/api/roles/" + admin.getRole().getId() + "/permissions")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType("application/json")
                        .content("{\"permissions\":[\"DATA_VIEW\"]}"))
                .andExpect(status().isBadRequest());

        // 6. Cross-role data isolation: firefighter cannot read medic's dispatches or another user's notifications; citizen cannot read roles or unit stats
        firefighter.setPasswordHash(new org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder().encode("123456"));
        citizen.setPasswordHash(new org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder().encode("123456"));
        userRepository.saveAll(List.of(firefighter, citizen));
        String fireToken = authService.login(new AuthDto.LoginRequest("0900000003", "123456")).token();
        String citizenToken = authService.login(new AuthDto.LoginRequest("0900000002", "123456")).token();

        incidentService.verify(inc.id(), new IncidentDto.ActionRequest(admin.getId(), Severity.HIGH, "Verified"));
        List<DispatchDto.Response> dispatched = dispatchService.dispatchBatch(new DispatchDto.CreateBatchRequest(
                inc.id(), admin.getId(), List.of(
                        new DispatchDto.DispatchItem(DispatchAgencyType.MEDICAL, medUnit.getId(), medic.getId(), "Y tế trực")
                )
        ));
        Long medicDispatchId = dispatched.get(0).id();

        mockMvc.perform(get("/api/dispatches").param("assigneeId", String.valueOf(medic.getId()))
                        .header("Authorization", "Bearer " + fireToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/dispatches/" + medicDispatchId)
                        .header("Authorization", "Bearer " + fireToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/notifications").param("userId", String.valueOf(admin.getId()))
                        .header("Authorization", "Bearer " + fireToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/notifications").param("userId", String.valueOf(admin.getId()))
                        .header("Authorization", "Bearer " + dispatcherToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/roles")
                        .header("Authorization", "Bearer " + citizenToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/reviews/stats/units")
                        .header("Authorization", "Bearer " + citizenToken))
                .andExpect(status().isForbidden());

        // 7. Admin cannot self-delete own logged-in account (-> 400)
        mockMvc.perform(delete("/api/users/" + admin.getId())
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isBadRequest());
    }

    @Test
    void notificationAuthorizationIsolationAndMultiRecipientIndependenceWork() throws Exception {
        var enc = new org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder();
        Role userRole = roleRepository.findByCode("user").orElseThrow();
        User citizenB = userRepository.save(User.builder().role(userRole).fullName("Citizen B").phone("0900000099").passwordHash(enc.encode("123456")).build());
        admin.setPasswordHash(enc.encode("123456"));
        citizen.setPasswordHash(enc.encode("123456"));
        firefighter.setPasswordHash(enc.encode("123456"));
        medic.setPasswordHash(enc.encode("123456"));
        userRepository.saveAll(List.of(admin, citizen, firefighter, medic));

        String adminToken = authService.login(new AuthDto.LoginRequest("0900000001", "123456")).token();
        String citizenAToken = authService.login(new AuthDto.LoginRequest("0900000002", "123456")).token();
        String citizenBToken = authService.login(new AuthDto.LoginRequest("0900000099", "123456")).token();
        String fireToken = authService.login(new AuthDto.LoginRequest("0900000003", "123456")).token();
        String medicToken = authService.login(new AuthDto.LoginRequest("0900000004", "123456")).token();

        // 1. Regular user & employee cannot send targeted/admin notifications -> 403
        mockMvc.perform(post("/api/notifications/send")
                        .header("Authorization", "Bearer " + citizenAToken)
                        .contentType("application/json")
                        .content("{\"title\":\"Hack\",\"body\":\"Test\",\"category\":\"ADMIN\",\"recipientIds\":[" + admin.getId() + "]}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/notifications/send")
                        .header("Authorization", "Bearer " + fireToken)
                        .contentType("application/json")
                        .content("{\"title\":\"Hack\",\"body\":\"Test\",\"category\":\"PERSONAL\",\"recipientIds\":[" + citizen.getId() + "]}"))
                .andExpect(status().isForbidden());

        // 2. Admin cannot send ADMIN internal notification to a regular citizen -> 400
        mockMvc.perform(post("/api/notifications/send")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType("application/json")
                        .content("{\"title\":\"Nội bộ\",\"body\":\"Mật\",\"category\":\"ADMIN\",\"recipientIds\":[" + citizen.getId() + "]}"))
                .andExpect(status().isBadRequest());

        // 3. Admin sends private notification ONLY to Citizen A -> Citizen A gets it, Citizen B & Firefighter do NOT
        String sentJson = mockMvc.perform(post("/api/notifications/send")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType("application/json")
                        .content("{\"title\":\"Riêng cho User A\",\"body\":\"Chỉ A thấy\",\"category\":\"PERSONAL\",\"recipientIds\":[" + citizen.getId() + "]}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        long notifAId = objectMapper.readTree(sentJson).path("data").get(0).path("id").asLong();

        // Citizen A can view own notification by ID -> 200
        mockMvc.perform(get("/api/notifications/" + notifAId).header("Authorization", "Bearer " + citizenAToken))
                .andExpect(status().isOk());
        // Citizen B, Firefighter, AND even Admin cannot read/mark/delete Citizen A's private notification -> 403!
        mockMvc.perform(get("/api/notifications/" + notifAId).header("Authorization", "Bearer " + citizenBToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/notifications/" + notifAId).header("Authorization", "Bearer " + fireToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/notifications/" + notifAId).header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/notifications").param("userId", String.valueOf(citizen.getId()))
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(patch("/api/notifications/" + notifAId + "/read").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isForbidden());

        // 4. Multi-recipient notification: [Citizen A, Firefighter] have independent isRead state!
        String multiJson = mockMvc.perform(post("/api/notifications/send")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType("application/json")
                        .content("{\"title\":\"Thông báo chung 2 người\",\"body\":\"Độc lập\",\"category\":\"SYSTEM\",\"recipientIds\":[" + citizen.getId() + "," + firefighter.getId() + "]}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        var dataArr = objectMapper.readTree(multiJson).path("data");
        assertThat(dataArr.size()).isEqualTo(2);
        long citizenRowId = dataArr.get(0).path("userId").asLong() == citizen.getId()
                ? dataArr.get(0).path("id").asLong() : dataArr.get(1).path("id").asLong();
        long fireRowId = dataArr.get(0).path("userId").asLong() == firefighter.getId()
                ? dataArr.get(0).path("id").asLong() : dataArr.get(1).path("id").asLong();

        // Citizen A marks read -> Firefighter's copy MUST still be unread (isRead=false)!
        mockMvc.perform(patch("/api/notifications/" + citizenRowId + "/read").header("Authorization", "Bearer " + citizenAToken))
                .andExpect(status().isOk());
        String fireNotifJson = mockMvc.perform(get("/api/notifications/" + fireRowId).header("Authorization", "Bearer " + fireToken))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertThat(objectMapper.readTree(fireNotifJson).path("data").path("isRead").asBoolean()).isFalse();
        // Medical cannot read Firefighter's notification -> 403
        mockMvc.perform(get("/api/notifications/" + fireRowId).header("Authorization", "Bearer " + medicToken))
                .andExpect(status().isForbidden());

        // 5. System-wide broadcast requires explicit confirmSystemWide=true; WORK cannot be sent to Citizen -> 400
        mockMvc.perform(post("/api/notifications/send")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType("application/json")
                        .content("{\"title\":\"Công việc sai đối tượng\",\"body\":\"Không hợp lệ\",\"category\":\"WORK\",\"recipientIds\":[" + citizen.getId() + "]}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/notifications/send")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType("application/json")
                        .content("{\"title\":\"Toàn hệ thống\",\"body\":\"Chưa xác nhận\",\"category\":\"SYSTEM_BROADCAST\",\"confirmSystemWide\":false}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/notifications/send")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType("application/json")
                        .content("{\"title\":\"Toàn hệ thống\",\"body\":\"Đã xác nhận\",\"category\":\"SYSTEM_BROADCAST\",\"confirmSystemWide\":true}"))
                .andExpect(status().isCreated());

        // 6. Unassigned unit dispatch notifies unit staff, is visible & claimable by unit staff, and hides officer PII from Citizen
        IncidentDto.Response inc = incidentService.create(new IncidentDto.CreateRequest(
                fireType.getId(), IncidentSource.USER_REPORT, citizen.getId(),
                "Cháy kho hàng Q1", "Khói đen", Severity.HIGH, "Q1",
                new BigDecimal("10.77"), new BigDecimal("106.70")
        ));
        incidentService.verify(inc.id(), new IncidentDto.ActionRequest(admin.getId(), Severity.HIGH, "OK"));
        List<DispatchDto.Response> unitDispatches = dispatchService.dispatchBatch(new DispatchDto.CreateBatchRequest(
                inc.id(), admin.getId(), List.of(
                        new DispatchDto.DispatchItem(DispatchAgencyType.MEDICAL, medUnit.getId(), null, "Y tế đơn vị trực")
                )
        ));
        Long unitDispatchId = unitDispatches.get(0).id();

        // Medic (in medUnit) sees the unassigned unit dispatch and got notified; Firefighter (other unit) gets 403!
        mockMvc.perform(get("/api/dispatches/" + unitDispatchId).header("Authorization", "Bearer " + medicToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/dispatches/" + unitDispatchId).header("Authorization", "Bearer " + fireToken))
                .andExpect(status().isForbidden());
        assertThat(notificationService.findByUser(medic.getId(), false))
                .anyMatch(n -> n.title().contains("Lệnh điều phối đơn vị"));
        assertThat(notificationService.findByUser(citizen.getId(), false))
                .anyMatch(n -> n.title().contains("Đã điều phối lực lượng"));

        // Medic accepts -> auto-claims assignee = medic; Citizen's update notification & logs hide officer PII
        String claimedJson = mockMvc.perform(patch("/api/dispatches/" + unitDispatchId + "/status")
                        .header("Authorization", "Bearer " + medicToken)
                        .contentType("application/json")
                        .content("{\"status\":\"ACCEPTED\",\"actorId\":" + medic.getId() + ",\"note\":\"Đang xuất xe\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertThat(objectMapper.readTree(claimedJson).path("data").path("assigneeId").asLong()).isEqualTo(medic.getId());

        assertThat(notificationService.findByUser(citizen.getId(), false))
                .anyMatch(n -> n.title().contains("Cập nhật ứng cứu") && !n.body().contains(medic.getFullName()) && n.body().contains("Y tế 115"));
        String citizenLogsJson = mockMvc.perform(get("/api/incidents/" + inc.id() + "/logs")
                        .header("Authorization", "Bearer " + citizenAToken))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertThat(citizenLogsJson).doesNotContain(medic.getFullName());
        assertThat(citizenLogsJson).doesNotContain("UPDATE_STATUS_ACCEPTED");
    }
}
