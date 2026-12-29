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

    private User admin;
    private User citizen;
    private User firefighter;
    private User medic;
    private Unit fireUnit;
    private Unit medUnit;
    private IncidentType fireType;

    @BeforeEach
    void setUp() {
        Role userRole = roleRepository.save(Role.builder().code("user").name("Người dân").build());
        Role adminRole = roleRepository.save(Role.builder().code("admin").name("Admin").build());
        Role fireRole = roleRepository.save(Role.builder().code("firefighter").name("PCCC").build());
        Role medRole = roleRepository.save(Role.builder().code("medical").name("Y tế").build());

        fireUnit = unitRepository.save(Unit.builder().name("Đội PCCC Q1").agencyType(AgencyType.FIREFIGHTER).build());
        medUnit = unitRepository.save(Unit.builder().name("Cấp cứu 115").agencyType(AgencyType.MEDICAL).build());

        admin = userRepository.save(User.builder().role(adminRole).fullName("Admin").phone("0900000001").passwordHash("hash").build());
        citizen = userRepository.save(User.builder().role(userRole).fullName("Citizen").phone("0900000002").passwordHash("hash").build());
        firefighter = userRepository.save(User.builder().role(fireRole).unit(fireUnit).fullName("Firefighter").phone("0900000003").passwordHash("hash").dutyStatus(DutyStatus.AVAILABLE).build());
        medic = userRepository.save(User.builder().role(medRole).unit(medUnit).fullName("Medic").phone("0900000004").passwordHash("hash").dutyStatus(DutyStatus.AVAILABLE).build());

        fireType = incidentTypeRepository.save(IncidentType.builder()
                .code("FIRE").name("Cháy nổ").defaultAgencies("[\"FIREFIGHTER\",\"MEDICAL\"]").build());
    }

    @Test
    void endToEndEmergencyDispatchReviewAndMediaFlow() {
        // 1. Create incident -> auto INC-YYYYMMDD-0001
        IncidentDto.Response inc = incidentService.create(new IncidentDto.CreateRequest(
                fireType.getId(), IncidentSource.USER_REPORT, citizen.getId(),
                "Cháy lớn tại Q1", "Khói đen", Severity.HIGH, "112 Nguyễn Huệ",
                new BigDecimal("10.7749200"), new BigDecimal("106.7034100")
        ));
        assertThat(inc.code()).matches("INC-\\d{8}-0001");
        assertThat(inc.status()).isEqualTo(IncidentStatus.PENDING);

        // Review before RESOLVED must fail
        assertThatThrownBy(() -> reviewService.create(new SecondaryDtos.ReviewRequest(
                inc.id(), null, citizen.getId(), 5, 5, 5, "Quá sớm"
        ))).isInstanceOf(BadRequestException.class);

        // 2. Verify incident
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

        // 4. Status transitions: ASSIGNED -> ACCEPTED -> EN_ROUTE -> ON_SCENE -> COMPLETED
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

        DispatchDto.Response completed = dispatchService.updateStatus(fireDispatchId,
                new DispatchDto.UpdateStatusRequest(DispatchStatus.COMPLETED, firefighter.getId(), "Đã dập tắt hoàn toàn", null));
        assertThat(completed.completedAt()).isNotNull();
        assertThat(completed.resultNote()).isEqualTo("Đã dập tắt hoàn toàn");

        // Verify logs were recorded automatically
        assertThat(incidentService.getLogs(inc.id()).size()).isGreaterThanOrEqualTo(7);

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
        mockMvc.perform(patch("/api/users/me/duty")
                        .header("Authorization", "Bearer " + registered.token())
                        .contentType("application/json")
                        .content("{\"dutyStatus\":\"AVAILABLE\",\"currentLat\":10.7755,\"currentLng\":106.7011}"))
                .andExpect(status().isOk());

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
}
