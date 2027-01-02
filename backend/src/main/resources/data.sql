-- 1. ROLES (6 vai trò hệ thống; mô tả & phạm vi được SchemaMigrationRunner đồng bộ an toàn)
INSERT IGNORE INTO roles (id, code, name) VALUES
(1, 'user', 'Người dân'),
(2, 'admin', 'Quản trị viên / Trung tâm điều hành'),
(3, 'firefighter', 'Nhân viên cứu hỏa (PCCC)'),
(4, 'medical', 'Nhân viên y tế (Cấp cứu 115)'),
(5, 'traffic_police', 'Cảnh sát giao thông (CSGT)'),
(6, 'dispatcher', 'Điều phối viên trung tâm');

-- 1b. DEFAULT ROLE PERMISSIONS (12 quyền chuẩn)
INSERT IGNORE INTO role_permissions (role_id, permission_code) VALUES
-- user (1)
(1, 'DATA_VIEW'), (1, 'DATA_CREATE'), (1, 'DATA_EDIT'),
-- admin (2) - full 12 permissions
(2, 'DATA_VIEW'), (2, 'DATA_CREATE'), (2, 'DATA_EDIT'), (2, 'DATA_DELETE'),
(2, 'VERIFY_APPROVE'), (2, 'DISPATCH_MANAGE'), (2, 'TASK_ACCEPT'), (2, 'STATUS_UPDATE'),
(2, 'USER_MANAGE'), (2, 'NOTIFICATION_MANAGE'), (2, 'REPORT_VIEW'), (2, 'SYSTEM_CONFIG'),
-- firefighter (3)
(3, 'DATA_VIEW'), (3, 'DATA_CREATE'), (3, 'TASK_ACCEPT'), (3, 'STATUS_UPDATE'), (3, 'REPORT_VIEW'),
-- medical (4)
(4, 'DATA_VIEW'), (4, 'DATA_CREATE'), (4, 'TASK_ACCEPT'), (4, 'STATUS_UPDATE'), (4, 'REPORT_VIEW'),
-- traffic_police (5)
(5, 'DATA_VIEW'), (5, 'DATA_CREATE'), (5, 'TASK_ACCEPT'), (5, 'STATUS_UPDATE'), (5, 'REPORT_VIEW'),
-- dispatcher (6)
(6, 'DATA_VIEW'), (6, 'DATA_CREATE'), (6, 'DATA_EDIT'), (6, 'VERIFY_APPROVE'),
(6, 'DISPATCH_MANAGE'), (6, 'STATUS_UPDATE'), (6, 'NOTIFICATION_MANAGE'), (6, 'REPORT_VIEW');

-- 2. UNITS
INSERT IGNORE INTO units (id, name, agency_type, phone, address, lat, lng, is_active) VALUES
(1, 'Trung tâm Chỉ huy An ninh TP.HCM', 'COMMAND_CENTER', '0281130000', '268 Trần Hưng Đạo, Quận 1, TP.HCM', 10.7626220, 106.6889500, TRUE),
(2, 'Đội Cảnh sát PCCC & CNCH Quận 1', 'FIREFIGHTER', '0281140001', '258 Trần Hưng Đạo, Quận 1, TP.HCM', 10.7629100, 106.6894200, TRUE),
(3, 'Trạm Cấp cứu 115 Bệnh viện Sài Gòn', 'MEDICAL', '0281150001', '125 Lê Lợi, Quận 1, TP.HCM', 10.7725300, 106.6980200, TRUE),
(4, 'Đội CSGT Bến Thành', 'TRAFFIC_POLICE', '02838290001', '52 Nguyễn Khắc Nhu, Quận 1, TP.HCM', 10.7648500, 106.6921100, TRUE);

