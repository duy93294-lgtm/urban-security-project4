package com.urbansecurity;

import com.urbansecurity.dto.DispatchDto;
import com.urbansecurity.dto.IncidentDto;
import com.urbansecurity.dto.SecondaryDtos;
import com.urbansecurity.dto.UnitRatingStat;
import com.urbansecurity.entity.*;
import com.urbansecurity.entity.enums.*;
import com.urbansecurity.exception.BadRequestException;
import com.urbansecurity.exception.ConflictException;
import com.urbansecurity.repository.*;
import com.urbansecurity.service.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class UrbanSecurityWorkflowTest {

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

        // 7. Mark notifications as read
        List<SecondaryDtos.NotificationResponse> unreadBefore = notificationService.findByUser(citizen.getId(), false);
        assertThat(unreadBefore).isNotEmpty();
        notificationService.markAllAsRead(citizen.getId());
        assertThat(notificationService.findByUser(citizen.getId(), false)).isEmpty();
    }
}
