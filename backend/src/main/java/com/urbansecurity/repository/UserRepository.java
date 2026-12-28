package com.urbansecurity.repository;

import com.urbansecurity.entity.User;
import com.urbansecurity.entity.enums.DutyStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface UserRepository extends JpaRepository<User, Long> {
    boolean existsByPhone(String phone);
    boolean existsByEmail(String email);

    @Query("""
            SELECT u FROM User u
            JOIN FETCH u.role r
            LEFT JOIN FETCH u.unit
            WHERE (:roleId IS NULL OR r.id = :roleId)
              AND (:roleCode IS NULL OR r.code = :roleCode)
              AND (:dutyStatus IS NULL OR u.dutyStatus = :dutyStatus)
            ORDER BY u.id ASC
            """)
    List<User> findByFilters(
            @Param("roleId") Integer roleId,
            @Param("roleCode") String roleCode,
            @Param("dutyStatus") DutyStatus dutyStatus
    );
}