-- 3. USERS (5 vai trò đầy đủ)
INSERT IGNORE INTO users (id, role_id, unit_id, full_name, email, phone, password_hash, avatar_url, duty_status, current_lat, current_lng, status) VALUES
(1, 2, 1, 'Nguyễn Văn Điều Hành', 'admin@security.vn', '0901000001', '$2a$10$yr7Uj0TRNBTC0LKy8Pxky.I11bXU4T6d8Zewi.NSycmj074rjd2q2', 'https://cdn.example.com/avatars/admin.jpg', 'AVAILABLE', 10.7626220, 106.6889500, 'ACTIVE'),
(2, 1, NULL, 'Trần Minh Khôi', 'khoi.tran@gmail.com', '0902000002', '$2a$10$yr7Uj0TRNBTC0LKy8Pxky.I11bXU4T6d8Zewi.NSycmj074rjd2q2', 'https://cdn.example.com/avatars/user1.jpg', 'OFFLINE', NULL, NULL, 'ACTIVE'),
(3, 1, NULL, 'Lê Thị Thu Hà', 'ha.le@gmail.com', '0903000003', '$2a$10$yr7Uj0TRNBTC0LKy8Pxky.I11bXU4T6d8Zewi.NSycmj074rjd2q2', 'https://cdn.example.com/avatars/user2.jpg', 'OFFLINE', NULL, NULL, 'ACTIVE'),
(4, 3, 2, 'Phạm Quốc Hùng', 'hung.pccc@security.vn', '0904000004', '$2a$10$yr7Uj0TRNBTC0LKy8Pxky.I11bXU4T6d8Zewi.NSycmj074rjd2q2', 'https://cdn.example.com/avatars/fire1.jpg', 'BUSY', 10.7765000, 106.7012000, 'ACTIVE'),
(5, 4, 3, 'BS. Võ Hoàng Lan', 'lan.115@security.vn', '0905000005', '$2a$10$yr7Uj0TRNBTC0LKy8Pxky.I11bXU4T6d8Zewi.NSycmj074rjd2q2', 'https://cdn.example.com/avatars/med1.jpg', 'BUSY', 10.7740000, 106.6995000, 'ACTIVE'),
(6, 5, 4, 'Đại úy Đặng Văn Tuấn', 'tuan.csgt@security.vn', '0906000006', '$2a$10$yr7Uj0TRNBTC0LKy8Pxky.I11bXU4T6d8Zewi.NSycmj074rjd2q2', 'https://cdn.example.com/avatars/pol1.jpg', 'AVAILABLE', 10.7681000, 106.6953000, 'ACTIVE'),
(7, 3, 2, 'Ngô Thanh Phong', 'phong.pccc@security.vn', '0907000007', '$2a$10$yr7Uj0TRNBTC0LKy8Pxky.I11bXU4T6d8Zewi.NSycmj074rjd2q2', 'https://cdn.example.com/avatars/fire2.jpg', 'AVAILABLE', 10.7632000, 106.6901000, 'ACTIVE');

-- 4. INCIDENT_TYPES
INSERT IGNORE INTO incident_types (id, code, name, default_agencies) VALUES
(1, 'FIRE', 'Cháy nổ', '["FIREFIGHTER", "MEDICAL"]'),
(2, 'TRAFFIC_ACCIDENT', 'Tai nạn giao thông', '["TRAFFIC_POLICE", "MEDICAL"]'),
(3, 'MEDICAL_EMERGENCY', 'Cấp cứu y tế', '["MEDICAL"]'),
(4, 'RESCUE', 'Tai nạn phức hợp / Cứu nạn', '["FIREFIGHTER", "MEDICAL", "TRAFFIC_POLICE"]');

-- 5. INCIDENTS
INSERT IGNORE INTO incidents (id, code, incident_type_id, source, reporter_id, verified_by, title, description, severity, status, address, lat, lng, created_at, verified_at, resolved_at) VALUES
(1, 'INC-20261228-0001', 4, 'USER_REPORT', 2, 1,
 'Tai nạn ô tô va chạm xe máy gây cháy và có người bị thương',
 'Xe ô tô 4 chỗ va chạm với 2 xe máy tại ngã tư, một xe máy bốc cháy, có 1 nạn nhân bị thương ở chân.',
 'CRITICAL', 'RESOLVED', 'Ngã tư Lê Lợi - Pasteur, Quận 1, TP.HCM', 10.7744500, 106.7008900,
 '2026-12-28 08:00:00', '2026-12-28 08:02:00', '2026-12-28 08:50:00'),
(2, 'INC-20261228-0002', 1, 'HOTLINE_CALL', 3, 1,
 'Cháy khu vực bếp quán ăn trên đường Nguyễn Huệ',
 'Khói đen bốc ra nhiều từ tầng trệt quán ăn, nghi rò rỉ bình gas công nghiệp.',
 'HIGH', 'IN_PROGRESS', '112 Nguyễn Huệ, Quận 1, TP.HCM', 10.7749200, 106.7034100,
 '2026-12-28 09:00:00', '2026-12-28 09:01:30', NULL),
(3, 'INC-20261228-0003', 2, 'USER_REPORT', 2, NULL,
 'Va chạm giao thông gây ùn tắc nhẹ',
 'Hai xe máy va quệt nhẹ vào giờ cao điểm, không có thương vong nhưng gây ùn ứ làn xe.',
 'LOW', 'PENDING', '45 Hàm Nghi, Quận 1, TP.HCM', 10.7707800, 106.7019500,
 '2026-12-28 09:12:00', NULL, NULL);

