-- BIT Student Matters Helpline accounts
-- Run this in phpMyAdmin (XAMPP) or the MySQL console.

CREATE DATABASE IF NOT EXISTS bit_helpline
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE bit_helpline;

CREATE TABLE IF NOT EXISTS accounts (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  role ENUM('student', 'admin') NOT NULL,
  username VARCHAR(64) NOT NULL,
  email VARCHAR(255) NOT NULL,
  display_name VARCHAR(120) NOT NULL DEFAULT '',
  index_no VARCHAR(64) NULL,
  nic VARCHAR(32) NULL,
  password_hash VARCHAR(255) NOT NULL,
  default_password_hash VARCHAR(255) NOT NULL,
  must_set_name TINYINT(1) NOT NULL DEFAULT 0,
  reset_requested TINYINT(1) NOT NULL DEFAULT 0,
  reset_requested_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_accounts_username (username),
  UNIQUE KEY uq_accounts_email (email),
  UNIQUE KEY uq_accounts_index (index_no),
  UNIQUE KEY uq_accounts_nic (nic)
);

-- Default admin. Username ADMIN, password ADMIN123.
-- Change this password after the first sign-in.
INSERT INTO accounts (
  role,
  username,
  email,
  display_name,
  index_no,
  nic,
  password_hash,
  default_password_hash,
  must_set_name
)
SELECT
  'admin',
  'ADMIN',
  'admin@bit.mrt.ac.lk',
  'Helpline Admin',
  NULL,
  NULL,
  'scrypt:3cf53488673aaafb1ae17c99fa19b884:75142c97e1d8100fac659fa15d281771f1273a9d5484bf3b966dc7cb630bf175',
  'scrypt:3cf53488673aaafb1ae17c99fa19b884:75142c97e1d8100fac659fa15d281771f1273a9d5484bf3b966dc7cb630bf175',
  0
WHERE NOT EXISTS (
  SELECT 1 FROM accounts WHERE username = 'ADMIN'
);
