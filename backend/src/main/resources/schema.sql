CREATE DATABASE IF NOT EXISTS urban_security CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE urban_security;

-- 1. ROLES, UNITS & USERS
CREATE TABLE IF NOT EXISTS roles (
    id TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(30) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    description VARCHAR(255),
    scope VARCHAR(120)
);

CREATE TABLE IF NOT EXISTS role_permissions (
    role_id TINYINT UNSIGNED NOT NULL,
    permission_code VARCHAR(50) NOT NULL,
    PRIMARY KEY (role_id, permission_code),
    FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS units (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    agency_type ENUM('FIREFIGHTER', 'MEDICAL', 'TRAFFIC_POLICE', 'COMMAND_CENTER') NOT NULL,
    phone VARCHAR(20),
    address VARCHAR(255),
    lat DECIMAL(10, 7),
    lng DECIMAL(10, 7),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS users (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    role_id TINYINT UNSIGNED NOT NULL,
    unit_id BIGINT UNSIGNED NULL,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(150) UNIQUE,
    phone VARCHAR(20) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    avatar_url VARCHAR(500),
    duty_status ENUM('OFFLINE', 'AVAILABLE', 'BUSY') DEFAULT 'OFFLINE',
    current_lat DECIMAL(10, 7) NULL,
    current_lng DECIMAL(10, 7) NULL,
    status ENUM('ACTIVE', 'LOCKED') DEFAULT 'ACTIVE',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (role_id) REFERENCES roles(id),
    FOREIGN KEY (unit_id) REFERENCES units(id)
);

-- 2. INCIDENTS & MULTI-AGENCY DISPATCHES
CREATE TABLE IF NOT EXISTS incident_types (
    id TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    default_agencies JSON
);

CREATE TABLE IF NOT EXISTS incidents (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(30) NOT NULL UNIQUE,
    incident_type_id TINYINT UNSIGNED NOT NULL,
    source ENUM('USER_REPORT', 'HOTLINE_CALL', 'ADMIN_MANUAL') NOT NULL DEFAULT 'USER_REPORT',
    reporter_id BIGINT UNSIGNED NULL,
    verified_by BIGINT UNSIGNED NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    severity ENUM('LOW', 'MEDIUM', 'HIGH', 'CRITICAL') NOT NULL DEFAULT 'MEDIUM',
    status ENUM('PENDING', 'NEEDS_INFO', 'VERIFIED', 'IN_PROGRESS', 'RESOLVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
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

CREATE TABLE IF NOT EXISTS incident_dispatches (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    incident_id BIGINT UNSIGNED NOT NULL,
    agency_type ENUM('FIREFIGHTER', 'MEDICAL', 'TRAFFIC_POLICE') NOT NULL,
    unit_id BIGINT UNSIGNED NULL,
    assignee_id BIGINT UNSIGNED NULL,
    dispatched_by BIGINT UNSIGNED NOT NULL,
    status ENUM('ASSIGNED', 'ACCEPTED', 'EN_ROUTE', 'ON_SCENE', 'IN_PROGRESS', 'COMPLETED', 'NEED_SUPPORT', 'CANCELLED') DEFAULT 'ASSIGNED',
    instruction TEXT,
    result_note TEXT,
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

CREATE TABLE IF NOT EXISTS incident_logs (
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

-- 3. MEDIA FILES
CREATE TABLE IF NOT EXISTS media_files (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    incident_id BIGINT UNSIGNED NOT NULL,
    dispatch_id BIGINT UNSIGNED NULL,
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

-- 4. REVIEWS & NOTIFICATIONS
CREATE TABLE IF NOT EXISTS incident_reviews (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    incident_id BIGINT UNSIGNED NOT NULL,
    dispatch_id BIGINT UNSIGNED NULL,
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

CREATE TABLE IF NOT EXISTS notifications (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    sender_id BIGINT UNSIGNED NULL,
    incident_id BIGINT UNSIGNED NULL,
    title VARCHAR(200) NOT NULL,
    body TEXT,
    type VARCHAR(40) NOT NULL DEFAULT 'SYSTEM',
    category VARCHAR(30) NOT NULL DEFAULT 'PERSONAL',
    target_role VARCHAR(40) NULL,
    module_group VARCHAR(40) NOT NULL DEFAULT 'SYSTEM',
    priority VARCHAR(20) NOT NULL DEFAULT 'MEDIUM',
    action_status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (incident_id) REFERENCES incidents(id) ON DELETE SET NULL,
    INDEX idx_notif_user_read (user_id, is_read),
    INDEX idx_notif_user_created (user_id, created_at),
    INDEX idx_notif_type_prio (type, priority)
);

-- 5. GENERAL FEEDBACKS & SUGGESTIONS
CREATE TABLE IF NOT EXISTS feedbacks (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    category ENUM('SUGGESTION', 'COMPLAINT', 'APP_BUG', 'COMPLIMENT') NOT NULL DEFAULT 'SUGGESTION',
    title VARCHAR(200) NOT NULL,
    content TEXT NOT NULL,
    rating TINYINT UNSIGNED NULL CHECK (rating BETWEEN 1 AND 5),
    status ENUM('OPEN', 'IN_REVIEW', 'RESOLVED') NOT NULL DEFAULT 'OPEN',
    admin_reply TEXT NULL,
    replied_by BIGINT UNSIGNED NULL,
    replied_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (replied_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_feedback_status_cat (status, category)
);

-- 6. SYSTEM BROADCAST ANNOUNCEMENTS (TOP TICKER)
CREATE TABLE IF NOT EXISTS system_announcements (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    message VARCHAR(500) NOT NULL,
    level ENUM('INFO', 'WARNING', 'CRITICAL') NOT NULL DEFAULT 'CRITICAL',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    updated_by BIGINT UNSIGNED NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_announcement_active (is_active, updated_at)
);

-- 7. SUPPORT CHAT (CONVERSATIONS & MESSAGES)
CREATE TABLE IF NOT EXISTS support_conversations (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    assigned_admin_id BIGINT UNSIGNED NULL,
    subject VARCHAR(200) NOT NULL DEFAULT 'Hỗ trợ trực tuyến',
    status ENUM('OPEN', 'CLOSED') NOT NULL DEFAULT 'OPEN',
    last_message_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (assigned_admin_id) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_support_conv_status_last (status, last_message_at)
);

CREATE TABLE IF NOT EXISTS support_messages (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    conversation_id BIGINT UNSIGNED NOT NULL,
    sender_id BIGINT UNSIGNED NOT NULL,
    content TEXT NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (conversation_id) REFERENCES support_conversations(id) ON DELETE CASCADE,
    FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_support_msg_conv_time (conversation_id, created_at)
);