-- 6. INCIDENT_DISPATCHES
INSERT IGNORE INTO incident_dispatches (id, incident_id, agency_type, unit_id, assignee_id, dispatched_by, status, instruction, result_note, assigned_at, accepted_at, arrived_at, completed_at) VALUES
(1, 1, 'FIREFIGHTER', 2, 4, 1, 'COMPLETED',
 'Khẩn trương dập tắt đám cháy xe máy, chống cháy lan sang ô tô.',
 'Đã dập tắt hoàn toàn đám cháy trong 8 phút, không cháy lan.',
 '2026-12-28 08:02:30', '2026-12-28 08:03:00', '2026-12-28 08:09:00', '2026-12-28 08:30:00'),
(2, 1, 'MEDICAL', 3, 5, 1, 'COMPLETED',
 'Sơ cứu nạn nhân bị thương ở chân và chuyển viện nếu cần.',
 'Đã sơ cứu cầm máu và chuyển 1 nạn nhân về BV Sài Gòn ổn định.',
 '2026-12-28 08:02:35', '2026-12-28 08:03:10', '2026-12-28 08:08:00', '2026-12-28 08:35:00'),
(3, 1, 'TRAFFIC_POLICE', 4, 6, 1, 'COMPLETED',
 'Phong tỏa tạm ngã tư, phân luồng giao thông và lập biên bản hiện trường.',
 'Đã lập biên bản, di dời phương tiện và thông tuyến lúc 08:48.',
 '2026-12-28 08:02:40', '2026-12-28 08:03:20', '2026-12-28 08:07:30', '2026-12-28 08:48:00'),
(4, 2, 'FIREFIGHTER', 2, 4, 1, 'ON_SCENE',
 'Kiểm tra rò rỉ gas, khống chế lửa khu vực bếp tầng trệt.',
 NULL,
 '2026-12-28 09:02:00', '2026-12-28 09:02:30', '2026-12-28 09:08:00', NULL),
(5, 2, 'MEDICAL', 3, 5, 1, 'EN_ROUTE',
 'Ứng trực cấp cứu đề phòng ngạt khói.',
 NULL,
 '2026-12-28 09:02:10', '2026-12-28 09:03:00', NULL, NULL);

-- 7. INCIDENT_LOGS
INSERT IGNORE INTO incident_logs (id, incident_id, dispatch_id, actor_id, action, note, created_at) VALUES
(1, 1, NULL, 2, 'CREATE_INCIDENT', 'Người dân gửi báo cáo sự cố kèm ảnh hiện trường.', '2026-12-28 08:00:00'),
(2, 1, NULL, 1, 'VERIFY_INCIDENT', 'Admin xác minh sự cố mức độ CRITICAL.', '2026-12-28 08:02:00'),
(3, 1, 1, 1, 'DISPATCH_AGENCY', 'Điều phối Đội PCCC Quận 1 (Phạm Quốc Hùng).', '2026-12-28 08:02:30'),
(4, 1, 1, 4, 'UPDATE_STATUS_COMPLETED', 'Hoàn thành dập lửa an toàn.', '2026-12-28 08:30:00'),
(5, 1, NULL, 1, 'RESOLVE_INCIDENT', 'Tất cả 3 lực lượng đã hoàn thành, đóng hồ sơ sự cố.', '2026-12-28 08:50:00'),
(6, 2, 4, 4, 'UPDATE_STATUS_ON_SCENE', 'Đội PCCC đã có mặt tại 112 Nguyễn Huệ.', '2026-12-28 09:08:00');

-- 8. MEDIA_FILES
INSERT IGNORE INTO media_files (id, incident_id, dispatch_id, uploaded_by, file_url, thumbnail_url, media_type, stage, caption, file_size_kb) VALUES
(1, 1, NULL, 2, 'https://cdn.example.com/media/inc1_report_1.jpg', 'https://cdn.example.com/media/thumbs/inc1_report_1.jpg', 'IMAGE', 'REPORT_EVIDENCE', 'Xe máy đang bốc cháy tại ngã tư', 840),
(2, 1, NULL, 2, 'https://cdn.example.com/media/inc1_report_2.mp4', 'https://cdn.example.com/media/thumbs/inc1_report_2.jpg', 'VIDEO', 'REPORT_EVIDENCE', 'Video hiện trường lúc mới va chạm', 4520),
(3, 1, 1, 4, 'https://cdn.example.com/media/inc1_fire_onscene.jpg', 'https://cdn.example.com/media/thumbs/inc1_fire_onscene.jpg', 'IMAGE', 'ON_SCENE', 'Lực lượng PCCC đang phun bọt dập lửa', 920),
(4, 1, 3, 6, 'https://cdn.example.com/media/inc1_police_resolved.jpg', 'https://cdn.example.com/media/thumbs/inc1_police_resolved.jpg', 'IMAGE', 'AFTER_RESOLVED', 'Hiện trường đã được dọn dẹp và thông tuyến', 760),
(5, 2, 4, 4, 'https://cdn.example.com/media/inc2_fire_onscene.jpg', 'https://cdn.example.com/media/thumbs/inc2_fire_onscene.jpg', 'IMAGE', 'ON_SCENE', 'Khói bốc ra từ bếp tầng trệt', 1100),
(6, 3, NULL, 2, 'https://cdn.example.com/media/inc3_report_1.jpg', 'https://cdn.example.com/media/thumbs/inc3_report_1.jpg', 'IMAGE', 'REPORT_EVIDENCE', 'Hai xe máy va chạm trên đường Hàm Nghi', 650);

