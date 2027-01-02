package com.urbansecurity.repository;

import com.urbansecurity.entity.User;
import com.urbansecurity.entity.enums.DutyStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    boolean existsByPhone(String phone);
    boolean existsByEmail(String email);

    @Query("SELECT u FROM User u JOIN FETCH u.role LEFT JOIN FETCH u.unit WHERE u.phone = :identifier OR u.email = :identifier")
    Optional<User> findByPhoneOrEmail(@Param("identifier") String identifier);

    @Query("SELECT u FROM User u JOIN FETCH u.role LEFT JOIN FETCH u.unit WHERE u.id = :id")
    Optional<User> findByIdWithRoleAndUnit(@Param("id") Long id);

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

    @Query("""
            SELECT u FROM User u
            JOIN FETCH u.role r
            LEFT JOIN FETCH u.unit
            WHERE r.code IN :roleCodes
              AND u.status = com.urbansecurity.entity.enums.UserStatus.ACTIVE
            ORDER BY u.id ASC
            """)
    List<User> findActiveByRoleCodes(@Param("roleCodes") List<String> roleCodes);

    @Query("""
            SELECT DISTINCT u FROM User u
            JOIN FETCH u.role r
            LEFT JOIN FETCH u.unit
            JOIN r.permissions p
            WHERE p = :permissionCode
              AND u.status = com.urbansecurity.entity.enums.UserStatus.ACTIVE
            ORDER BY u.id ASC
            """)
    List<User> findActiveByPermission(@Param("permissionCode") String permissionCode);

    @Query("""
            SELECT u FROM User u
            JOIN FETCH u.role r
            LEFT JOIN FETCH u.unit
            WHERE u.status = com.urbansecurity.entity.enums.UserStatus.ACTIVE
            ORDER BY u.id ASC
            """)
    List<User> findAllActiveWithRole();

    @Query("""
            SELECT u FROM User u
            JOIN FETCH u.role r
            LEFT JOIN FETCH u.unit
            WHERE u.id IN :ids
              AND u.status = com.urbansecurity.entity.enums.UserStatus.ACTIVE
            ORDER BY u.id ASC
            """)
    List<User> findActiveByIdsWithRole(@Param("ids") List<Long> ids);

    @Query("""
            SELECT u FROM User u
            JOIN FETCH u.role r
            LEFT JOIN FETCH u.unit un
            WHERE un.id = :unitId
              AND u.status = com.urbansecurity.entity.enums.UserStatus.ACTIVE
            ORDER BY u.id ASC
            """)
    List<User> findActiveByUnitIdWithRole(@Param("unitId") Long unitId);
}
