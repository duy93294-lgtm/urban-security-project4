-- ==========================================
-- 1. NGƯỜI DÙNG, PHÂN QUYỀN & ĐƠN VỊ
-- ==========================================
create database urban_security
use urban_security
CREATE TABLE roles (
    id TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(30) NOT NULL UNIQUE, -- 'user', 'admin', 'firefighter', 'medical', 'traffic_police'
    name VARCHAR(100) NOT NULL
);

CREATE TABLE units (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL, -- VD: Đội PCCC Q.1, Cấp cứu 115, Đội CSGT Bến Thành
    agency_type ENUM('FIREFIGHTER', 'MEDICAL', 'TRAFFIC_POLICE', 'COMMAND_CENTER') NOT NULL,
    phone VARCHAR(20),
    address VARCHAR(255),
    lat DECIMAL(10, 7),
    lng DECIMAL(10, 7),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE users (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    role_id TINYINT UNSIGNED NOT NULL,
    unit_id BIGINT UNSIGNED NULL, -- NULL nếu là người dân (user)
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(150) UNIQUE,
    phone VARCHAR(20) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    avatar_url VARCHAR(500),
    -- Trạng thái trực & vị trí GPS cho nhân viên lực lượng
    duty_status ENUM('OFFLINE', 'AVAILABLE', 'BUSY') DEFAULT 'OFFLINE',
    current_lat DECIMAL(10, 7) NULL,
    current_lng DECIMAL(10, 7) NULL,
    status ENUM('ACTIVE', 'LOCKED') DEFAULT 'ACTIVE',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (role_id) REFERENCES roles(id),
    FOREIGN KEY (unit_id) REFERENCES units(id)
);

-- ==========================================
-- 2. SỰ CỐ & ĐIỀU PHỐI ĐA LỰC LƯỢNG
-- ==========================================

CREATE TABLE incident_types (
    id TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(50) NOT NULL UNIQUE, -- 'FIRE', 'TRAFFIC_ACCIDENT', 'MEDICAL_EMERGENCY', 'RESCUE'
    name VARCHAR(100) NOT NULL,
    default_agencies JSON -- VD: ["FIREFIGHTER", "MEDICAL", "TRAFFIC_POLICE"]
);

CREATE TABLE incidents (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(30) NOT NULL UNIQUE, -- VD: INC-20261228-0001
    incident_type_id TINYINT UNSIGNED NOT NULL,
    source ENUM('USER_REPORT', 'HOTLINE_CALL', 'ADMIN_MANUAL') NOT NULL DEFAULT 'USER_REPORT',
    reporter_id BIGINT UNSIGNED NULL, -- User báo cáo (NULL nếu gọi tổng đài ẩn danh)
    verified_by BIGINT UNSIGNED NULL, -- Admin xác minh
    title VARCHAR(200) NOT NULL,
    description TEXT,
    severity ENUM('LOW', 'MEDIUM', 'HIGH', 'CRITICAL') NOT NULL DEFAULT 'MEDIUM',
    status ENUM('PENDING', 'VERIFIED', 'IN_PROGRESS', 'RESOLVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
    address VARCHAR(255),
    lat DECIMAL(10, 7) NOT NULL,
    lng DECIMAL(10, 7) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    verified_at TIMESTAMP NULL,
    resolved_at TIMESTAMP NULL,
    FOREIGN KEY (incident_type_id) REFERENCES incident_types(id),
    FOREIGN KEY (reporter_id) REFERENCES users(id),
    FOREIGN KEY (verified_by) REFERENCES users(id),
    INDEX idx_incidents_status_severity (status, severity),
    INDEX idx_incidents_location (lat, lng)
);

-- 1 sự cố có thể điều phối đồng thời Cứu hỏa + Y tế + CSGT
CREATE TABLE incident_dispatches (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    incident_id BIGINT UNSIGNED NOT NULL,
    agency_type ENUM('FIREFIGHTER', 'MEDICAL', 'TRAFFIC_POLICE') NOT NULL,
    unit_id BIGINT UNSIGNED NULL,
    assignee_id BIGINT UNSIGNED NULL,
    dispatched_by BIGINT UNSIGNED NOT NULL, -- Admin điều phối
    status ENUM('ASSIGNED', 'ACCEPTED', 'EN_ROUTE', 'ON_SCENE', 'COMPLETED', 'CANCELLED') DEFAULT 'ASSIGNED',
    instruction TEXT,  -- Chỉ thị của Admin
    result_note TEXT,  -- Báo cáo kết quả xử lý của lực lượng
    assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    accepted_at TIMESTAMP NULL,
    arrived_at TIMESTAMP NULL,
    completed_at TIMESTAMP NULL,
    FOREIGN KEY (incident_id) REFERENCES incidents(id) ON DELETE CASCADE,
    FOREIGN KEY (unit_id) REFERENCES units(id),
    FOREIGN KEY (assignee_id) REFERENCES users(id),
    FOREIGN KEY (dispatched_by) REFERENCES users(id),
    INDEX idx_dispatch_assignee_status (assignee_id, status)
);

CREATE TABLE incident_logs (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    incident_id BIGINT UNSIGNED NOT NULL,
    dispatch_id BIGINT UNSIGNED NULL,
    actor_id BIGINT UNSIGNED NOT NULL,
    action VARCHAR(100) NOT NULL,
    note TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (incident_id) REFERENCES incidents(id) ON DELETE CASCADE,
    FOREIGN KEY (dispatch_id) REFERENCES incident_dispatches(id) ON DELETE SET NULL,
    FOREIGN KEY (actor_id) REFERENCES users(id)
);

-- ==========================================
-- 3. BẢNG ẢNH / VIDEO (MEDIA)
-- ==========================================

CREATE TABLE media_files (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    incident_id BIGINT UNSIGNED NOT NULL,
    dispatch_id BIGINT UNSIGNED NULL, -- NULL: ảnh người dân báo cáo; có giá trị: ảnh lực lượng chụp
    uploaded_by BIGINT UNSIGNED NOT NULL,
    file_url VARCHAR(500) NOT NULL,
    thumbnail_url VARCHAR(500),
    media_type ENUM('IMAGE', 'VIDEO') NOT NULL DEFAULT 'IMAGE',
    stage ENUM('REPORT_EVIDENCE', 'ON_SCENE', 'AFTER_RESOLVED') NOT NULL,
    caption VARCHAR(255),
    file_size_kb INT UNSIGNED,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (incident_id) REFERENCES incidents(id) ON DELETE CASCADE,
    FOREIGN KEY (dispatch_id) REFERENCES incident_dispatches(id) ON DELETE SET NULL,
    FOREIGN KEY (uploaded_by) REFERENCES users(id),
    INDEX idx_media_incident_stage (incident_id, stage)
);

-- ==========================================
-- 4. ĐÁNH GIÁ & THÔNG BÁO
-- ==========================================

CREATE TABLE incident_reviews (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    incident_id BIGINT UNSIGNED NOT NULL,
    dispatch_id BIGINT UNSIGNED NULL, -- Đánh giá chung sự cố hoặc riêng từng lực lượng
    reviewer_id BIGINT UNSIGNED NOT NULL,
    rating TINYINT UNSIGNED NOT NULL CHECK (rating BETWEEN 1 AND 5),
    response_speed_rating TINYINT UNSIGNED CHECK (response_speed_rating BETWEEN 1 AND 5),
    professionalism_rating TINYINT UNSIGNED CHECK (professionalism_rating BETWEEN 1 AND 5),
    comment TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (incident_id) REFERENCES incidents(id) ON DELETE CASCADE,
    FOREIGN KEY (dispatch_id) REFERENCES incident_dispatches(id) ON DELETE SET NULL,
    FOREIGN KEY (reviewer_id) REFERENCES users(id),
    UNIQUE KEY uq_review_once (incident_id, dispatch_id, reviewer_id)
);

CREATE TABLE notifications (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    incident_id BIGINT UNSIGNED NULL,
    title VARCHAR(200) NOT NULL,
    body TEXT,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (incident_id) REFERENCES incidents(id) ON DELETE SET NULL,
    INDEX idx_notif_user_read (user_id, is_read)
); 

-- ==========================================
-- 1. INSERT ROLES (5 vai trò)
-- ==========================================
INSERT INTO roles (id, code, name) VALUES
(1, 'user', 'Người dân'),
(2, 'admin', 'Quản trị viên / Trung tâm điều hành'),
(3, 'firefighter', 'Nhân viên cứu hỏa (PCCC)'),
(4, 'medical', 'Nhân viên y tế (Cấp cứu 115)'),
(5, 'traffic_police', 'Cảnh sát giao thông (CSGT)');

-- ==========================================
-- 2. INSERT UNITS (Đơn vị trực thuộc)
-- ==========================================
INSERT INTO units (id, name, agency_type, phone, address, lat, lng, is_active) VALUES
(1, 'Trung tâm Chỉ huy An ninh TP.HCM', 'COMMAND_CENTER', '0281130000', '268 Trần Hưng Đạo, Quận 1, TP.HCM', 10.7626220, 106.6889500, TRUE),
(2, 'Đội Cảnh sát PCCC & CNCH Quận 1', 'FIREFIGHTER', '0281140001', '258 Trần Hưng Đạo, Quận 1, TP.HCM', 10.7629100, 106.6894200, TRUE),
(3, 'Trạm Cấp cứu 115 Bệnh viện Sài Gòn', 'MEDICAL', '0281150001', '125 Lê Lợi, Quận 1, TP.HCM', 10.7725300, 106.6980200, TRUE),
(4, 'Đội CSGT Bến Thành', 'TRAFFIC_POLICE', '02838290001', '52 Nguyễn Khắc Nhu, Quận 1, TP.HCM', 10.7648500, 106.6921100, TRUE);

-- ==========================================
-- 3. INSERT USERS (Admin, Người dân, 3 Lực lượng)
-- Mật khẩu mẫu (bcrypt placeholder): $2b$10$examplehash...
-- ==========================================
INSERT INTO users (id, role_id, unit_id, full_name, email, phone, password_hash, avatar_url, duty_status, current_lat, current_lng, status) VALUES
(1, 2, 1, 'Nguyễn Văn Điều Hành', 'admin@security.vn', '0901000001', '$2b$10$examplehashadmin001', 'https://cdn.example.com/avatars/admin.jpg', 'AVAILABLE', 10.7626220, 106.6889500, 'ACTIVE'),
(2, 1, NULL, 'Trần Minh Khôi', 'khoi.tran@gmail.com', '0902000002', '$2b$10$examplehashuser002', 'https://cdn.example.com/avatars/user1.jpg', 'OFFLINE', NULL, NULL, 'ACTIVE'),
(3, 1, NULL, 'Lê Thị Thu Hà', 'ha.le@gmail.com', '0903000003', '$2b$10$examplehashuser003', 'https://cdn.example.com/avatars/user2.jpg', 'OFFLINE', NULL, NULL, 'ACTIVE'),
(4, 3, 2, 'Phạm Quốc Hùng', 'hung.pccc@security.vn', '0904000004', '$2b$10$examplehashfire004', 'https://cdn.example.com/avatars/fire1.jpg', 'BUSY', 10.7765000, 106.7012000, 'ACTIVE'),
(5, 4, 3, 'BS. Võ Hoàng Lan', 'lan.115@security.vn', '0905000005', '$2b$10$examplehashmed005', 'https://cdn.example.com/avatars/med1.jpg', 'BUSY', 10.7740000, 106.6995000, 'ACTIVE'),
(6, 5, 4, 'Đại úy Đặng Văn Tuấn', 'tuan.csgt@security.vn', '0906000006', '$2b$10$examplehashpol006', 'https://cdn.example.com/avatars/pol1.jpg', 'AVAILABLE', 10.7681000, 106.6953000, 'ACTIVE'),
(7, 3, 2, 'Ngô Thanh Phong', 'phong.pccc@security.vn', '0907000007', '$2b$10$examplehashfire007', 'https://cdn.example.com/avatars/fire2.jpg', 'AVAILABLE', 10.7632000, 106.6901000, 'ACTIVE');

-- ==========================================
-- 4. INSERT INCIDENT_TYPES (Loại sự cố)
-- ==========================================
INSERT INTO incident_types (id, code, name, default_agencies) VALUES
(1, 'FIRE', 'Cháy nổ', '["FIREFIGHTER", "MEDICAL"]'),
(2, 'TRAFFIC_ACCIDENT', 'Tai nạn giao thông', '["TRAFFIC_POLICE", "MEDICAL"]'),
(3, 'MEDICAL_EMERGENCY', 'Cấp cứu y tế', '["MEDICAL"]'),
(4, 'RESCUE', 'Tai nạn phức hợp / Cứu nạn', '["FIREFIGHTER", "MEDICAL", "TRAFFIC_POLICE"]');

-- ==========================================
-- 5. INSERT INCIDENTS (3 sự cố: Đã xong, Đang xử lý, Chờ duyệt)
-- ==========================================
INSERT INTO incidents (id, code, incident_type_id, source, reporter_id, verified_by, title, description, severity, status, address, lat, lng, created_at, verified_at, resolved_at) VALUES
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

-- ==========================================
-- 6. INSERT INCIDENT_DISPATCHES (Điều phối đa lực lượng)
-- ==========================================
INSERT INTO incident_dispatches (id, incident_id, agency_type, unit_id, assignee_id, dispatched_by, status, instruction, result_note, assigned_at, accepted_at, arrived_at, completed_at) VALUES
-- Sự cố 1: Điều phối đủ 3 lực lượng (đều đã hoàn thành)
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

-- Sự cố 2: Đang xử lý (PCCC tại hiện trường, Y tế đang đến)
(4, 2, 'FIREFIGHTER', 2, 4, 1, 'ON_SCENE',
 'Kiểm tra rò rỉ gas, khống chế lửa khu vực bếp tầng trệt.',
 NULL,
 '2026-12-28 09:02:00', '2026-12-28 09:02:30', '2026-12-28 09:08:00', NULL),

(5, 2, 'MEDICAL', 3, 5, 1, 'EN_ROUTE',
 'Ứng trực cấp cứu đề phòng ngạt khói.',
 NULL,
 '2026-12-28 09:02:10', '2026-12-28 09:03:00', NULL, NULL);

-- ==========================================
-- 7. INSERT INCIDENT_LOGS (Nhật ký thao tác)
-- ==========================================
INSERT INTO incident_logs (incident_id, dispatch_id, actor_id, action, note, created_at) VALUES
(1, NULL, 2, 'CREATE_INCIDENT', 'Người dân gửi báo cáo sự cố kèm ảnh hiện trường.', '2026-12-28 08:00:00'),
(1, NULL, 1, 'VERIFY_INCIDENT', 'Admin xác minh sự cố mức độ CRITICAL.', '2026-12-28 08:02:00'),
(1, 1, 1, 'DISPATCH_AGENCY', 'Điều phối Đội PCCC Quận 1 (Phạm Quốc Hùng).', '2026-12-28 08:02:30'),
(1, 1, 4, 'UPDATE_STATUS_COMPLETED', 'Hoàn thành dập lửa an toàn.', '2026-12-28 08:30:00'),
(1, NULL, 1, 'RESOLVE_INCIDENT', 'Tất cả 3 lực lượng đã hoàn thành, đóng hồ sơ sự cố.', '2026-12-28 08:50:00'),
(2, 4, 4, 'UPDATE_STATUS_ON_SCENE', 'Đội PCCC đã có mặt tại 112 Nguyễn Huệ.', '2026-12-28 09:08:00');

-- ==========================================
-- 8. INSERT MEDIA_FILES (Ảnh/Video theo từng giai đoạn)
-- ==========================================
INSERT INTO media_files (incident_id, dispatch_id, uploaded_by, file_url, thumbnail_url, media_type, stage, caption, file_size_kb) VALUES
-- Sự cố 1: Ảnh dân báo cáo -> Ảnh lực lượng chụp -> Ảnh sau khi xử lý xong
(1, NULL, 2, 'https://cdn.example.com/media/inc1_report_1.jpg', 'https://cdn.example.com/media/thumbs/inc1_report_1.jpg', 'IMAGE', 'REPORT_EVIDENCE', 'Xe máy đang bốc cháy tại ngã tư', 840),
(1, NULL, 2, 'https://cdn.example.com/media/inc1_report_2.mp4', 'https://cdn.example.com/media/thumbs/inc1_report_2.jpg', 'VIDEO', 'REPORT_EVIDENCE', 'Video hiện trường lúc mới va chạm', 4520),
(1, 1, 4, 'https://cdn.example.com/media/inc1_fire_onscene.jpg', 'https://cdn.example.com/media/thumbs/inc1_fire_onscene.jpg', 'IMAGE', 'ON_SCENE', 'Lực lượng PCCC đang phun bọt dập lửa', 920),
(1, 3, 6, 'https://cdn.example.com/media/inc1_police_resolved.jpg', 'https://cdn.example.com/media/thumbs/inc1_police_resolved.jpg', 'IMAGE', 'AFTER_RESOLVED', 'Hiện trường đã được dọn dẹp và thông tuyến', 760),

-- Sự cố 2 & 3
(2, 4, 4, 'https://cdn.example.com/media/inc2_fire_onscene.jpg', 'https://cdn.example.com/media/thumbs/inc2_fire_onscene.jpg', 'IMAGE', 'ON_SCENE', 'Khói bốc ra từ bếp tầng trệt', 1100),
(3, NULL, 2, 'https://cdn.example.com/media/inc3_report_1.jpg', 'https://cdn.example.com/media/thumbs/inc3_report_1.jpg', 'IMAGE', 'REPORT_EVIDENCE', 'Hai xe máy va chạm trên đường Hàm Nghi', 650);

-- ==========================================
-- 9. INSERT INCIDENT_REVIEWS (Người dân đánh giá từng lực lượng ở Sự cố 1)
-- ==========================================
INSERT INTO incident_reviews (incident_id, dispatch_id, reviewer_id, rating, response_speed_rating, professionalism_rating, comment) VALUES
(1, 1, 2, 5, 5, 5, 'Các anh PCCC tới rất nhanh và dập lửa cực kỳ chuyên nghiệp.'),
(1, 2, 2, 5, 5, 5, 'Đội cấp cứu 115 sơ cứu tận tình, kịp thời.'),
(1, 3, 2, 4, 5, 4, 'CSGT phân luồng nhanh, giải tỏa ùn tắc tốt.');

-- ==========================================
-- 10. INSERT NOTIFICATIONS (Thông báo)
-- ==========================================
INSERT INTO notifications (user_id, incident_id, title, body, is_read) VALUES
(1, 3, 'Có báo cáo sự cố mới #INC-20261228-0003', 'Người dân Trần Minh Khôi vừa báo cáo va chạm giao thông tại 45 Hàm Nghi.', FALSE),
(4, 2, 'Lệnh điều phối khẩn cấp #INC-20261228-0002', 'Bạn được phân công xử lý cháy bếp tại 112 Nguyễn Huệ.', TRUE),
(5, 2, 'Lệnh điều phối cấp cứu #INC-20261228-0002', 'Ứng trực cấp cứu tại 112 Nguyễn Huệ.', TRUE),
(2, 1, 'Sự cố #INC-20261228-0001 đã hoàn tất', 'Các lực lượng đã xử lý xong. Vui lòng để lại đánh giá chất lượng phục vụ.', TRUE);