-- 9. INCIDENT_REVIEWS
INSERT IGNORE INTO incident_reviews (id, incident_id, dispatch_id, reviewer_id, rating, response_speed_rating, professionalism_rating, comment) VALUES
(1, 1, 1, 2, 5, 5, 5, 'Các anh PCCC tới rất nhanh và dập lửa cực kỳ chuyên nghiệp.'),
(2, 1, 2, 2, 5, 5, 5, 'Đội cấp cứu 115 sơ cứu tận tình, kịp thời.'),
(3, 1, 3, 2, 4, 5, 4, 'CSGT phân luồng nhanh, giải tỏa ùn tắc tốt.');

-- 10. NOTIFICATIONS (cột mở rộng được SchemaMigrationRunner bổ sung an toàn trên DB cũ)
INSERT IGNORE INTO notifications (id, user_id, incident_id, title, body, is_read) VALUES
(1, 1, 3, 'Có báo cáo sự cố mới #INC-20261228-0003', 'Người dân Trần Minh Khôi vừa báo cáo va chạm giao thông tại 45 Hàm Nghi.', FALSE),
(2, 4, 2, 'Lệnh điều phối khẩn cấp #INC-20261228-0002', 'Bạn được phân công xử lý cháy bếp tại 112 Nguyễn Huệ.', TRUE),
(3, 5, 2, 'Lệnh điều phối cấp cứu #INC-20261228-0002', 'Ứng trực cấp cứu tại 112 Nguyễn Huệ.', TRUE),
(4, 2, 1, 'Sự cố #INC-20261228-0001 đã hoàn tất', 'Các lực lượng đã xử lý xong. Vui lòng để lại đánh giá chất lượng phục vụ.', TRUE);

-- 11. FEEDBACKS
INSERT IGNORE INTO feedbacks (id, user_id, category, title, content, rating, status, admin_reply, replied_by, replied_at) VALUES
(1, 2, 'SUGGESTION', 'Đề xuất lắp thêm camera góc ngã tư Hàm Nghi', 'Khu vực ngã tư Hàm Nghi buổi tối khá đông xe máy, đề xuất tăng cường camera giám sát giao thông.', 5, 'RESOLVED', 'Trung tâm đã tiếp nhận và đưa điểm nút Hàm Nghi vào danh sách lắp đặt quý tới.', 1, '2026-12-28 10:15:00'),
(2, 3, 'COMPLIMENT', 'Khen ngợi tốc độ phản hồi của Đội 115', 'Giao diện báo cáo nhanh và lực lượng hỗ trợ rất kịp thời, cảm ơn đội ngũ.', 5, 'OPEN', NULL, NULL, NULL);

-- 12. SYSTEM_ANNOUNCEMENTS
INSERT IGNORE INTO system_announcements (id, message, level, is_active, updated_by) VALUES
(1, 'CẢNH BÁO AN NINH ĐÔ THỊ: Trung tâm Chỉ huy đang trực chiến 24/7 — Khi phát hiện cháy nổ hoặc tai nạn khẩn cấp, vui lòng bấm nút SOS hoặc gọi 113 / 114 / 115 ngay lập tức.', 'CRITICAL', TRUE, 1);

-- 13 & 14. SUPPORT CHAT
INSERT IGNORE INTO support_conversations (id, user_id, assigned_admin_id, subject, status, last_message_at, created_at) VALUES
(1, 2, 1, 'Hỏi về cách gửi ảnh hiện trường sự cố', 'OPEN', '2026-12-28 10:35:00', '2026-12-28 10:30:00');

INSERT IGNORE INTO support_messages (id, conversation_id, sender_id, content, is_read, created_at) VALUES
(1, 1, 2, 'Chào Trung tâm, mình muốn hỏi làm sao đính kèm ảnh khi báo cáo sự cố khẩn cấp?', TRUE, '2026-12-28 10:30:00'),
(2, 1, 1, 'Chào bạn! Bạn bấm nút Báo cáo sự cố (hoặc SOS), chọn tệp ảnh ở cuối form rồi gửi là được nhé.', FALSE, '2026-12-28 10:35:00');
