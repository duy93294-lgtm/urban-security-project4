package com.urbansecurity.repository;

import com.urbansecurity.entity.MediaFile;
import com.urbansecurity.entity.enums.MediaStage;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MediaFileRepository extends JpaRepository<MediaFile, Long> {
    List<MediaFile> findByIncidentIdOrderByCreatedAtAsc(Long incidentId);
    List<MediaFile> findByIncidentIdAndStageOrderByCreatedAtAsc(Long incidentId, MediaStage stage);
    void deleteByIncidentId(Long incidentId);
}
