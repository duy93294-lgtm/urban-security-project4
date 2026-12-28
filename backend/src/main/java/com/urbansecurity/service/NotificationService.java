package com.urbansecurity.service;

import com.urbansecurity.dto.SecondaryDtos;
import com.urbansecurity.entity.Notification;
import com.urbansecurity.exception.ForbiddenException;
import com.urbansecurity.exception.ResourceNotFoundException;
import com.urbansecurity.repository.NotificationRepository;
import com.urbansecurity.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class NotificationService {
    private final NotificationRepository notificationRepository;

    @Transactional(readOnly = true)
    public List<SecondaryDtos.NotificationResponse> findByUser(Long userId, Boolean isRead) {
        List<Notification> list = isRead != null
                ? notificationRepository.findByUserIdAndIsReadOrderByCreatedAtDesc(userId, isRead)
                : notificationRepository.findByUserIdOrderByCreatedAtDesc(userId);
        return list.stream().map(SecondaryDtos.NotificationResponse::from).toList();
    }

    @Transactional
    public SecondaryDtos.NotificationResponse markAsRead(Long id, UserPrincipal principal) {
        Notification notification = notificationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy thông báo id=" + id));
        assertOwnerOrAdmin(notification, principal);
        notification.setIsRead(true);
        return SecondaryDtos.NotificationResponse.from(notificationRepository.save(notification));
    }

    @Transactional
    public SecondaryDtos.NotificationResponse markAsRead(Long id) {
        return markAsRead(id, null);
    }

    @Transactional
    public int markAllAsRead(Long userId) {
        List<Notification> unread = notificationRepository.findByUserIdAndIsReadOrderByCreatedAtDesc(userId, false);
        unread.forEach(n -> n.setIsRead(true));
        notificationRepository.saveAll(unread);
        return unread.size();
    }

    @Transactional
    public void delete(Long id, UserPrincipal principal) {
        Notification notification = notificationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy thông báo id=" + id));
        assertOwnerOrAdmin(notification, principal);
        notificationRepository.delete(notification);
    }

    @Transactional
    public void delete(Long id) {
        delete(id, null);
    }

    private void assertOwnerOrAdmin(Notification notification, UserPrincipal principal) {
        if (principal != null && !principal.isAdmin() && !notification.getUser().getId().equals(principal.id())) {
            throw new ForbiddenException("Bạn không có quyền thao tác trên thông báo của người khác");
        }
    }
}
