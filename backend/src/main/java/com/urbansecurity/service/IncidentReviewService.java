package com.urbansecurity.service;

import com.urbansecurity.dto.SecondaryDtos;
import com.urbansecurity.dto.UnitRatingStat;
import com.urbansecurity.entity.Incident;
import com.urbansecurity.entity.IncidentDispatch;
import com.urbansecurity.entity.IncidentReview;
import com.urbansecurity.entity.User;
import com.urbansecurity.entity.enums.IncidentStatus;
import com.urbansecurity.exception.BadRequestException;
import com.urbansecurity.exception.ConflictException;
import com.urbansecurity.exception.ForbiddenException;
import com.urbansecurity.exception.ResourceNotFoundException;
import com.urbansecurity.repository.IncidentDispatchRepository;
import com.urbansecurity.repository.IncidentRepository;
import com.urbansecurity.repository.IncidentReviewRepository;
import com.urbansecurity.repository.UserRepository;
import com.urbansecurity.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class IncidentReviewService {
    private final IncidentReviewRepository reviewRepository;
    private final IncidentRepository incidentRepository;
    private final IncidentDispatchRepository dispatchRepository;
    private final UserRepository userRepository;

    @Transactional(readOnly = true)
    public List<SecondaryDtos.ReviewResponse> findAll(Long incidentId) {
        List<IncidentReview> list = incidentId != null
                ? reviewRepository.findByIncidentIdOrderByCreatedAtDesc(incidentId)
                : reviewRepository.findAll();
        return list.stream().map(SecondaryDtos.ReviewResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public SecondaryDtos.ReviewResponse findById(Long id) {
        return SecondaryDtos.ReviewResponse.from(getEntity(id));
    }

    @Transactional
    public SecondaryDtos.ReviewResponse create(SecondaryDtos.ReviewRequest req) {
        Incident incident = incidentRepository.findById(req.incidentId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sự cố id=" + req.incidentId()));
        if (incident.getStatus() != IncidentStatus.RESOLVED) {
            throw new BadRequestException("Chỉ được phép đánh giá khi sự cố đã ở trạng thái RESOLVED");
        }

        IncidentDispatch dispatch = null;
        if (req.dispatchId() != null) {
            dispatch = dispatchRepository.findById(req.dispatchId())
                    .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy lệnh điều phối id=" + req.dispatchId()));
            if (!dispatch.getIncident().getId().equals(incident.getId())) {
                throw new BadRequestException("Lệnh điều phối không thuộc sự cố đã chọn");
            }
            if (reviewRepository.existsByIncidentIdAndDispatchIdAndReviewerId(req.incidentId(), req.dispatchId(), req.reviewerId())) {
                throw new ConflictException("Bạn đã đánh giá lực lượng này cho sự cố này rồi");
            }
        } else if (reviewRepository.existsByIncidentIdAndDispatchIsNullAndReviewerId(req.incidentId(), req.reviewerId())) {
            throw new ConflictException("Bạn đã đánh giá chung cho sự cố này rồi");
        }

        User reviewer = userRepository.findById(req.reviewerId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người đánh giá id=" + req.reviewerId()));

        IncidentReview saved = reviewRepository.save(IncidentReview.builder()
                .incident(incident)
                .dispatch(dispatch)
                .reviewer(reviewer)
                .rating(req.rating())
                .responseSpeedRating(req.responseSpeedRating())
                .professionalismRating(req.professionalismRating())
                .comment(req.comment())
                .build());

        return SecondaryDtos.ReviewResponse.from(saved);
    }

    @Transactional
    public SecondaryDtos.ReviewResponse update(Long id, SecondaryDtos.ReviewUpdateRequest req) {
        IncidentReview review = getEntity(id);
        review.setRating(req.rating());
        review.setResponseSpeedRating(req.responseSpeedRating());
        review.setProfessionalismRating(req.professionalismRating());
        review.setComment(req.comment());
        return SecondaryDtos.ReviewResponse.from(reviewRepository.save(review));
    }

    public void assertOwnerOrAdmin(Long id, UserPrincipal principal) {
        if (principal == null || principal.isAdmin()) return;
        IncidentReview review = getEntity(id);
        if (!review.getReviewer().getId().equals(principal.id())) {
            throw new ForbiddenException("Bạn chỉ có thể chỉnh sửa hoặc xóa đánh giá của chính mình");
        }
    }

    @Transactional
    public void delete(Long id) {
        reviewRepository.delete(getEntity(id));
    }

    @Transactional(readOnly = true)
    public List<UnitRatingStat> getUnitRatingStats() {
        return reviewRepository.findUnitRatingStats();
    }

    private IncidentReview getEntity(Long id) {
        return reviewRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đánh giá id=" + id));
    }
}
