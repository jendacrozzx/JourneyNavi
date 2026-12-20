-- ============================================================
-- JourneyNavi Database Setup Script (Role-Based Auth)
-- Run in phpMyAdmin -> SQL tab, or via MySQL CLI
-- ============================================================

CREATE DATABASE IF NOT EXISTS journeynavi_db
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE journeynavi_db;

-- 1. Users table with role column ('user' or 'admin')
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  role ENUM('user', 'admin') NOT NULL DEFAULT 'user',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- If upgrading an existing users table that does not have `role` yet:
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS role ENUM('user', 'admin') NOT NULL DEFAULT 'user' AFTER password;

-- 2. Server-side sessions table for token-verified admin API access
CREATE TABLE IF NOT EXISTS user_sessions (
  token VARCHAR(64) PRIMARY KEY,
  user_id INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  expires_at DATETIME NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ------------------------------------------------------------
-- Local Demo Admin Account (currently seeded in journeynavi_db):
--   Email:    admin@gmail.com
--   Password: admin123  (stored as bcrypt hash in MySQL)
--   Role:     admin
--
-- How to make any existing registered user an Admin:
--   UPDATE journeynavi_db.users SET role = 'admin' WHERE email = 'your-email@gmail.com';
--
-- How to generate a bcrypt hash for a new admin password using PHP:
--   C:\xampp\php\php.exe -r "echo password_hash('YourStrongPass1', PASSWORD_BCRYPT);"
-- ------------------------------------------------------------
