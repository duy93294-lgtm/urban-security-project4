package com.urbansecurity.service;

import com.urbansecurity.dto.SecondaryDtos;
import com.urbansecurity.entity.Notification;
import com.urbansecurity.exception.ResourceNotFoundException;
import com.urbansecurity.repository.NotificationRepository;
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
    public SecondaryDtos.NotificationResponse markAsRead(Long id) {
        Notification notification = notificationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy thông báo id=" + id));
        notification.setIsRead(true);
        return SecondaryDtos.NotificationResponse.from(notificationRepository.save(notification));
    }

    @Transactional
    public int markAllAsRead(Long userId) {
        List<Notification> unread = notificationRepository.findByUserIdAndIsReadOrderByCreatedAtDesc(userId, false);
        unread.forEach(n -> n.setIsRead(true));
        notificationRepository.saveAll(unread);
        return unread.size();
    }
}
